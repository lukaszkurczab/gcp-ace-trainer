import type { GuidanceAction } from "../../../application/learningPlan";
import type { ProgressChapterEvidence, ProgressOverview } from "../../../application/learningPlan/progressOverviewProjection";
import type { HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import type { TrackId } from "../../../domain";
import { humanizeTopicId } from "../../../domain/tracks/trackTopicNames";
import type { AppLocale } from "../../../preferences";
import { getTrackRoadmapCatalog } from "../../practice/trackRoadmapCatalog";
import { COLLAPSED_CHAPTER_COUNT, visibleGuidanceFacts, type PlanChapterRow } from "../planGuidanceCopy";
import type { ProgressPlanPresentationModel } from "../progressPlanPresentationModel";
import type { ActivityItem } from "./activityModel";
import { trackChapterRows } from "./todayNextSteps";

type Translate = (key: string, options?: Record<string, unknown>) => string;
type Copy = Readonly<{ t: Translate; tCommon: Translate }>;

/** Below this many scored answers a chapter's result says nothing about it yet. */
const MIN_RESPONSES_TO_COMPARE = 10;
/** Without a completion rule result the pass bar is unknown; the rule itself uses the same value. */
const DEFAULT_PASS_PERCENT = 80;

export type ProgressChapterView = Readonly<{
  nodeId: string;
  title: string;
  done: boolean;
  locked: boolean;
  /** "28/40" while answers are missing, otherwise null. */
  count: string | null;
  /** What blocks a chapter that already has all its answers. */
  blocker: string | null;
  /** Null when the completion rule cannot tell how much is left. */
  progress: number | null;
  tone: "primary" | "success" | "warning" | "muted";
  /** "55% correct · 12 answers left" */
  summary: string;
  evidence: ProgressChapterEvidence;
}>;

export type ProgressFocus = Readonly<{ chapter: ProgressChapterView; reason: string }>;

/** Chapters of the track in path order; the same rows whether or not the learner has a goal. */
export function progressChapters(input: Copy & Readonly<{ trackId: TrackId; overview: ProgressOverview; homePlan: HomePlanSnapshot | null }>): ProgressChapterView[] {
  const { overview, t, tCommon } = input;
  // Without a plan the access of a chapter is unknown, which is not the same as locked.
  const chapterAccess = input.homePlan?.kind === "ready" ? input.homePlan.chapterAccess : [];
  const rows = new Map(trackChapterRows({ trackId: input.trackId, completion: overview.completion, chapterAccess, t, tCommon }).map((row) => [row.nodeId, row]));
  const roadmap = getTrackRoadmapCatalog(input.trackId);
  const rank = (nodeId: string) => { const index = roadmap.findIndex((node) => node.id === nodeId); return index < 0 ? roadmap.length : index; };
  return [...overview.chapters].sort((left, right) => rank(left.nodeId) - rank(right.nodeId)).map((evidence) => {
    const row = rows.get(evidence.nodeId) ?? null;
    const name = roadmap.find((node) => node.id === evidence.nodeId)?.title;
    const locked = row?.access === "locked";
    return {
      nodeId: evidence.nodeId,
      title: name ? tCommon(name) : tCommon("Domain metadata unavailable"),
      done: row?.complete ?? false,
      locked,
      count: row?.state === "building" ? `${row.answered}/${row.required}` : null,
      blocker: row?.blocker ?? null,
      progress: row?.progress ?? null,
      tone: chapterTone(row),
      summary: chapterSummary(evidence, row, t),
      evidence,
    };
  });
}

function chapterTone(row: PlanChapterRow | null): ProgressChapterView["tone"] {
  if (row?.access === "locked") return "muted";
  if (row?.complete) return "success";
  // D10: amber only for a result below the bar (accuracy); missing answers are an ordinary state.
  return row?.state === "accuracy" ? "warning" : "primary";
}

function chapterSummary(evidence: ProgressChapterEvidence, row: PlanChapterRow | null, t: Translate): string {
  if (evidence.responseCount === 0 || evidence.percent === null) return t("progressOverview.noAnswers");
  // The accuracy blocker already names the result and the bar.
  if (row?.state === "accuracy") return row.blocker!;
  const correct = t("progressOverview.correct", { percent: evidence.percent });
  if (row?.complete) return `${correct} · ${t("planOutlook.chapter.done")}`;
  if (row?.blocker) return `${correct} · ${row.blocker}`;
  if (row) return `${correct} · ${t("progressOverview.answersLeft", { count: row.required - row.answered })}`;
  return `${correct} · ${t("progressOverview.answers", { count: evidence.responseCount })}`;
}

/** The weakest open chapter when results can be compared, otherwise the planned, started or next one. Null when all are done. */
export function progressFocus(input: Readonly<{ chapters: readonly ProgressChapterView[]; homePlan: HomePlanSnapshot | null; t: Translate }>): ProgressFocus | null {
  const { t } = input;
  const anyOpen = input.chapters.filter((chapter) => !chapter.done);
  if (anyOpen.length === 0) return null;
  const unlocked = anyOpen.filter((chapter) => !chapter.locked);
  const open = unlocked.length > 0 ? unlocked : anyOpen;
  const compared = open.filter((chapter) => chapter.evidence.windowCount >= MIN_RESPONSES_TO_COMPARE && chapter.evidence.percent !== null);
  if (compared.length > 1) {
    const weakest = compared.reduce((low, chapter) => chapter.evidence.percent! < low.evidence.percent! ? chapter : low);
    if (weakest.evidence.percent! < passPercent(weakest)) {
      return { chapter: weakest, reason: t("progressOverview.whyLowest", { count: weakest.evidence.windowCount, percent: weakest.evidence.percent }) };
    }
  }
  const planned = input.homePlan?.kind === "ready" ? input.homePlan.session.topicId : undefined;
  const chapter = open.find((candidate) => candidate.nodeId === planned) ?? open.find((candidate) => candidate.evidence.responseCount > 0) ?? open[0]!;
  return { chapter, reason: t(chapter.evidence.responseCount > 0 ? "progressOverview.whyStarted" : "progressOverview.whyNext") };
}

/** Five neighbours in path order around the chapter the learner is on; one hidden row would cost as much space as the button showing it. */
export function collapsedChapters(chapters: readonly ProgressChapterView[]): readonly ProgressChapterView[] {
  if (chapters.length <= COLLAPSED_CHAPTER_COUNT + 1) return chapters;
  const started = chapters.findIndex((chapter) => !chapter.done && chapter.evidence.responseCount > 0);
  const current = started >= 0 ? started : chapters.findIndex((chapter) => !chapter.done);
  const start = Math.min(Math.max(0, current - 1), chapters.length - COLLAPSED_CHAPTER_COUNT);
  return chapters.slice(start, start + COLLAPSED_CHAPTER_COUNT);
}

export function passPercent(chapter: ProgressChapterView): number {
  const threshold = chapter.evidence.completion?.qualityThreshold;
  return threshold === undefined ? DEFAULT_PASS_PERCENT : Math.round(threshold * 100);
}

/** Topics only where their ids are readable names; tracks with coded ids (for example "AZ104-N01-…") have no topic names yet. */
export function progressTopics(chapter: ProgressChapterView, t: Translate): readonly Readonly<{ id: string; title: string; summary: string }>[] {
  const { topics } = chapter.evidence;
  if (!topics.every((topic) => /^[a-z]+(?:_[a-z0-9]+)*$/u.test(topic.mentalUnitId))) return [];
  return topics.map((topic) => ({
    id: topic.mentalUnitId,
    title: humanizeTopicId(topic.mentalUnitId),
    summary: topic.percent === null ? t("progressOverview.noAnswers") : `${topic.percent}% · ${t("progressOverview.answers", { count: topic.responseCount })}`,
  }));
}

export type ProgressGoalView = Readonly<{
  title: string;
  warning: boolean;
  details: readonly string[];
  /** A null action opens the goal itself. */
  row: Readonly<{ label: string; action: GuidanceAction | null }>;
}>;

/** Practice belongs to the focus card, so the goal row only ever leads to the goal, its schedule or its plan. */
const PRACTICE_OR_VIEW_ACTIONS: ReadonlySet<string> = new Set(["start_next_session", "continue_plan", "view_progress", "work_on_results"]);

export function progressGoal(input: Readonly<{ plan: Exclude<ProgressPlanPresentationModel, { kind: "unavailable" }>; homePlan: HomePlanSnapshot | null; locale: AppLocale; t: Translate; tCommon: Translate }>): ProgressGoalView {
  const { guidance } = input.plan;
  const { t } = input;
  const candidates = [[input.plan.primaryAction, guidance.primaryLabel], [input.plan.secondaryAction, guidance.secondaryLabel]] as const;
  const found = candidates.find(([action]) => action !== null && !PRACTICE_OR_VIEW_ACTIONS.has(action.kind));
  const row = found ? { label: found[1] ?? input.tCommon("Manage goal"), action: found[0] } : { label: input.tCommon("Manage goal"), action: null };
  const ready = input.homePlan?.kind === "ready" ? input.homePlan : null;
  const targetDate = ready?.goal.record.targetDate ?? null;
  if (ready && targetDate && (guidance.state === "unreachable" || guidance.state === "at_risk")) {
    const date = goalDate(targetDate, ready.today, input.locale);
    const missing = missingSessions(ready);
    const pace = visibleGuidanceFacts(guidance).filter((fact) => fact.key === "requiredPace" || fact.key === "actualPace").map((fact) => `${fact.label}: ${fact.value}`);
    return {
      title: t(guidance.state === "unreachable" ? "progressOverview.goal.wontFinish" : "progressOverview.goal.mayNotFinish", { date }),
      warning: true,
      details: missing !== null ? [t("progressOverview.goal.missingSessions", { count: missing })] : guidance.state === "at_risk" && pace.length > 0 ? pace : [guidance.message],
      row: { label: t("progressOverview.goal.seeOptions"), action: row.action },
    };
  }
  const target = targetDate ? visibleGuidanceFacts(guidance).filter((fact) => fact.key === "target").map((fact) => `${fact.label}: ${fact.value}`) : [];
  return { title: guidance.stateLabel, warning: guidance.tone === "danger" || guidance.tone === "warning", details: [guidance.message, ...target], row };
}

/** Questions that do not fit into the planned sessions, as sessions of the learner's own length. */
function missingSessions(plan: Extract<HomePlanSnapshot, { kind: "ready" }>): number | null {
  if (plan.paceForecast.kind !== "available" || plan.session.sessionLength <= 0) return null;
  const missing = plan.paceForecast.remainingRequiredAttempts - plan.paceForecast.remainingPlannedCapacity;
  return missing > 0 ? Math.ceil(missing / plan.session.sessionLength) : null;
}

function goalDate(targetDate: string, today: string, locale: AppLocale): string {
  const year = targetDate.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric" as const;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year, timeZone: "UTC" }).format(new Date(`${targetDate}T00:00:00Z`));
}

export function shortDay(timestamp: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(timestamp));
}

/** "Dec 21 · 8 of 10 correct"; a session ended early counts only its given answers and says so. */
export function progressActivitySummary(item: ActivityItem, overview: ProgressOverview, locale: AppLocale, copy: Copy): string {
  const day = item.dateLabel.kind === "relative" ? copy.tCommon(item.dateLabel.label) : shortDay(item.dateLabel.timestamp, locale);
  const correct = overview.correctBySession[item.sessionId];
  const answers = item.status === "ended-early" ? item.answerCount : item.totalCount;
  return [
    day,
    correct === undefined || answers === 0 ? null : copy.t("progressOverview.correctOf", { correct, total: Math.max(answers, correct) }),
    item.status === "completed" ? null : copy.tCommon(item.statusLabel),
  ].filter(Boolean).join(" · ");
}
