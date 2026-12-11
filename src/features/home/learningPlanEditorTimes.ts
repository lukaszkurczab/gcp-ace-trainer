import type { GoalDay } from "../../domain";

type EditorSlot = Readonly<{ day: GoalDay; localTime: string }>;
export type EditorDraftTimes = Readonly<Partial<Record<GoalDay, string>>>;

/** Default for a schedule without slots; matches the editor coordinator's default slot time. */
export const DEFAULT_SCHEDULE_TIME = "18:00";

/**
 * O14 W2: Android's number pad has no ':' key, so a typed time may come as digits only.
 * "930", "0930", "9:30", "9.30" and "9,30" all mean 09:30. Returns HH:MM when the text is a
 * valid time of day, otherwise the trimmed text unchanged (the editor then reports the format).
 */
export function normalizeTypedTime(value: string): string {
  const trimmed = value.trim();
  const match = /^(\d{1,2})[:.,]?(\d{2})$/u.exec(trimmed);
  if (!match) return trimmed;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return trimmed;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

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
    const typed = input.separateTimes ? input.draftTimes[slot.day] : input.sharedDraft ?? undefined;
    const next = typed === undefined ? undefined : normalizeTypedTime(typed);
    if (next !== undefined && next !== slot.localTime) pending[slot.day] = next;
  }
  return pending;
}
