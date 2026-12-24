import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import {
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  updateApproachChallengeSettings,
  updateAppSettings,
} from "../application/appPreferences";
import {
  MemoryKeyValueStorage,
  installKeyValueStorageForTests,
} from "../infrastructure/storage/mmkvClient";
import i18n, { normalizeNamespace } from "../i18n";
import enData from "../locales/en/data.json";
import enLegal from "../locales/en/legal.json";
import plData from "../locales/pl/data.json";
import plLegal from "../locales/pl/legal.json";
import { getSettings } from "../storage/repositories/settingsRepository";

beforeEach(() => {
  installKeyValueStorageForTests(new MemoryKeyValueStorage());
});

test("app preferences default to English content locale and device appearance", async () => {
  assert.deepEqual(await loadAppSettings(), DEFAULT_APP_SETTINGS);
  assert.equal(DEFAULT_APP_SETTINGS.language, "en");
});

test("app preferences retain an explicitly selected Polish locale", async () => {
  await updateAppSettings({ appearance: "dark", language: "pl" });

  assert.deepEqual(await getSettings(), { appearance: "dark", language: "pl" });
  assert.deepEqual(await loadAppSettings(), { appearance: "dark", language: "pl" });
});

test("settings storage retains every supported manual language", async () => {
  for (const language of ["en", "pl", "de", "fr", "es", "it", "et"] as const) {
    await updateAppSettings({ appearance: "dark", language });
    assert.deepEqual(await getSettings(), { appearance: "dark", language });
    assert.deepEqual(await loadAppSettings(), { appearance: "dark", language });
  }
});

test("Approach Challenge setting patches preserve the legacy fields and reject unknown family ids", async () => {
  await updateAppSettings({ appearance: "dark", language: "pl" });
  const approachChallenge = { mode: "manual" as const, requestedProblemCount: 10 as const, difficulties: ["easy", "hard"] as const, selectedFamilyIds: ["arrays_and_strings"] };
  await updateApproachChallengeSettings(approachChallenge);
  assert.deepEqual(await getSettings(), { appearance: "dark", language: "pl", approachChallenge });
  await updateAppSettings({ language: "de" });
  assert.deepEqual(await loadAppSettings(), { appearance: "dark", language: "de", approachChallenge });
  await assert.rejects(updateApproachChallengeSettings({ ...approachChallenge, selectedFamilyIds: ["unknown_family"] }));
  assert.deepEqual(await loadAppSettings(), { appearance: "dark", language: "de", approachChallenge });
});

test("manual Approach Challenge preferences may persist an empty family filter until the user selects a family", async () => {
  const auto = { mode: "auto" as const, requestedProblemCount: 5 as const, difficulties: ["easy", "medium"] as const, selectedFamilyIds: [] as const };
  await updateApproachChallengeSettings(auto);
  const manual = { ...auto, mode: "manual" as const };
  await updateApproachChallengeSettings(manual);

  assert.deepEqual(await getSettings(), { appearance: "system", language: "en", approachChallenge: manual });
});

test("translations resolve common UI copy through i18next", () => {
  assert.equal(i18n.t("Settings", { lng: "pl" }), "Ustawienia");
  assert.equal(i18n.t("Settings", { lng: "en" }), "Settings");
  assert.equal(i18n.t("Unmapped learning prompt", { lng: "pl" }), "Unmapped learning prompt");
});

test("all seven runtime locales expose translated settings, nested legal and data copy", () => {
  for (const lng of ["en", "pl", "de", "fr", "es", "it", "et"] as const) {
    assert.equal(Array.isArray(i18n.options.supportedLngs) && i18n.options.supportedLngs.includes(lng), true);
    assert.notEqual(i18n.t("language", { lng, ns: "settings" }), "language");
    assert.notEqual(i18n.t("legalRequests.create", { lng, ns: "legal" }), "legalRequests.create");
    assert.notEqual(i18n.t("rights.title", { lng, ns: "data" }), "rights.title");
    assert.match(i18n.t("legalRequests.received", { lng, ns: "legal", date: "2026-09-10" }), /2026-09-10/u);
  }
});

