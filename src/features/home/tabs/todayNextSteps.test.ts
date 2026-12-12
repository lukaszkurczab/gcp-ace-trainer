import assert from "node:assert/strict";
import test from "node:test";

import { recentPracticeDates, type HomePlanReady } from "../../../application/homePlanSnapshotReader";
import type { TrainingSession } from "../../../domain";
import type { PlanChapterRow } from "../planGuidanceCopy";
import { buildTodayWeek, currentChapterRow, dueReviewModeId, pausedSessionPosition, separateDueReviewCount } from "./todayNextSteps";

type WeekPlan = Parameters<typeof buildTodayWeek>[0]["plan"];

/** Saturday 12.12.2026 with study days Monday, Wednesday and Saturday. */
function weekPlan(overrides: Partial<{ today: string; status: string; dayStatus: string; slotTimePassed: boolean; practicedDates: string[]; days: string[] }> = {}): WeekPlan {
  const days = overrides.days ?? ["mon", "wed", "sat"];
  return {
    today: overrides.today ?? "2026-12-12",
    day: { status: overrides.dayStatus ?? "scheduled", slotTimePassed: overrides.slotTimePassed ?? false },
    practicedDates: overrides.practicedDates ?? [],
    plan: { status: overrides.status ?? "accepted", slots: days.map((day) => ({ slotId: day, day, localTime: "18:00", sessionLength: 10 })) },
  } as unknown as WeekPlan;
}

test("Today's week marks practised and planned days and never calls a past day missed", () => {
  const week = buildTodayWeek({ plan: weekPlan({ practicedDates: ["2026-12-07"] }), locale: "pl" })!;
  assert.deepEqual(week.days.map((day) => day.date), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  // Wednesday the 9th was planned and not practised: it stays neutral.
  assert.deepEqual(week.days.map((day) => day.state), ["practiced", "none", "none", "none", "none", "planned", "none"]);
  assert.deepEqual(week.days.filter((day) => day.isToday).map((day) => day.date), ["2026-12-12"]);
  assert.deepEqual(week.next, { isToday: true, label: week.days[5]!.label, time: "18:00" });
});

test("The week starts on Sunday in English and on Monday elsewhere", () => {
  assert.equal(buildTodayWeek({ plan: weekPlan(), locale: "en" })!.days[0]!.date, "2026-12-06");
  assert.equal(buildTodayWeek({ plan: weekPlan({ today: "2026-12-13", dayStatus: "rest" }), locale: "de" })!.days[0]!.date, "2026-12-07");
  assert.equal(buildTodayWeek({ plan: weekPlan({ today: "2026-12-13", dayStatus: "rest" }), locale: "en" })!.days[0]!.date, "2026-12-13");
});

test("The next session moves to the next study day once today is done, skipped or a rest day", () => {
  for (const dayStatus of ["completed", "skipped"]) {
    const week = buildTodayWeek({ plan: weekPlan({ dayStatus }), locale: "pl" })!;
    assert.equal(week.next?.isToday, false, dayStatus);
    assert.equal(week.next?.label, week.days[0]!.label, "Monday");
    assert.equal(week.days[5]!.state, dayStatus === "completed" ? "practiced" : "none");
  }
  // A weekly plan whose only study day is today finds the same weekday next week.
  const weekly = buildTodayWeek({ plan: weekPlan({ dayStatus: "completed", days: ["sat"] }), locale: "pl" })!;
  assert.deepEqual(weekly.next, { isToday: false, label: weekly.days[5]!.label, time: "18:00" });
});

test("A passed slot time is not shown as today's time", () => {
  assert.equal(buildTodayWeek({ plan: weekPlan({ slotTimePassed: true }), locale: "pl" })!.next?.time, null);
});

test("A paused or finished plan shows no week", () => {
  for (const status of ["paused", "completed"]) assert.equal(buildTodayWeek({ plan: weekPlan({ status }), locale: "pl" }), null);
});

test("Practised dates use the plan timezone, this track and finished sessions of the last seven days only", () => {
  const session = (completedAt: string, overrides: Record<string, unknown> = {}) => ({ trackId: "dsa", status: "completed", completedAt, ...overrides }) as unknown as TrainingSession;
  assert.deepEqual(recentPracticeDates([
    session("2026-12-11T23:30:00.000Z"), // already the 12th in Warsaw
    session("2026-12-06T10:00:00.000Z"),
    session("2026-12-06T18:00:00.000Z"),
    session("2026-12-05T10:00:00.000Z"),
    session("2026-12-08T10:00:00.000Z", { trackId: "other" }),
    session("2026-12-09T10:00:00.000Z", { status: "abandoned" }),
  ], "dsa", "Europe/Warsaw", "2026-12-12"), ["2026-12-06", "2026-12-12"]);
});

test("Today shows the chapter of today's session, else the first unfinished one already started", () => {
  const row = (nodeId: string, overrides: Partial<PlanChapterRow> = {}) => ({ nodeId, complete: false, answered: 0, ...overrides }) as PlanChapterRow;
  const rows = [row("a", { complete: true }), row("b"), row("c", { answered: 4 }), row("d")];
  assert.equal(currentChapterRow(rows, "d")?.nodeId, "d");
  assert.equal(currentChapterRow(rows, "a")?.nodeId, "b", "a finished session chapter falls back to the path");
  assert.equal(currentChapterRow(rows.map((entry) => ({ ...entry, complete: true })), "d"), null);
  const long = Array.from({ length: 8 }, (_, index) => row(`n${index}`, { complete: index < 2, answered: index === 5 ? 3 : 0 }));
  assert.equal(currentChapterRow(long, undefined)?.nodeId, "n5");
});

test("Due reviews get a separate row only next to a plan card that proposes something else", () => {
  const plan = (session: object) => ({ kind: "ready", dueReviewCount: 58, session }) as unknown as HomePlanReady;
  assert.equal(separateDueReviewCount(plan({}), true), 58);
  assert.equal(separateDueReviewCount(plan({ reviewSource: "due_queue" }), true), 0);
  assert.equal(separateDueReviewCount(plan({}), false), 0);
  assert.equal(separateDueReviewCount(null, true), 0);
  assert.equal(dueReviewModeId({ familyId: "coding_interview" }), "coding-interview-weak-area-review");
  assert.equal(dueReviewModeId({ familyId: "certification" }), "certification-weak-area-review");
  assert.equal(dueReviewModeId({ familyId: "design_interview" }), "design-interview-weak-area-review");
});

test("A paused Approach Challenge counts problems, other sessions count questions", () => {
  assert.deepEqual(pausedSessionPosition({ modeId: "coding-interview-approach-challenge", currentItemIndex: 1, actualLength: 10 }), { unit: "problem", current: 1, total: 5 });
  assert.deepEqual(pausedSessionPosition({ modeId: "coding-interview-approach-challenge", currentItemIndex: 2, actualLength: 10 }), { unit: "problem", current: 2, total: 5 });
  assert.deepEqual(pausedSessionPosition({ modeId: "certification-exam-simulation", currentItemIndex: 11, actualLength: 50 }), { unit: "question", current: 12, total: 50 });
});
