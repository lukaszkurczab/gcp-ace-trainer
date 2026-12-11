import type { TargetDateGuidancePresentation } from "../../application/learningPlan";
import type { HomePlanReady } from "../../application/homePlanSnapshotReader";
import { homePlanDayStatusCopy } from "./homePlanDayStatus";
import { localizeHomePlanArea } from "./homePlanUiContract";

type Translate = (key: string, options?: Record<string, unknown>) => string;
type GuidanceView = Pick<TargetDateGuidancePresentation, "state" | "tone" | "message" | "facts">;

/**
 * UI-10/UI-11: one "no forecast yet" state for Today and Progress. The guidance has no
 * forecast (too little history, unmeasured accuracy, Premium-only remaining topics or a
 * calculation error); its state label reads "No forecast yet" in both tabs.
 */
export function hasNoForecast(guidance: Pick<TargetDateGuidancePresentation, "state">): boolean {
  return guidance.state === "unavailable";
}

/** Facts worth a row: without a forecast the pace and forecast facts only repeat "unavailable", so only the target stays. */
export function visibleGuidanceFacts(guidance: GuidanceView): TargetDateGuidancePresentation["facts"][number][] {
  return hasNoForecast(guidance) ? guidance.facts.filter((fact) => fact.key === "target") : [...guidance.facts];
}

export type HomePlanCardCopy = Readonly<{ title: string; detail: string; note: string | null }>;

const PRACTICE_ACTIONS = new Set(["start_next_session", "continue_plan"]);

/**
 * UI-10: the Today plan card says what to do now: a title with today's session, one detail line
 * and, only when it changes the decision, one short note. Forecast copy stays on Progress.
 */
export function homePlanCardCopy(input: Readonly<{
  plan: HomePlanReady;
  guidance: GuidanceView & Pick<TargetDateGuidancePresentation, "stateLabel">;
  t: Translate;
  tCommon: Translate;
}>): HomePlanCardCopy {
  const { plan, guidance, t, tCommon } = input;
  const primary = plan.guidance.home.primary.kind;
  if (primary === "access_premium") {
    return { title: t("Premium access required"), detail: t("Premium access is required to continue covering the remaining exam topics."), note: null };
  }
  if (!PRACTICE_ACTIONS.has(primary)) return { title: guidance.stateLabel, detail: guidance.message, note: null };

  const count = plan.session.sessionLength;
  const scheduledToday = plan.day.status === "scheduled";
  const title = scheduledToday ? t("homePlan.todayTitle", { count }) : homePlanDayStatusCopy(plan.day, t);
  const area = plan.session.purpose === "exam_rehearsal"
    ? t("homePlan.purpose.examRehearsal", { count: plan.session.daysToTarget ?? 0 })
    : plan.session.purpose === "interleaved"
      ? t("homePlan.purpose.interleaved")
      : localizeHomePlanArea(plan, tCommon);
  const detailParts = [
    scheduledToday ? null : t("{{count}} question", { count }),
    area,
    plan.dueReviewCount > 0 ? t("homePlan.reviewsDue", { count: plan.dueReviewCount }) : null,
  ].filter((part): part is string => part !== null);
  const note = guidance.tone === "warning" && !hasNoForecast(guidance)
    ? guidance.message
    : scheduledToday && plan.day.slotTimePassed && plan.day.slot !== null
      ? homePlanDayStatusCopy(plan.day, t)
      : null;
  return { title, detail: detailParts.join(" · "), note };
}
