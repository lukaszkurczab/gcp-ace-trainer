/** Previous or Next tapped while the answer on screen is still being saved. */
export type ExamQueuedStep = Readonly<{ fromOccurrenceId: string; index: number }>;

export type ExamQueuedStepDecision = Readonly<{ kind: "wait" } | { kind: "drop" } | { index: number; kind: "go" }>;

/**
 * The step runs only once its save is confirmed. A failed save, or a question that changed in the
 * meantime, drops it: the person stays on the question and sees the error.
 */
export function resolveExamQueuedStep(input: Readonly<{
  actionPending: boolean;
  currentOccurrenceId: string | null;
  queued: ExamQueuedStep;
  saveUnconfirmed: boolean;
}>): ExamQueuedStepDecision {
  if (input.actionPending) return { kind: "wait" };
  if (input.saveUnconfirmed || input.currentOccurrenceId !== input.queued.fromOccurrenceId) return { kind: "drop" };
  return { index: input.queued.index, kind: "go" };
}
