import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import i18next, { type Resource } from "i18next";

import type { HomePlanReady } from "../../application/homePlanSnapshotReader";
import { hasNoForecast, homePlanCardCopy, visibleGuidanceFacts } from "./planGuidanceCopy";

const LOCALES = ["en", "pl", "de", "es", "fr", "it", "et"] as const;

function translators(locale: string) {
  const i18n = i18next.createInstance();
  const resources: Resource = {};
  for (const language of new Set(["en", locale])) {
    resources[language] = {};
    for (const namespace of ["common", "learningPlan"]) resources[language][namespace] = JSON.parse(readFileSync(`src/locales/${language}/${namespace}.json`, "utf8"));
  }
  void i18n.init({ initAsync: false, lng: locale, fallbackLng: "en", keySeparator: false, resources, interpolation: { escapeValue: false } });
  return { t: i18n.getFixedT(locale, "learningPlan"), tCommon: i18n.getFixedT(locale, "common") };
}

function plan(overrides: Record<string, unknown> = {}, primary = "continue_plan"): HomePlanReady {
  return {
    identity: { trackId: "coding-interview-dsa-problem-solving" },
    guidance: { home: { primary: { kind: primary } } },
    day: { status: "scheduled", slot: { localTime: "18:00" }, slotTimePassed: false },
    dueReviewCount: 0,
    chapterAccess: [{ nodeId: "premium", access: "locked" }],
    session: { areaLabel: "Arrays and strings", sessionLength: 10 },
    ...overrides,
  } as unknown as HomePlanReady;
}

const noForecast = { state: "unavailable", tone: "neutral", stateLabel: "No forecast yet", message: "Keep practising to build a useful forecast.", facts: [] } as const;

test("UI-10: Today's plan card is a task title with one short detail, not a six-part paragraph", () => {
  for (const locale of LOCALES) {
    const { t, tCommon } = translators(locale);
    const copy = homePlanCardCopy({ plan: plan(), guidance: noForecast as never, t, tCommon });
    assert.equal(copy.title, t("homePlan.todayTitle", { count: 10 }), locale);
    assert.equal(copy.detail, tCommon("Arrays and strings"), locale);
    assert.equal(copy.note, null, `${locale}: the missing forecast does not change today's decision`);
    // No forecast message, no "0 reviews due", no Premium chapter sentence on Today.
    for (const text of [copy.title, copy.detail]) {
      assert.doesNotMatch(text, /forecast|Premium|reviews due/iu, locale);
      assert.ok(text.split(" · ").length <= 3, locale);
    }
  }
});

test("UI-10: due reviews and a passed slot time are mentioned only when they exist; at-risk pace is the one note", () => {
  const { t, tCommon } = translators("en");
  const withReviews = homePlanCardCopy({ plan: plan({ dueReviewCount: 3 }), guidance: noForecast as never, t, tCommon });
  assert.equal(withReviews.detail, "Arrays and strings · 3 reviews due");
  const passed = homePlanCardCopy({ plan: plan({ day: { status: "scheduled", slot: { localTime: "18:00" }, slotTimePassed: true } }), guidance: noForecast as never, t, tCommon });
  assert.equal(passed.note, t("homePlan.day.scheduledPassed", { time: "18:00" }));
  const atRisk = homePlanCardCopy({ plan: plan({}, "start_next_session"), guidance: { state: "at_risk", tone: "warning", stateLabel: "At risk", message: "Your current pace may miss this target.", facts: [] } as never, t, tCommon });
  assert.equal(atRisk.title, "10 questions today");
  assert.equal(atRisk.note, "Your current pace may miss this target.");
  const done = homePlanCardCopy({ plan: plan({ day: { status: "completed", slot: null, slotTimePassed: false } }), guidance: noForecast as never, t, tCommon });
  assert.equal(done.title, t("homePlan.day.completed"));
  assert.equal(done.detail, "10 questions · Arrays and strings");
  const wholeTrack = homePlanCardCopy({ plan: plan({ identity: { trackId: "coding-interview-dsa-problem-solving" }, session: { areaLabel: "Track", sessionLength: 40 }, day: { status: "completed", slot: null, slotTimePassed: false } }), guidance: noForecast as never, t, tCommon });
  assert.equal(wholeTrack.detail, "40 questions · Coding Interview");
  // Progress shows the same session in "Your learning rhythm" and must name the track the same way.
  assert.ok(readFileSync("src/features/home/tabs/ProgressTab.tsx", "utf8").includes("localizeHomePlanArea(model.session.areaLabel, model.trackId, tCommon)"));
});

