import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  STATE_REGISTRY, TRACK_IDS, UsageError, acquireLock, lockHeld, parseArgs, releaseLock,
  resolveState, shotPath, targetDate, themesFor,
} from "./uiReview.mjs";

const tmpLock = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "uir-test-")), "lock");

test("parseArgs reads subcommand, positionals and options", () => {
  const o = parseArgs(["shot", "home", "--theme", "dark"]);
  assert.deepEqual([o.command, o.positional, o.theme], ["shot", ["home"], "dark"]);
  assert.equal(parseArgs(["shot", "home"]).theme, "both");
  assert.equal(parseArgs(["state", "guest-clean", "--no-reset"]).noReset, true);
  assert.equal(parseArgs(["metro", "--stop"]).stop, true);
});

test("parseArgs rejects bad input", () => {
  assert.throws(() => parseArgs([]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--theme", "blue"]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--bogus"]), UsageError);
});

test("with-lock splits the chained subcommand", () => {
  const o = parseArgs(["with-lock", "state", "guest-clean", "--then", "shot", "a", "--theme", "light"]);
  assert.deepEqual(o.positional, ["state", "guest-clean"]);
  assert.deepEqual(o.then, ["shot", "a", "--theme", "light"]);
  assert.equal(parseArgs(["with-lock", "reset"]).then, null);
});

test("state registry resolves fixed and track states", () => {
  for (const name of ["guest-clean", "guest-goal-plan", "guest-session-open", "guest-session-result", "account-premium"]) {
    assert.ok(resolveState(name).flow.endsWith(".yaml"));
  }
  assert.equal(STATE_REGISTRY["account-premium"].needsStack, true);
  assert.equal(TRACK_IDS.length, 9);
  for (const id of TRACK_IDS) assert.deepEqual(resolveState(`track:${id}`).env, { TRACK_ID: id });
  assert.throws(() => resolveState("track:nope"), UsageError);
  assert.throws(() => resolveState("nope"), UsageError);
});

test("shot paths follow <name>-<theme>.png and reject unsafe names", () => {
  assert.equal(shotPath("today", "dark", "/x"), "/x/today-dark.png");
  assert.deepEqual(themesFor("both"), ["light", "dark"]);
  assert.deepEqual(themesFor("dark"), ["dark"]);
  assert.throws(() => shotPath("../evil", "light"), UsageError);
  assert.throws(() => shotPath("ok", "sepia"), UsageError);
});

test("target date is 15 days ahead and flags month rollover", () => {
  assert.deepEqual(targetDate(new Date(2026, 11, 9), 15), { date: "2026-12-24", nextMonth: false });
  assert.deepEqual(targetDate(new Date(2026, 11, 20), 15), { date: "2027-01-04", nextMonth: true });
});

test("lock is exclusive, stale after ttl, releasable", () => {
  const dir = tmpLock();
  assert.equal(acquireLock(dir, Date.now()).acquired, true);
  const second = acquireLock(dir, Date.now());
  assert.equal(second.acquired, false);
  const later = acquireLock(dir, Date.now() + 41 * 60 * 1000);
  assert.deepEqual([later.acquired, later.tookOver], [true, true]);
  assert.equal(releaseLock(dir), true);
  assert.equal(fs.existsSync(dir), false);
  assert.equal(releaseLock(dir), false);
});

test("lockHeld needs both the env flag and the lock directory", () => {
  const dir = tmpLock();
  assert.equal(lockHeld({ PATTERNLY_SIM_LOCK: "held" }, dir), false);
  acquireLock(dir);
  assert.equal(lockHeld({}, dir), false);
  assert.equal(lockHeld({ PATTERNLY_SIM_LOCK: "held" }, dir), true);
  releaseLock(dir);
});

test("waitPort sees a listener that is bound to ::1 only", async (t) => {
  const { createServer } = await import("node:net");
  const server = createServer();
  const bound = await new Promise((resolve) => { server.once("error", () => resolve(false)); server.listen(0, "::1", () => resolve(true)); });
  if (!bound) { t.skip("IPv6 loopback unavailable"); return; }
  try {
    const { waitPort } = await import("./uiReview.mjs");
    assert.equal(await waitPort(server.address().port, 3000), true);
  } finally { server.close(); }
});
