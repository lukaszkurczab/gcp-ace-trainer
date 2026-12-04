import type { TrainingAttempt } from "../../domain";
import { indexCaseRecipes } from "../../content/canonical/caseRecipe";

type Question = Readonly<{ questionId: string; trackId: string; nodeId: string; mentalUnitId: string }>;

export class MixedPracticeUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MixedPracticeUnavailableError";
  }
}

const unitKey = (question: Pick<Question, "nodeId" | "mentalUnitId">) => `${question.nodeId}\u0000${question.mentalUnitId}`;

/**
 * Owner decision 04.12.2026 (interleaving). Mental units the learner practiced: units with at least one
 * committed attempt on a question that still exists in `scope`. Matching is by current question identity,
 * not by content pin, so a content correction does not erase what the learner already practiced.
 */
export function practicedUnitKeys(scope: readonly Question[], attempts: readonly TrainingAttempt<unknown>[], trackId: string): ReadonlySet<string> {
  const byId = new Map(scope.map((question) => [question.questionId, question]));
  const units = new Set<string>();
  for (const attempt of attempts) {
    if (attempt.trackId !== trackId || attempt.item.trackId !== trackId) continue;
    const question = byId.get(attempt.item.questionId);
    if (question) units.add(unitKey(question));
  }
  return units;
}

/** Mixed Practice uses standalone questions only: steps of an authored case never enter its scope. */
export function standaloneMixedPracticeScope<Q extends Question>(scope: readonly Q[], catalogQuestions: Parameters<typeof indexCaseRecipes>[0]): readonly Q[] {
  const caseQuestionIds = new Set(indexCaseRecipes(catalogQuestions).flatMap((recipe) => recipe.steps.map((step) => step.questionId)));
  return Object.freeze(scope.filter((question) => !caseQuestionIds.has(question.questionId)));
}

/**
 * Interleaved selection over practiced units: units in order of least recent practice, one question per
 * unit in turn, never two consecutive questions of one unit (selection stops when a single unit is left).
 * Within a unit: questions not yet answered first (pool order), then the least recently answered.
 */
export function selectMixedPracticeQuestions<Q extends Question>(input: Readonly<{
  scope: readonly Q[];
  attempts: readonly TrainingAttempt<unknown>[];
  trackId: string;
  requestedLength: number;
  minimumActualLength: number;
  minimumPracticedUnits: number;
}>): readonly Q[] {
  const { scope, trackId } = input;
  if (!Number.isSafeInteger(input.requestedLength) || input.requestedLength <= 0) throw new Error("Mixed practice length is invalid.");
  const seen = new Set<string>();
  for (const question of scope) {
    if (question.trackId !== trackId || seen.has(question.questionId)) throw new Error("Mixed practice scope has invalid or duplicate questions.");
    seen.add(question.questionId);
  }
  const byId = new Map(scope.map((question) => [question.questionId, question]));
  const lastAnsweredByQuestion = new Map<string, string>();
  const lastPracticedByUnit = new Map<string, string>();
  for (const attempt of input.attempts) {
    if (attempt.trackId !== trackId || attempt.item.trackId !== trackId) continue;
    const question = byId.get(attempt.item.questionId);
    if (!question) continue;
    const at = attempt.committedAt;
    if ((lastAnsweredByQuestion.get(question.questionId) ?? "") < at) lastAnsweredByQuestion.set(question.questionId, at);
    const key = unitKey(question);
    if ((lastPracticedByUnit.get(key) ?? "") < at) lastPracticedByUnit.set(key, at);
  }
  if (lastPracticedByUnit.size < input.minimumPracticedUnits) throw new MixedPracticeUnavailableError("Mixed practice needs more practiced units.");

  const poolIndex = new Map(scope.map((question, index) => [question.questionId, index]));
  const queues = new Map<string, Q[]>();
  for (const question of scope) {
    const key = unitKey(question);
    if (!lastPracticedByUnit.has(key)) continue;
    const queue = queues.get(key) ?? [];
    queue.push(question);
    queues.set(key, queue);
  }
  for (const queue of queues.values()) {
    queue.sort((left, right) => {
      const leftAt = lastAnsweredByQuestion.get(left.questionId);
      const rightAt = lastAnsweredByQuestion.get(right.questionId);
      if (leftAt === undefined && rightAt !== undefined) return -1;
      if (leftAt !== undefined && rightAt === undefined) return 1;
      if (leftAt !== undefined && rightAt !== undefined && leftAt !== rightAt) return leftAt < rightAt ? -1 : 1;
      return poolIndex.get(left.questionId)! - poolIndex.get(right.questionId)!;
    });
  }
  const unitOrder = [...queues.keys()].sort((left, right) => {
    const leftAt = lastPracticedByUnit.get(left)!;
    const rightAt = lastPracticedByUnit.get(right)!;
    return leftAt === rightAt ? (left < right ? -1 : left > right ? 1 : 0) : leftAt < rightAt ? -1 : 1;
  });

  const selected: Q[] = [];
  let previousUnit: string | null = null;
  while (selected.length < input.requestedLength) {
    const open = unitOrder.filter((key) => queues.get(key)!.length > 0);
    if (open.length === 0 || (open.length === 1 && open[0] === previousUnit)) break;
    let progressed = false;
    for (const key of open) {
      if (selected.length >= input.requestedLength) break;
      if (key === previousUnit) continue;
      const question = queues.get(key)!.shift();
      if (!question) continue;
      selected.push(question);
      previousUnit = key;
      progressed = true;
    }
    if (!progressed) break;
  }
  if (selected.length < Math.min(input.minimumActualLength, input.requestedLength)) throw new MixedPracticeUnavailableError("Mixed practice has too few questions in practiced units.");
  return Object.freeze(selected);
}

/** Resume check: an interleaved plan never repeats a question and never puts one unit twice in a row. */
export function isInterleavedPlan(questions: readonly Pick<Question, "questionId" | "nodeId" | "mentalUnitId">[]): boolean {
  if (new Set(questions.map((question) => question.questionId)).size !== questions.length) return false;
  if (new Set(questions.map(unitKey)).size < 2) return false;
  return questions.every((question, index) => index === 0 || unitKey(question) !== unitKey(questions[index - 1]!));
}
