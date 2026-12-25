import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { assessProposalTarget } from "../../domain/learning/learningPlanProposalGenerator";
import { buildFitAdvice } from "./learningPlanFitAdvice";

type Input = Parameters<typeof buildFitAdvice>[0];

// Wednesday 2026-12-09; interview goal, so the last study day is the one before the target date.
const TODAY = "2026-12-09";
const OPTIONS = [
  { sessionLength: 10, minMinutes: 10, typicalMinutes: 20, maxMinutes: 28 },
  { sessionLength: 20, minMinutes: 20, typicalMinutes: 40, maxMinutes: 56 },
  { sessionLength: 40, minMinutes: 40, typicalMinutes: 80, maxMinutes: 112 },
];

function proposal(input: Readonly<{ attempts: number; targetDate?: string; days?: readonly string[]; calendarKind?: string; paceLengths?: readonly number[]; workMinMinutes?: number; options?: typeof OPTIONS; minutes?: number; nextKind?: string }>): Input {
  const goal = { goalType: "prepare_for_an_interview", preferredDays: input.days ?? ["mon", "wed", "sat"], status: "active", targetDate: input.targetDate ?? "2026-12-24", trackId: "backend-system-design", weeklySessionTarget: 3 };
  const minutes = input.minutes ?? 30;
  const facts = {
    completionState: { kind: "in_progress", minimumAdditionalAttemptCount: input.attempts, chapters: [] },
    sessionCapacity: { kind: "exact", actualLength: 10 },
    paceLengths: input.paceLengths ?? [10, 20],
  };
  const targetAssessment = assessProposalTarget(facts as never, goal as never, TODAY);
  const occurrences = "occurrences" in targetAssessment ? targetAssessment.occurrences : 0;
  return {
    outcome: { ...facts, goal, minutesPerStudyDay: minutes, nextSession: { kind: input.nextKind ?? "practice", modeId: "practice", requestedLength: 10 }, targetAssessment },
    nextSessionCalendar: { kind: "available", calendar: { kind: input.calendarKind ?? "scheduled", localToday: TODAY } },
    fullGoalTimeCapacity: { kind: "range_within_available_time", availableMinutes: occurrences * minutes, workMinMinutes: input.workMinMinutes ?? null },
    practiceSessionOptions: input.options ?? OPTIONS,
  } as unknown as Input;
}

test("missing sessions: the reason counts sessions and each suggestion is enough on its own", () => {
  // Study days before 24 Dec: 9, 12, 14, 16, 19, 21, 23 -> 7 days x 20 questions = 140 of the 170 needed.
  assert.deepEqual(buildFitAdvice(proposal({ attempts: 170 })), {
    reason: { kind: "sessions", needed: 9, available: 7 },
    suggestions: [
      { field: "date", targetDate: "2026-12-29" }, // adds Sat 26 and Mon 28
      { field: "days", addDays: ["tue"] },
      { field: "minutes", minutes: 45 }, // 45 min a day allows the 40-question pace
    ],
  });
});

test("missing sessions: a change that cannot help is left out", () => {
  // 15 days until the target even with all 7 weekdays: 15 x 20 = 300; more minutes reach 7 x 40 = 280.
  const advice = buildFitAdvice(proposal({ attempts: 1000 }));
  assert.deepEqual(advice?.suggestions.map(({ field }) => field), ["date"]);
});

test("not enough time: the reason and the suggestions use minutes", () => {
  // 7 study days x 30 min = 210 of the 240 minutes needed; the number of sessions is enough.
  assert.deepEqual(buildFitAdvice(proposal({ attempts: 60, workMinMinutes: 240 })), {
    reason: { kind: "time", needed: 240, available: 210 },
    suggestions: [
      { field: "date", targetDate: "2026-12-27" },
      { field: "days", addDays: ["tue"] },
      { field: "minutes", minutes: 45 },
    ],
  });
});

test("a next session longer than the study day is fixed only by more minutes", () => {
  assert.deepEqual(buildFitAdvice(proposal({ attempts: 60, calendarKind: "shortfall", minutes: 15, paceLengths: [10] })), {
    reason: { kind: "next_session", needed: 28, available: 15 },
    suggestions: [{ field: "minutes", minutes: 30 }],
  });
});

test("a started session longer than the study day may take several days, so a later date still helps", () => {
  // One study day (Thu 10 Dec) x 30 min; the started session needs 63 min, so three study days: 10, 12 and 14 Dec.
  const options = [{ sessionLength: 10, minMinutes: 40, typicalMinutes: 63, maxMinutes: 90 }];
  const started = { attempts: 10, calendarKind: "shortfall", targetDate: "2026-12-11", days: ["mon", "thu", "sat"], options, paceLengths: [10] };
  assert.deepEqual(buildFitAdvice(proposal({ ...started, nextKind: "continue_existing" })), {
    reason: { kind: "time", needed: 63, available: 30 },
    suggestions: [{ field: "date", targetDate: "2026-12-15" }, { field: "minutes", minutes: 90 }],
  });
});

test("past target: only a new date is suggested, counted from today", () => {
  assert.deepEqual(buildFitAdvice(proposal({ attempts: 60, targetDate: "2026-12-01", calendarKind: "past_target" })), {
    reason: { kind: "past_target" },
    suggestions: [{ field: "date", targetDate: "2026-12-15" }],
  });
});

test("no numbers when the rules cannot explain the misfit", () => {
  assert.equal(buildFitAdvice(proposal({ attempts: 60 })), null);
  assert.equal(buildFitAdvice({ ...proposal({ attempts: 170 }), nextSessionCalendar: { kind: "unavailable", reason: "no_legal_session_estimate" } }), null);
});

test("the plan review leads each suggestion to its field of the goal form and keeps Accept anyway", () => {
  const review = readFileSync(new URL("./LearningPlanProposalScreen.tsx", import.meta.url), "utf8");
  const goal = readFileSync(new URL("./GoalCadenceScreen.tsx", import.meta.url), "utf8");
  assert.match(review, /popTo\(ROUTES\.GOAL_CADENCE, params, \{ merge: true \}\)/u);
  assert.match(review, /edit: true, \.\.\.params \}\)/u);
  assert.match(review, /onPress=\{\(\) => onOpenField\(suggestion\)\}/u);
  assert.match(review, /suggestion\.field === "date" \? \{ field: suggestion\.field, suggestedDate: suggestion\.targetDate \}/u, "the date sheet opens on the suggested day");
  assert.match(review, /review\.action\.acceptAnyway/u);
  assert.match(goal, /const requestedField = route\.params\?\.field;/u);
  assert.match(goal, /navigation\.setParams\(\{ field: undefined, suggestedDate: undefined \}\)/u);
  assert.match(goal, /targetDatePickerValue\(openDatePickerOnMount && suggestedDate \? suggestedDate : dateInput, new Date\(\)\)/u);
});
