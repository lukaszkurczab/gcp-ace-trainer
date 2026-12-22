import assert from "node:assert/strict";
import test from "node:test";
import { createTrainingAttempt, type ReviewQueueEntry } from "../../domain";
import { buildCloudCertificationProgressViewModel } from "./";

const question = Object.freeze({ id: "fixture-certification-progress", domain: "setup_environment" as const });
const artifactSha256 = "f".repeat(64);
const ref = { trackId: "google-cloud-associate-cloud-engineer" as const, questionId: question.id, contentVersion: "fixture", artifactSha256 };
function attempt(kind: "correct" | "partial" | "incorrect", id: string, modeId = "certification-focus-practice") { return createTrainingAttempt({ occurrenceId: "occurrence-1", id, sessionId: id, trackId: "google-cloud-associate-cloud-engineer", modeId, item: ref, response: { kind: "option_selection", selectedOptionIds: [] }, result: { kind, earnedPoints: kind === "correct" ? 1 : kind === "partial" ? 0.5 : 0, maxPoints: 1 }, reviewEvidence: { sourceItem: ref, taxonomyOrSkillRefs: [{ axisId: "cloud-domain", nodeId: question.domain }, { axisId: "mistake_type", nodeId: "confused_services" }] }, answeredAt: `2026-01-0${id.length}T00:00:00.000Z`, committedAt: `2026-01-0${id.length}T00:00:00.000Z` }); }
function review(): ReviewQueueEntry { return { id: "review", trackId: "google-cloud-associate-cloud-engineer", sourceAttemptId: "bad", sourceSessionId: "bad", reasons: ["repeated_mistake"], dueAt: "2026-01-01T00:00:00.000Z", createdAt: "2025-12-31T00:00:00.000Z", consecutiveAfterDueSuccesses: 0, persistent: true, sourceItem: ref, taxonomyOrSkillRefs: [{ axisId: "cloud-domain", nodeId: question.domain }] }; }

test("Certification progress derives practice, exam, outcome, taxonomy, review, and repeated-mistake signals", () => {
  const progress = buildCloudCertificationProgressViewModel({ attempts: [attempt("correct", "one"), attempt("incorrect", "three", "certification-exam-simulation")], reviewQueueItems: [review()], now: "2026-01-02T00:00:00.000Z" });
  assert.equal(progress.totalAttempts, 2);
  assert.equal(progress.practiceAttemptCount, 1);
  assert.equal(progress.examAttemptCount, 1);
  assert.equal(progress.correctCount, 1);
  assert.equal(progress.incorrectCount, 1);
  assert.equal(progress.dueReviewCount, 1);
  assert.equal(progress.repeatedMistakeTypes[0]?.taxonomyRef.nodeId, "confused_services");
  assert.equal(progress.taxonomyPerformance.some((node) => node.nodeId === question.domain), true);
});

test("Certification progress has explicit empty state and no synthetic learning metrics", () => {
  const progress = buildCloudCertificationProgressViewModel({ attempts: [] });
  assert.equal(progress.totalAttempts, 0);
  assert.equal(progress.firstAttemptAccuracy.percent, 0);
  for (const field of ["confidence", "readinessPercent", "retentionPercent", "masteryPercent", "examPassPrediction"]) assert.equal(field in progress, false);
});

test("Certification progress keeps answers and reviews saved on another bank version and ignores other tracks", () => {
  const olderRef = { ...ref, contentVersion: "older", artifactSha256: "e".repeat(64) };
  const olderAttempt = {
    ...attempt("incorrect", "older"),
    item: olderRef,
    reviewEvidence: { sourceItem: olderRef, taxonomyOrSkillRefs: [{ axisId: "cloud-domain", nodeId: question.domain }] },
  };
  const olderReview = { ...review(), sourceItem: olderRef };
  const progress = buildCloudCertificationProgressViewModel({ attempts: [olderAttempt], reviewQueueItems: [olderReview], now: "2026-01-02T00:00:00.000Z" });
  assert.equal(progress.totalAttempts, 1);
  assert.equal(progress.dueReviewCount, 1);
  const otherTrackId = "claude-certified-architect-professional-certification" as const;
  const otherRef = { ...ref, trackId: otherTrackId };
  const other = buildCloudCertificationProgressViewModel({ attempts: [{ ...olderAttempt, trackId: otherTrackId, item: otherRef }], reviewQueueItems: [{ ...olderReview, trackId: otherTrackId, sourceItem: otherRef }], now: "2026-01-02T00:00:00.000Z" });
  assert.equal(other.totalAttempts, 0);
  assert.equal(other.dueReviewCount, 0);
});

test("Certification progress exposes only exact future manual requests as immediately ready", () => {
  const futureManual: ReviewQueueEntry = {
    ...review(), reasons: ["scheduled_retrieval", "manual_mark"], manualRequestId: `manual:${"a".repeat(64)}`,
    dueAt: "2099-01-01T00:00:00.000Z", persistent: false,
  };
  const progress = buildCloudCertificationProgressViewModel({ attempts: [], reviewQueueItems: [futureManual], now: "2026-01-02T00:00:00.000Z" });
  assert.equal(progress.dueReviewCount, 0);
  assert.equal(progress.manualReviewCount, 1);
  const dueWins = buildCloudCertificationProgressViewModel({ attempts: [], reviewQueueItems: [{ ...futureManual, dueAt: "2026-01-01T00:00:00.000Z" }], now: "2026-01-02T00:00:00.000Z" });
  assert.equal(dueWins.manualReviewCount, 0);
});
