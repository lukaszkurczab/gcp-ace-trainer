import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { buildHomeDay } from "../../application/homePlanSnapshotReader";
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
  // UI-10: Today's plan card copy (primary and secondary card) goes through one helper; Progress no longer repeats the day (D3).
  assert.match(readFileSync("src/features/home/planGuidanceCopy.ts", "utf8"), /homePlanDayStatusCopy\(plan\.day, t\)/);
  assert.match(readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8"), /homePlanCardCopy\(\{ plan: readyHomePlan, guidance: homePlanPresentation, reviewsShownSeparately: separateReviewCount > 0, t: tPlan, tCommon: t \}\)/);
});

test("scheduledPassed copy exists in all seven locales with the {{time}} placeholder", () => {
  for (const locale of ["de", "en", "es", "et", "fr", "it", "pl"]) {
    const copy = JSON.parse(readFileSync(`src/locales/${locale}/learningPlan.json`, "utf8")) as Record<string, string>;
    assert.match(copy["homePlan.day.scheduledPassed"] ?? "", /\{\{time\}\}/, locale);
  }
});

test("an abandoned session with answers labels the day as ended early; without answers the day keeps its plan", () => {
  const plan = { timezone: "UTC", slots: [{ slotId: "s1", day: "wed", localTime: "18:00", sessionLength: 10 }] } as never;
  const today = "2026-12-09"; // Wednesday
  const abandoned = [{ id: "a1", status: "abandoned", completedAt: "2026-12-09T10:00:00.000Z" }] as never;
  const withAnswers = buildHomeDay(plan, today, abandoned, "2026-12-09T12:00:00.000Z", [{ sessionId: "a1" }]);
  assert.equal(withAnswers.status, "skipped");
  assert.equal(withAnswers.endedEarly, true);
  assert.equal(homePlanDayStatusCopy(withAnswers, t), "homePlan.day.endedEarly");
  const withoutAnswers = buildHomeDay(plan, today, abandoned, "2026-12-09T12:00:00.000Z", [{ sessionId: "other" }]);
  assert.equal(withoutAnswers.status, "scheduled");
  assert.equal(withoutAnswers.endedEarly, undefined);
  assert.equal(withoutAnswers.terminalSessionId, null);
  assert.equal(homePlanDayStatusCopy(withoutAnswers, t), "homePlan.day.scheduled");
  const restDay = buildHomeDay({ timezone: "UTC", slots: [] } as never, today, abandoned, "2026-12-09T12:00:00.000Z", []);
  assert.equal(restDay.status, "rest");
});

test("endedEarly copy exists in all seven locales", () => {
  for (const locale of ["de", "en", "es", "et", "fr", "it", "pl"]) {
    const copy = JSON.parse(readFileSync(`src/locales/${locale}/learningPlan.json`, "utf8")) as Record<string, string>;
    assert.ok((copy["homePlan.day.endedEarly"] ?? "").length > 0, locale);
  }
});

// Portion F (11.12): as the Today card title "Session ended early" read like a result; it names the last session.
test("Today card title for an early-ended day names the last session, not a result", () => {
  const titles = Object.fromEntries(["de", "en", "es", "et", "fr", "it", "pl"].map((locale) => [locale, (JSON.parse(readFileSync(`src/locales/${locale}/learningPlan.json`, "utf8")) as Record<string, string>)["homePlan.day.endedEarly"]]));
  assert.equal(titles.en, "Last session ended early");
  assert.equal(titles.pl, "Ostatnia sesja zakończona wcześniej");
  for (const [locale, title] of Object.entries(titles)) assert.ok(title && title.length < 48, locale);
});
