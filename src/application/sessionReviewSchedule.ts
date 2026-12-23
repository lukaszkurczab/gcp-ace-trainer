import { isActiveReviewQueueEntry, resolvedContentRefsEqual, type ReviewQueueEntry, type TrainingAttempt } from "../domain";

/** One group of review obligations that the answers of a completed session now hold. */
export type SessionReviewScheduleGroup = Readonly<{ count: number; firstDueAt: string }>;

/**
 * What the questions answered in one session bring back for review, read from the current
 * review queue: `repair` holds the repair stages after an incorrect or partial answer,
 * `retention` the spaced rechecks of correct work. Both are facts of the existing BIZQ-04
 * schedule; nothing is created, moved or credited here.
 */
export type SessionReviewSchedule = Readonly<{
  repair: SessionReviewScheduleGroup | null;
  retention: SessionReviewScheduleGroup | null;
}>;

export function projectSessionReviewSchedule(input: Readonly<{
  sessionId: string;
  trackId: string;
  attempts: readonly TrainingAttempt<unknown>[];
  reviews: readonly ReviewQueueEntry[];
}>): SessionReviewSchedule {
  const items = input.attempts
    .filter((attempt) => attempt.sessionId === input.sessionId && attempt.trackId === input.trackId)
    .map((attempt) => attempt.item);
  const matched = new Map<string, ReviewQueueEntry>();
  for (const entry of input.reviews) {
    if (entry.trackId !== input.trackId || !isActiveReviewQueueEntry(entry) || entry.dueAt === undefined || !Number.isFinite(Date.parse(entry.dueAt))) continue;
    if (items.some((item) => resolvedContentRefsEqual(item, entry.sourceItem))) matched.set(entry.id, entry);
  }
  // A correct answer after a glossary look-up uses the repair stages but is nothing "to fix".
  const isRepair = (entry: ReviewQueueEntry) => (entry.stage === "repair24" || entry.stage === "repair7") && !entry.reasons.includes("assisted");
  const group = (include: (entry: ReviewQueueEntry) => boolean): SessionReviewScheduleGroup | null => {
    const entries = [...matched.values()].filter((entry) => entry.stage !== undefined && entry.stage !== "manual_requested" && include(entry));
    if (entries.length === 0) return null;
    const firstDueAt = entries.map((entry) => entry.dueAt!).sort((left, right) => Date.parse(left) - Date.parse(right))[0]!;
    return Object.freeze({ count: entries.length, firstDueAt });
  };
  return Object.freeze({
    repair: group(isRepair),
    retention: group((entry) => !isRepair(entry)),
  });
}
