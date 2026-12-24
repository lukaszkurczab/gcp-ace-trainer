import type { GoalOverviewEntry } from "../../application/goalsOverview";
import { GOAL_DAY_IDS } from "../../domain";
import type { AppLocale } from "../../preferences";
import { scheduleDaysOf } from "./learningPlanScheduleDays";

/** "Jan 30 · Mon Wed Fri"; the year appears only when the target is not in the current one. */
export function goalOverviewDetail(entry: GoalOverviewEntry, input: Readonly<{ locale: AppLocale; now: string; t: (key: string) => string }>): string {
  const weekday = new Intl.DateTimeFormat(input.locale, { weekday: "short", timeZone: "UTC" });
  // 5 January 2026 is a Monday, the first of GOAL_DAY_IDS.
  const days = scheduleDaysOf(entry.days.map((day) => ({ day }))).map((day) => weekday.format(new Date(Date.UTC(2026, 0, 5 + GOAL_DAY_IDS.indexOf(day)))));
  const date = entry.targetDate === null ? null : new Intl.DateTimeFormat(input.locale, {
    day: "numeric",
    month: "short",
    year: entry.targetDate.slice(0, 4) === input.now.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${entry.targetDate}T00:00:00Z`));
  return [date, days.join(" ") || null, entry.state === "active" ? null : input.t(`goals.state.${entry.state}`)].filter((part) => part !== null).join(" · ");
}
