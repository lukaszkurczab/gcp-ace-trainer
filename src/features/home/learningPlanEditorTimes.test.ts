import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_SCHEDULE_TIME, pendingScheduleTimes, scheduleUsesSeparateTimes, sharedScheduleTime } from "./learningPlanEditorTimes";

const same = [{ day: "mon", localTime: "18:00" }, { day: "wed", localTime: "18:00" }] as const;
const mixed = [{ day: "mon", localTime: "18:00" }, { day: "sat", localTime: "10:00" }] as const;

test("per-day mode is the default only for schedules that already differ by day", () => {
  assert.equal(scheduleUsesSeparateTimes(same), false);
  assert.equal(scheduleUsesSeparateTimes(mixed), true);
  assert.equal(scheduleUsesSeparateTimes([]), false);
  assert.equal(scheduleUsesSeparateTimes([{ day: "fri", localTime: "07:30" }]), false);
});

test("the shared time is the first slot's typed or saved time", () => {
  assert.equal(sharedScheduleTime(mixed), "18:00");
  assert.equal(sharedScheduleTime(mixed, { mon: "06:15" }), "06:15");
  assert.equal(sharedScheduleTime(mixed, { sat: "06:15" }), "18:00");
  assert.equal(sharedScheduleTime([]), DEFAULT_SCHEDULE_TIME);
});

test("shared mode applies the typed time to every slot that differs", () => {
  assert.deepEqual(pendingScheduleTimes({ separateTimes: false, slots: mixed, draftTimes: { sat: "09:00" }, sharedDraft: "10:00" }), { mon: "10:00" });
  assert.deepEqual(pendingScheduleTimes({ separateTimes: false, slots: mixed, draftTimes: {}, sharedDraft: null }), {});
});

test("per-day mode applies only typed times that differ from their slot", () => {
  assert.deepEqual(pendingScheduleTimes({ separateTimes: true, slots: mixed, draftTimes: { mon: "18:00", sat: "11:00" }, sharedDraft: "07:00" }), { sat: "11:00" });
});
