import type { CanonicalStatementReviewRow } from "../../content/canonical/interactions/shared";

export type DimensionReviewControl = Readonly<{ id: string; state: "correct" | "incorrect" | "omitted_correct" | "neutral" }>;

/** The control id of one value of a multi-part question; a value id is unique only within its dimension. */
export function dimensionValueControlId(dimensionId: string, valueId: string): string {
  return `${dimensionId}|${valueId}`;
}

/** UI-66: the user's choice and the correct option of every part, for a checked answer or a review only. */
export function projectDimensionReviewControls(rows: readonly CanonicalStatementReviewRow[]): readonly DimensionReviewControl[] {
  return Object.freeze(rows.flatMap((row) => row.values.map(({ valueId }) => {
    const selected = row.selectedValueIds.includes(valueId), correct = row.correctValueIds.includes(valueId);
    return Object.freeze({
      id: dimensionValueControlId(row.dimensionId, valueId),
      state: selected ? correct ? "correct" as const : "incorrect" as const : correct ? "omitted_correct" as const : "neutral" as const,
    });
  })));
}
