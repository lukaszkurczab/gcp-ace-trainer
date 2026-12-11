import type { GoalDay } from "../../domain";

type EditorSlot = Readonly<{ day: GoalDay; localTime: string }>;
export type EditorDraftTimes = Readonly<Partial<Record<GoalDay, string>>>;

/** Default for a schedule without slots; matches the editor coordinator's default slot time. */
export const DEFAULT_SCHEDULE_TIME = "18:00";

/** UI-09: the editor opens in per-day mode only when the saved schedule already uses different times. */
export function scheduleUsesSeparateTimes(slots: readonly EditorSlot[]): boolean {
  return new Set(slots.map((slot) => slot.localTime)).size > 1;
}

/** The one time shown in shared mode: the first slot's (typed or saved) time. */
export function sharedScheduleTime(slots: readonly EditorSlot[], draftTimes: EditorDraftTimes = {}): string {
  const first = slots[0];
  if (!first) return DEFAULT_SCHEDULE_TIME;
  return draftTimes[first.day] ?? first.localTime;
}

/**
 * Times still to apply before a commit: in per-day mode each typed time that differs from its slot,
 * in shared mode the typed shared time for every slot that does not have it yet.
 */
export function pendingScheduleTimes(input: Readonly<{ separateTimes: boolean; slots: readonly EditorSlot[]; draftTimes: EditorDraftTimes; sharedDraft: string | null }>): Partial<Record<GoalDay, string>> {
  const pending: Partial<Record<GoalDay, string>> = {};
  for (const slot of input.slots) {
    const next = input.separateTimes ? input.draftTimes[slot.day] : input.sharedDraft ?? undefined;
    if (next !== undefined && next !== slot.localTime) pending[slot.day] = next;
  }
  return pending;
}
