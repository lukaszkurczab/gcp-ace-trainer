import type { TFunction } from "i18next";

import { ROUTES } from "../../constants";
import { CODING_INTERVIEW_TRACK_ID, type TrainingSession } from "../../domain";
import { getAlgorithmMode, isAlgorithmModeId } from "../../tracks/coding-interview";
import { ALGORITHM_MODE_IDS } from "../../tracks/coding-interview/domain";
import type { PracticeSessionRouteParams } from "./sessionConfig";

/** True when starting `requestedModeId` in the Algorithms track would collide with another active session. */
export function isAlgorithmsSessionConflict(active: TrainingSession | null | undefined, requestedModeId: string): active is TrainingSession {
  return Boolean(active) && (active!.trackId !== CODING_INTERVIEW_TRACK_ID || active!.modeId !== requestedModeId);
}

export type ConflictResumeTarget =
  | Readonly<{ kind: "practice"; params: PracticeSessionRouteParams }>
  | Readonly<{ kind: "interview_simulation"; profileId: string }>
  | Readonly<{ kind: "interview_simulation_unavailable" }>
  | Readonly<{ kind: "home" }>;

/** Where "Resume" leads for the conflicting session; shared by the pre-entry dialog and the route fallback screen. */
export function resolveConflictResumeTarget(session: TrainingSession, params: PracticeSessionRouteParams): ConflictResumeTarget {
  if (!isAlgorithmModeId(session.modeId)) return { kind: "home" };
  if (session.modeId === ALGORITHM_MODE_IDS.interviewSimulation) {
    const profileId = session.configurationSnapshot.simulationProfileId;
    return typeof profileId === "string" ? { kind: "interview_simulation", profileId } : { kind: "interview_simulation_unavailable" };
  }
  return { kind: "practice", params: { ...params, mode: session.modeId } };
}

export function activeSessionModeTitle(session: TrainingSession): string {
  return isAlgorithmModeId(session.modeId) ? getAlgorithmMode(session.modeId).title : "another learning session";
}

type AlertButton = Readonly<{ text: string; style?: "default" | "cancel" | "destructive"; isPreferred?: boolean; onPress?: () => void }>;
export type ConflictAlert = (title: string, message: string, buttons: readonly AlertButton[]) => void;

/**
 * One dialog before entering the session route: Resume (safe, preferred), End and start (destructive text),
 * Cancel (dismiss). The dialog is the single confirmation of ending the active session.
 */
export function presentActiveSessionConflictDialog(input: Readonly<{
  alert: ConflictAlert;
  t: TFunction;
  active: TrainingSession;
  requestedModeTitle: string;
  onResume: () => void;
  onEndAndStart: () => void;
}>): void {
  const { alert, t, active, requestedModeTitle } = input;
  const activeTitle = t(activeSessionModeTitle(active));
  alert(
    t("{{mode}} is in progress", { mode: activeTitle }),
    t("This ends the active {{mode}} session. You won't be able to resume it. Your saved answers remain available.", { mode: activeTitle }),
    [
      { text: t("Resume {{mode}}", { mode: activeTitle }), isPreferred: true, onPress: input.onResume },
      { text: t("End and start {{mode}}", { mode: t(requestedModeTitle) }), style: "destructive", onPress: input.onEndAndStart },
      { text: t("Cancel"), style: "cancel" },
    ],
  );
}


/**
 * Entry guard for "Start session" in the Algorithms track: opens the session route directly when nothing
 * conflicts, otherwise asks first. Failures to read the active session fall back to opening the route, whose
 * own conflict screen remains the safety net.
 */
export async function openPracticeSessionOrAskAboutConflict(input: Readonly<{
  alert: ConflictAlert;
  abandonActiveSession: () => Promise<unknown>;
  loadActiveSession: () => Promise<TrainingSession | null>;
  open: () => void;
  params: PracticeSessionRouteParams;
  resume: (target: ConflictResumeTarget) => void;
  t: TFunction;
}>): Promise<void> {
  let active: TrainingSession | null;
  try { active = await input.loadActiveSession(); } catch { input.open(); return; }
  if (!isAlgorithmsSessionConflict(active, input.params.mode)) { input.open(); return; }
  const conflicting = active;
  presentActiveSessionConflictDialog({
    active: conflicting,
    alert: input.alert,
    onEndAndStart: () => { void input.abandonActiveSession().catch(() => undefined).finally(input.open); },
    onResume: () => input.resume(resolveConflictResumeTarget(conflicting, input.params)),
    requestedModeTitle: isAlgorithmModeId(input.params.mode) ? getAlgorithmMode(input.params.mode).title : "another learning session",
    t: input.t,
  });
}

/** Opens the conflicting session's own route (used by the dialog's Resume). */
export function navigateToConflictResumeTarget(navigation: unknown, target: ConflictResumeTarget): void {
  const { navigate } = navigation as { navigate: (name: string, params?: unknown) => void };
  if (target.kind === "practice") navigate(ROUTES.PRACTICE_SESSION, target.params);
  else if (target.kind === "interview_simulation") navigate(ROUTES.ALGORITHMS_INTERVIEW_SIMULATION, { profileId: target.profileId });
  else navigate(ROUTES.HOME);
}
