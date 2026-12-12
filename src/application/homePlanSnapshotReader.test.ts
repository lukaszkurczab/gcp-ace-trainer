import assert from "node:assert/strict";
import test from "node:test";
import { loadCanonicalRuntimeCatalog } from "../content/canonical/runtimeCatalog";
test("home snapshot resolves canonical track metadata",async()=>{const c=await loadCanonicalRuntimeCatalog();const t=c.getTrack(c.tracks[0]!);assert.ok(t.trackId);assert.match(t.artifactSha256,/^[a-f0-9]{64}$/u);});

test("tight target (11.12.2026): an accelerated plan's study-day pace is its longest slot above the recurring length", async () => {
  const { acceleratedPaceLength } = await import("./homePlanSnapshotReader");
  const plan = (lengths: readonly number[]) => ({ schemaVersion: 2, executionPolicy: { practice: { requestedLength: 10 } }, slots: lengths.map((sessionLength) => ({ sessionLength })) }) as unknown as Parameters<typeof acceleratedPaceLength>[0];
  assert.equal(acceleratedPaceLength(plan([10, 10])), null);
  assert.equal(acceleratedPaceLength(plan([20, 20, 20])), 20);
  assert.equal(acceleratedPaceLength(plan([10, 40])), 40);
});
