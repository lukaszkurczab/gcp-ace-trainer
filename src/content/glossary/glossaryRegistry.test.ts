import assert from "node:assert/strict";
import test from "node:test";

import { getTrackGlossary, listBundledGlossaryTrackIds, resolveGlossaryTerm, resolveQuestionGlossaryTerms } from "./glossaryRegistry";
import { validateGlossaryShape } from "./glossaryValidation";

const DSA = "coding-interview-dsa-problem-solving";

test("the bundled glossaries load, pass the shape check and resolves terms", () => {
  assert.deepEqual(listBundledGlossaryTrackIds(), [DSA, "frontend-system-design-interview", "google-cloud-associate-cloud-engineer", "microsoft-azure-ai-fundamentals-ai-901"]);
  for (const trackId of listBundledGlossaryTrackIds()) assert.ok(getTrackGlossary(trackId)?.terms.length, trackId);
  const glossary = getTrackGlossary(DSA);
  assert.ok(glossary && glossary.terms.length > 0);
  assert.equal(resolveGlossaryTerm(DSA, "amortized-analysis")?.term, "Amortized analysis");
  assert.deepEqual(resolveQuestionGlossaryTerms(DSA, ["amortized-analysis", "no-such-term"]).map((term) => term.termId), ["amortized-analysis"]);
  assert.equal(getTrackGlossary("track-without-glossary"), null);
  assert.deepEqual(resolveQuestionGlossaryTerms("track-without-glossary", ["x"]), []);
});

test("shape check rejects broken glossaries", () => {
  const good = { schemaVersion: "patternly-glossary-v1", trackId: "t", terms: [{ termId: "a", term: "A", aliases: ["a"], definition: "d", sourceRef: "https://x.example", relatedTermIds: ["b"] }, { termId: "b", term: "B", aliases: ["b"], definition: "d", sourceRef: "https://x.example" }] };
  assert.deepEqual(validateGlossaryShape(good, "t"), []);
  const bad = (mutate: (value: any) => void) => { const copy = JSON.parse(JSON.stringify(good)); mutate(copy); return validateGlossaryShape(copy, "t"); };
  assert.ok(bad((g) => { g.schemaVersion = "v0"; }).length > 0);
  assert.ok(bad((g) => { g.terms[1].termId = "a"; }).length > 0);
  assert.ok(bad((g) => { g.terms[1].aliases = ["A"]; }).length > 0);
  assert.ok(bad((g) => { g.terms[0].relatedTermIds = ["zzz"]; }).length > 0);
  assert.ok(bad((g) => { g.terms[0].sourceRef = "http://x.example"; }).length > 0);
  assert.ok(bad((g) => { g.terms[0].extra = 1; }).length > 0);
  assert.ok(validateGlossaryShape(good, "other-track").length > 0);
});