test("tight target (11.12.2026): an unreachable or overdue target never blocks Today; today's session leads and the warning is its note", () => {
  const { t, tCommon } = translators("en");
  for (const [state, message] of [["unreachable", "The current schedule cannot reach this target."], ["overdue", "This target date has passed. Adjust your goal if needed."]] as const) {
    const copy = homePlanCardCopy({ plan: plan({ session: { areaLabel: "Arrays and strings", sessionLength: 40 } }, "start_next_session"), guidance: { state, tone: "danger", stateLabel: "Target unreachable", message, facts: [] } as never, t, tCommon });
    assert.equal(copy.title, "40 questions today", state);
    assert.equal(copy.note, message, state);
  }
});

test("UI-10: a plan that needs another action keeps the state label and its single message", () => {
  const { t, tCommon } = translators("en");
  const overdue = homePlanCardCopy({ plan: plan({}, "adjust_goal"), guidance: { state: "overdue", tone: "danger", stateLabel: "Overdue", message: "The target date has passed.", facts: [] } as never, t, tCommon });
  assert.deepEqual(overdue, { title: "Overdue", detail: "The target date has passed.", note: null });
  const premium = homePlanCardCopy({ plan: plan({}, "access_premium"), guidance: noForecast as never, t, tCommon });
  assert.equal(premium.title, t("Premium access required"));
});

test("UI-10/UI-11: one shared no-forecast rule drives Today and Progress", () => {
  assert.equal(hasNoForecast({ state: "unavailable" }), true);
  assert.equal(hasNoForecast({ state: "on_track" }), false);
  const facts = [{ key: "requiredPace", label: "a", value: "x" }, { key: "target", label: "b", value: "y" }];
  assert.deepEqual(visibleGuidanceFacts({ ...noForecast, facts } as never).map((fact) => fact.key), ["target"]);
  assert.equal(visibleGuidanceFacts({ ...noForecast, state: "on_track", facts } as never).length, 2);
  // Open-ended goal: pace and forecast all read "Flexible pace", so only the target stays.
  assert.deepEqual(visibleGuidanceFacts({ ...noForecast, state: "open_ended", facts } as never).map((fact) => fact.key), ["target"]);
  const home = readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8");
  const progress = readFileSync("src/features/home/tabs/ProgressTab.tsx", "utf8");
  assert.match(home, /from "\.\.\/planGuidanceCopy"/);
  assert.match(progress, /from "\.\.\/planGuidanceCopy"/);
  assert.doesNotMatch(home, /homePlan\.todayDetail|\.filter\(Boolean\)\.join\(" "\)/);
});

test("UI-42 (D3): Today has no Overview, Current focus or Recent activity sections and keeps its actions", () => {
  const home = readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8");
  assert.doesNotMatch(home, /t\("Overview"\)|t\("Current focus"\)|t\("Recent activity"\)|t\("View activity"\)/);
  for (const action of ["onChangeTrack", "onChooseTopic", "onSetGoal", "onHomePlanAction", "onRetryHomePlan", "onRecommendationAction", "onStartLearning"]) {
    assert.match(home, new RegExp(`${action}[\\s\\S]*?\\)`), action);
  }
  assert.match(home, /<HomeDecisionCard/);
});