test("nested legal and data translations resolve and interpolate in English and Polish", () => {
  assert.equal(i18n.options.keySeparator, false);

  const expected = {
    en: {
      legalCreate: "Send request",
      dataRights: "Your rights",
      legalReceived: "Received: 2026-09-10",
      dataDeadline: "Deadline: 2026-09-10",
      sections: enLegal.sections,
    },
    pl: {
      legalCreate: "Wyślij zgłoszenie",
      dataRights: "Twoje prawa",
      legalReceived: "Przyjęto: 2026-09-10",
      dataDeadline: "Termin: 2026-09-10",
      sections: plLegal.sections,
    },
  } as const;

  for (const lng of ["en", "pl"] as const) {
    assert.equal(i18n.t("legalRequests.create", { lng, ns: "legal" }), expected[lng].legalCreate);
    assert.equal(i18n.t("rights.title", { lng, ns: "data" }), expected[lng].dataRights);
    assert.equal(
      i18n.t("legalRequests.received", { lng, ns: "legal", date: "2026-09-10" }),
      expected[lng].legalReceived,
    );
    assert.equal(
      i18n.t("privacyRequests.deadline", { lng, ns: "data", date: "2026-09-10" }),
      expected[lng].dataDeadline,
    );
    assert.deepEqual(i18n.t("sections", { lng, ns: "legal", returnObjects: true }), expected[lng].sections);
  }
});

test("Android names Google Play instead of the App Store, iOS copy is untouched and nothing else differs", () => {
  const storeName = /App[ -]Store(?:’i)?|Apple/u;
  for (const lng of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    for (const [ns, key] of [["settings", "premiumPaymentDetail"], ["settings", "premiumCancellationDetail"], ["settings", "premiumRenewalSummary"], ["settings", "premiumLoading"], ["legal", "legalRequests.transactionIdPlaceholder"]] as const) {
      const android = i18n.t(key, { lng, ns, context: "android" });
      assert.match(android, /Google[ -]Play/u, `${lng} ${key}`);
      assert.doesNotMatch(android, storeName, `${lng} ${key}`);
      assert.equal(i18n.t(key, { lng, ns, context: "ios" }), i18n.t(key, { lng, ns }));
      assert.doesNotMatch(i18n.t(key, { lng, ns, context: "ios" }), /Google/u, `${lng} ${key}`);
    }
    const sections = i18n.t("sections", { lng, ns: "legal", returnObjects: true }) as { topics: { paragraphs: string[]; paragraphs_android?: string[] }[] }[];
    const topics = sections.flatMap((section) => section.topics);
    const differing = topics.flatMap((topic) => topic.paragraphs.flatMap((paragraph, index) => {
      const android = (topic.paragraphs_android ?? topic.paragraphs)[index];
      return android === paragraph ? [] : [android];
    }));
    assert.equal(differing.length, 1, lng);
    assert.match(differing[0] ?? "", /Google[ -]Play/u, lng);
    assert.ok(topics.every((topic) => (topic.paragraphs_android ?? topic.paragraphs).every((paragraph) => !storeName.test(paragraph))), lng);
  }
});

test("Legal information distinguishes device storage, account sync, local reset, account deletion, and retained deletion evidence", () => {
  for (const legal of [enLegal, plLegal]) {
    const topics = legal.sections.flatMap((section) => section.topics);
    const localStorage = topics.find((topic) => topic.icon === "shield-check");
    const resetLimits = topics.find((topic) => topic.icon === "trash");

    assert.ok(localStorage);
    assert.ok(resetLimits);
    const localCopy = [localStorage.summary, ...localStorage.paragraphs].join(" ");
    const resetCopy = [resetLimits.summary, ...resetLimits.paragraphs].join(" ");

    assert.match(localCopy, /device|urządzeniu/u);
    assert.match(localCopy, /account cloud|chmurą konta/u);
    assert.match(localCopy, /active track|aktywna ścieżka/u);
    assert.match(resetCopy, /[Ll]ocal reset|Reset lokalnej/u);
    assert.match(resetCopy, /Delete account|Usunięcie konta/u);
    assert.match(resetCopy, /does not delete an account|Nie usuwa konta/u);
    assert.match(resetCopy, /deletion safeguards|zabezpieczenia przed odtworzeniem konta/u);
    assert.match(resetCopy, /Privacy Policy|Polityka prywatności/u);
  }
});

