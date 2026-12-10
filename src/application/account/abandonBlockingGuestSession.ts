import type { TrainingSession } from "../../domain";
import { getForegroundSessionTimerFacade } from "../trainingLifecycle/ForegroundSessionTimerFacade";
import { loadActiveTrainingSession } from "../learningReadModels";
import { getTrainingLifecycleUseCases } from "../trainingLifecycle/applicationLifecycle";

/**
 * UI-04: closes the unfinished guest session that blocks account adoption. This is the ordinary abandonment
 * (same path as "End session" inside a session): only the session status changes, attempts and results stay.
 * The exact session shown to the user must still be the active one, otherwise nothing is ended.
 */
export async function abandonBlockingGuestSession(expected: Pick<TrainingSession, "id">): Promise<TrainingSession> {
  const active = await loadActiveTrainingSession();
  if (!active || active.id !== expected.id) throw new Error("The session shown is no longer the active guest session.");
  await getForegroundSessionTimerFacade().leaveForeground(active);
  return getTrainingLifecycleUseCases().abandonActiveSession({ sessionId: expected.id });
}
