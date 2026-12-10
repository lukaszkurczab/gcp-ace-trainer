import type { AnswerReviewFilter } from "../../navigation/types";

export type AnswerReviewOutcome = "correct" | "incorrect" | "partial" | "unanswered";

/** One saved answer shown as a status badge; a row has one badge per graded answer it contains. */
export type AnswerReviewBadge = Readonly<{ key: string; label: string; outcome: AnswerReviewOutcome }>;

export type AnswerReviewRow = Readonly<{
  badges: readonly AnswerReviewBadge[];
  key: string;
  number: number;
  onPress: () => void;
  testID?: string;
  title: string;
}>;

/**
 * "To revisit" means incorrect or partially correct, the same definition as the result's
 * "Review mistakes (N)" count; unanswered questions are not mistakes (UI-23).
 */
export function isToRevisitOutcome(outcome: AnswerReviewOutcome | null | undefined): boolean {
  return outcome === "incorrect" || outcome === "partial";
}

export function rowNeedsRevisit(row: Pick<AnswerReviewRow, "badges">): boolean {
  return row.badges.some((badge) => isToRevisitOutcome(badge.outcome));
}

export function filterAnswerReviewRows<Row extends Pick<AnswerReviewRow, "badges">>(rows: readonly Row[], filter: AnswerReviewFilter): readonly Row[] {
  return filter === "toRevisit" ? rows.filter(rowNeedsRevisit) : rows;
}

/** Unknown route input falls back to every answer. */
export function normalizeAnswerReviewFilter(value: unknown): AnswerReviewFilter {
  return value === "toRevisit" ? "toRevisit" : "all";
}

export function answerReviewOutcomeLabel(outcome: AnswerReviewOutcome): string {
  return outcome === "unanswered" ? "Unanswered" : outcome === "correct" ? "Correct" : outcome === "partial" ? "Partial" : "Incorrect";
}

/**
 * Previous/Next on a question opened from the list walk the same filtered set; when the
 * opened question is outside it (a stale filter), the walk falls back to every question.
 */
export function reviewNavigationSequence<Item>(items: readonly Item[], filter: AnswerReviewFilter, currentId: string, idOf: (item: Item) => string, needsRevisit: (item: Item) => boolean): readonly Item[] {
  if (filter !== "toRevisit") return items;
  const filtered = items.filter(needsRevisit);
  return filtered.some((item) => idOf(item) === currentId) ? filtered : items;
}
