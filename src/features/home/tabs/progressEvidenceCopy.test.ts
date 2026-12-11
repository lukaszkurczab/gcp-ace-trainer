import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import i18next, { type Resource } from "i18next";

import { currentFocusEvidenceCopy, effectivenessTrendCopy, trackNodeEvidenceCopy } from "./progressEvidenceCopy";

const LOCALES = ["de", "en", "es", "et", "fr", "it", "pl"] as const;

function translator(locale: string) {
  const i18n = i18next.createInstance();
  const resources: Resource = {};
  for (const language of LOCALES) resources[language] = { common: JSON.parse(readFileSync(`src/locales/${language}/common.json`, "utf8")) };
  void i18n.init({ initAsync: false, lng: locale, fallbackLng: "en", keySeparator: false, ns: ["common"], defaultNS: "common", resources, interpolation: { escapeValue: false } });
  return (key: string, options?: Record<string, unknown>) => i18n.t(key, options);
}

// Review 11.12: "Building evidence · 1 responses" — counts are pluralised and translated in every locale.
test("English evidence counts use singular and plural forms", () => {
  const t = translator("en");
  assert.equal(trackNodeEvidenceCopy({ state: "building", responseCount: 1 }, t), "Building evidence · 1 response");
  assert.equal(trackNodeEvidenceCopy({ state: "building", responseCount: 3 }, t), "Building evidence · 3 responses");
  assert.equal(trackNodeEvidenceCopy({ state: "established", responseCount: 25, effectivenessPercent: 70 }, t), "70% · Last 20 responses");
  assert.equal(trackNodeEvidenceCopy({ state: "established", responseCount: 12, effectivenessPercent: 55 }, t), "55% · 12 responses");
  assert.equal(trackNodeEvidenceCopy({ state: "no_evidence", responseCount: 0 }, t), "No evidence yet");
  assert.equal(currentFocusEvidenceCopy({ state: "building", responseCount: 1 }, t), "1 scored response");
  assert.equal(currentFocusEvidenceCopy({ state: "established", responseCount: 20 }, t), "Last 20 responses");
  assert.equal(effectivenessTrendCopy({ available: true, copy: "unused", responseCount: 1 }, t), "Last 1 scored response");
});

test("Polish uses one, few and many forms", () => {
  const t = translator("pl");
  assert.equal(trackNodeEvidenceCopy({ state: "building", responseCount: 1 }, t), "Zbieramy wyniki · 1 odpowiedź");
  assert.equal(trackNodeEvidenceCopy({ state: "building", responseCount: 3 }, t), "Zbieramy wyniki · 3 odpowiedzi");
  assert.equal(currentFocusEvidenceCopy({ state: "building", responseCount: 2 }, t), "2 ocenione odpowiedzi");
  assert.equal(currentFocusEvidenceCopy({ state: "building", responseCount: 5 }, t), "5 ocenionych odpowiedzi");
});

test("every locale translates the evidence counts without raw keys or English fallback", () => {
  const english = translator("en");
  for (const locale of LOCALES) {
    const t = translator(locale);
    for (const count of [1, 2, 5, 21]) {
      for (const text of [
        trackNodeEvidenceCopy({ state: "building", responseCount: count }, t),
        currentFocusEvidenceCopy({ state: "building", responseCount: count }, t),
        effectivenessTrendCopy({ available: true, copy: "unused", responseCount: count }, t),
      ]) {
        assert.doesNotMatch(text, /progressEvidence\.|\{\{/u, `${locale} ${count}: ${text}`);
        assert.ok(text.includes(String(count)), `${locale} ${count}: ${text}`);
      }
      if (locale !== "en") assert.notEqual(trackNodeEvidenceCopy({ state: "building", responseCount: count }, t), trackNodeEvidenceCopy({ state: "building", responseCount: count }, english), locale);
    }
  }
});

test("Progress renders evidence counts through the pluralised helpers", () => {
  const progress = readFileSync("src/features/home/tabs/ProgressTab.tsx", "utf8");
  assert.doesNotMatch(progress, /t\(node\.detail\)|t\(model\.effectivenessTrend\.copy\)|currentFocus\.detail\)/u);
  assert.match(progress, /trackNodeEvidenceCopy\(node, t\)/u);
  assert.match(progress, /effectivenessTrendCopy\(model\.effectivenessTrend, t\)/u);
});
