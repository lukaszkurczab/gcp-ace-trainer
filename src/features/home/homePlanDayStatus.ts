import type { HomePlanDay } from "../../application/homePlanSnapshotReader";

type DayStatusTranslate = (key: string, options?: Record<string, unknown>) => string;

/** Today status line; after the slot time a scheduled day says the time passed but the session is still possible (D-T2 variant B). */
export function homePlanDayStatusCopy(day: Pick<HomePlanDay, "status" | "slot" | "slotTimePassed">, t: DayStatusTranslate): string {
  if (day.status === "scheduled" && day.slotTimePassed && day.slot !== null) return t("homePlan.day.scheduledPassed", { time: day.slot.localTime });
  return t(`homePlan.day.${day.status}`);
}
