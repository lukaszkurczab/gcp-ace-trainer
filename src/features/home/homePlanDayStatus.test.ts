import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { homePlanDayStatusCopy } from "./homePlanDayStatus";

const slot = { slotId: "s1", day: "wed", localTime: "18:00", sessionLength: 10 } as never;
const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}|${JSON.stringify(options)}` : key);

test("Today status after the slot time says the time passed but the session is still possible (D-T2 variant B)", () => {
  assert.equal(homePlanDayStatusCopy({ status: "scheduled", slot, slotTimePassed: true }, t), 'homePlan.day.scheduledPassed|{"time":"18:00"}');
  assert.equal(homePlanDayStatusCopy({ status: "scheduled", slot, slotTimePassed: false }, t), "homePlan.day.scheduled");
  assert.equal(homePlanDayStatusCopy({ status: "completed", slot, slotTimePassed: false }, t), "homePlan.day.completed");
  assert.equal(homePlanDayStatusCopy({ status: "rest", slot: null, slotTimePassed: false }, t), "homePlan.day.rest");
});

test("reader derives slotTimePassed from the plan timezone and consumers use the shared status copy", () => {
  const reader = readFileSync("src/application/homePlanSnapshotReader.ts", "utf8");
  assert.match(reader, /status === "scheduled" && slot !== null && localDateForInstant\(instant, plan\.timezone\) === today && localTimeForInstant\(instant, plan\.timezone\) >= slot\.localTime/);
  assert.match(readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8"), /homePlanDayStatusCopy\(readyHomePlan\.day, tPlan\)/);
  assert.match(readFileSync("src/features/home/tabs/ProgressTab.tsx", "utf8"), /homePlanDayStatusCopy\(model\.day, t\)/);
});

test("scheduledPassed copy exists in all seven locales with the {{time}} placeholder", () => {
  for (const locale of ["de", "en", "es", "et", "fr", "it", "pl"]) {
    const copy = JSON.parse(readFileSync(`src/locales/${locale}/learningPlan.json`, "utf8")) as Record<string, string>;
    assert.match(copy["homePlan.day.scheduledPassed"] ?? "", /\{\{time\}\}/, locale);
  }
});
