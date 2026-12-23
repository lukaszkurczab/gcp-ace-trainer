import type { TargetDateGuidancePresentation } from "../../application/learningPlan";
import type { HomePlanReady } from "../../application/homePlanSnapshotReader";
import { getTrackDisplay } from "../../domain/tracks/trackRegistry";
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
  /** Today shows the due reviews in their own row, so the detail line does not repeat them. */
  reviewsShownSeparately?: boolean;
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
      // A session over the whole track is scoped "Track"; alone that word says nothing, so name the track.
      : plan.session.areaLabel === "Track"
        ? tCommon(getTrackDisplay(plan.identity.trackId).shortTitle)
        : localizeHomePlanArea(plan, tCommon);
  const detailParts = [
    scheduledToday ? null : t("{{count}} question", { count }),
    area,
    plan.dueReviewCount > 0 && input.reviewsShownSeparately !== true ? t("homePlan.reviewsDue", { count: plan.dueReviewCount }) : null,
  ].filter((part): part is string => part !== null);
  // A pace warning (at risk, unreachable, overdue) stays a note under today's session, never a blocking card.
  const note = (guidance.tone === "warning" || guidance.tone === "danger") && !hasNoForecast(guidance)
    ? guidance.message
    : scheduledToday && plan.day.slotTimePassed && plan.day.slot !== null
      ? homePlanDayStatusCopy(plan.day, t)
      : null;
  return { title, detail: detailParts.join(" · "), note };
}

/**
 * Where a chapter stands (owner report 11.12.2026: "0 of 26 chapters complete" next to a bare "40/40" read as a bug).
 * Volume is only the first requirement: once the answers are in, the row names the requirement that still blocks it.
 */
export type PlanChapterState = "complete" | "building" | "coverage" | "accuracy" | "accuracy_unmeasured";

export type PlanChapterRow = Readonly<{
  nodeId: string;
  title: string;
  complete: boolean;
  state: PlanChapterState;
  /** Answers that count toward the chapter, capped at the requirement. */
  answered: number;
  required: number;
  access: "free" | "available" | "locked" | "unavailable";
  /** The requirement that blocks a chapter whose answers are in ("Accuracy 60% · needs 80%"); null while building or complete. */
  blocker: string | null;
  /** Bar fill (0..1) toward the requirement the row is about: answers, correct answers or accuracy. */
  progress: number;
  /** What to do next for a blocked chapter, or why access is unknown. */
  note: string | null;
}>;

type CompletionChapter = Readonly<{
  nodeId: string;
  status: "in_progress" | "completed";
  reason: "minimum_attempts_unmet" | "coverage_unmet" | "quality_unmet" | null;
  qualifyingAttemptCount: number;
  requiredAttemptCount: number;
  remainingAttemptCount: number;
  coverageDeficit: number;
  coverage: readonly Readonly<{ requiredCorrectQuestionCount: number; latestCorrectQuestionCount: number; deficit: number }>[];
  rollingWindowSize: number;
  qualityThreshold: number;
  quality: number | null;
}>;

/** UI-11: chapters of the completion rule as rows (title, status, Premium badge, optional blocker and next step). */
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
    const answered = Math.min(chapter.qualifyingAttemptCount, chapter.requiredAttemptCount);
    const required = chapter.requiredAttemptCount;
    const state = chapterState(chapter);
    const status = chapterStatusCopy(chapter, state, input.t);
    return {
      nodeId: chapter.nodeId,
      title: input.titleOf(chapter.nodeId) ?? input.tCommon("Domain metadata unavailable"),
      complete: state === "complete",
      state,
      answered,
      required,
      access,
      blocker: status.blocker,
      progress: status.progress ?? (required > 0 ? answered / required : 0),
      note: status.note ?? (state === "building" && access === "unavailable" ? input.t("Premium access unavailable") : null),
    };
  });
}

/** The rule's own reason decides the state; the row never re-derives completion. */
function chapterState(chapter: CompletionChapter): PlanChapterState {
  if (chapter.status === "completed") return "complete";
  if (chapter.reason === "coverage_unmet") return "coverage";
  if (chapter.reason === "quality_unmet") return chapter.quality === null ? "accuracy_unmeasured" : "accuracy";
  return "building";
}

function chapterStatusCopy(chapter: CompletionChapter, state: PlanChapterState, t: Translate): Readonly<{ blocker: string | null; note: string | null; progress: number | null }> {
  if (state === "complete") return { blocker: null, note: null, progress: 1 };
  if (state === "coverage") {
    const requiredCorrect = chapter.coverage.reduce((sum, unit) => sum + unit.requiredCorrectQuestionCount, 0);
    const perTopic = chapter.coverage[0]?.requiredCorrectQuestionCount ?? 0;
    return {
      blocker: t("planOutlook.chapter.coverage", { count: chapter.coverageDeficit }),
      note: t("planOutlook.chapter.coverageNext", { count: perTopic }),
      progress: requiredCorrect > 0 ? (requiredCorrect - chapter.coverageDeficit) / requiredCorrect : 0,
    };
  }
  if (state === "accuracy") {
    const quality = chapter.quality ?? 0;
    return {
      blocker: t("planOutlook.chapter.accuracy", { accuracy: Math.round(quality * 100), target: Math.round(chapter.qualityThreshold * 100) }),
      note: t("planOutlook.chapter.accuracyNext", { count: chapter.rollingWindowSize }),
      progress: chapter.qualityThreshold > 0 ? quality / chapter.qualityThreshold : 0,
    };
  }
  if (state === "accuracy_unmeasured") {
    return {
      blocker: t("planOutlook.chapter.accuracyUnmeasured"),
      note: t("planOutlook.chapter.accuracyUnmeasuredNext", { count: Math.max(1, chapter.rollingWindowSize - chapter.qualifyingAttemptCount) }),
      progress: chapter.rollingWindowSize > 0 ? chapter.qualifyingAttemptCount / chapter.rollingWindowSize : 0,
    };
  }
  return { blocker: null, note: null, progress: null };
}

/**
 * One short line under "X of Y chapters complete": how many unfinished chapters already have all their answers and
 * wait on accuracy or on correct answers, so a full answer count never reads as a finished chapter. Null when none do.
 */
export function chapterWaitingSummary(rows: readonly Pick<PlanChapterRow, "state">[], t: Translate): string | null {
  const accuracy = rows.filter((row) => row.state === "accuracy" || row.state === "accuracy_unmeasured").length;
  const coverage = rows.filter((row) => row.state === "coverage").length;
  const parts = [
    accuracy > 0 ? t("planOutlook.waiting.accuracy", { count: accuracy }) : null,
    coverage > 0 ? t("planOutlook.waiting.coverage", { count: coverage }) : null,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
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
