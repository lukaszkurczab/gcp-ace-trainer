import assert from "node:assert/strict";
import test from "node:test";

import { buildProposalReview, formatReviewDate } from "./learningPlanProposalReview";

type Input = Parameters<typeof buildProposalReview>[0];

function proposal(overrides: Readonly<{
  target?: Input["outcome"]["targetAssessment"];
  calendarKind?: string;
  unscheduledSessionCount?: number;
  capacity?: Input["fullGoalTimeCapacity"]["kind"];
  targetDate?: string;
  nextKind?: "diagnosis" | "practice" | "review";
  coverage?: boolean;
  practiceSessionOptions?: readonly Readonly<{ sessionLength: number; minMinutes: number; typicalMinutes: number; maxMinutes: number }>[];
}> = {}): Input {
  return {
    outcome: {
      goal: { targetDate: overrides.targetDate ?? "2026-12-24" },
      minutesPerStudyDay: 30,
      nextSession: { kind: overrides.nextKind ?? "practice", modeId: "practice", requestedLength: 10 },
      executionPolicy: { practice: { requestedLength: 12 } },
      completionState: { kind: "in_progress", chapters: overrides.coverage ? [{ coverage: [{}] }] : [] },
      targetAssessment: overrides.target ?? { kind: "minimum_volume_fits", occurrences: 6, actualLength: 10, remainingAttempts: 40, baseLength: 10 },
      slots: [{ day: "sat", localTime: "09:30" }, { day: "mon", localTime: "18:00" }, { day: "wed", localTime: "18:00" }],
    },
    nextSessionCalendar: {
      kind: "available",
      calendar: {
        kind: overrides.calendarKind ?? "scheduled",
        localToday: "2026-12-09",
        unscheduledSessionCount: overrides.unscheduledSessionCount ?? 0,
        availableDays: [
          { localDate: "2026-12-09", day: "wed", selectedSession: null },
          { localDate: "2026-12-12", day: "sat", selectedSession: { sessionLength: 10, minMinutes: 20, typicalMinutes: 25, maxMinutes: 160 } },
        ],
      },
    },
    fullGoalTimeCapacity: { kind: overrides.capacity ?? "range_within_available_time" },
    ...(overrides.practiceSessionOptions ? { practiceSessionOptions: overrides.practiceSessionOptions } : {}),
  } as unknown as Input;
}

test("review facts: schedule days in week order, target with days left, next session with its own time and one length", () => {
  const review = buildProposalReview(proposal());
  assert.deepEqual(review.days, ["mon", "wed", "sat"]);
  assert.equal(review.minutesPerStudyDay, 30);
  assert.equal(review.targetDate, "2026-12-24");
  assert.equal(review.daysToTarget, 15);
  assert.deepEqual(review.next, { localDate: "2026-12-12", localTime: "09:30", kind: "practice", questionCount: 10, typicalMinutes: 25 });
  assert.deepEqual(review.fit, { kind: "fits", targetDate: "2026-12-24", sessions: 6 });
});

test("a plan whose minimum volume exceeds the sessions before the target does not fit and says how many sessions are missing", () => {
  const review = buildProposalReview(proposal({ target: { kind: "minimum_volume_exceeds_capacity", occurrences: 4, actualLength: 10, remainingAttempts: 55, baseLength: 10 } }));
  assert.deepEqual(review.fit, { kind: "does_not_fit", reason: "missing_sessions", targetDate: "2026-12-24", missingSessions: 2 });
});

test("tight target: a plan that fits only at a faster pace says the questions per study day and their time", () => {
  const options = [{ sessionLength: 10, minMinutes: 15, typicalMinutes: 20, maxMinutes: 30 }, { sessionLength: 20, minMinutes: 30, typicalMinutes: 40, maxMinutes: 60 }];
  const review = buildProposalReview(proposal({
    target: { kind: "minimum_volume_fits", occurrences: 6, actualLength: 20, remainingAttempts: 110, baseLength: 10 },
    // The faster pace replaces the minutes-a-day budget check; its own time is shown instead.
    capacity: "minimum_exceeds_available_time",
    practiceSessionOptions: options,
  }));
  assert.deepEqual(review.fit, { kind: "accelerated", targetDate: "2026-12-24", sessions: 6, questionsPerStudyDay: 20, baseQuestions: 10, typicalMinutes: 40, minutesPerStudyDay: 30 });
  // The next practice session runs at that pace too.
  assert.deepEqual(review.next, { localDate: "2026-12-12", localTime: "09:30", kind: "practice", questionCount: 20, typicalMinutes: 40 });
});

