import assert from "node:assert/strict";
import test from "node:test";

import { GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID, createDefaultGoal } from "../../domain";
import { requireGoalPolicy } from "../../domain/tracks/trackGoalPolicies";
import { contentPackageRuntimeOwner } from "../contentPackageRuntimeOwner";
import { composeTrainingLifecycleUseCases } from "../bootstrap/trainingLifecycleComposition";
import { openCertificationPracticeSession, submitCertificationPracticeResponse } from "../certification/certificationSessionFacade";
import { productionTrackAdmissionContext } from "../tracks/trackAdmissionContext";
import { getReviewQueueItems, getTrainingAttempts, saveGoal } from "../../storage/repositories";
import { installMemoryStorage } from "../../testing/journalTestSupport";

const trackId = GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID;
const DAY_MS = 86_400_000;

async function freshLifecycle(sessionId: string): Promise<void> {
  installMemoryStorage();
  await contentPackageRuntimeOwner.verifyBundledPackages();
  composeTrainingLifecycleUseCases({ sessionIds: { create: async () => sessionId } });
}

async function submitCorrect(sessionId: string): Promise<{ gapDays: number; stage: string | undefined }> {
  const opened = await openCertificationPracticeSession({ trackId, modeId: "certification-focus-practice", requestedLength: 10, source: "exam-horizon-regression" });
  assert.equal(opened.kind, "ready");
  if (opened.kind !== "ready") throw new Error(`Expected a fresh Focus session ${sessionId}.`);
  const item = opened.projection.session.itemOrder[0]!.item;
  const resolved = await contentPackageRuntimeOwner.resolveItem(item);
  const review = resolved.interactions.presentReview(resolved.question.questionId, null);
  const options = (review.model as { renderer?: { options?: readonly { id: string; selected: boolean }[] } }).renderer?.options ?? [];
  const selected = options.filter(option => option.selected).map(option => option.id);
  await submitCertificationPracticeResponse(resolved.question.interactionType === "choice_multiple"
    ? { type: "choice_multiple", optionIds: selected }
    : { type: "choice_single", optionId: selected[0]! });
  const [attempt] = (await getTrainingAttempts(productionTrackAdmissionContext)).value;
  const [entry] = (await getReviewQueueItems(productionTrackAdmissionContext)).value;
  assert.equal(attempt!.result.kind, "correct");
  assert.ok(entry?.dueAt, "a correct first answer starts a maintenance cycle");
  return { gapDays: Math.round((Date.parse(entry.dueAt) - Date.parse(attempt!.answeredAt)) / DAY_MS), stage: entry.stage };
}

test("a goal target date shortens the gap of a new review written by a practice answer", async () => {
  await freshLifecycle("exam-horizon-goal-session");
  const examDate = new Date(Date.now() + 11 * DAY_MS).toISOString().slice(0, 10);
  await saveGoal({ ...createDefaultGoal(requireGoalPolicy(trackId)), goalType: "prepare_for_a_certification", targetDate: examDate }, requireGoalPolicy(trackId));
  const { gapDays, stage } = await submitCorrect("exam-horizon-goal-session");
  assert.equal(stage, "retention7", "the BIZQ-04 stage is unchanged");
  assert.equal(gapDays, 2, "10 full days left → gap capped at 2 days");
});

test("without a dated goal the standard BIZQ-04 gap is kept", async () => {
  await freshLifecycle("exam-horizon-plain-session");
  const { gapDays, stage } = await submitCorrect("exam-horizon-plain-session");
  assert.equal(stage, "retention7");
  assert.equal(gapDays, 7);
});
