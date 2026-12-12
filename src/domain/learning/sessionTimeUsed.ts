import type { TrainingSession } from "./trainingSession";

/**
 * Time a finished session took. Sessions with an absolute deadline run on the wall clock and never
 * record foreground time, so theirs is start to finish, at most up to the deadline.
 */
export function sessionTimeUsedMs(
  session: Pick<TrainingSession, "activeForegroundMs" | "completedAt" | "configurationSnapshot" | "startedAt">,
): number {
  if (session.configurationSnapshot.timer !== "absoluteDeadline") return session.activeForegroundMs;
  const startedAt = Date.parse(session.startedAt);
  const completedAt = Date.parse(session.completedAt ?? "");
  if (!Number.isFinite(startedAt) || !Number.isFinite(completedAt)) return session.activeForegroundMs;
  const deadlineAt = Date.parse(String(session.configurationSnapshot.timerDeadlineAt));
  return Math.max(0, (Number.isFinite(deadlineAt) ? Math.min(completedAt, deadlineAt) : completedAt) - startedAt);
}
