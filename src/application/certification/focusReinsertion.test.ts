import assert from "node:assert/strict";
import test from "node:test";

import { createCanonicalTrainingFamilyRuntime } from "../canonicalTrainingFamilyComposition";
import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";
import { advanceTrainingSession, type TrainingAttempt, type TrainingSession } from "../../domain";
import type { CanonicalQuestionResponse, Question } from "../../content/canonical/questionTypes";

const NOW = "2026-12-04T12:00:00.000Z";

function wrongResponse(question: Question): CanonicalQuestionResponse {
  if (question.interaction.type === "choice_single") {
    const correct = (question.answer as { optionId: string }).optionId;
    return { type: "choice_single", optionId: question.interaction.options.find((option) => option.optionId !== correct)!.optionId };
  }
  if (question.interaction.type === "choice_multiple") {
    const correct = (question.answer as { optionIds: readonly string[] }).optionIds;
    const wrong = question.interaction.options.find((option) => !correct.includes(option.optionId))!.optionId;
    return { type: "choice_multiple", optionIds: question.interaction.requiredSelectionCount === undefined ? [...correct, wrong] : [...correct.slice(1), wrong] };
  }
  throw new Error("Fixture expects choice questions.");
}

test("Certification Focus reinserts a missed question after three answers and drops the slot its replaced occurrence owned", async () => {
  const track = (await loadCanonicalRuntimeCatalog()).getTrack("google-cloud-associate-cloud-engineer");
  const runtime = createCanonicalTrainingFamilyRuntime(track);
  const mode = track.getMode("certification-focus-practice");
  assert.equal(mode.reinsertPolicy, "conditional_after_incorrect");
  let { session } = await runtime.prepare({ trackId: track.trackId, modeId: mode.modeId, request: { sessionId: "focus-reinsert", requestedLength: 10 }, attempts: [], reviews: [], now: NOW });
  assert.equal(session.configurationSnapshot.reinsertEnabled, true);
  assert.equal(session.conditionalReinsertSlots?.length, 6);
  const firstQuestionId = session.itemOrder[0]!.item.questionId;
  const attempts: TrainingAttempt<unknown>[] = [];
  const answered: string[] = [];
  for (let step = 0; step < 10; step += 1) {
    const occurrence = session.itemOrder[session.currentItemIndex]!;
    const question = track.getQuestion(occurrence.item.questionId)!;
    answered.push(question.questionId);
    // Miss the first item; answer everything else correctly.
    const response = step === 0 ? wrongResponse(question) : question.answer as CanonicalQuestionResponse;
    const outcome = await runtime.submitPractice({ session, response, attempts, reviews: [], now: NOW });
    attempts.push(outcome.attempt);
    session = outcome.session as TrainingSession;
    await runtime.validateResume({ session, draft: null });
    if (session.currentItemIndex < session.actualLength - 1) session = advanceTrainingSession(session);
  }
  assert.equal(answered[4], firstQuestionId, "the missed question returns as the fifth item");
  assert.equal(answered.filter((id) => id === firstQuestionId).length, 2);
  assert.ok(!(session.conditionalReinsertSlots ?? []).some((slot) => !session.itemOrder.some((occurrence) => occurrence.occurrenceId === slot.sourceOccurrenceId)));
});
