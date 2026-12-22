import assert from "node:assert/strict";
import test from "node:test";

import { complexityHandler, type ComplexityQuestion } from "../../content/canonical/interactions/complexity";
import { decisionMatrixHandler, type DecisionMatrixQuestion } from "../../content/canonical/interactions/decisionMatrix";
import { buildPracticeResponseControl, type PracticeComplexityControl } from "../../features/practice/practiceSessionPresentation";
import { projectDimensionReviewControls } from "./dimensionReviewControls";

const dimensions = [
  { dimensionId: "time", label: "Time", values: [{ valueId: "n", text: "O(n)" }, { valueId: "n2", text: "O(n^2)" }, { valueId: "log", text: "O(log n)" }], acceptedValueIds: ["n"], aliases: { linear: "n" } },
  // The same value IDs repeat across parts, so a state must never leak from one part to the other.
  { dimensionId: "space", label: "Space", values: [{ valueId: "one", text: "O(1)" }, { valueId: "n", text: "O(n)" }], acceptedValueIds: ["one"] },
];
const base = { feedback: { reason: "r", details: {} }, prompt: "p", trackId: "t" };
const complexity = { ...base, interaction: { type: "complexity", scoringMethod: "dimension_exact", dimensions }, answer: { type: "complexity", selectedValueIdsByDimension: { time: ["n"], space: ["one"] } } } as unknown as ComplexityQuestion;
const matrix = { ...base, interaction: { type: "decision_matrix", scoringMethod: "dimension_exact", dimensions: dimensions.map(({ aliases: _aliases, ...rest }) => rest) }, answer: { type: "decision_matrix", selectedValueIdsByDimension: { time: ["n"], space: ["one"] } } } as unknown as DecisionMatrixQuestion;

const statesFor = (type: "complexity" | "decision_matrix", selected: Record<string, string[]> | null) => {
  const response = selected && { type, selectedValueIdsByDimension: selected };
  const review = type === "complexity" ? complexityHandler.presentReview(complexity, response, []) : decisionMatrixHandler.presentReview(matrix, response, []);
  const control = buildPracticeResponseControl({ feedbackControls: projectDimensionReviewControls(review.statementRows!), localResponse: null, renderer: { interactionType: type, model: review.model } as never });
  return Object.fromEntries((control.model as PracticeComplexityControl).dimensions.map((dimension) => [dimension.id, dimension.values.map((value) => value.state)]));
};

for (const type of ["complexity", "decision_matrix"] as const) {
  test(`UI-66: ${type} shows the choice and the correct option in every part`, () => {
    assert.deepEqual(statesFor(type, { time: ["n"], space: ["one"] }), { time: ["correct", "not_selected", "not_selected"], space: ["correct", "not_selected"] }, "all correct: one marking per part");
    assert.deepEqual(statesFor(type, { time: ["n2"], space: ["one"] }), { time: ["omitted_correct", "incorrect", "not_selected"], space: ["correct", "not_selected"] }, "one part wrong");
    assert.deepEqual(statesFor(type, { time: ["log"], space: ["n"] }), { time: ["omitted_correct", "not_selected", "incorrect"], space: ["omitted_correct", "incorrect"] }, "all wrong");
    assert.deepEqual(statesFor(type, null), { time: ["omitted_correct", "not_selected", "not_selected"], space: ["omitted_correct", "not_selected"] }, "an unanswered question never claims a choice");
  });
}

test("UI-66: an accepted alias counts as the correct choice", () => {
  assert.deepEqual(statesFor("complexity", { time: ["linear"], space: ["one"] }).time, ["correct", "not_selected", "not_selected"]);
});

test("UI-66: before the answer is checked the renderer carries no result and no key", () => {
  const model = complexityHandler.present(complexity, null, []);
  assert.doesNotMatch(JSON.stringify(model), /accepted|correct/i);
  const control = buildPracticeResponseControl({ localResponse: null, renderer: { interactionType: "complexity", model } as never });
  assert.ok((control.model as PracticeComplexityControl).dimensions.every((dimension) => dimension.values.every((value) => value.state === undefined)));
});
