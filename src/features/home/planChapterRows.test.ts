// Owner report 11.12.2026: "0 of 26 chapters complete" next to "Complexity and constraints 40/40" read as a bug.
// A chapter with all its answers names what still blocks it and what to do next; the summary says how many wait.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import i18next, { type Resource } from "i18next";

import { chapterWaitingSummary, planChapterRows, type PlanChapterRow } from "./planGuidanceCopy";

const LOCALES = ["en", "pl", "de", "es", "fr", "it", "et"] as const;

function translators(locale: string) {
  const i18n = i18next.createInstance();
  const resources: Resource = {};
  for (const language of new Set(["en", locale])) {
    resources[language] = {};
    for (const namespace of ["common", "learningPlan"]) resources[language][namespace] = JSON.parse(readFileSync(`src/locales/${language}/${namespace}.json`, "utf8"));
  }
  void i18n.init({ initAsync: false, lng: locale, fallbackLng: false, keySeparator: false, resources, interpolation: { escapeValue: false } });
  return { t: i18n.getFixedT(locale, "learningPlan"), tCommon: i18n.getFixedT(locale, "common") };
}

type Overrides = Partial<Parameters<typeof planChapterRows>[0]["chapters"][number]>;
const unit = (latestCorrectQuestionCount: number) => ({ requiredCorrectQuestionCount: 4, latestCorrectQuestionCount, deficit: Math.max(0, 4 - latestCorrectQuestionCount) });
function chapter(overrides: Overrides = {}) {
  return { nodeId: "complexity", status: "in_progress" as const, reason: "minimum_attempts_unmet" as const, qualifyingAttemptCount: 12, requiredAttemptCount: 40,
    remainingAttemptCount: 28, coverageDeficit: 0, coverage: [], rollingWindowSize: 20, qualityThreshold: 0.8, quality: null, ...overrides };
}
const full = { qualifyingAttemptCount: 40, remainingAttemptCount: 0 };

function row(overrides: Overrides, locale = "en", access: PlanChapterRow["access"] = "free"): PlanChapterRow {
  const { t, tCommon } = translators(locale);
  return planChapterRows({ chapters: [chapter(overrides)], chapterAccess: [{ nodeId: "complexity", access }], titleOf: () => "Complexity and constraints", pathOrder: ["complexity"], t, tCommon })[0]!;
}

test("quality_unmet: the row leads with recent accuracy against the target and says how to raise it", () => {
  const accuracy = row({ ...full, reason: "quality_unmet", quality: 0.6 });
  assert.equal(accuracy.state, "accuracy");
  assert.equal(accuracy.complete, false);
  assert.equal(accuracy.blocker, "Accuracy 60% · needs 80%");
  assert.equal(accuracy.note, "Keep practising this chapter: accuracy counts your last 20 answers.");
  assert.equal(accuracy.progress, 0.6 / 0.8, "the bar measures accuracy toward the target, not the full answer count");
  assert.equal(accuracy.answered, 40);
});

test("quality_unmet without a measurement: the row says accuracy is not measured yet and how many answers remain", () => {
  const unmeasured = row({ qualifyingAttemptCount: 12, requiredAttemptCount: 12, remainingAttemptCount: 0, reason: "quality_unmet", quality: null });
  assert.equal(unmeasured.state, "accuracy_unmeasured");
  assert.equal(unmeasured.blocker, "Accuracy not measured yet");
  assert.equal(unmeasured.note, "8 more answers to measure accuracy");
  assert.equal(unmeasured.progress, 12 / 20);
});

test("coverage_unmet: the row names the missing correct answers and the per-topic requirement", () => {
  const coverage = row({ ...full, reason: "coverage_unmet", coverageDeficit: 3, coverage: [unit(4), unit(2), unit(3)] });
  assert.equal(coverage.state, "coverage");
  assert.equal(coverage.blocker, "3 more correct answers needed");
  assert.equal(coverage.note, "Keep practising: each topic needs 4 different questions answered correctly.");
  assert.equal(coverage.progress, 9 / 12);
  assert.equal(row({ ...full, reason: "coverage_unmet", coverageDeficit: 1, coverage: [unit(3)] }).blocker, "1 more correct answer needed");
});