test("tight target: a session longer than the set minutes does not turn an accelerated plan into a calendar shortfall", () => {
  const options = [{ sessionLength: 20, minMinutes: 100, typicalMinutes: 118, maxMinutes: 140 }];
  const target = { kind: "minimum_volume_fits" as const, occurrences: 6, actualLength: 20, remainingAttempts: 110, baseLength: 10 };
  // 60 min a day allows 120: the 118-minute session cannot fit the plain 60-minute day, which the calendar reports.
  const review = buildProposalReview(proposal({ target, calendarKind: "shortfall", unscheduledSessionCount: 1, practiceSessionOptions: options }));
  assert.equal(review.fit.kind, "accelerated");
  // Without acceleration the same calendar shortfall still does not fit.
  const plain = buildProposalReview(proposal({ calendarKind: "shortfall", unscheduledSessionCount: 1 }));
  assert.deepEqual(plain.fit, { kind: "does_not_fit", reason: "missing_sessions", targetDate: "2026-12-24", missingSessions: 1 });
  // A target already in the past still wins over the faster pace.
  assert.equal(buildProposalReview(proposal({ target, calendarKind: "past_target", practiceSessionOptions: options })).fit.kind, "does_not_fit");
});

test("tight target: the pace time is scaled from the closest estimate, and unknown without one", () => {
  const accelerated = { kind: "minimum_volume_fits" as const, occurrences: 6, actualLength: 40, remainingAttempts: 200, baseLength: 10 };
  const scaled = buildProposalReview(proposal({ target: accelerated, practiceSessionOptions: [{ sessionLength: 10, minMinutes: 15, typicalMinutes: 20, maxMinutes: 30 }] }));
  assert.equal(scaled.fit.kind === "accelerated" ? scaled.fit.typicalMinutes : "wrong", 80);
  const unknown = buildProposalReview(proposal({ target: accelerated }));
  assert.equal(unknown.fit.kind === "accelerated" ? unknown.fit.typicalMinutes : "wrong", null);
  // A diagnosis next session keeps its own length; only practice runs at the pace.
  assert.equal(buildProposalReview(proposal({ target: accelerated, nextKind: "diagnosis" })).next.questionCount, 10);
});

test("tight target: even the fastest pace short of the target counts the missing sessions at that pace", () => {
  const review = buildProposalReview(proposal({ target: { kind: "minimum_volume_exceeds_capacity", occurrences: 4, actualLength: 40, remainingAttempts: 250, baseLength: 10 } }));
  assert.deepEqual(review.fit, { kind: "does_not_fit", reason: "missing_sessions", targetDate: "2026-12-24", missingSessions: 3 });
});

test("calendar shortfall, past target and exceeded study time are all the does-not-fit state", () => {
  assert.deepEqual(buildProposalReview(proposal({ calendarKind: "shortfall", unscheduledSessionCount: 3 })).fit, { kind: "does_not_fit", reason: "missing_sessions", targetDate: "2026-12-24", missingSessions: 3 });
  assert.deepEqual(buildProposalReview(proposal({ calendarKind: "shortfall" })).fit, { kind: "does_not_fit", reason: "not_enough_time", targetDate: "2026-12-24" });
  assert.deepEqual(buildProposalReview(proposal({ calendarKind: "past_target" })).fit, { kind: "does_not_fit", reason: "past_target", targetDate: "2026-12-24" });
  assert.deepEqual(buildProposalReview(proposal({ capacity: "minimum_exceeds_available_time" })).fit, { kind: "does_not_fit", reason: "not_enough_time", targetDate: "2026-12-24" });
});

test("open-ended goals have no target and no fit verdict; unknown completion stays uncertain", () => {
  const open = buildProposalReview(proposal({ target: { kind: "open_ended" } }));
  assert.equal(open.targetDate, null);
  assert.equal(open.daysToTarget, null);
  assert.deepEqual(open.fit, { kind: "open_ended" });
  assert.deepEqual(buildProposalReview(proposal({ target: { kind: "quality_outcome_unknown" } })).fit, { kind: "uncertain" });
});

test("while required topic access is pending the next line shows the practice ceiling without a time", () => {
  const review = buildProposalReview(proposal({ coverage: true }));
  assert.deepEqual(review.next, { localDate: "2026-12-12", localTime: "09:30", kind: "pending_topic", questionCount: 12, typicalMinutes: null });
});

test("dates are local, never ISO", () => {
  assert.equal(formatReviewDate("2026-12-24", "en"), "Dec 24, 2026");
  assert.equal(formatReviewDate("2026-12-24", "pl"), "24 gru 2026");
  assert.match(formatReviewDate("2026-12-14", "en", { weekday: true, year: false }), /Monday/);
  assert.doesNotMatch(formatReviewDate("2026-12-24", "de"), /2026-12-24/);
});
