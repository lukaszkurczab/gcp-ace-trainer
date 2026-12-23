import assert from "node:assert/strict";
import test from "node:test";

import { installPluralRulesFallback } from "./i18nPluralRules";

test("without Intl.PluralRules (Hermes) counts still take the right Polish and English form", async () => {
  const native = Intl.PluralRules;
  Reflect.deleteProperty(Intl, "PluralRules");
  try {
    const { default: i18n } = await import("./i18n");
    const toReview = (lng: string, count: number) => i18n.getFixedT(lng, "common")("result.headline.toReview", { count });
    for (const [count, noun] of [[1, "pytanie"], [2, "pytania"], [5, "pytań"], [10, "pytań"], [12, "pytań"], [22, "pytania"], [25, "pytań"]] as const) {
      assert.equal(toReview("pl", count), `${count} ${noun} do powtórki`);
    }
    // The bare activity counter ("3 zadania") has only a "few" form beside its default.
    const items = (lng: string, count: number) => i18n.getFixedT(lng, "common")("items", { count });
    for (const [count, noun] of [[2, "zadania"], [4, "zadania"], [5, "zadań"], [12, "zadań"], [22, "zadania"]] as const) assert.equal(items("pl", count), noun);
    assert.equal(items("en", 3), "items");
    assert.equal(toReview("en", 1), "1 question to review");
    assert.equal(toReview("en", 2), "2 questions to review");
    assert.notEqual(Intl.PluralRules, native);
  } finally {
    Object.defineProperty(Intl, "PluralRules", { configurable: true, value: native, writable: true });
  }
});

test("the fallback agrees with the full Intl implementation in every app language", () => {
  const fake: { PluralRules?: new (locale: string) => Intl.PluralRules } = {};
  installPluralRulesFallback(fake);
  for (const language of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const fallback = new fake.PluralRules!(language);
    const real = new Intl.PluralRules(language);
    for (const count of [...Array(1201).keys(), 1.5]) assert.equal(fallback.select(count), real.select(count), `${language} ${count}`);
  }
});

test("a real Intl.PluralRules is never replaced", () => {
  installPluralRulesFallback();
  assert.equal(new Intl.PluralRules("pl").resolvedOptions().locale, "pl");
});
