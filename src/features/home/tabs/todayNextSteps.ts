import type { HomePlanReady, HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import type { TrackDisplay, TrainingSession } from "../../../domain";
import type { GoalDay } from "../../../domain/goals/goalContracts";
import type { AppLocale } from "../../../preferences";
import { getTrackRoadmapCatalog } from "../../practice/trackRoadmapCatalog";
import { goalCalendarWeekStartsOn } from "../goalTargetDateCalendarModel";
import { collapsedChapterRows, planChapterRows, type PlanChapterRow } from "../planGuidanceCopy";

type Translate = (key: string, options?: Record<string, unknown>) => string;

const GOAL_DAYS_FROM_SUNDAY: readonly GoalDay[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export type TodayWeekDay = Readonly<{
  date: string;
  /** Short weekday name in the app language. */
  label: string;
  /** Long weekday name for the screen reader. */
  accessibleLabel: string;
  /** "planned" is only today or later: a past day without practice stays neutral, never "missed". */
  state: "practiced" | "planned" | "none";
  isToday: boolean;
}>;

export type TodayWeek = Readonly<{
  days: readonly TodayWeekDay[];
  /** The next planned session: today while nothing is finished yet, otherwise the next study day. */
  next: Readonly<{ isToday: boolean; label: string; time: string | null }> | null;
}>;

/** The plan's current week: practised days, planned days and the next session. Null while the plan is not active. */
export function buildTodayWeek(input: Readonly<{
  plan: Pick<HomePlanReady, "today" | "day" | "practicedDates"> & Readonly<{ plan: Pick<HomePlanReady["plan"], "status" | "slots"> }>;
  locale: AppLocale;
}>): TodayWeek | null {
  const { today, day, practicedDates } = input.plan;
  const { slots, status } = input.plan.plan;
  if (status !== "accepted" || slots.length === 0) return null;
  const short = new Intl.DateTimeFormat(input.locale, { weekday: "short", timeZone: "UTC" });
  const long = new Intl.DateTimeFormat(input.locale, { weekday: "long", timeZone: "UTC" });
  const slotOn = (date: string) => slots.find((slot) => slot.day === GOAL_DAYS_FROM_SUNDAY[utcDate(date).getUTCDay()]) ?? null;
  const practiced = (date: string) => practicedDates.includes(date) || (date === today && day.status === "completed");
  const sinceWeekStart = (utcDate(today).getUTCDay() - goalCalendarWeekStartsOn(input.locale) + 7) % 7;
  const days = Array.from({ length: 7 }, (_, index): TodayWeekDay => {
    const date = addDays(today, index - sinceWeekStart);
    return Object.freeze({
      date,
      label: short.format(utcDate(date)),
      accessibleLabel: long.format(utcDate(date)),
      state: practiced(date) ? "practiced" : date >= today && slotOn(date) !== null && !(date === today && day.status !== "scheduled") ? "planned" : "none",
      isToday: date === today,
    });
  });
  const offset = Array.from({ length: 8 }, (_, index) => index).find((index) =>
    slotOn(addDays(today, index)) !== null && (index > 0 || (day.status === "scheduled" && !practiced(today))));
  const nextDate = offset === undefined ? null : addDays(today, offset);
  return Object.freeze({
    days: Object.freeze(days),
    next: nextDate === null ? null : Object.freeze({
      isToday: nextDate === today,
      label: short.format(utcDate(nextDate)),
      time: nextDate === today && day.slotTimePassed ? null : slotOn(nextDate)!.localTime,
    }),
  });
}

/** Chapters of the track's completion rule as rows, titled and ordered like the topic map. */
export function trackChapterRows(input: Readonly<{
  trackId: HomePlanReady["trackId"];
  completion: HomePlanReady["completion"];
  chapterAccess: HomePlanReady["chapterAccess"];
  t: Translate;
  tCommon: Translate;
}>): PlanChapterRow[] {
  if (input.completion.kind === "unknown") return [];
  const roadmap = getTrackRoadmapCatalog(input.trackId);
  return planChapterRows({
    chapters: input.completion.chapters,
    chapterAccess: input.chapterAccess,
    pathOrder: roadmap.map((node) => node.id),
    titleOf: (nodeId) => {
      const title = roadmap.find((node) => node.id === nodeId)?.title;
      return title === undefined ? undefined : input.tCommon(title);
    },
    t: input.t,
    tCommon: input.tCommon,
  });
}

/** The chapter to show on Today: the one today's session covers, else the first unfinished one on the path. */
export function currentChapterRow(rows: readonly PlanChapterRow[], sessionTopicId: string | undefined): PlanChapterRow | null {
  const ofSession = rows.find((row) => row.nodeId === sessionTopicId && !row.complete);
  return ofSession ?? collapsedChapterRows(rows).find((row) => !row.complete) ?? null;
}

export function dueReviewModeId(track: Pick<TrackDisplay, "familyId">) {
  if (track.familyId === "coding_interview") return "coding-interview-weak-area-review" as const;
  if (track.familyId === "design_interview") return "design-interview-weak-area-review" as const;
  return "certification-weak-area-review" as const;
}

/** Due reviews get their own row only next to a plan card that proposes something else. */
export function separateDueReviewCount(homePlan: HomePlanSnapshot | null, planCardShown: boolean): number {
  if (!planCardShown || homePlan?.kind !== "ready" || homePlan.session.reviewSource === "due_queue") return 0;
  return homePlan.dueReviewCount;
}

/** "Question 3 of 10"; an Approach Challenge counts problems, two steps each. */
export function pausedSessionPosition(session: Pick<TrainingSession, "modeId" | "currentItemIndex" | "actualLength">): Readonly<{ unit: "problem" | "question"; current: number; total: number }> {
  const steps = session.modeId === "coding-interview-approach-challenge" ? 2 : 1;
  const total = Math.max(1, Math.ceil(session.actualLength / steps));
  return Object.freeze({
    unit: steps === 2 ? "problem" : "question",
    current: Math.min(total, Math.floor(session.currentItemIndex / steps) + 1),
    total,
  });
}

function utcDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function addDays(date: string, days: number): string {
  const value = utcDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
