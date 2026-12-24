import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { DesignSimulationDraftDrain } from "./designSimulationDraftDrain";
import type { DesignSimulationStage } from "../../application/design-interview";

const requirements: DesignSimulationStage = "requirements";
const architecture: DesignSimulationStage = "architecture";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

test("rapid typing coalesces to the latest value", async () => {
  const writes: string[] = [];
  const drain = new DesignSimulationDraftDrain(async (_stage, value) => { writes.push(value); }, async () => undefined, () => undefined);

  await Promise.all([drain.request(requirements, "a"), drain.request(requirements, "ab"), drain.request(requirements, "abc")]);

  assert.deepEqual(writes, ["abc"]);
  assert.equal(drain.isSaved({ requirements: "abc" }), true);
});

test("an edit arriving during a write is persisted after it", async () => {
  const first = deferred<void>();
  const writes: string[] = [];
  const drain = new DesignSimulationDraftDrain(async (_stage, value) => {
    writes.push(value);
    if (value === "old") await first.promise;
  }, async () => undefined, () => undefined);

  const initial = drain.request(requirements, "old");
  const flushed = drain.flush();
  const latest = drain.request(requirements, "latest");
  first.resolve();
  await Promise.all([initial, latest, flushed]);

  assert.deepEqual(writes, ["old", "latest"]);
  assert.equal(drain.isSaved({ requirements: "latest" }), true);
});

test("one drain preserves dirty values for multiple stages", async () => {
  const writes: Array<[DesignSimulationStage, string]> = [];
  const drain = new DesignSimulationDraftDrain(async (stage, value) => { writes.push([stage, value]); }, async () => undefined, () => undefined);

  await Promise.all([drain.request(requirements, "scope"), drain.request(architecture, "queue")]);

  assert.deepEqual(writes, [[requirements, "scope"], [architecture, "queue"]]);
  assert.equal(drain.isSaved({ requirements: "scope", architecture: "queue" }), true);
});

test("failure retains dirty data and stays blocked until the exact command is resolved", async () => {
  let attempts = 0;
  const drain = new DesignSimulationDraftDrain(async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("storage unavailable");
  }, async () => undefined, () => undefined);

  await assert.rejects(drain.request(requirements, "response"), /storage unavailable/);
  assert.equal(drain.hasDirty(), true);
  assert.equal(drain.isSaved({ requirements: "response" }), false);
  assert.equal(drain.isBlocked(), true);
  await assert.rejects(drain.flush(), /must be resolved/u);
  assert.equal(attempts, 1);
  drain.acceptReconciled({ requirements: "response" });
  assert.equal(attempts, 1);
  assert.equal(drain.isSaved({ requirements: "response" }), true);
});

test("an uncertain write cannot be retried or replaced until exact reconciliation clears the draft", async () => {
  let attempts = 0;
  const drain = new DesignSimulationDraftDrain(async () => { attempts += 1; throw new Error("acknowledgement missing"); }, async () => undefined, () => undefined);
  await assert.rejects(drain.request(requirements, "submitted response"), /acknowledgement missing/u);
  await assert.rejects(drain.request(requirements, "new response"), /must be resolved/u);
  assert.equal(drain.isBlocked(), true);
  assert.equal(attempts, 1);

  drain.acceptReconciled({ requirements: "submitted response" });
  assert.equal(drain.isBlocked(), false);
  assert.deepEqual(drain.getDirtyValues(), { requirements: "new response" }, "the blocked edit was not written, but it is not lost either");
  assert.equal(drain.isSaved({ requirements: "submitted response" }), false);
});

test("reconciliation preserves edits made while the attempted draft write was in flight", async () => {
  const attempted = deferred<void>();
  const writes: Array<[DesignSimulationStage, string]> = [];
  const drain = new DesignSimulationDraftDrain(async (stage, value) => {
    writes.push([stage, value]);
    await attempted.promise;
    throw new Error("acknowledgement missing");
  }, async () => undefined, () => undefined, 60_000);
  const first = drain.request(requirements, "attempted");
  const flushing = drain.flush();
  const newer = drain.request(requirements, "newer edit");
  const otherStage = drain.request(architecture, "another edit");
  attempted.resolve();
  await assert.rejects(first, /acknowledgement missing/u);
  await assert.rejects(flushing, /acknowledgement missing/u);
  await assert.rejects(newer, /acknowledgement missing/u);
  await assert.rejects(otherStage, /acknowledgement missing/u);

  drain.acceptReconciled({ requirements: "attempted" });
  assert.equal(drain.hasDirty(), true);
  assert.deepEqual(drain.getDirtyValues(), { requirements: "newer edit", architecture: "another edit" });
  assert.equal(drain.isSaved({ requirements: "newer edit", architecture: "another edit" }), false);
  assert.deepEqual(writes, [[requirements, "attempted"]]);
  const screen = readFileSync("src/features/simulation/DesignInterviewSimulationScreens.tsx", "utf8");
  assert.match(screen, /setResponses\(\{ \.\.\.next\.responsesByStage, \.\.\.drain\.getDirtyValues\(\) \}\)/);
});

test("an edit that lands after the write failed survives reconciliation and is saved next", async () => {
  const writes: string[] = [];
  const drain = new DesignSimulationDraftDrain(async (_stage, value) => {
    writes.push(value);
    if (writes.length === 1) throw new Error("acknowledgement missing");
  }, async () => undefined, () => undefined, 60_000);
  const first = drain.request(requirements, "attempted");
  await assert.rejects(drain.flush(), /acknowledgement missing/u);
  await assert.rejects(first, /acknowledgement missing/u);

  await assert.rejects(drain.request(requirements, "attempted and more"), /must be resolved/u);
  drain.acceptReconciled({ requirements: "attempted" });
  assert.deepEqual(drain.getDirtyValues(), { requirements: "attempted and more" });
  await drain.flush();
  assert.deepEqual(writes, ["attempted", "attempted and more"]);
  assert.equal(drain.isSaved({ requirements: "attempted and more" }), true);
});

test("flush waits for the latest in-flight edit before resolving", async () => {
  const first = deferred<void>();
  const writes: string[] = [];
  const drain = new DesignSimulationDraftDrain(async (_stage, value) => {
    writes.push(value);
    if (value === "draft") await first.promise;
  }, async () => undefined, () => undefined);

  const request = drain.request(requirements, "draft");
  const initialFlush = drain.flush();
  const latest = drain.request(requirements, "finished draft");
  const flush = drain.flush();
  first.resolve();
  await Promise.all([request, initialFlush, latest, flush]);

  assert.deepEqual(writes, ["draft", "finished draft"]);
  assert.equal(drain.isSaved({ requirements: "finished draft" }), true);
});
