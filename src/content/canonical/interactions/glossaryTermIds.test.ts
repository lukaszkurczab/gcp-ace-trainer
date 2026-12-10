import assert from "node:assert/strict";
import test from "node:test";

import { validateQuestionBase } from "./validation";

const base = (extra: Record<string, unknown>) => ({
  questionId: "q1", trackId: "t", nodeId: "n", mentalUnitId: "m", prompt: "p", difficulty: null, answer: {}, feedback: {},
  interaction: { type: "choice_single" }, ...extra,
});
const errorsFor = (extra: Record<string, unknown>) => { const errors: string[] = []; validateQuestionBase(base(extra), "choice_single", errors); return errors.filter((error) => error.includes("glossaryTermIds")); };

test("question.glossaryTermIds is an allowed optional field", () => {
  assert.deepEqual(errorsFor({}), []);
  assert.deepEqual(errorsFor({ glossaryTermIds: ["amortized-analysis", "big-o"] }), []);
});

test("question.glossaryTermIds must be a non-empty, duplicate-free list of kebab-case ids", () => {
  assert.ok(errorsFor({ glossaryTermIds: [] }).length > 0);
  assert.ok(errorsFor({ glossaryTermIds: ["a", "a"] }).length > 0);
  assert.ok(errorsFor({ glossaryTermIds: ["Not Kebab"] }).length > 0);
  assert.ok(errorsFor({ glossaryTermIds: "big-o" }).length > 0);
});
