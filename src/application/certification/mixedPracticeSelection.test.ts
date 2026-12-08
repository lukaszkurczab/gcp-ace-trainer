import assert from "node:assert/strict";
import test from "node:test";

import { createCanonicalTrainingFamilyRuntime } from "../canonicalTrainingFamilyComposition";
import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";
import { getProductModeConfig, MIXED_PRACTICE_MODE_ID } from "../../content/canonical/productModeConfig";
import type { TrainingAttempt } from "../../domain";
import { isInterleavedPlan, MixedPracticeUnavailableError, selectMixedPracticeQuestions } from "./mixedPracticeSelection";

const TRACK = "t";
const q = (questionId: string, mentalUnitId: string, nodeId = "n1") => ({ questionId, trackId: TRACK, nodeId, mentalUnitId });
const attempt = (questionId: string, committedAt: string, trackId = TRACK) => ({ trackId, item: { trackId, questionId }, committedAt }) as unknown as TrainingAttempt<unknown>;

test("mixed practice interleaves practiced units, least recently practiced first, unanswered questions first", () => {
  const scope = [q("a1", "A"), q("a2", "A"), q("a3", "A"), q("b1", "B"), q("b2", "B"), q("c1", "C"), q("c2", "C"), q("d1", "D")];
  const attempts = [attempt("a1", "2026-12-03T10:00:00Z"), attempt("b1", "2026-12-01T10:00:00Z"), attempt("c2", "2026-12-02T10:00:00Z")];
  const selected = selectMixedPracticeQuestions({ scope, attempts, trackId: TRACK, requestedLength: 10, minimumActualLength: 3, minimumPracticedUnits: 3 });
  assert.deepEqual(selected.map((question) => question.questionId), ["b2", "c1", "a2", "b1", "c2", "a3"]);
  assert.ok(isInterleavedPlan(selected));
  assert.ok(!selected.some((question) => question.mentalUnitId === "D"), "an unpractised unit never enters mixed practice");
});

test("mixed practice never repeats a unit back to back and stops when one unit is left", () => {
  const scope = [q("a1", "A"), q("a2", "A"), q("a3", "A"), q("a4", "A"), q("b1", "B"), q("c1", "C")];
  const attempts = [attempt("a1", "2026-12-01T00:00:00Z"), attempt("b1", "2026-12-02T00:00:00Z"), attempt("c1", "2026-12-03T00:00:00Z")];
  const selected = selectMixedPracticeQuestions({ scope, attempts, trackId: TRACK, requestedLength: 10, minimumActualLength: 3, minimumPracticedUnits: 3 });
  assert.deepEqual(selected.map((question) => question.questionId), ["a2", "b1", "c1", "a3"]);
});

test("mixed practice is unavailable below three practiced units or below the minimum length, and ignores other tracks", () => {
  const scope = [q("a1", "A"), q("a2", "A"), q("b1", "B"), q("c1", "C")];
  assert.throws(() => selectMixedPracticeQuestions({ scope, attempts: [attempt("a1", "2026-12-01T00:00:00Z"), attempt("b1", "2026-12-01T00:00:00Z"), attempt("c1", "2026-12-01T00:00:00Z", "other")], trackId: TRACK, requestedLength: 10, minimumActualLength: 2, minimumPracticedUnits: 3 }), MixedPracticeUnavailableError);
  assert.throws(() => selectMixedPracticeQuestions({ scope, attempts: [attempt("a1", "2026-12-01T00:00:00Z"), attempt("b1", "2026-12-01T00:00:00Z"), attempt("c1", "2026-12-01T00:00:00Z")], trackId: TRACK, requestedLength: 10, minimumActualLength: 6, minimumPracticedUnits: 3 }), MixedPracticeUnavailableError);
});

test("isInterleavedPlan rejects repeats, a single unit and back-to-back units", () => {
  assert.equal(isInterleavedPlan([q("a1", "A"), q("b1", "B"), q("a2", "A")]), true);
  assert.equal(isInterleavedPlan([q("a1", "A"), q("a2", "A"), q("b1", "B")]), false);
  assert.equal(isInterleavedPlan([q("a1", "A"), q("b1", "B"), q("a1", "A")]), false);
  assert.equal(isInterleavedPlan([q("a1", "A")]), false);
});

test("every Certification track has Mixed Practice over practiced units of its Free node", () => {
  for (const trackId of ["google-cloud-associate-cloud-engineer", "aws-certified-solutions-architect-associate", "microsoft-azure-administrator-associate-az-104", "microsoft-azure-ai-fundamentals-ai-901", "claude-certified-architect-professional-certification"]) {
    const mode = getProductModeConfig(trackId, MIXED_PRACTICE_MODE_ID);
    assert.equal(mode.selection.kind, "practiced_units");
    assert.equal(mode.reinsertPolicy, "disabled");
    assert.deepEqual(mode.requestedLengths, [10, 20]);
  }
});

test("Certification runtime prepares and resumes an interleaved Mixed Practice session from real content", async () => {
  const catalog = await loadCanonicalRuntimeCatalog();
  const track = catalog.getTrack("google-cloud-associate-cloud-engineer");
  const runtime = createCanonicalTrainingFamilyRuntime(track);
  const pool = track.getPool(MIXED_PRACTICE_MODE_ID);
  const units = [...new Set(pool.map((question) => question.mentalUnitId))].slice(0, 3);
  const attempts = units.map((unit, index) => {
    const question = pool.find((candidate) => candidate.mentalUnitId === unit)!;
    return { trackId: track.trackId, modeId: "certification-focus-practice", item: { trackId: track.trackId, questionId: question.questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 }, committedAt: `2026-12-0${index + 1}T10:00:00.000Z` } as unknown as TrainingAttempt<unknown>;
  });
  const prepared = await runtime.prepare({ trackId: track.trackId, modeId: MIXED_PRACTICE_MODE_ID, request: { sessionId: "mixed-1", requestedLength: 10 }, attempts, reviews: [], now: "2026-12-04T12:00:00.000Z" });
  const planned = prepared.session.itemOrder.map((occurrence) => track.getQuestion(occurrence.item.questionId)!);
  assert.equal(planned.length, 10);
  assert.ok(isInterleavedPlan(planned));
  assert.ok(planned.every((question) => units.includes(question.mentalUnitId)));
  await runtime.validateResume({ session: prepared.session, draft: null });
  await assert.rejects(() => runtime.prepare({ trackId: track.trackId, modeId: MIXED_PRACTICE_MODE_ID, request: { sessionId: "mixed-2", requestedLength: 10 }, attempts: attempts.slice(0, 2), reviews: [], now: "2026-12-04T12:00:00.000Z" }), MixedPracticeUnavailableError);
  await assert.rejects(() => runtime.prepare({ trackId: track.trackId, modeId: MIXED_PRACTICE_MODE_ID, request: { sessionId: "mixed-3", requestedLength: 10, mentalUnitId: units[0] }, attempts, reviews: [], now: "2026-12-04T12:00:00.000Z" }));
});
