import { ALGORITHM_FOCUS_EFFECTIVENESS_WINDOW } from "../../../application/coding-interview/codingProgressProjection";
import type { AlgorithmProgressEffectivenessTrend, AlgorithmProgressEvidenceSummary, AlgorithmProgressTrackNode } from "../../../application/learningPlan/progressProjectionContracts";

type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Progress evidence copy with counts. The projection keeps English sentences for logs and tests; the
 * screen builds the text from the structured fields, so counts are pluralised and translated (review 11.12).
 */
export function trackNodeEvidenceCopy(node: Pick<AlgorithmProgressTrackNode, "state" | "responseCount" | "effectivenessPercent">, t: Translate): string {
  if (node.state === "building") return t("progressEvidence.building", { count: node.responseCount });
  if (node.state === "no_evidence" || node.effectivenessPercent === undefined) return t("No evidence yet");
  const window = Math.min(node.responseCount, ALGORITHM_FOCUS_EFFECTIVENESS_WINDOW);
  const responses = window === ALGORITHM_FOCUS_EFFECTIVENESS_WINDOW ? t("progressEvidence.lastResponses", { count: window }) : t("progressEvidence.responses", { count: window });
  return `${node.effectivenessPercent}% · ${responses}`;
}

export function currentFocusEvidenceCopy(focus: Pick<AlgorithmProgressEvidenceSummary["currentFocus"], "state" | "responseCount">, t: Translate): string {
  if (focus.state === "established") return t("progressEvidence.lastResponses", { count: focus.responseCount });
  if (focus.state === "building") return t("progressEvidence.scoredResponses", { count: focus.responseCount });
  return t("No evidence yet");
}

export function effectivenessTrendCopy(trend: Pick<AlgorithmProgressEffectivenessTrend, "available" | "copy" | "responseCount">, t: Translate): string {
  return trend.available ? t("progressEvidence.lastScoredResponses", { count: trend.responseCount }) : t(trend.copy);
}
