import type { GoalDay } from "../../domain";

/** Goal form fields that can be invalid, in the order they appear on screen (UI-07). The target date is optional and chosen from a calendar, so it has no field error. */
export const GOAL_FORM_FIELDS = Object.freeze(["minutes", "days"] as const);
export type GoalFormField = (typeof GOAL_FORM_FIELDS)[number];
/** Source-language message key per invalid field; the screen translates it in the `common` namespace. */
export type GoalFormFieldErrors = Readonly<Partial<Record<GoalFormField, string>>>;

export const GOAL_FORM_FIELD_MESSAGES: Readonly<Record<GoalFormField, string>> = Object.freeze({
  minutes: "Choose how much time you can spend on this track each study day.",
  days: "Choose at least one practice day.",
});

export const MINUTE_PRESETS: readonly number[] = [15, 30, 45, 60, 90];
export const MIN_MINUTES_PER_STUDY_DAY = 1;
export const MAX_MINUTES_PER_STUDY_DAY = 1440;

export function isValidMinutesPerStudyDay(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= MIN_MINUTES_PER_STUDY_DAY && value <= MAX_MINUTES_PER_STUDY_DAY;
}

/** Custom minutes typed into the field: whole minutes in range, otherwise no value. */
export function parseCustomMinutes(text: string): number | null {
  if (!/^\d{1,4}$/u.test(text)) return null;
  const value = Number(text);
  return isValidMinutesPerStudyDay(value) ? value : null;
}

export function validateGoalForm(input: Readonly<{ minutesPerStudyDay: number | null; preferredDays: readonly GoalDay[] }>): GoalFormFieldErrors {
  const errors: Partial<Record<GoalFormField, string>> = {};
  if (!isValidMinutesPerStudyDay(input.minutesPerStudyDay)) errors.minutes = GOAL_FORM_FIELD_MESSAGES.minutes;
  if (input.preferredDays.length === 0) errors.days = GOAL_FORM_FIELD_MESSAGES.days;
  return Object.freeze(errors);
}

/** First invalid field in screen order: the form scrolls to it after a failed submit. */
export function firstInvalidGoalFormField(errors: GoalFormFieldErrors): GoalFormField | null {
  return GOAL_FORM_FIELDS.find((field) => errors[field] !== undefined) ?? null;
}

/** Errors after the user edits one field: that field's error clears, the others stay until the next submit. */
export function clearGoalFormFieldError(errors: GoalFormFieldErrors, field: GoalFormField): GoalFormFieldErrors {
  if (errors[field] === undefined) return errors;
  const { [field]: _cleared, ...rest } = errors;
  return Object.freeze(rest);
}
