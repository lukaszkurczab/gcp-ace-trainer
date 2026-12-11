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

/**
 * Facts worth a row: without a forecast the pace and forecast facts only repeat "unavailable", and with an
 * open-ended goal they only repeat "Flexible pace" (the message already says "Keep learning at your own pace."),
 * so only the target stays.
 */
export function visibleGuidanceFacts(guidance: GuidanceView): TargetDateGuidancePresentation["facts"][number][] {
  return hasNoForecast(guidance) || guidance.state === "open_ended" ? guidance.facts.filter((fact) => fact.key === "target") : [...guidance.facts];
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
  // A pace warning (at risk, unreachable, overdue) stays a note under today's session, never a blocking card.
  const note = (guidance.tone === "warning" || guidance.tone === "danger") && !hasNoForecast(guidance)
    ? guidance.message
    : scheduledToday && plan.day.slotTimePassed && plan.day.slot !== null
      ? homePlanDayStatusCopy(plan.day, t)
      : null;
  return { title, detail: detailParts.join(" · "), note };
}

export type PlanChapterRow = Readonly<{
  nodeId: string;
  title: string;
  complete: boolean;
  /** Answers that count toward the chapter, capped at the requirement. */
  answered: number;
  required: number;
  access: "free" | "available" | "locked" | "unavailable";
  /** Why a chapter with enough answers is not complete yet, or why access is unknown. */
  note: string | null;
}>;

type CompletionChapter = Readonly<{
  nodeId: string;
  status: "in_progress" | "completed";
  qualifyingAttemptCount: number;
  requiredAttemptCount: number;
  remainingAttemptCount: number;
  coverageDeficit: number;
  qualityRequirementUnmet: boolean | null;
}>;

/** UI-11: chapters of the completion rule as rows (title, answers counter, Premium badge, optional note). */
export function planChapterRows(input: Readonly<{
  chapters: readonly CompletionChapter[];
  chapterAccess: readonly Readonly<{ nodeId: string; access: PlanChapterRow["access"] }>[];
  titleOf: (nodeId: string) => string | undefined;
  /** The track's learning-path order (the topic map's node order); chapters follow it, never their names (F0, 11.12). */
  pathOrder: readonly string[];
  t: Translate;
  tCommon: Translate;
}>): PlanChapterRow[] {
  const position = new Map(input.pathOrder.map((nodeId, index) => [nodeId, index] as const));
  const rank = (nodeId: string) => position.get(nodeId) ?? Number.MAX_SAFE_INTEGER;
  const ordered = input.chapters.map((chapter, index) => ({ chapter, index }))
    .sort((left, right) => rank(left.chapter.nodeId) - rank(right.chapter.nodeId) || left.index - right.index)
    .map(({ chapter }) => chapter);
  return ordered.map((chapter) => {
    const access = input.chapterAccess.find((entry) => entry.nodeId === chapter.nodeId)?.access ?? "unavailable";
    const complete = chapter.status === "completed";
    const note = complete ? null
      : chapter.coverageDeficit > 0 ? input.t("Required topic questions remaining: {{count}}", { count: chapter.coverageDeficit })
        : chapter.qualityRequirementUnmet === true ? input.t("Recent chapter accuracy is below the required level")
          : chapter.qualityRequirementUnmet === null && chapter.remainingAttemptCount === 0 ? input.t("Recent accuracy is not yet measurable")
            : access === "unavailable" ? input.t("Premium access unavailable") : null;
    return {
      nodeId: chapter.nodeId,
      title: input.titleOf(chapter.nodeId) ?? input.tCommon("Domain metadata unavailable"),
      complete,
      answered: Math.min(chapter.qualifyingAttemptCount, chapter.requiredAttemptCount),
      required: chapter.requiredAttemptCount,
      access,
      note,
    };
  });
}

/** Collapsed chapter list: the first chapters still to finish, in learning order. */
export const COLLAPSED_CHAPTER_COUNT = 5;
/**
 * Five rows in path order, starting at the chapter the learner is working on (the first open chapter with answers),
 * then the chapters after it on the path; earlier open chapters fill the remaining rows (F0, 11.12).
 */
export function collapsedChapterRows(rows: readonly PlanChapterRow[]): readonly PlanChapterRow[] {
  if (rows.length <= COLLAPSED_CHAPTER_COUNT) return rows;
  const open = rows.filter((row) => !row.complete);
  if (open.length === 0) return rows.slice(0, COLLAPSED_CHAPTER_COUNT);
  const started = Math.max(0, open.findIndex((row) => row.answered > 0));
  return [...open.slice(started), ...open.slice(0, started)].slice(0, COLLAPSED_CHAPTER_COUNT);
}
