import type { TrainingAttempt } from "../../domain";

type Question = Readonly<{
  questionId: string;
  trackId: string;
  nodeId: string;
  mentalUnitId: string;
  /** Summary shape (runtime catalog). */
  interactionType?: string;
  /** Raw bank question shape (content runtime catalog). */
  interaction?: Readonly<{ type: string }>;
  difficulty?: string | null;
  questionRelation?: Readonly<{ counterpartQuestionId: string; kind: "near_variant" | "condition_contrast" }>;
}>;

type ContentPin = Readonly<{ trackId: string; contentVersion: string; artifactSha256: string }>;

export type PracticeSelectionOptions = Readonly<{
  /**
   * Per-session randomness. The practice runtimes pass the persisted session id
   * (generated from a cryptographic nonce), so a resumed session reads its
   * stored plan and a recomputation with the same inputs is identical.
   * Without a seed the ranking is deterministic and has no random component.
   */
  seed?: string;
}>;

/** Soft-score weights; lower total score is selected first. See vault SEL-HYBRID-01. */
const WEIGHTS = Object.freeze({
  sessionUnitLoad: 1,
  historicalUnitCoverage: 2,
  unitWeakness: 2,
  difficultyAboveTarget: 1.5,
  difficultyRank: 0.4,
  interactionTypeBalance: 1,
  nearVariantPeerSeen: 3,
  questionAttempts: 0.5,
  seededJitter: 1.25,
});

// Mirrors the aliases of CONTENT `schemas/vocabulary/difficulty-vocabulary.json` (nullRank 1).
// Every label must be listed explicitly; no prefix matching.
const DIFFICULTY_RANKS: Readonly<Record<string, number>> = Object.freeze({
  intro: 0, introductory: 0, easy: 0,
  foundational: 1, foundational_boundary: 1, "foundational-boundary": 1, "foundational-transfer": 1, standard: 1,
  intermediate: 2, intermediate_transfer: 2, medium: 2, transfer: 2,
  advanced: 3, advanced_evolution: 3, advanced_failure: 3, advanced_operations: 3,
  advanced_security: 3, advanced_tradeoff: 3, advanced_transfer: 3, hard: 3, challenging: 3,
});

/**
 * Maps a bank difficulty label to a 0–3 rank. Missing labels (null) sit at the
 * foundational rank 1. An unknown label also returns 1 to keep runtime behavior,
 * but it is not recognized here: label validation belongs to CONTENT
 * (`validateQuestion`), which rejects labels outside the vocabulary.
 */
export function difficultyRank(difficulty: string | null | undefined): number {
  if (!difficulty) return 1;
  if (Object.hasOwn(DIFFICULTY_RANKS, difficulty)) return DIFFICULTY_RANKS[difficulty]!;
  return 1;
}

/** Order-independent value in [0, 1) derived only from the seed and the question identity. */
export function seededUnitInterval(seed: string, key: string): number {
  let hash = 0x811c9dc5;
  const text = `${seed}\u0000${key}`;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 0x1_0000_0000;
}

type Exposure = 0 | 1 | 2;
type UnitHistory = { attempts: number; correct: number; misses: number };

/**
 * Selects a hybrid adaptive plan from an already eligible mode pool.
 *
 * Hard tiers (in order): coverage targets, untouched units, unseen questions
 * before previously missed ones before previously correct ones. Inside a tier a
 * soft score balances unit coverage, unit weakness, difficulty fit, interaction
 * type mix and near-variant spacing, plus seeded jitter when a seed is given.
 * Existing attempts outside the exact pool/content pin are ignored.
 */
