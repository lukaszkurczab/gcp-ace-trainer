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
}> = {}): Input {
  return {
    outcome: {
      goal: { targetDate: overrides.targetDate ?? "2026-12-24" },
      minutesPerStudyDay: 30,
      nextSession: { kind: overrides.nextKind ?? "practice", modeId: "practice", requestedLength: 10 },
      executionPolicy: { practice: { requestedLength: 12 } },
      completionState: { kind: "in_progress", chapters: overrides.coverage ? [{ coverage: [{}] }] : [] },
      targetAssessment: overrides.target ?? { kind: "minimum_volume_fits", occurrences: 6, actualLength: 10, remainingAttempts: 40 },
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
  const review = buildProposalReview(proposal({ target: { kind: "minimum_volume_exceeds_capacity", occurrences: 4, actualLength: 10, remainingAttempts: 55 } }));
  assert.deepEqual(review.fit, { kind: "does_not_fit", reason: "missing_sessions", targetDate: "2026-12-24", missingSessions: 2 });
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
