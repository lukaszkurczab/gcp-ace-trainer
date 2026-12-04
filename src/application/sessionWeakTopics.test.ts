import assert from "node:assert/strict";
import test from "node:test";

import { projectSessionWeakTopics } from "./sessionWeakTopics";

const nodes: Record<string, string> = { q1: "iam", q2: "iam", q3: "iam", q4: "network", q5: "network", q6: "storage", q7: "storage", q8: "compute" };
const nodeIdForQuestion = (questionId: string) => nodes[questionId];

test("ranks topics by items that were not fully correct, then by share, keeping session order on ties", () => {
  const items = [
    { questionId: "q1", result: "incorrect" }, { questionId: "q2", result: "partial" }, { questionId: "q3", result: "correct" },
    { questionId: "q4", result: "incorrect" }, { questionId: "q5", result: "unanswered" },
    { questionId: "q6", result: "incorrect" }, { questionId: "q7", result: "correct" },
    { questionId: "q8", result: "correct" },
  ];
  assert.deepEqual(projectSessionWeakTopics({ items, nodeIdForQuestion }), [
    { nodeId: "network", missedCount: 2, totalCount: 2 },
    { nodeId: "iam", missedCount: 2, totalCount: 3 },
    { nodeId: "storage", missedCount: 1, totalCount: 2 },
  ]);
  assert.deepEqual(projectSessionWeakTopics({ items, nodeIdForQuestion, limit: 1 }), [{ nodeId: "network", missedCount: 2, totalCount: 2 }]);
});

test("topics answered fully correctly are not listed", () => {
  const items = [{ questionId: "q1", result: "correct" }, { questionId: "q4", result: "correct" }, { questionId: "q6", result: "incorrect" }];
  assert.deepEqual(projectSessionWeakTopics({ items, nodeIdForQuestion }), [{ nodeId: "storage", missedCount: 1, totalCount: 1 }]);
});

test("a single-topic session has nothing to compare", () => {
  const items = [{ questionId: "q1", result: "incorrect" }, { questionId: "q2", result: "incorrect" }];
  assert.deepEqual(projectSessionWeakTopics({ items, nodeIdForQuestion }), []);
});

test("items without a known topic are ignored", () => {
  const items = [{ questionId: "unknown", result: "incorrect" }, { questionId: "q1", result: "incorrect" }, { questionId: "q4", result: "correct" }];
  assert.deepEqual(projectSessionWeakTopics({ items, nodeIdForQuestion }), [{ nodeId: "iam", missedCount: 1, totalCount: 1 }]);
});
