import type { TrainingSession } from "../../domain";
import { loadActiveTrainingSession } from "../learningReadModels";
import { getForegroundSessionTimerFacade } from "../trainingLifecycle/ForegroundSessionTimerFacade";
import { getTrainingLifecycleUseCases } from "../trainingLifecycle/applicationLifecycle";
import { TrainingApplicationFailure } from "../trainingLifecycle/contracts";

export type ConflictingSessionAbandonPorts = Readonly<{
  loadActiveSession: () => Promise<TrainingSession | null>;
  leaveForeground: (session: TrainingSession) => Promise<unknown>;
  abandon: (sessionId: string) => Promise<TrainingSession>;
}>;

/**
 * Ends the exact active session that blocks a new start, in any track (W5). This is the ordinary abandonment
 * ("End session" inside a session): only the session status changes, attempts and saved answers stay.
 * A foreground-timed session checkpoints its timer first; nothing is ended if another session became active.
 */
export async function abandonConflictingSessionWith(ports: ConflictingSessionAbandonPorts, expected: Pick<TrainingSession, "id">): Promise<TrainingSession> {
  const active = await ports.loadActiveSession();
  if (!active || active.id !== expected.id) {
    throw new TrainingApplicationFailure("active_session_conflict", "The session shown is no longer the active session.");
  }
  const timer = active.configurationSnapshot.timer;
  if (timer === "elapsedForeground" || timer === "countdownForeground") await ports.leaveForeground(active);
  return ports.abandon(active.id);
}

export function abandonConflictingTrainingSession(expected: Pick<TrainingSession, "id">): Promise<TrainingSession> {
  return abandonConflictingSessionWith({
    abandon: (sessionId) => getTrainingLifecycleUseCases().abandonActiveSession({ sessionId }),
    leaveForeground: (session) => getForegroundSessionTimerFacade().leaveForeground(session),
    loadActiveSession: loadActiveTrainingSession,
  }, expected);
}
