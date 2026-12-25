import type { ReviewEvidence, ReviewQueueEntry, TrainingAttempt } from "../../domain";
import type { TrainingCatalog, TrainingQuestionSummary } from "../trainingLifecycle/contracts";
import { createResolvedContentRef, resolvedContentRefKey } from "../../domain/learning/resolvedContentRef";
import type { ResolvedContentRef } from "../../domain/learning/resolvedContentRef";
import type { TrainingSession, ReviewSourceSnapshot } from "../../domain";
import { createReviewSourceSnapshot } from "../../domain/learning/reviewQueueEntry";
import { createAttemptId } from "../identity/trainingIdentity";
import { readGlossaryAssist } from "../glossary/glossaryPeeks";
import { createTrainingAttempt } from "../../domain/learning/trainingAttempt";
import type { ProductModeConfig } from "../../content/canonical/productModeConfig";
import { createLegacyReviewUnitProof, reviewEvidenceMatchesAttempt, learningUnitIdentity, learningUnitInCurrentCatalog } from "../../domain/learning/mentalUnitEvidence";
import { classifyTrainingAttemptMode } from "../../domain/learning/trainingAttemptModes";

export async function createCanonicalAttempt(input: Readonly<{
  session: TrainingSession;
  occurrenceId: string;
  item: ResolvedContentRef;
  response: unknown;
  result: TrainingAttempt<unknown>["result"];
  reviewEvidence: TrainingAttempt<unknown>["reviewEvidence"];
  answeredAt: string;
  committedAt: string;
}>): Promise<TrainingAttempt<unknown>> {
  const glossaryAssist = readGlossaryAssist(input.session.id, input.occurrenceId);
  return createTrainingAttempt({
    ...(glossaryAssist ? { glossaryAssist } : {}),
    id: await createAttemptId(input.session.id, input.occurrenceId, input.response),
    sessionId: input.session.id,
    trackId: input.session.trackId,
    modeId: input.session.modeId,
    occurrenceId: input.occurrenceId,
    item: input.item,
    response: input.response,
    result: input.result,
    reviewEvidence: input.reviewEvidence,
    answeredAt: input.answeredAt,
    committedAt: input.committedAt,
  });
}

/** Active learning totals follow durable unit attribution across canonical content revisions. */
export function scopeAttemptsToLearningTrack(attempts: readonly TrainingAttempt<unknown>[], catalog: TrainingCatalog): readonly TrainingAttempt<unknown>[] {
  return attempts.filter((attempt) => classifyTrainingAttemptMode(attempt.trackId, attempt.modeId) === "legacy" && attempt.trackId === catalog.trackId && attempt.item.trackId === catalog.trackId && learningUnitInCurrentCatalog(attempt.reviewEvidence, catalog) !== undefined);
}

/** Queue identity is durable; exact source content is retained for history and audit only. */
export function scopeReviewsToLearningTrack(reviews: readonly ReviewQueueEntry[], catalog: TrainingCatalog): readonly ReviewQueueEntry[] {
  return reviews.filter((entry) => entry.trackId === catalog.trackId && entry.sourceItem.trackId === catalog.trackId);
}

/** Concurrency covers every active record for an attributed unit; legacy rows fall back to their exact retained ref. */
export function reviewConcurrencyKey(entry: ReviewQueueEntry): string {
  const unit = learningUnitIdentity(entry);
  return unit ? JSON.stringify([entry.trackId, "unit", unit.nodeId, unit.mentalUnitId]) : JSON.stringify([entry.trackId, "item", resolvedContentRefKey(entry.sourceItem)]);
}

/** A recorded review need admits one current question; duplicate old question refs do not fan out to an entire unit bank. */
/**
 * Owner decision 04.12.2026 (learning-guidance discovery, opportunity 5): in a review, prefer another
 * question of the same learning unit over the one that created the need, then the least recently
 * answered one, but only in units with at least this many current eligible questions; smaller units
 * keep the pool order.
 */
export const REVIEW_VARIANT_MINIMUM_UNIT_QUESTIONS = 2;

export type ReviewVariantPreference = Readonly<{ attempts: readonly TrainingAttempt<unknown>[] }>;

