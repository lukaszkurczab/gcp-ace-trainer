import assert from "node:assert/strict";
import test, { before } from "node:test";

import { createTrainingAttempt, type ReviewQueueEntry, type TrainingAttempt } from "../../domain";
import { contentPackageRuntimeOwner } from "../contentPackageRuntimeOwner";
import type { TrainingCatalog, TrainingQuestionSummary } from "../trainingLifecycle/contracts";
import { limitQuestionsToReviewNeeds } from "./canonicalFamilyMechanics";

const trackId = "google-cloud-associate-cloud-engineer" as const;
let catalog: TrainingCatalog;
let unitQuestions: readonly TrainingQuestionSummary[];

before(async () => {
  await contentPackageRuntimeOwner.verifyBundledPackages();
  catalog = contentPackageRuntimeOwner.getPreparedDiscovery(trackId).track;
  const pool = catalog.getPool("certification-weak-area-review");
  const byUnit = new Map<string, TrainingQuestionSummary[]>();
  for (const question of pool) byUnit.set(`${question.nodeId}/${question.mentalUnitId}`, [...(byUnit.get(`${question.nodeId}/${question.mentalUnitId}`) ?? []), question]);
  unitQuestions = [...byUnit.values()].find((questions) => questions.length >= 3)!;
  assert.ok(unitQuestions, "the GCP review pool has a unit with at least three questions");
});

const ref = (question: TrainingQuestionSummary) => ({ trackId, questionId: question.questionId, contentVersion: catalog.contentVersion, artifactSha256: catalog.artifactSha256 });
function entry(question: TrainingQuestionSummary, id = "r1"): ReviewQueueEntry {
  return { id, trackId, sourceAttemptId: `a-${id}`, sourceSessionId: "s", sourceItem: ref(question),
    taxonomyOrSkillRefs: [{ axisId: "node", nodeId: question.nodeId }, { axisId: "mental_unit", nodeId: question.mentalUnitId }],
    reasons: ["incorrect"], dueAt: "2026-12-03T10:00:00.000Z", createdAt: "2026-12-02T10:00:00.000Z", consecutiveAfterDueSuccesses: 0,
    persistent: true, policyVersion: "bizq04-v1", stage: "repair24", status: "active" };
}
function attempt(question: TrainingQuestionSummary, answeredAt: string, id: string): TrainingAttempt {
  const item = ref(question);
  return createTrainingAttempt({ id, sessionId: "s", trackId, modeId: "certification-focus-practice", occurrenceId: id, item, response: {},
    result: { kind: "incorrect", earnedPoints: 0, maxPoints: 1 }, reviewEvidence: { sourceItem: item, taxonomyOrSkillRefs: [] }, answeredAt, committedAt: answeredAt });
}

test("a review prefers another question of the same unit over the one that created the need", () => {
  const [first, second] = unitQuestions;
  const legacy = limitQuestionsToReviewNeeds(unitQuestions, [entry(first!)], catalog);
  assert.deepEqual(legacy.map((question) => question.questionId), [first!.questionId], "without a preference the pool order stays");
  const variant = limitQuestionsToReviewNeeds(unitQuestions, [entry(first!)], catalog, { attempts: [attempt(first!, "2026-12-02T10:00:00.000Z", "x")] });
  assert.deepEqual(variant.map((question) => question.questionId), [second!.questionId]);
});

test("among the other questions the least recently answered one comes first", () => {
  const [first, second, third] = unitQuestions;
  const attempts = [attempt(first!, "2026-12-02T10:00:00.000Z", "a"), attempt(second!, "2026-12-01T10:00:00.000Z", "b")];
  const selected = limitQuestionsToReviewNeeds(unitQuestions, [entry(first!)], catalog, { attempts });
  assert.deepEqual(selected.map((question) => question.questionId), [third!.questionId], "never answered beats answered yesterday");
});

test("units with fewer than two eligible questions keep the existing behaviour", () => {
  const [only] = unitQuestions;
  const selected = limitQuestionsToReviewNeeds([only!], [entry(only!)], catalog, { attempts: [attempt(only!, "2026-12-02T10:00:00.000Z", "x")] });
  assert.deepEqual(selected.map((question) => question.questionId), [only!.questionId]);
});

test("two needs in one unit select two questions and the count per unit is unchanged", () => {
  const [first, second] = unitQuestions;
  const selected = limitQuestionsToReviewNeeds(unitQuestions, [entry(first!, "r1"), entry(second!, "r2")], catalog, { attempts: [] });
  assert.equal(selected.length, 2);
  assert.ok(selected.every((question) => question.questionId !== first!.questionId && question.questionId !== second!.questionId) || unitQuestions.length < 4);
});