test("a chapter still building volume keeps its answer counter and no blocker", () => {
  const building = row({});
  assert.equal(building.state, "building");
  assert.equal(building.blocker, null);
  assert.equal(building.note, null);
  assert.equal(building.progress, 12 / 40);
  assert.equal(`${building.answered}/${building.required}`, "12/40");
  // Unknown access is still said on a chapter that is building volume.
  assert.equal(row({}, "en", "unavailable").note, "Premium access unavailable");
});

test("a completed chapter is marked done with a full bar", () => {
  const done = row({ ...full, status: "completed", reason: null, quality: 0.9 });
  assert.equal(done.state, "complete");
  assert.equal(done.complete, true);
  assert.equal(done.blocker, null);
  assert.equal(done.note, null);
  assert.equal(done.progress, 1);
});

test("the summary hint counts chapters waiting on accuracy and on correct answers, and is absent otherwise", () => {
  const { t } = translators("en");
  assert.equal(chapterWaitingSummary([{ state: "building" }, { state: "complete" }], t), null);
  assert.equal(chapterWaitingSummary([{ state: "accuracy" }, { state: "building" }], t), "1 chapter waiting on accuracy");
  assert.equal(chapterWaitingSummary([{ state: "accuracy" }, { state: "accuracy_unmeasured" }, { state: "coverage" }], t), "2 chapters waiting on accuracy · 1 chapter waiting on correct answers");
});

test("every locale has the chapter status and summary copy, with numbers filled in", () => {
  const states: Overrides[] = [
    { ...full, reason: "quality_unmet", quality: 0.6 },
    { qualifyingAttemptCount: 12, requiredAttemptCount: 12, remainingAttemptCount: 0, reason: "quality_unmet", quality: null },
    { ...full, reason: "coverage_unmet", coverageDeficit: 3, coverage: [unit(4), unit(2), unit(3)] },
    { ...full, reason: "coverage_unmet", coverageDeficit: 1, coverage: [unit(3)] },
  ];
  for (const locale of LOCALES) {
    const { t } = translators(locale);
    for (const overrides of states) {
      const result = row(overrides, locale);
      for (const text of [result.blocker, result.note]) {
        assert.ok(text && text.trim().length > 0, `${locale}: ${JSON.stringify(overrides)}`);
        assert.doesNotMatch(text, /\{\{|\}\}|planOutlook\./u, `${locale}: ${text}`);
      }
      assert.match(`${result.blocker} ${result.note}`, /\d/u, `${locale}: the row carries its numbers`);
    }
    assert.match(row(states[0]!, locale).blocker!, /60.*80/u, locale);
    for (const count of [1, 2, 5, 22]) {
      const summary = chapterWaitingSummary([...Array(count).fill({ state: "accuracy" }), { state: "coverage" }], t);
      assert.ok(summary?.includes(String(count)) && !/\{\{|planOutlook\./u.test(summary), `${locale}: ${summary}`);
    }
    assert.ok(t("planOutlook.chapter.done").length > 0 && t("planOutlook.chapter.done") !== "planOutlook.chapter.done", locale);
  }
});

test("Progress renders the blocker instead of a bare answer count once the answers are in", () => {
  const source = readFileSync("src/features/home/tabs/ProgressTab.tsx", "utf8");
  assert.match(source, /row\.state === "building" \? <Text[^>]*>\{`\$\{row\.answered\}\/\$\{row\.required\}`\}/u);
  assert.match(source, /row\.blocker \? <Text/u);
  assert.match(source, /chapterWaitingSummary\(chapterRows, t\)/u);
});
