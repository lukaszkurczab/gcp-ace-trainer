import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  clearGoalFormFieldError,
  firstInvalidGoalFormField,
  GOAL_FORM_FIELD_MESSAGES,
  isValidMinutesPerStudyDay,
  parseCustomMinutes,
  validateGoalForm,
} from "./goalFormValidation";

const screen = readFileSync("src/features/home/GoalCadenceScreen.tsx", "utf8");
const locales = ["en", "pl", "de", "fr", "es", "it", "et"].map((locale) =>
  JSON.parse(readFileSync(`src/locales/${locale}/common.json`, "utf8")) as Record<string, string>,
);

test("a complete goal form has no field errors", () => {
  assert.deepEqual(validateGoalForm({ minutesPerStudyDay: 30, preferredDays: ["mon", "wed"] }), {});
  assert.equal(firstInvalidGoalFormField({}), null);
});

test("missing minutes and missing days are reported per field", () => {
  assert.deepEqual(validateGoalForm({ minutesPerStudyDay: null, preferredDays: ["mon"] }), { minutes: GOAL_FORM_FIELD_MESSAGES.minutes });
  assert.deepEqual(validateGoalForm({ minutesPerStudyDay: 45, preferredDays: [] }), { days: GOAL_FORM_FIELD_MESSAGES.days });
  assert.deepEqual(validateGoalForm({ minutesPerStudyDay: null, preferredDays: [] }), { minutes: GOAL_FORM_FIELD_MESSAGES.minutes, days: GOAL_FORM_FIELD_MESSAGES.days });
});

test("minutes outside 1–1440 or not whole are invalid", () => {
  for (const value of [0, -5, 1441, 2.5, Number.NaN, null, undefined]) assert.equal(isValidMinutesPerStudyDay(value), false, String(value));
  for (const value of [1, 30, 1440]) assert.equal(isValidMinutesPerStudyDay(value), true, String(value));
  assert.deepEqual(validateGoalForm({ minutesPerStudyDay: 0, preferredDays: ["sun"] }), { minutes: GOAL_FORM_FIELD_MESSAGES.minutes });
});

test("custom minutes accept only whole minutes in range", () => {
  assert.equal(parseCustomMinutes("120"), 120);
  assert.equal(parseCustomMinutes("1440"), 1440);
  for (const text of ["", "0", "1441", "12a", " 5", "-3", "1.5", "99999"]) assert.equal(parseCustomMinutes(text), null, text);
});

test("the first invalid field follows the on-screen order: minutes before days", () => {
  assert.equal(firstInvalidGoalFormField({ days: "x", minutes: "y" }), "minutes");
  assert.equal(firstInvalidGoalFormField({ days: "x" }), "days");
});

test("editing a field clears only its own error", () => {
  const errors = validateGoalForm({ minutesPerStudyDay: null, preferredDays: [] });
  assert.deepEqual(clearGoalFormFieldError(errors, "days"), { minutes: GOAL_FORM_FIELD_MESSAGES.minutes });
  assert.deepEqual(clearGoalFormFieldError(errors, "minutes"), { days: GOAL_FORM_FIELD_MESSAGES.days });
  const empty = {};
  assert.equal(clearGoalFormFieldError(empty, "days"), empty);
});

test("field messages are translated in every locale", () => {
  for (const message of Object.values(GOAL_FORM_FIELD_MESSAGES)) {
    for (const [index, locale] of locales.entries()) assert.ok(locale[message]?.trim(), `locale index ${index} misses ${message}`);
  }
});

test("UI-07: the goal form shows field errors under their fields and keeps the bottom message for operation failures", () => {
  const save = screen.slice(screen.indexOf("async function save()"), screen.indexOf("async function createAndOpenPlan"));
  assert.match(save, /validateGoalForm\(\{ minutesPerStudyDay, preferredDays: nextGoal\.preferredDays \}\)/);
  assert.match(save, /showFieldErrors\(errors\)/);
  assert.doesNotMatch(save, /setSaveError\(t\("Choose/, "field validation never goes to the shared bottom error");
  assert.doesNotMatch(screen, /setSaveError\(t\("Choose how much time|setSaveError\(t\("Choose at least one/);
  const form = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.match(form, /<FieldError[^>]*message=\{fieldErrors\.minutes \? t\(fieldErrors\.minutes\) : undefined\}[^>]*testID=\{runtimeSelectors\.goal\.fieldError\("minutes"\)\}/);
  assert.match(form, /<FieldError[^>]*message=\{fieldErrors\.days \? t\(fieldErrors\.days\) : undefined\}[^>]*testID=\{runtimeSelectors\.goal\.fieldError\("days"\)\}/);
  assert.ok(form.indexOf('fieldError("minutes")') < form.indexOf("Target date"), "minutes error sits under the minutes field");
  assert.ok(form.indexOf('fieldError("days")') > form.indexOf("Preferred days"), "days error sits under the day picker");
  assert.match(form, /accessibilityHint=\{fieldErrors\.minutes\}/);
  assert.match(form, /fieldErrors\.minutes \? styles\.fieldInvalid : null/);
  assert.match(screen, /fieldInvalid: \{ borderColor: palette\.danger \}/);
  assert.match(screen, /function FieldError\([\s\S]*?accessibilityLabel=\{`\$\{label\}\. \$\{message\}`\}[\s\S]*?accessibilityLiveRegion="polite"[\s\S]*?accessibilityRole="alert"/);
  assert.match(screen, /scrollFocus=\{errorFocus \?/);
  assert.match(screen, /\{saveError \? <Text accessibilityRole="alert"/, "operation failures keep the bottom message");
});

test("UI-07: Clear date lines up with the target date button", () => {
  assert.match(screen, /testID="goal-target-date-clear" variant="ghost"[^>]*style=\{styles\.clearDateButton\}|style=\{styles\.clearDateButton\}[^>]*testID="goal-target-date-clear"/);
  assert.match(screen, /clearDateButton: \{[^}]*paddingHorizontal: 0/);
});