export function limitQuestionsToReviewNeeds(candidates: readonly TrainingQuestionSummary[], reviews: readonly ReviewQueueEntry[], catalog: TrainingCatalog, preference?: ReviewVariantPreference): readonly TrainingQuestionSummary[] {
  const remaining = new Map<string, number>();
  const sourceQuestionIds = new Map<string, Set<string>>();
  for (const entry of reviews) {
    const unit = learningUnitInCurrentCatalog(entry, catalog);
    if (!unit) continue;
    const key = `unit:${unit.nodeId}:${unit.mentalUnitId}`;
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
    sourceQuestionIds.set(key, (sourceQuestionIds.get(key) ?? new Set()).add(entry.sourceItem.questionId));
  }
  const unitKey = (question: TrainingQuestionSummary): string | undefined => {
    const unit = learningUnitIdentity(canonicalQuestionReviewEvidence(catalog, question));
    return unit ? `unit:${unit.nodeId}:${unit.mentalUnitId}` : undefined;
  };
  if (!preference) {
    return candidates.filter((question) => {
      const key = unitKey(question);
      if (!key) return false;
      const count = remaining.get(key) ?? 0;
      if (!count) return false;
      remaining.set(key, count - 1);
      return true;
    });
  }
  const lastAnsweredMs = new Map<string, number>();
  for (const attempt of preference.attempts) {
    if (attempt.item.trackId !== catalog.trackId) continue;
    const answeredMs = Date.parse(attempt.answeredAt);
    if (Number.isFinite(answeredMs) && answeredMs > (lastAnsweredMs.get(attempt.item.questionId) ?? Number.NEGATIVE_INFINITY)) lastAnsweredMs.set(attempt.item.questionId, answeredMs);
  }
  const byUnit = new Map<string, TrainingQuestionSummary[]>();
  for (const question of candidates) {
    const key = unitKey(question);
    if (!key || !remaining.get(key)) continue;
    byUnit.set(key, [...(byUnit.get(key) ?? []), question]);
  }
  const selected = new Set<string>();
  for (const [key, unitQuestions] of byUnit) {
    const count = remaining.get(key) ?? 0;
    const ordered = unitQuestions.length < REVIEW_VARIANT_MINIMUM_UNIT_QUESTIONS ? unitQuestions : unitQuestions
      .map((question, index) => ({ question, index, isSource: sourceQuestionIds.get(key)?.has(question.questionId) ? 1 : 0, last: lastAnsweredMs.get(question.questionId) ?? Number.NEGATIVE_INFINITY }))
      .sort((left, right) => left.isSource - right.isSource || left.last - right.last || left.index - right.index)
      .map((entry) => entry.question);
    for (const question of ordered.slice(0, count)) selected.add(question.questionId);
  }
  return candidates.filter((question) => selected.has(question.questionId));
}

/** Assign each admitted current question a distinct original queue record in stable due/id order. */
export function reviewNeedForQuestion(question: TrainingQuestionSummary, candidates: readonly TrainingQuestionSummary[], reviews: readonly ReviewQueueEntry[], catalog: TrainingCatalog): ReviewQueueEntry | undefined {
  const evidence = canonicalQuestionReviewEvidence(catalog, question);
  const unit = learningUnitIdentity(evidence);
  const group = unit ? candidates.filter((candidate) => sameCurrentReviewUnit(canonicalQuestionReviewEvidence(catalog, candidate), evidence, catalog)) : candidates.filter((candidate) => candidate.questionId === question.questionId);
  const index = group.findIndex((candidate) => candidate.questionId === question.questionId);
  const matching = reviews.filter((entry) => sameCurrentReviewUnit(entry, evidence, catalog))
    .sort((left, right) => Date.parse(left.dueAt ?? "") - Date.parse(right.dueAt ?? "") || left.id.localeCompare(right.id));
  return index >= 0 ? matching[index] : undefined;
}

export function sameCurrentReviewUnit(review: ReviewEvidence, questionEvidence: ReviewEvidence, catalog: TrainingCatalog): boolean {
  const reviewUnit = learningUnitInCurrentCatalog(review, catalog);
  const questionUnit = learningUnitIdentity(questionEvidence);
  return reviewUnit !== undefined && questionUnit !== undefined && review.sourceItem.trackId === questionEvidence.sourceItem.trackId &&
    reviewUnit.nodeId === questionUnit.nodeId && reviewUnit.mentalUnitId === questionUnit.mentalUnitId;
}

