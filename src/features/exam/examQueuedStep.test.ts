import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { resolveExamQueuedStep } from "./examQueuedStep";

const queued = { fromOccurrenceId: "occurrence-1", index: 1 } as const;
const saved = { actionPending: false, currentOccurrenceId: "occurrence-1", queued, saveUnconfirmed: false } as const;

test("a step tapped during a save waits for it and then runs once", () => {
  assert.deepEqual(resolveExamQueuedStep({ ...saved, actionPending: true, saveUnconfirmed: true }), { kind: "wait" });
  assert.deepEqual(resolveExamQueuedStep(saved), { index: 1, kind: "go" });
});

test("a failed save or a changed question drops the step", () => {
  assert.deepEqual(resolveExamQueuedStep({ ...saved, saveUnconfirmed: true }), { kind: "drop" });
  assert.deepEqual(resolveExamQueuedStep({ ...saved, currentOccurrenceId: "occurrence-2" }), { kind: "drop" });
  assert.deepEqual(resolveExamQueuedStep({ ...saved, currentOccurrenceId: null }), { kind: "drop" });
});

test("only answer and flag saves keep Previous and Next available", () => {
  const screen = readFileSync("src/features/exam/ExamScreen.tsx", "utf8");
  assert.equal(screen.match(/await performWrite\(async/g)?.length, 2);
  assert.match(screen, /const stepDisabled = \(actionPending && !writeInFlight\) \|\| resolutionRequired;/);
  assert.match(screen, /onPress=\{\(\) => stepTo\(projection\.ordinal\)\}/);
  assert.match(screen, /onPress=\{\(\) => stepTo\(projection\.ordinal - 2\)\}/);
});
