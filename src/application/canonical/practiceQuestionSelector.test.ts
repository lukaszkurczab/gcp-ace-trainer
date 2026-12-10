import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createCanonicalTrainingFamilyRuntime } from "../canonicalTrainingFamilyComposition";
import { difficultyRank, selectPracticeQuestions, seededUnitInterval } from "./practiceQuestionSelector";
import { loadCanonicalRuntimeCatalog, type CanonicalTrackRuntime } from "../../content/canonical/runtimeCatalog";
import type { AttemptResultKind, TrainingAttempt } from "../../domain";

const typeOf = (question: Readonly<{ interaction: Readonly<{ type: string }> }>) => question.interaction.type;

const NOW = "2026-12-08T00:00:00.000Z";
const TRACK = "coding-interview-dsa-problem-solving";
const MODE = "coding-interview-guided-practice";
const catalogPromise = loadCanonicalRuntimeCatalog();

function attemptFor(track: CanonicalTrackRuntime, questionId: string, id: string, kind: AttemptResultKind = "correct", answeredAt = NOW): TrainingAttempt<unknown> {
  const item = { trackId: track.trackId, questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 };
  return {
    id, sessionId: `prior:${id}`, trackId: track.trackId, modeId: "prior", occurrenceId: `prior:${id}:occurrence`, item,
    response: {}, result: { kind, earnedPoints: kind === "correct" ? 1 : 0, maxPoints: 1 },
    reviewEvidence: { sourceItem: item, taxonomyOrSkillRefs: [] }, answeredAt, committedAt: answeredAt,
  } as TrainingAttempt<unknown>;
}

const SEEDS = Array.from({ length: 24 }, (_, index) => `session-seed-${index}`);

test("seeded jitter is order-independent, bounded and seed-sensitive", () => {
  const value = seededUnitInterval("seed-a", "question-1");
  assert.equal(value, seededUnitInterval("seed-a", "question-1"));
  assert.ok(value >= 0 && value < 1);
  const values = new Set(SEEDS.map((seed) => seededUnitInterval(seed, "question-1")));
  assert.ok(values.size > SEEDS.length - 2, "different seeds give different draws");
  assert.equal(difficultyRank("intro"), 0);
  assert.equal(difficultyRank("foundational"), 1);
  assert.equal(difficultyRank("intermediate_transfer"), 2);
  assert.equal(difficultyRank("advanced_failure"), 3);
  assert.equal(difficultyRank(null), 1);
});

test("every CONTENT difficulty alias maps to its vocabulary rank without a silent default", (t) => {
  const vocabularyPath = path.resolve(process.cwd(), "../patternly-content/schemas/vocabulary/difficulty-vocabulary.json");
  let vocabulary: { nullRank: number; aliases: Record<string, number> };
  try {
    vocabulary = JSON.parse(readFileSync(vocabularyPath, "utf8"));
  } catch {
    t.skip("CONTENT difficulty vocabulary is not available next to the app checkout");
    return;
  }
  assert.equal(difficultyRank(null), vocabulary.nullRank);
  for (const [alias, rank] of Object.entries(vocabulary.aliases)) {
    assert.equal(difficultyRank(alias), rank, `alias "${alias}" must map to rank ${rank}`);
    if (rank !== vocabulary.nullRank) {
      assert.notEqual(difficultyRank(alias), vocabulary.nullRank, `alias "${alias}" must not fall back to the default rank`);
    }
  }
  assert.equal(difficultyRank("constructor"), vocabulary.nullRank, "prototype keys are not difficulty labels");
  assert.equal(difficultyRank("advanced_unknown"), vocabulary.nullRank, "prefix matching is gone");
});

test("first sessions mix interaction types instead of following the bank file order", async () => {
  const track = (await catalogPromise).getTrack(TRACK);
  const pool = track.getPool(MODE);
  const poolTypes = new Set(pool.map(typeOf));
  assert.ok(poolTypes.size >= 3, "fixture pool needs several interaction types");
  for (const seed of SEEDS) {
    const first = selectPracticeQuestions(pool, [], track, 10, undefined, { seed });
    const types = first.map((question) => typeOf(pool.find((candidate) => candidate.questionId === question.questionId)!));
    assert.ok(types.filter((type) => type !== "choice_single").length >= 2, `${seed}: first session has at least two non-choice_single questions`);
    assert.ok(new Set(types).size >= 3, `${seed}: first session mixes at least three interaction types`);
  }
  let attempts: TrainingAttempt<unknown>[] = [];
  const seenTypes = new Set<string>();
  for (let round = 0; round < 3; round += 1) {
    const plan = selectPracticeQuestions(pool, attempts, track, 10, undefined, { seed: `history-${round}` });
    plan.forEach((question) => seenTypes.add(typeOf(pool.find((candidate) => candidate.questionId === question.questionId)!)));
    attempts = [...attempts, ...plan.map((question, index) => attemptFor(track, question.questionId, `${round}:${index}`))];
  }
  assert.deepEqual([...seenTypes].sort(), [...poolTypes].sort(), "every pool interaction type appears within the first three sessions");
});

