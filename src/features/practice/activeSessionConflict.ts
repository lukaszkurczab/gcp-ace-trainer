import type { TFunction } from "i18next";

import { ROUTES } from "../../constants";
import type { RootStackParamList } from "../../navigation/types";
import { CODING_INTERVIEW_TRACK_ID, getTrackDisplay, getTrackRegistration, type TrackId, type TrainingSession } from "../../domain";
import { getAlgorithmMode, isAlgorithmModeId } from "../../tracks/coding-interview";
import { ALGORITHM_MODE_IDS } from "../../tracks/coding-interview/domain";
import { CERTIFICATION_MODES, isCertificationPracticeModeId } from "../../tracks/certification";
import { isDesignInterviewModeId } from "../../tracks/design-interview";
import { modeLabel } from "../home/tabs/activityPresentation";
import { buildCertificationPracticeResumeRoute, buildDesignInterviewPracticeResumeRoute, buildDesignInterviewSimulationResumeRoute, buildPracticeSessionConfig, type PracticeSessionRouteParams } from "./sessionConfig";

/** True when starting `requestedModeId` in `requestedTrackId` would collide with another active session. */
export function isActiveSessionConflict(active: TrainingSession | null | undefined, requestedModeId: string, requestedTrackId: TrackId = CODING_INTERVIEW_TRACK_ID): active is TrainingSession {
  return Boolean(active) && (active!.trackId !== requestedTrackId || active!.modeId !== requestedModeId);
}

/** True when starting `requestedModeId` in the Algorithms track would collide with another active session. */
export function isAlgorithmsSessionConflict(active: TrainingSession | null | undefined, requestedModeId: string): active is TrainingSession {
  return isActiveSessionConflict(active, requestedModeId, CODING_INTERVIEW_TRACK_ID);
}

export type ConflictResumeTarget =
  | Readonly<{ kind: "practice"; params: PracticeSessionRouteParams }>
  | Readonly<{ kind: "interview_simulation"; profileId: string }>
  | Readonly<{ kind: "interview_simulation_unavailable" }>
  | Readonly<{ kind: "certification_exam"; trackId: TrackId; sessionId: string }>
  | Readonly<{ kind: "design_simulation"; params: RootStackParamList[typeof ROUTES.DESIGN_INTERVIEW_SIMULATION] }>
  | Readonly<{ kind: "home" }>;

/**
 * Where "Resume" leads for the conflicting session; shared by the pre-entry dialog and the route fallback screen.
 * Sessions of another track resume through their own exact resume route (the session route dispatches by trackId).
 */
export function resolveConflictResumeTarget(session: TrainingSession, params: PracticeSessionRouteParams): ConflictResumeTarget {
  if (session.trackId === CODING_INTERVIEW_TRACK_ID && isAlgorithmModeId(session.modeId)) {
    if (session.modeId === ALGORITHM_MODE_IDS.interviewSimulation) {
      const profileId = session.configurationSnapshot.simulationProfileId;
      return typeof profileId === "string" ? { kind: "interview_simulation", profileId } : { kind: "interview_simulation_unavailable" };
    }
    if (params.trackId === CODING_INTERVIEW_TRACK_ID) return { kind: "practice", params: { ...params, mode: session.modeId } };
    try {
      // From another track: the same route Today uses to resume this Algorithms session.
      const feedbackMode = session.configurationSnapshot.feedbackMode === "atSessionEnd" ? "atSessionEnd" : "afterEachAnswer";
      return { kind: "practice", params: buildPracticeSessionConfig({ feedbackMode, mode: session.modeId, source: "home", topicId: "complexity_and_constraints", trackId: CODING_INTERVIEW_TRACK_ID }) };
    } catch { return { kind: "home" }; }
  }
  try {
    const family = getTrackRegistration(session.trackId).familyId;
    if (family === "certification" && isCertificationPracticeModeId(session.modeId)) return { kind: "practice", params: buildCertificationPracticeResumeRoute(session) };
    if (family === "certification" && session.modeId === "certification-exam-simulation") return { kind: "certification_exam", trackId: session.trackId, sessionId: session.id };
    if (family === "design_interview" && isDesignInterviewModeId(session.modeId)) return session.modeId === "design-interview-simulation"
      ? { kind: "design_simulation", params: buildDesignInterviewSimulationResumeRoute(session).params }
      : { kind: "practice", params: buildDesignInterviewPracticeResumeRoute(session) };
  } catch {
    // An exact resume route could not be rebuilt; Today of the session's track offers the resume instead.
  }
  return { kind: "home" };
}

/** English title (translation key) of a session mode in any track. */
export function sessionModeTitle(modeId: string): string {
  if (isAlgorithmModeId(modeId)) return getAlgorithmMode(modeId).title;
  return CERTIFICATION_MODES.find((mode) => mode.id === modeId)?.title ?? modeLabel(modeId);
}

/** Translated mode title; a session of another track also names that track, e.g. "Focus Practice (Azure Administrator AZ-104)". */
export function conflictSessionLabel(session: Pick<TrainingSession, "modeId" | "trackId">, t: TFunction, requestedTrackId?: TrackId): string {
  const mode = t(sessionModeTitle(session.modeId));
  const track = conflictSessionTrack(session, requestedTrackId);
  return track === null ? mode : `${mode} (${track})`;
}

