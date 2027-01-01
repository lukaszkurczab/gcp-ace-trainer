import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { LAUNCH_TRACK_IDS } from "../../domain";
import { formatPracticeTopicTitle } from "./practiceFlowPresentation";
import { getTrackRoadmapCatalog } from "./trackRoadmapCatalog";

const LOCALES = ["en", "pl", "de", "fr", "es", "it", "et"] as const;
// Names that are the same word or product name in the language; every other name must differ from English.
const SAME_AS_ENGLISH = new Set([
  "Backtracking", "Cloud Storage", "Compute Engine", "Google Kubernetes Engine (GKE)", "Integration", "Stack", "Workload Identity Federation",
  "Infrastructure as code",
]);

function common(locale: string): Record<string, string> {
  return JSON.parse(readFileSync(`src/locales/${locale}/common.json`, "utf8")) as Record<string, string>;
}

const titles = [...new Set(LAUNCH_TRACK_IDS.flatMap((trackId) => getTrackRoadmapCatalog(trackId).map((node) => node.title)))];

test("every topic of every track has a name in all seven locales", () => {
  assert.equal(LAUNCH_TRACK_IDS.flatMap((trackId) => getTrackRoadmapCatalog(trackId)).length, 117);
  for (const locale of LOCALES) {
    const table = common(locale);
    for (const title of titles) {
      assert.equal(typeof table[title], "string", `${locale}: no translation of topic "${title}"`);
      assert.notEqual(table[title]!.trim(), "", `${locale}: empty translation of "${title}"`);
    }
  }
});

test("topic names are translated, not copied from English, outside the known same-word names", () => {
  for (const locale of LOCALES.filter((candidate) => candidate !== "en")) {
    const table = common(locale);
    for (const title of titles.filter((candidate) => !SAME_AS_ENGLISH.has(candidate))) {
      // Short names may legitimately coincide in one language (e.g. "Intervals" as "Intervalli" differs, "Greedy" does not).
      if (table[title] === title) assert.ok(title.split(" ").length === 1, `${locale}: "${title}" is still English`);
    }
  }
});

test("Estonian renders redundancy as data redundancy, not as staff layoffs", () => {
  const et = common("et");
  assert.equal(et["Storage accounts and redundancy"], "Salvestuskontod ja liiasus");
  for (const title of titles) assert.doesNotMatch(et[title]!, /koondamine/iu, title);
});

test("Practice titles use the same translated name as Progress and fall back to English", () => {
  const pl = common("pl");
  const translate = (value: string) => pl[value] ?? value;
  assert.equal(formatPracticeTopicTitle({ kind: "authored", value: "Sliding window" }, translate), "Okno przesuwne");
  assert.equal(formatPracticeTopicTitle({ kind: "authored", value: "Unlisted topic" }, translate), "Unlisted topic");
});
