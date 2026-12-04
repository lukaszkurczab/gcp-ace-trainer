import { projectGoalTargetDate } from "../goals/goalTargetDateSemantics";
import type { GoalRecord } from "../goals/goalContracts";
import type { ReviewMutationCommand } from "./reviewMutation";
import type { ReviewQueueEntry } from "./reviewQueueEntry";

const DAY_MS = 86_400_000;

/**
 * Owner decision 04.12.2026 (learning-guidance discovery): when an active goal has a target date,
 * a review gap is at most this share of the time left until that date (spacing research: the best
 * gap is roughly 10–20% of the retention interval, Cepeda et al. 2008). Stage names and the stage
 * order of BIZQ-04 stay unchanged; only the due instant of a newly scheduled stage moves earlier.
 */
export const REVIEW_EXAM_HORIZON_SHARE = 0.2;

/** The target date (YYYY-MM-DD) that bounds review gaps, or null for paused, dateless or own-pace goals. */
export function reviewExamDateFromGoal(goal: GoalRecord | null | undefined): string | null {
  if (!goal || goal.status !== "active") return null;
  const projection = projectGoalTargetDate(goal);
  return projection.availability === "present" && projection.targetDate ? projection.targetDate : null;
}

/**
 * Shortens the due instant of an active review entry so that its gap is at most
 * REVIEW_EXAM_HORIZON_SHARE of the days left from its scheduling instant to the exam date
 * (start of that date, UTC), never below one day. Entries without a gap to shorten, completed
 * entries, and schedules with fewer than two days left are returned unchanged.
 */
export function applyReviewExamHorizon(entry: ReviewQueueEntry, examDate: string | null): ReviewQueueEntry {
  if (!examDate || entry.status === "completed" || !entry.dueAt) return entry;
  const scheduledAt = entry.lastReviewedAt ?? entry.createdAt;
  const fromMs = Date.parse(scheduledAt);
  const dueMs = Date.parse(entry.dueAt);
  const examMs = Date.parse(`${examDate}T00:00:00.000Z`);
  if (![fromMs, dueMs, examMs].every(Number.isFinite)) return entry;
  const daysLeft = Math.floor((examMs - fromMs) / DAY_MS);
  if (daysLeft < 2) return entry;
  const capDays = Math.max(1, Math.floor(daysLeft * REVIEW_EXAM_HORIZON_SHARE));
  if (dueMs - fromMs <= capDays * DAY_MS) return entry;
  return Object.freeze({ ...entry, dueAt: new Date(fromMs + capDays * DAY_MS).toISOString() });
}

/** Applies the exam horizon to the entries a submission or finalization is about to write. */
export function applyReviewExamHorizonToMutations(mutations: readonly ReviewMutationCommand[], examDate: string | null): readonly ReviewMutationCommand[] {
  if (!examDate) return mutations;
  return Object.freeze(mutations.map((mutation) => mutation.kind === "upsert"
    ? Object.freeze({ ...mutation, entry: applyReviewExamHorizon(mutation.entry, examDate) })
    : mutation));
}