/** Short title of the session's track when it differs from the requested one, else null. */
function conflictSessionTrack(session: Pick<TrainingSession, "trackId">, requestedTrackId?: TrackId): string | null {
  if (requestedTrackId === undefined || session.trackId === requestedTrackId) return null;
  try { return getTrackDisplay(session.trackId).shortTitle; } catch { return null; }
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
  requestedTrackId?: TrackId;
  onResume: () => void;
  onEndAndStart: () => void;
}>): void {
  const { alert, t, active, requestedModeTitle } = input;
  const mode = t(sessionModeTitle(active.modeId));
  const next = t(requestedModeTitle);
  const track = conflictSessionTrack(active, input.requestedTrackId);
  alert(
    // W11/W11b (owner): the title stays generic and the buttons short; the session, its track and the requested
    // mode are named once, in the message.
    t("Session in progress"),
    track === null
      ? t("{{mode}} is still open. Resume it, or end it and start {{next}}. Your saved answers stay.", { mode, next })
      : t("{{mode}} in {{track}} is still open. Resume it, or end it and start {{next}}. Your saved answers stay.", { mode, next, track }),
    [
      { text: t("Resume session"), isPreferred: true, onPress: input.onResume },
      { text: t("End and start new"), style: "destructive", onPress: input.onEndAndStart },
      { text: t("Cancel"), style: "cancel" },
    ],
  );
}

/**
 * Entry guard for "Start session": opens the session route directly when nothing conflicts, otherwise asks first.
 * "End and start" ends the exact conflicting session (in any track) and opens the route only after that succeeded,
 * so the route never asks again; a failure keeps the session and shows one error. Failures to read the active
 * session fall back to opening the route, whose own conflict screen remains the safety net.
 */
export async function openPracticeSessionOrAskAboutConflict(input: Readonly<{
  alert: ConflictAlert;
  abandonActiveSession: (session: TrainingSession) => Promise<unknown>;
  loadActiveSession: () => Promise<TrainingSession | null>;
  open: () => void;
  params: PracticeSessionRouteParams;
  resume: (session: TrainingSession) => void;
  t: TFunction;
}>): Promise<void> {
  let active: TrainingSession | null;
  try { active = await input.loadActiveSession(); } catch { input.open(); return; }
  if (!isActiveSessionConflict(active, input.params.mode, input.params.trackId)) { input.open(); return; }
  const conflicting = active;
  presentActiveSessionConflictDialog({
    active: conflicting,
    alert: input.alert,
    onEndAndStart: () => {
      void input.abandonActiveSession(conflicting).then(
        () => input.open(),
        () => input.alert(input.t("We couldn't end the session. Try again."), "", [{ text: input.t("Close"), style: "cancel" }]),
      );
    },
    onResume: () => input.resume(conflicting),
    requestedModeTitle: sessionModeTitle(input.params.mode),
    requestedTrackId: input.params.trackId,
    t: input.t,
  });
}

/**
 * "Resume" for a conflicting session: a session of another track first becomes the active track (so Today and
 * Practice follow it), then its own exact route opens. Without an exact route, Today of that track offers the resume.
 */
type ResumeRoutes = Pick<RootStackParamList, typeof ROUTES.PRACTICE_SESSION | typeof ROUTES.ALGORITHMS_INTERVIEW_SIMULATION | typeof ROUTES.DESIGN_INTERVIEW_SIMULATION | typeof ROUTES.EXAM>;
type ResumeRouteCall = {
  (name: typeof ROUTES.PRACTICE_SESSION, params: ResumeRoutes[typeof ROUTES.PRACTICE_SESSION]): void;
  (name: typeof ROUTES.ALGORITHMS_INTERVIEW_SIMULATION, params: ResumeRoutes[typeof ROUTES.ALGORITHMS_INTERVIEW_SIMULATION]): void;
  (name: typeof ROUTES.DESIGN_INTERVIEW_SIMULATION, params: ResumeRoutes[typeof ROUTES.DESIGN_INTERVIEW_SIMULATION]): void;
  (name: typeof ROUTES.EXAM, params: ResumeRoutes[typeof ROUTES.EXAM]): void;
};
/** The routes a conflicting session resumes on, typed like the app stack, so screens pass their own `navigation`. */
export type ConflictResumeNavigation = Readonly<{
  navigate: ResumeRouteCall & ((name: typeof ROUTES.HOME) => void);
  replace?: ResumeRouteCall;
}>;

export async function resumeConflictingSession(input: Readonly<{
  navigation: ConflictResumeNavigation;
  params: PracticeSessionRouteParams;
  /** Replace the current route instead of pushing (a route-level conflict screen); Today is always navigated to. */
  replace?: boolean;
  selectTrack: (trackId: TrackId) => Promise<void>;
  session: TrainingSession;
}>): Promise<ConflictResumeTarget> {
  if (input.session.trackId !== input.params.trackId) {
    try { await input.selectTrack(input.session.trackId); } catch { /* The route still opens by the session's own trackId. */ }
  }
  const target = resolveConflictResumeTarget(input.session, input.params);
  navigateToConflictResumeTarget(input.navigation, target, input.replace === true);
  return target;
}

/** Opens the conflicting session's own route. */
export function navigateToConflictResumeTarget(navigation: ConflictResumeNavigation, target: ConflictResumeTarget, replace = false): void {
  const open = replace && navigation.replace ? navigation.replace : navigation.navigate;
  if (target.kind === "practice") open(ROUTES.PRACTICE_SESSION, target.params);
  else if (target.kind === "interview_simulation") open(ROUTES.ALGORITHMS_INTERVIEW_SIMULATION, { profileId: target.profileId });
  else if (target.kind === "design_simulation") open(ROUTES.DESIGN_INTERVIEW_SIMULATION, target.params);
  else if (target.kind === "certification_exam") open(ROUTES.EXAM, { trackId: target.trackId, expectedSessionId: target.sessionId });
  else navigation.navigate(ROUTES.HOME);
}
