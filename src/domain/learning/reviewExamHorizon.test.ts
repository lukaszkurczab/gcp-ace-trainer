import assert from "node:assert/strict";
import test from "node:test";

import { createDefaultGoal } from "../goals/goalContracts";
import { requireGoalPolicy } from "../tracks/trackGoalPolicies";
import { applyReviewExamHorizon, applyReviewExamHorizonToMutations, reviewExamDateFromGoal } from "./reviewExamHorizon";
import type { ReviewQueueEntry } from "./reviewQueueEntry";

const trackId = "google-cloud-associate-cloud-engineer" as const;
const ANSWERED = "2026-12-04T00:00:00.000Z";
const entry = (stage: ReviewQueueEntry["stage"], days: number, extra: Partial<ReviewQueueEntry> = {}): ReviewQueueEntry => ({
  id: "review:a", trackId, sourceAttemptId: "a", sourceSessionId: "s", taxonomyOrSkillRefs: [],
  sourceItem: { trackId, questionId: "q", contentVersion: "v", artifactSha256: "a".repeat(64) },
  reasons: stage?.startsWith("repair") ? ["incorrect"] : ["scheduled_retrieval"], createdAt: ANSWERED, lastReviewedAt: ANSWERED,
  dueAt: new Date(Date.parse(ANSWERED) + days * 86_400_000).toISOString(), consecutiveAfterDueSuccesses: 0,
  persistent: stage?.startsWith("repair") ?? false, policyVersion: "bizq04-v1", stage, status: "active", ...extra,
});
const gapDays = (value: ReviewQueueEntry) => (Date.parse(value.dueAt!) - Date.parse(ANSWERED)) / 86_400_000;

test("gaps are capped at 20% of the days left until the exam date, never below one day", () => {
  // 30 days left → cap 6 days.
  assert.equal(gapDays(applyReviewExamHorizon(entry("retention7", 7), "2027-01-03")), 6);
  assert.equal(gapDays(applyReviewExamHorizon(entry("retention28", 28), "2027-01-03")), 6);
  assert.equal(gapDays(applyReviewExamHorizon(entry("repair24", 1), "2027-01-03")), 1);
  // 10 days left → cap 2 days; 4 days left → cap 1 day.
  assert.equal(gapDays(applyReviewExamHorizon(entry("repair7", 7), "2026-12-14")), 2);
  assert.equal(gapDays(applyReviewExamHorizon(entry("retention14", 14), "2026-12-08")), 1);
  // 200 days left → cap 40 days: the standard gaps fit and stay.
  assert.equal(gapDays(applyReviewExamHorizon(entry("retention28", 28), "2027-06-22")), 28);
});

test("no exam date, an imminent or past exam, and completed cycles keep the entry unchanged", () => {
  const retention = entry("retention14", 14);
  assert.equal(applyReviewExamHorizon(retention, null), retention);
  assert.equal(applyReviewExamHorizon(retention, "2026-12-05"), retention);
  assert.equal(applyReviewExamHorizon(retention, "2026-11-30"), retention);
  const { dueAt: _dueAt, ...withoutDue } = retention;
  const completed: ReviewQueueEntry = { ...withoutDue, stage: "retention28", status: "completed", completedAt: ANSWERED, completedByAttemptId: "a" };
  assert.equal(applyReviewExamHorizon(completed, "2027-01-03"), completed);
});

test("maintenance entries without lastReviewedAt are measured from their creation", () => {
  const { lastReviewedAt: _lastReviewedAt, ...maintenance } = entry("retention7", 7);
  assert.equal(gapDays(applyReviewExamHorizon(maintenance, "2026-12-24")), 4);
});

test("mutations change only upserted due instants; removals and identities stay", () => {
  const upsert = { kind: "upsert" as const, entry: entry("retention7", 7), transitionAttemptId: "a" };
  const remove = { kind: "remove" as const, entry: entry("retention7", 7) };
  const [shortened, kept] = applyReviewExamHorizonToMutations([upsert, remove], "2026-12-14");
  assert.equal(shortened!.kind, "upsert");
  assert.equal(gapDays(shortened!.entry), 2);
  assert.deepEqual({ ...shortened!.entry, dueAt: upsert.entry.dueAt }, upsert.entry);
  assert.equal(kept, remove);
  const unchanged = [upsert];
  assert.equal(applyReviewExamHorizonToMutations(unchanged, null), unchanged);
});

test("only an active goal with a present target date bounds review gaps", () => {
  const base = { ...createDefaultGoal(requireGoalPolicy(trackId)), preferredDays: ["mon"] as const, weeklySessionTarget: 1 };
  assert.equal(reviewExamDateFromGoal(null), null);
  assert.equal(reviewExamDateFromGoal({ ...base, goalType: "prepare_for_a_certification", targetDate: "2027-01-03" }), "2027-01-03");
  assert.equal(reviewExamDateFromGoal({ ...base, goalType: "prepare_for_a_certification", targetDate: "2027-01-03", status: "paused" }), null);
  assert.equal(reviewExamDateFromGoal({ ...base, goalType: "learn_at_own_pace", targetDate: "2027-01-03" }), null);
  const { targetDate: _targetDate, ...dateless } = { ...base, goalType: "prepare_for_a_certification" as const, targetDate: "x" };
  assert.equal(reviewExamDateFromGoal(dateless), null);
});