test("different sessions start differently while equal seeds reproduce the plan exactly", async () => {
  const track = (await catalogPromise).getTrack(TRACK);
  const pool = track.getPool(MODE);
  const plans = SEEDS.map((seed) => selectPracticeQuestions(pool, [], track, 10, undefined, { seed }).map((question) => question.questionId));
  assert.ok(new Set(plans.map((plan) => plan[0])).size >= 6, "first question varies between sessions");
  assert.equal(new Set(plans.map((plan) => plan.join("|"))).size, SEEDS.length, "every session order is distinct");
  assert.deepEqual(selectPracticeQuestions(pool, [], track, 10, undefined, { seed: SEEDS[3] }).map((question) => question.questionId), plans[3]);
  assert.deepEqual(
    selectPracticeQuestions(pool, [], track, 10).map((question) => question.questionId),
    selectPracticeQuestions(pool, [], track, 10).map((question) => question.questionId),
    "unseeded rankings stay deterministic",
  );
  assert.throws(() => selectPracticeQuestions(pool, [], track, 10, undefined, { seed: " " }), /seed is invalid/u);
});

test("a prepared session is reproducible from its persisted session id and resumes from the stored plan", async () => {
  const track = (await catalogPromise).getTrack(TRACK);
  const runtime = createCanonicalTrainingFamilyRuntime(track);
  const prepare = (sessionId: string) => runtime.prepare({ trackId: TRACK, modeId: MODE, request: { sessionId, requestedLength: 10 }, attempts: [], reviews: [], now: NOW });
  const first = await prepare("session:alpha");
  const again = await prepare("session:alpha");
  const other = await prepare("session:beta");
  assert.deepEqual(again.session.itemOrder, first.session.itemOrder);
  assert.equal(again.session.planFingerprint, first.session.planFingerprint);
  assert.notDeepEqual(other.session.itemOrder.map((entry) => entry.item.questionId), first.session.itemOrder.map((entry) => entry.item.questionId));
  await runtime.validateResume({ session: first.session, draft: null });
  await runtime.validateResume({ session: other.session, draft: null });
  assert.ok(first.session.conditionalReinsertSlots?.length, "incorrect-answer reinsertion slots are still planned");
});

test("unseen questions come before any repeat until the pool is exhausted", async () => {
  const track = (await catalogPromise).getTrack(TRACK);
  const pool = track.getPool(MODE);
  const unit = pool.filter((question) => question.mentalUnitId === pool[0]!.mentalUnitId);
  assert.ok(unit.length >= 8, "fixture unit needs eight questions");
  const unseen = new Set(unit.slice(-3).map((question) => question.questionId));
  const attempts = unit.filter((question) => !unseen.has(question.questionId)).map((question, index) => attemptFor(track, question.questionId, `seen-${index}`, index % 2 ? "incorrect" : "correct"));
  for (const seed of SEEDS) {
    const plan = selectPracticeQuestions(unit, attempts, track, 5, undefined, { seed }).map((question) => question.questionId);
    assert.deepEqual(new Set(plan.slice(0, 3)), unseen, `${seed}: all unseen questions lead`);
    const repeats = plan.slice(3).map((id) => attempts.find((attempt) => attempt.item.questionId === id)!.result.kind);
    assert.ok(repeats.every((kind) => kind === "incorrect"), `${seed}: previously missed questions repeat before previously correct ones`);
  }
});

test("weak units are preferred and difficulty follows the learner's level", async () => {
  const track = (await catalogPromise).getTrack(TRACK);
  const pool = track.getPool(MODE);
  const units = [...new Set(pool.map((question) => question.mentalUnitId))].slice(0, 2);
  assert.equal(units.length, 2);
  const [weakUnit, strongUnit] = units.map((unitId) => pool.filter((question) => question.mentalUnitId === unitId));
  const twoUnits = [...weakUnit!, ...strongUnit!];
  const attempts = [
    ...weakUnit!.slice(0, 3).map((question, index) => attemptFor(track, question.questionId, `weak-${index}`, "incorrect")),
    ...strongUnit!.slice(0, 3).map((question, index) => attemptFor(track, question.questionId, `strong-${index}`, "correct")),
  ];
  const weakFirst = SEEDS.filter((seed) => selectPracticeQuestions(twoUnits, attempts, track, 1, undefined, { seed })[0]!.mentalUnitId === units[0]).length;
  assert.ok(weakFirst >= SEEDS.length * 0.75, `weak unit should usually lead (led ${weakFirst}/${SEEDS.length})`);

  const harder = pool.filter((question) => difficultyRank(question.difficulty) >= 2);
  const easier = pool.filter((question) => difficultyRank(question.difficulty) <= 1);
  const mixedUnit = [...new Set(harder.map((question) => question.mentalUnitId))].find((unitId) => easier.some((question) => question.mentalUnitId === unitId));
  if (mixedUnit) {
    const unitPool = pool.filter((question) => question.mentalUnitId === mixedUnit);
    for (const seed of SEEDS) {
      const firstPick = selectPracticeQuestions(unitPool, [], track, 1, undefined, { seed })[0]!;
      assert.ok(difficultyRank(firstPick.difficulty) <= 1, `${seed}: a new learner starts below intermediate`);
    }
  }
  else assert.ok(pool.every((question) => difficultyRank(question.difficulty) <= 1), "fixture pool has no intermediate questions to gate");
});
