import { createTrainingSession, type TrainingSession } from "../domain";
import { createContentSessionPlanFingerprint } from "../content/application/contentSessionIdentity";
import { prepareCanonicalOptionOrder } from "../application/canonical/canonicalOptionOrder";
import type { Question } from "../content/canonical";

/**
 * Test-only: places an exact catalog question at one occurrence of a prepared
 * plan and re-derives its option order and plan fingerprint. Use it when a
 * regression needs a specific interaction type that the mode's selector is not
 * guaranteed to place at a fixed position (the selector is seeded per session).
 * Conditional reinsert slots are dropped because they reference the replaced item.
 */
export async function withQuestionAtOccurrence(session: TrainingSession, question: Question, index = 0): Promise<TrainingSession> {
  const target = session.itemOrder[index];
  if (!target) throw new Error("Plan has no occurrence at the requested index.");
  const itemOrder = session.itemOrder.map((entry, position) => position === index
    ? { ...entry, item: { ...entry.item, questionId: question.questionId } }
    : entry);
  const optionOrderByOccurrence = {
    ...session.optionOrderByOccurrence,
    [target.occurrenceId]: prepareCanonicalOptionOrder(question, target.occurrenceId, itemOrder[index]!.item),
  };
  const base = createTrainingSession({ ...session, itemOrder, optionOrderByOccurrence, conditionalReinsertSlots: [], planFingerprint: undefined, taxonomyVersion: undefined });
  return createTrainingSession({ ...base, taxonomyVersion: "canonical-content-v1", planFingerprint: await createContentSessionPlanFingerprint({ ...base, taxonomyVersion: "canonical-content-v1" }) });
}

/** First 4-element ordering question whose authored broken-relation messages cover exactly its adjacent pairs. */
export function findAdjacentRelationOrderingQuestion(questions: readonly Question[]): Extract<Question, { interaction: { type: "ordering" } }> {
  const found = questions.find((question) => {
    if (question.interaction.type !== "ordering" || question.answer.type !== "ordering") return false;
    const order = question.answer.orderedElementIds;
    const relations = (question.feedback.messages ?? []).filter((message) => message.kind === "broken_relation").map((message) => message.targetId).sort();
    const pairs = order.slice(0, -1).map((id, position) => `${id}->${order[position + 1]}`).sort();
    return order.length === 4 && JSON.stringify(relations) === JSON.stringify(pairs);
  });
  if (!found) throw new Error("Current bank has no 4-element ordering question with authored adjacent relations.");
  return found as Extract<Question, { interaction: { type: "ordering" } }>;
}

/** Test-only: the exact correct canonical response for any current question type. */
export function correctCanonicalResponse(question: Question): unknown {
  const answer = question.answer;
  if (answer.type === "choice_single") return { type: "choice_single", optionId: answer.optionId };
  if (answer.type === "choice_multiple") return { type: "choice_multiple", optionIds: [...answer.optionIds] };
  if (answer.type === "ordering") return { type: "ordering", orderedElementIds: [...answer.orderedElementIds] };
  return { type: answer.type, selectedValueIdsByDimension: Object.fromEntries(Object.entries(answer.selectedValueIdsByDimension).map(([dimensionId, valueIds]) => [dimensionId, [...valueIds]])) };
}
