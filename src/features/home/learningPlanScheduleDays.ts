import { GOAL_DAY_IDS, type GoalDay } from "../../domain";

/** Distinct weekdays of the plan's schedule slots in week order (D-T1: the review shows schedule days, not the goal's `preferredDays`). */
export function scheduleDaysOf(slots: readonly { readonly day: GoalDay }[]): GoalDay[] {
  const present = new Set(slots.map((slot) => slot.day));
  return GOAL_DAY_IDS.filter((day) => present.has(day));
}
