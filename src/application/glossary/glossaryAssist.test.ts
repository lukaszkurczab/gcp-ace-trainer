import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createMaintenanceCycle, createOrUpdateErrorCycle, transitionQualifiedSuccess } from "../../domain/learning/reviewCycleTransition";
import { REVIEW_CYCLE_POLICY_VERSION, type ReviewQueueEntry } from "../../domain/learning/reviewQueueEntry";
import type { TrainingAttempt } from "../../domain/learning/trainingAttempt";
import { isReviewQueueEntry, isTrainingAttempt } from "../../storage/repositories/trainingModelGuards";
import { productionTrackAdmissionContext } from "../tracks/trackAdmissionContext";
import { createCanonicalAttempt } from "../canonical/canonicalFamilyMechanics";
import { projectSessionReviewSchedule } from "../sessionReviewSchedule";
import { recordGlossaryPeek } from "./glossaryPeeks";

const item = { trackId: "coding-interview-dsa-problem-solving", questionId: "q1", contentVersion: "v1", artifactSha256: "a".repeat(64) };
const day = (n: number) => new Date(Date.UTC(2026, 11, n, 12)).toISOString();

async function answer(occurrenceId: string, at: string, kind: "correct" | "partial" | "incorrect", peek: boolean): Promise<TrainingAttempt<unknown>> {
  if (peek) recordGlossaryPeek({ sessionId: "s1", occurrenceId }, "heap");
  return createCanonicalAttempt({
    session: { id: "s1", trackId: item.trackId, modeId: "coding-interview-guided-practice" } as never,
    occurrenceId, item, response: { kind: "choice", selectedOptionId: "a" }, result: { kind, earnedPoints: kind === "correct" ? 1 : 0, maxPoints: 1 } as never,
    reviewEvidence: { sourceItem: item, taxonomyOrSkillRefs: [] } as never, answeredAt: at, committedAt: at,
  });
}

test("only a look-up before the answer is stored, and it changes nothing else in the attempt", async () => {
  const plain = await answer("o-plain", day(1), "correct", false);
  assert.equal("glossaryAssist" in plain, false);
  // Opening a definition after the attempt exists (feedback) cannot reach it.
  recordGlossaryPeek({ sessionId: "s1", occurrenceId: "o-plain" }, "heap");
  assert.equal("glossaryAssist" in plain, false);

  const assisted = await answer("o-peek", day(1), "correct", true);
  const { glossaryAssist, ...rest } = assisted;
  assert.deepEqual(glossaryAssist, { termIds: ["heap"], openedBeforeAnswer: true });
  // Same response and result, so the session score is the same with and without the look-up.
  assert.deepEqual(rest.result, plain.result);
  assert.ok(isTrainingAttempt(plain, productionTrackAdmissionContext));
  assert.ok(isTrainingAttempt(assisted, productionTrackAdmissionContext));
});

test("BIZQ-04: every row of the glossary transition table", async () => {
  const days = (from: string, entry: ReviewQueueEntry) => (Date.parse(entry.dueAt!) - Date.parse(from)) / 86_400_000;

  const plainNew = createMaintenanceCycle(await answer("n1", day(1), "correct", false));
  assert.deepEqual([plainNew.stage, plainNew.reasons, days(day(1), plainNew)], ["retention7", ["scheduled_retrieval"], 7]);

  let entry = createMaintenanceCycle(await answer("n2", day(1), "correct", true));
  assert.deepEqual([entry.stage, entry.reasons, entry.persistent, days(day(1), entry)], ["repair24", ["assisted"], false, 1]);
  assert.equal(entry.policyVersion, REVIEW_CYCLE_POLICY_VERSION);
  assert.ok(isReviewQueueEntry(entry, productionTrackAdmissionContext));

  // Overdue review answered after a look-up: same stage, one day.
  const held = transitionQualifiedSuccess(entry, await answer("r0", day(3), "correct", true));
  assert.deepEqual([held.stage, held.reasons, days(day(3), held)], ["repair24", ["assisted"], 1]);
  assert.ok(isReviewQueueEntry(held, productionTrackAdmissionContext));

  // Then the normal ladder.
  for (const [at, stage] of [[day(4), "repair7"], [day(12), "retention14"], [day(27), "retention28"]] as const) {
    entry = transitionQualifiedSuccess(entry.stage === "repair24" ? held : entry, await answer(`r-${stage}`, at, "correct", false));
    assert.equal(entry.stage, stage);
    assert.ok(isReviewQueueEntry(entry, productionTrackAdmissionContext), stage);
  }
  const heldRetention = transitionQualifiedSuccess(entry, await answer("r-held", day(60), "correct", true));
  assert.deepEqual([heldRetention.stage, days(day(60), heldRetention)], ["retention28", 1]);
  assert.ok(isReviewQueueEntry(heldRetention, productionTrackAdmissionContext));

  // Wrong or partial: the ordinary error cycle, with or without a look-up.
  for (const kind of ["incorrect", "partial"] as const) {
    const error = createOrUpdateErrorCycle(undefined, await answer(`e-${kind}`, day(1), kind, true));
    assert.deepEqual([error.stage, error.reasons, error.persistent, days(day(1), error)], ["repair24", [kind], true, 1]);
  }
});

test("an assisted question is reported as a recheck, never as something to fix", async () => {
  const attempt = await answer("s-peek", day(1), "correct", true);
  const schedule = projectSessionReviewSchedule({ sessionId: "s1", trackId: item.trackId, attempts: [attempt], reviews: [createMaintenanceCycle(attempt)] });
  assert.equal(schedule.repair, null);
  assert.deepEqual(schedule.retention, { count: 1, firstDueAt: day(2) });
});

test("the surface announces and records a look-up only before the answer", () => {
  const surface = readFileSync(new URL("../../features/practice/PracticeSessionSurface.tsx", import.meta.url), "utf8");
  assert.match(surface, /beforeAnswer = editable && allowsPracticeResponseEditing\(props\.phase\)/u);
  const prompt = readFileSync(new URL("../../features/glossary/GlossaryPrompt.tsx", import.meta.url), "utf8");
  assert.match(prompt, /if \(glossary\.showReviewNotice && glossary\.occurrence\) recordGlossaryPeek/u);
});