export function selectPracticeQuestions(
  pool: readonly Question[],
  attempts: readonly TrainingAttempt<unknown>[],
  contentPin: ContentPin,
  count: number,
  coverageTargetQuestionIds?: ReadonlySet<string>,
  options: PracticeSelectionOptions = {},
): readonly Question[] {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("Practice selection count is invalid.");
  if (count === 0 || pool.length === 0) return Object.freeze([]);
  if (options.seed !== undefined && (typeof options.seed !== "string" || !options.seed.trim())) throw new Error("Practice selection seed is invalid.");

  const questionIds = new Set<string>();
  const unitSize = new Map<string, number>();
  const poolIndex = new Map<string, number>();
  const typeShare = new Map<string, number>();
  for (const [index, question] of pool.entries()) {
    if (question.trackId !== contentPin.trackId || questionIds.has(question.questionId)) {
      throw new Error("Practice selection pool has invalid or duplicate questions.");
    }
    questionIds.add(question.questionId);
    poolIndex.set(question.questionId, index);
    unitSize.set(question.mentalUnitId, (unitSize.get(question.mentalUnitId) ?? 0) + 1);
    const type = interactionTypeOf(question);
    typeShare.set(type, (typeShare.get(type) ?? 0) + 1 / pool.length);
  }

  const questionAttempts = new Map<string, number>();
  const latestByQuestion = new Map<string, TrainingAttempt<unknown>>();
  const exactPinAttemptedQuestionIds = new Set<string>();
  const unitHistory = new Map<string, UnitHistory>();
  const unitOf = new Map(pool.map((question) => [question.questionId, question.mentalUnitId]));
  for (const attempt of attempts) {
    if (attempt.trackId !== contentPin.trackId
      || attempt.item.trackId !== contentPin.trackId
      || attempt.item.contentVersion !== contentPin.contentVersion
      || attempt.item.artifactSha256 !== contentPin.artifactSha256) continue;
    const questionId = attempt.item.questionId;
    exactPinAttemptedQuestionIds.add(questionId);
    const unitId = unitOf.get(questionId);
    if (unitId === undefined) continue;
    questionAttempts.set(questionId, (questionAttempts.get(questionId) ?? 0) + 1);
    const latest = latestByQuestion.get(questionId);
    if (!latest || attempt.answeredAt > latest.answeredAt || (attempt.answeredAt === latest.answeredAt && attempt.id > latest.id)) latestByQuestion.set(questionId, attempt);
    const history = unitHistory.get(unitId) ?? { attempts: 0, correct: 0, misses: 0 };
    const kind = attempt.result?.kind;
    history.attempts += 1;
    if (kind === "correct") history.correct += 1;
    else history.misses += kind === "partial" ? 0.5 : 1;
    unitHistory.set(unitId, history);
  }

  const historicalSeenByUnit = new Map<string, number>();
  for (const questionId of questionAttempts.keys()) {
    const unitId = unitOf.get(questionId)!;
    historicalSeenByUnit.set(unitId, (historicalSeenByUnit.get(unitId) ?? 0) + 1);
  }
  const exposure = (questionId: string): Exposure => {
    const latest = latestByQuestion.get(questionId);
    if (!latest) return 0;
    return latest.result?.kind === "correct" ? 2 : 1;
  };
  const unitWeakness = (unitId: string): number => {
    const history = unitHistory.get(unitId);
    return history ? history.misses / (history.attempts + 2) : 0;
  };
  const unitTargetRank = (unitId: string): number => {
    const history = unitHistory.get(unitId);
    if (!history) return 1;
    if (history.attempts >= 2 && history.misses / history.attempts >= 0.5) return 0;
    return 1 + Math.floor(history.correct / 4);
  };
  const jitter = (questionId: string): number => options.seed === undefined ? 0 : seededUnitInterval(options.seed, questionId);

  const selected: Question[] = [];
  const selectedIds = new Set<string>();
  const selectedByUnit = new Map<string, number>();
  const selectedByType = new Map<string, number>();
  const targetLength = Math.min(count, pool.length);

  const tiers = (question: Question): readonly number[] => {
    const targeted = coverageTargetQuestionIds?.size ? Number(!coverageTargetQuestionIds.has(question.questionId)) : 0;
    const unitTouched = (historicalSeenByUnit.get(question.mentalUnitId) ?? 0) + (selectedByUnit.get(question.mentalUnitId) ?? 0) > 0 ? 1 : 0;
    return [targeted, unitTouched, exposure(question.questionId)];
  };
  const softScore = (question: Question): number => {
    const unitId = question.mentalUnitId;
    const type = interactionTypeOf(question);
    const rank = difficultyRank(question.difficulty);
    return WEIGHTS.sessionUnitLoad * (selectedByUnit.get(unitId) ?? 0)
      + WEIGHTS.historicalUnitCoverage * (historicalSeenByUnit.get(unitId) ?? 0) / unitSize.get(unitId)!
      - WEIGHTS.unitWeakness * unitWeakness(unitId)
      + WEIGHTS.difficultyAboveTarget * Math.max(0, rank - Math.max(unitTargetRank(unitId), remainingMinRank.get(unitId) ?? 0))
      + WEIGHTS.difficultyRank * rank
      + WEIGHTS.interactionTypeBalance * ((selectedByType.get(type) ?? 0) - typeShare.get(type)! * selected.length)
      + WEIGHTS.nearVariantPeerSeen * Number(nearVariantPeerSeen(question, exactPinAttemptedQuestionIds, selectedIds))
      + WEIGHTS.questionAttempts * (questionAttempts.get(question.questionId) ?? 0)
      + WEIGHTS.seededJitter * jitter(question.questionId);
  };

  const remainingMinRank = new Map<string, number>();
  while (selected.length < targetLength) {
    // The easiest question still available in each unit, preferring unseen ones,
    // so a unit is never penalized for difficulty it can no longer offer.
    remainingMinRank.clear();
    const unseenMinRank = new Map<string, number>();
    for (const candidate of pool) {
      if (selectedIds.has(candidate.questionId)) continue;
      const rank = difficultyRank(candidate.difficulty);
      const target = exposure(candidate.questionId) === 0 ? unseenMinRank : remainingMinRank;
      if (rank < (target.get(candidate.mentalUnitId) ?? Number.POSITIVE_INFINITY)) target.set(candidate.mentalUnitId, rank);
    }
    for (const [unitId, rank] of unseenMinRank) remainingMinRank.set(unitId, rank);
    let best: Question | undefined;
    let bestTiers: readonly number[] = [];
    let bestScore = 0;
    for (const candidate of pool) {
      if (selectedIds.has(candidate.questionId)) continue;
      const candidateTiers = tiers(candidate);
      const tierOrder = best ? compareTiers(candidateTiers, bestTiers) : -1;
      if (tierOrder > 0) continue;
      const score = softScore(candidate);
      if (tierOrder < 0 || score < bestScore || (score === bestScore && poolIndex.get(candidate.questionId)! < poolIndex.get(best!.questionId)!)) {
        best = candidate;
        bestTiers = candidateTiers;
        bestScore = score;
      }
    }
    if (!best) break;
    selected.push(best);
    selectedIds.add(best.questionId);
    selectedByUnit.set(best.mentalUnitId, (selectedByUnit.get(best.mentalUnitId) ?? 0) + 1);
    const type = interactionTypeOf(best);
    selectedByType.set(type, (selectedByType.get(type) ?? 0) + 1);
  }

  return Object.freeze(selected);
}

function interactionTypeOf(question: Question): string {
  return question.interactionType ?? question.interaction?.type ?? "unknown";
}

function compareTiers(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index]! - right[index]!;
  }
  return 0;
}

function nearVariantPeerSeen(question: Question, exactPinAttemptedQuestionIds: ReadonlySet<string>, selectedIds: ReadonlySet<string>): boolean {
  const relation = question.questionRelation;
  return relation?.kind === "near_variant"
    && (exactPinAttemptedQuestionIds.has(relation.counterpartQuestionId) || selectedIds.has(relation.counterpartQuestionId));
}
