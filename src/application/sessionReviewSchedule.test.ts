import assert from "node:assert/strict";
import test from "node:test";

import { createTrainingAttempt, type ReviewCycleStage, type ReviewQueueEntry, type TrainingAttempt } from "../domain";
import { projectSessionReviewSchedule } from "./sessionReviewSchedule";

const trackId = "google-cloud-associate-cloud-engineer" as const;
const ref = (questionId: string) => ({ trackId, questionId, contentVersion: "v1", artifactSha256: "a".repeat(64) });

function attempt(id: string, sessionId: string, questionId: string, kind: "correct" | "incorrect"): TrainingAttempt {
  const item = ref(questionId);
  return createTrainingAttempt({ id, sessionId, trackId, modeId: "certification-focus-practice", occurrenceId: id, item, response: {},
    result: { kind, earnedPoints: kind === "correct" ? 1 : 0, maxPoints: 1 },
    reviewEvidence: { sourceItem: item, taxonomyOrSkillRefs: [] },
    answeredAt: "2026-12-04T09:00:00.000Z", committedAt: "2026-12-04T09:00:00.000Z" });
}

function entry(id: string, questionId: string, stage: ReviewCycleStage, dueAt: string, overrides: Partial<ReviewQueueEntry> = {}): ReviewQueueEntry {
  return { id, trackId, sourceAttemptId: `source-${id}`, sourceSessionId: "older-session", sourceItem: ref(questionId), taxonomyOrSkillRefs: [],
    reasons: stage.startsWith("repair") ? ["incorrect"] : ["scheduled_retrieval"], dueAt, createdAt: "2026-12-01T09:00:00.000Z",
    consecutiveAfterDueSuccesses: 0, persistent: true, policyVersion: "bizq04-v1", stage, status: "active", ...overrides };
}

test("groups the session's answered items into repair and retention with the earliest due time", () => {
  const attempts = [attempt("a1", "s1", "q1", "incorrect"), attempt("a2", "s1", "q2", "incorrect"), attempt("a3", "s1", "q3", "correct"), attempt("b1", "other", "q9", "incorrect")];
  const reviews = [
    entry("r1", "q1", "repair24", "2026-12-05T09:00:00.000Z"),
    entry("r2", "q2", "repair7", "2026-12-11T09:00:00.000Z"),
    entry("r3", "q3", "retention7", "2026-12-11T09:00:00.000Z"),
    entry("r9", "q9", "repair24", "2026-12-05T08:00:00.000Z"),
  ];
  assert.deepEqual(projectSessionReviewSchedule({ sessionId: "s1", trackId, attempts, reviews }), {
    repair: { count: 2, firstDueAt: "2026-12-05T09:00:00.000Z" },
    retention: { count: 1, firstDueAt: "2026-12-11T09:00:00.000Z" },
  });
});

test("an existing cycle for an answered item counts once, whichever session created it", () => {
  const attempts = [attempt("a1", "s1", "q1", "incorrect"), attempt("a2", "s1", "q1", "incorrect")];
  const schedule = projectSessionReviewSchedule({ sessionId: "s1", trackId, attempts, reviews: [entry("r1", "q1", "repair24", "2026-12-05T09:00:00.000Z")] });
  assert.deepEqual(schedule, { repair: { count: 1, firstDueAt: "2026-12-05T09:00:00.000Z" }, retention: null });
});

test("completed cycles, other tracks, other content versions and manual-only requests are not scheduled reviews", () => {
  const attempts = [attempt("a1", "s1", "q1", "correct"), attempt("a2", "s1", "q2", "correct"), attempt("a3", "s1", "q3", "correct"), attempt("a4", "s1", "q4", "correct")];
  const reviews = [
    entry("r1", "q1", "retention28", "2026-12-30T09:00:00.000Z", { status: "completed", completedAt: "2026-12-04T09:00:00.000Z" }),
    entry("r2", "q2", "retention7", "2026-12-11T09:00:00.000Z", { trackId: "aws-certified-solutions-architect-associate" }),
    entry("r3", "q3", "retention7", "2026-12-11T09:00:00.000Z", { sourceItem: { ...ref("q3"), contentVersion: "v0" } }),
    entry("r4", "q4", "manual_requested", "2026-12-04T09:00:00.000Z"),
  ];
  assert.deepEqual(projectSessionReviewSchedule({ sessionId: "s1", trackId, attempts, reviews }), { repair: null, retention: null });
});

test("a session without answers has nothing scheduled", () => {
  assert.deepEqual(projectSessionReviewSchedule({ sessionId: "s1", trackId, attempts: [], reviews: [entry("r1", "q1", "repair24", "2026-12-05T09:00:00.000Z")] }), { repair: null, retention: null });
});