/** Resolves a selected question to the active package's exact pin; callers own selection. */
export function exactCanonicalQuestionRef(catalog: TrainingCatalog, questionId: string): ResolvedContentRef {
  const question = catalog.getQuestion(questionId);
  if (!question || question.trackId !== catalog.trackId) throw new Error("Selected canonical question is unavailable in the exact catalog.");
  return createResolvedContentRef({ trackId: catalog.trackId, questionId: question.questionId, contentVersion: catalog.contentVersion, artifactSha256: catalog.artifactSha256 });
}

/** Evidence for the question as authored in this exact discovery catalog. */
export function canonicalQuestionReviewEvidence(catalog: TrainingCatalog, question: TrainingQuestionSummary): import("../../domain").ReviewEvidence {
  return {
    sourceItem: exactCanonicalQuestionRef(catalog, question.questionId),
    taxonomyOrSkillRefs: [
      { axisId: "node", nodeId: question.nodeId, role: "primary" },
      { axisId: "mental_unit", nodeId: question.mentalUnitId, role: "primary" },
    ],
  };
}

/** Capture exact legacy attribution once, before session fingerprinting; resume never infers it. */
export function createCanonicalReviewSourceSnapshot(entry: ReviewQueueEntry, catalog: TrainingCatalog, source: ReviewSourceSnapshot["source"], now: string): ReviewSourceSnapshot {
  const snapshot = createReviewSourceSnapshot(entry, source, now);
  const legacyUnitProof = createLegacyReviewUnitProof(entry, catalog);
  return legacyUnitProof ? Object.freeze({ ...snapshot, legacyUnitProof }) : snapshot;
}

/** Validate only captured attribution against this session's exact artifact; never infer absent proof on resume. */
export function assertCanonicalReviewSourceProofs(session: TrainingSession, catalog: TrainingCatalog): void {
  const branches = (session.conditionalReinsertSlots ?? []).flatMap(slot => [slot.ordinaryBranch, slot.reviewedVariantBranch, slot.exactSourceBranch].filter(branch => branch !== undefined).map(branch => branch.occurrence));
  for (const occurrence of [...session.itemOrder, ...branches]) {
    const proof = occurrence.reviewSourceSnapshot?.legacyUnitProof;
    if (proof === undefined) continue;
    const question = catalog.getQuestion(occurrence.item.questionId);
    if (!question || !reviewEvidenceMatchesAttempt({ sourceItem: proof.sourceItem, taxonomyOrSkillRefs: [] }, canonicalQuestionReviewEvidence(catalog, question), proof, catalog)) throw new Error("Canonical review source proof is unavailable in the exact session catalog.");
  }
}

/**
 * A node mode is bound to the Free topic; a request may name another topic of the same bundled package.
 * This only chooses the pool: the lifecycle still asks for Premium for every question outside the Free topic.
 */
export function practicePoolForTopic(catalog: TrainingCatalog, mode: ProductModeConfig, request: unknown): readonly TrainingQuestionSummary[] {
  const nodeId = (request as Readonly<{ nodeId?: unknown }> | null | undefined)?.nodeId;
  if (mode.selection.kind !== "node" || nodeId === undefined || nodeId === mode.selection.nodeId) return catalog.getPool(mode.modeId);
  const pool = typeof nodeId === "string" ? catalog.getQuestionsForNode(nodeId) : [];
  if (!pool.length) throw new Error("The requested practice topic is unavailable in this package.");
  return pool;
}

/** The topic a node-mode session was prepared for, read from its own questions; undefined for other modes. */
export function sessionTopicNodeId(catalog: Pick<TrainingCatalog, "getQuestion">, mode: ProductModeConfig, session: TrainingSession): string | undefined {
  if (mode.selection.kind !== "node") return undefined;
  const first = session.itemOrder[0];
  return (first && catalog.getQuestion(first.item.questionId)?.nodeId) ?? mode.selection.nodeId;
}
