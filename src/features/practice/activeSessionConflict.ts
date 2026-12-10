import type { TFunction } from "i18next";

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