test("Legal hub keeps full rules in local documents and presents only proven request timeframes", () => {
  assert.match(enLegal.infoBody, /short guide.+local Privacy Policy and Terms.+Support.+external/u);
  assert.match(plLegal.infoBody, /krótki przewodnik.+lokalnej Polityce prywatności i Warunkach.+Pomoc.+zewnętrzny/u);

  for (const legal of [enLegal, plLegal]) {
    assert.match(legal.complaintDetail, /14 dni|14 days/u);
    assert.match(legal.complaintDetail, /not a filing deadline|nie jest to termin na złożenie/u);
    assert.match(legal.withdrawalDetail, /14 dni|14 days/u);
    assert.match(legal.withdrawalDetail, /Terms|Warunkach/u);
    assert.match(legal.privacyRequestsDetail, /one month|miesiąca/u);
    assert.match(legal.privacyRequestsDetail, /two months|dwóch miesięcy/u);
    assert.match(legal.legalRequests.kinds.data_recovery.intro, /reasonable time|rozsądnym czasie/u);
    assert.match(legal.legalRequests.kinds.data_recovery.intro, /No fixed response time|Nie obiecujemy stałego terminu/u);
    assert.match(legal.legalRequests.kinds.suspension_appeal.intro, /No fixed response time|Nie obiecujemy stałego terminu/u);
  }

  assert.match(enData.privacyRequests.summary, /within one month.+up to two months.+within the first month/u);
  assert.match(plData.privacyRequests.summary, /w ciągu miesiąca.+do dwóch miesięcy.+w pierwszym miesiącu/u);

  // D5 (10.12.2026): the button names the action; the free-of-charge notice lives in the form text.
  assert.equal(enData.privacyRequests.submit, "Send request");
  assert.equal(plData.privacyRequests.submit, "Wyślij wniosek");
  for (const intro of [enData.privacyRequests.formIntro, enData.guestPrivacy.intro]) assert.match(intro, /Requests are free of charge\./u);
  for (const intro of [plData.privacyRequests.formIntro, plData.guestPrivacy.intro]) assert.match(intro, /Wnioski są bezpłatne\./u);
});

test("sentence keys containing dots remain literal in common", () => {
  const key = "Checking saved sign-in.";

  assert.equal(i18n.t(key, { lng: "en" }), key);
  assert.equal(i18n.t(key, { lng: "pl" }), "Sprawdzanie zapamiętanego logowania.");
});

test("flat common labels containing colons remain literal keys", () => {
  const key = "Coding Interview: DSA & Problem Solving";

  assert.equal(i18n.t(key, { lng: "en" }), key);
  assert.equal(i18n.t(key, { lng: "pl" }), "Rozmowa techniczna: DSA i rozwiązywanie problemów");
});

test("flat learningPlan plural resources remain addressable and mutable", () => {
  const cases = [
    {
      count: 2,
      expected: "2 temporary questions per week",
      key: "targetDateGuidance.fact.questionsPerWeek_other",
      language: "en",
      replacement: "{{count}} temporary questions per week",
    },
    {
      count: 2,
      expected: "2 tymczasowe pytania tygodniowo",
      key: "targetDateGuidance.fact.questionsPerWeek_few",
      language: "pl",
      replacement: "{{count}} tymczasowe pytania tygodniowo",
    },
  ] as const;

  for (const { count, expected, key, language, replacement } of cases) {
    const original = i18n.getResource(language, "learningPlan", key);
    assert.equal(typeof original, "string");
    i18n.addResource(language, "learningPlan", key, replacement, { silent: true });
    try {
      assert.equal(i18n.t(key, { count, lng: language, ns: "learningPlan" }), expected);
    } finally {
      i18n.addResource(language, "learningPlan", key, original as string, { silent: true });
    }
  }
});

test("namespace normalization rejects dotted-key collisions atomically regardless of source order", () => {
  const nestedFirst = {
    legalRequests: { create: "nested" },
    "legalRequests.create": "flat",
  };
  const flatFirst = {
    "legalRequests.create": "flat",
    legalRequests: { create: "nested" },
  };

  for (const source of [nestedFirst, flatFirst]) {
    assert.throws(
      () => normalizeNamespace(source),
      /Translation namespace key collision: legalRequests\.create/u,
    );
  }
});

test("language changes persist all supported choices without changing appearance", async () => {
  for (const language of ["pl", "system", "en"] as const) {
    await updateAppSettings({ appearance: "dark", language });
    assert.deepEqual(await loadAppSettings(), { appearance: "dark", language });
  }
});

test("a failed language write rejects and preserves the previous saved choice for retry", async () => {
  class FailingSettingsStorage extends MemoryKeyValueStorage {
    failWrites = false;
    override setString(key: string, value: string): void {
      if (this.failWrites) throw new Error("settings write unavailable");
      super.setString(key, value);
    }
  }
  const storage = new FailingSettingsStorage();
  installKeyValueStorageForTests(storage);
  await updateAppSettings({ appearance: "system", language: "en" });
  storage.failWrites = true;
  await assert.rejects(updateAppSettings({ appearance: "system", language: "pl" }));
  assert.deepEqual(await loadAppSettings(), { appearance: "system", language: "en" });
  storage.failWrites = false;
  await updateAppSettings({ appearance: "system", language: "pl" });
  assert.deepEqual(await loadAppSettings(), { appearance: "system", language: "pl" });
});
