import assert from "node:assert/strict";
import test from "node:test";

import { buildGlossaryPresentation, buildPracticeGlossaryInput, buildReviewGlossaryInput, isGlossaryAllowedForMode } from "./glossaryPolicy";

const DSA = "coding-interview-dsa-problem-solving";

test("learning modes allow the glossary, before and after answering", () => {
  for (const mode of ["coding-interview-learn-approach", "coding-interview-guided-practice", "coding-interview-custom-practice", "coding-interview-recognize-patterns", "coding-interview-contrast-practice", "coding-interview-weak-area-review", "coding-interview-independent-practice", "certification-focus-practice", "certification-scenario-practice", "certification-weak-area-review", "certification-mixed-practice", "certification-quick-review", "design-learn-framework", "design-trade-off-practice"]) {
    assert.equal(isGlossaryAllowedForMode(mode), true, mode);
  }
});

test("exam simulation, interview simulation and the diagnostic baseline never get the glossary", () => {
  for (const mode of ["coding-interview-simulation", "certification-diagnostic-baseline", "certification-exam-simulation", "design-interview-simulation", "algorithms-mock-interview", undefined, null, ""]) {
    assert.equal(isGlossaryAllowedForMode(mode), false, String(mode));
    assert.equal(buildPracticeGlossaryInput({ trackId: DSA, modeId: mode, termIds: ["heap"] }), undefined, String(mode));
  }
});

test("no terms on the question means no glossary input", () => {
  assert.equal(buildPracticeGlossaryInput({ trackId: DSA, modeId: "coding-interview-guided-practice", termIds: undefined }), undefined);
  assert.equal(buildPracticeGlossaryInput({ trackId: DSA, modeId: "coding-interview-guided-practice", termIds: [] }), undefined);
  assert.deepEqual(buildPracticeGlossaryInput({ trackId: DSA, modeId: "coding-interview-guided-practice", termIds: ["amortized-analysis"] }), { trackId: DSA, termIds: ["amortized-analysis"] });
});

test("answer review is allowed for every mode, including a finished simulation", () => {
  assert.deepEqual(buildReviewGlossaryInput({ trackId: DSA, termIds: ["amortized-analysis"] }), { trackId: DSA, termIds: ["amortized-analysis"] });
  assert.equal(buildReviewGlossaryInput({ trackId: DSA, termIds: undefined }), undefined);
});

test("presentation underlines the bundled DSA term in the prompt and nothing else", () => {
  const presentation = buildGlossaryPresentation({ trackId: DSA, termIds: ["amortized-analysis"] }, ["What is the amortized cost of a push?"]);
  assert.ok(presentation);
  assert.deepEqual(presentation.underlinedTermIds, ["amortized-analysis"]);
  assert.deepEqual(presentation.segmentsByText[0]?.map((segment) => segment.text), ["What is the ", "amortized", " cost of a push?"]);
  assert.equal(buildGlossaryPresentation({ trackId: DSA, termIds: ["amortized-analysis"] }, ["No term here."]), null);
  assert.equal(buildGlossaryPresentation({ trackId: "unknown-track", termIds: ["amortized-analysis"] }, ["amortized"]), null);
  assert.equal(buildGlossaryPresentation({ trackId: DSA, termIds: ["no-such-term"] }, ["amortized"]), null);
});
