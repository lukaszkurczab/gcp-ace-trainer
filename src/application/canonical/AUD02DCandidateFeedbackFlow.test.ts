import assert from "node:assert/strict";
import test from "node:test";
import { createCanonicalTrainingFamilyRuntime } from "../canonicalTrainingFamilyComposition";
import { selectPracticeQuestions } from "./practiceQuestionSelector";
import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";

const TRACK_ID = "coding-interview-dsa-problem-solving";
const MODE_ID = "coding-interview-custom-practice";
// SEL-HYBRID-01 (08.12.2026): the plan is seeded by the session id. Development audit
// builds name sessions `${trackId}:${modeId}:${n}`, so a Maestro run is reproducible,
// but the recorded AUD-02D/M1/M3/M4 flows tap the retired file-order plan (and were
// already stale against current content). They must be re-recorded before the next
// Maestro run; until then the flow binding below is a todo, not a silent pass.
const AUDIT_SESSION_ID = `${TRACK_ID}:${MODE_ID}:1`;

test("AUD-02D custom practice plan is reproducible for the audit-build session id and keeps its conditional reinsert", async () => {
  const catalog = await loadCanonicalRuntimeCatalog();
  const track = catalog.getTrack(TRACK_ID);
  const pool = track.getPool(MODE_ID);
  const prepare = () => createCanonicalTrainingFamilyRuntime(track).prepare({
    trackId: TRACK_ID,
    modeId: MODE_ID,
    request: { sessionId: AUDIT_SESSION_ID, requestedLength: 10, feedbackTiming: "after_each_durable_submit" },
    attempts: [],
    reviews: [],
    now: "2026-09-28T00:00:00.000Z",
  });
  const prepared = await prepare();
  const plannedIds = prepared.session.itemOrder.map(({ item }) => item.questionId);
  assert.deepEqual((await prepare()).session.itemOrder.map(({ item }) => item.questionId), plannedIds);
  assert.deepEqual(plannedIds, selectPracticeQuestions(pool, [], track, 10, undefined, { seed: AUDIT_SESSION_ID }).map((question) => question.questionId));
  const slot = prepared.session.conditionalReinsertSlots?.[0];
  assert.ok(slot, "custom practice should reserve a conditional reinsert for the first occurrence");
  assert.equal(slot.resolutionRule, "incorrect_or_partial_after_three_materialized_submissions");
  assert.equal(slot.exactSourceBranch?.occurrence.item.questionId, plannedIds[0]);
  assert.equal(slot.ordinaryBranch.occurrence.item.questionId, plannedIds[4]);
});

test.todo("AUD-02D Maestro flows (.maestro/aud02d-*.yaml) tap the SEL-HYBRID-01 audit-build plan — re-record before the next Maestro run");
