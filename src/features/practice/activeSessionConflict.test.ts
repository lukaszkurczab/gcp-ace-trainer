import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { CODING_INTERVIEW_TRACK_ID, type TrackId, type TrainingSession } from "../../domain";
import { ALGORITHM_MODE_IDS } from "../../tracks/coding-interview/domain";
import { ROUTES } from "../../constants";
import { conflictSessionLabel, isActiveSessionConflict, isAlgorithmsSessionConflict, openPracticeSessionOrAskAboutConflict, presentActiveSessionConflictDialog, resolveConflictResumeTarget, resumeConflictingSession, sessionModeTitle } from "./activeSessionConflict";

const AZ_104 = "microsoft-azure-administrator-associate-az-104" as TrackId;

const session = (modeId: string, extra: Record<string, unknown> = {}) => ({ id: "s1", trackId: CODING_INTERVIEW_TRACK_ID, modeId, configurationSnapshot: extra }) as unknown as TrainingSession;
const t = ((key: string, options?: Record<string, string>) => key.replace(/\{\{(\w+)\}\}/g, (_m, name) => options?.[name] ?? "")) as never;

test("no active session or the same mode is not a conflict; another mode or track is", () => {
  assert.equal(isAlgorithmsSessionConflict(null, ALGORITHM_MODE_IDS.guidedPractice), false);
  assert.equal(isAlgorithmsSessionConflict(session(ALGORITHM_MODE_IDS.guidedPractice), ALGORITHM_MODE_IDS.guidedPractice), false);
  assert.equal(isAlgorithmsSessionConflict(session(ALGORITHM_MODE_IDS.learnApproach), ALGORITHM_MODE_IDS.guidedPractice), true);
  assert.equal(isAlgorithmsSessionConflict({ ...session(ALGORITHM_MODE_IDS.guidedPractice), trackId: "other" } as TrainingSession, ALGORITHM_MODE_IDS.guidedPractice), true);
});

test("the dialog offers a preferred Resume, a destructive End and start, and Cancel; each button runs its own action", () => {
  const calls: string[] = [];
  type Shown = { title: string; message: string; buttons: readonly { text: string; style?: string; isPreferred?: boolean; onPress?: () => void }[] };
  const captured: Shown[] = [];
  presentActiveSessionConflictDialog({
    active: session(ALGORITHM_MODE_IDS.learnApproach),
    alert: (title, message, buttons) => { captured.push({ title, message, buttons }); },
    onEndAndStart: () => calls.push("end"),
    onResume: () => calls.push("resume"),
    requestedModeTitle: "Guided Practice",
    t,
  });
  assert.equal(captured.length, 1);
  const { buttons } = captured[0]!;
  assert.equal(buttons.length, 3);
  assert.equal(buttons[0]!.isPreferred, true);
  assert.equal(buttons[0]!.text, "Resume session");
  assert.equal(buttons[1]!.style, "destructive");
  assert.equal(buttons[1]!.text, "End and start new");
  assert.equal(buttons[2]!.style, "cancel");
  buttons[0]!.onPress!();
  buttons[1]!.onPress!();
  assert.deepEqual(calls, ["resume", "end"]);
});

test("resume target: an unfinished Design simulation reopens on its own screen with its exact session", async () => {
  const simulation = { id: "d1", trackId: "backend-system-design-interview", modeId: "design-interview-simulation", status: "active", configurationSnapshot: { kind: "designInterviewSimulation", simulationProfileId: "p1", simulationProfileVersion: "1" } } as unknown as TrainingSession;
  const calls: unknown[] = [];
  await resumeConflictingSession({
    navigation: { navigate: (name: string, params?: unknown) => { calls.push([name, params]); } },
    params: { mode: "design-interview-learn-framework", trackId: simulation.trackId } as never,
    selectTrack: async () => { calls.push("select"); },
    session: simulation,
  });
  assert.deepEqual(calls, [[ROUTES.DESIGN_INTERVIEW_SIMULATION, { trackId: simulation.trackId, profileId: "p1", expectedSessionId: "d1" }]]);
});

test("resume target: same route with the active mode, interview simulation profile, or home", () => {
  const params = { mode: ALGORITHM_MODE_IDS.guidedPractice, trackId: CODING_INTERVIEW_TRACK_ID } as never;
  const practice = resolveConflictResumeTarget(session(ALGORITHM_MODE_IDS.learnApproach), params);
  assert.equal(practice.kind, "practice");
  assert.equal((practice as { params: { mode: string } }).params.mode, ALGORITHM_MODE_IDS.learnApproach);
  assert.deepEqual(resolveConflictResumeTarget(session(ALGORITHM_MODE_IDS.interviewSimulation, { simulationProfileId: "p1" }), params), { kind: "interview_simulation", profileId: "p1" });
  assert.equal(resolveConflictResumeTarget(session(ALGORITHM_MODE_IDS.interviewSimulation), params).kind, "interview_simulation_unavailable");
  assert.equal(resolveConflictResumeTarget({ ...session("not-an-algorithm-mode"), trackId: "unknown-track" } as TrainingSession, params).kind, "home");
});

test("the Practice hub checks for a conflict before opening the session route, and the route screen keeps its fallback", () => {
  const hub = readFileSync(new URL("./PracticeHubScreen.tsx", import.meta.url), "utf8");
  assert.match(hub, /openPracticeSessionOrAskAboutConflict/);
  assert.ok((hub.match(/openPracticeSession\(/g) ?? []).length >= 3, "default and primary-mode starts go through the conflict check");
  const screen = readFileSync(new URL("./PracticeSessionScreen.tsx", import.meta.url), "utf8");
  assert.match(screen, /active_session_conflict/);
});

async function runGuard(active: TrainingSession | null | "throws", press?: number, abandonFails = false) {
  const calls: string[] = [];
  const alerts: { title: string; buttons: readonly { onPress?: () => void }[] }[] = [];
  await openPracticeSessionOrAskAboutConflict({
    abandonActiveSession: async (session) => { calls.push(`abandon:${session.id}`); if (abandonFails) throw new Error("abandon failed"); },
    alert: (title, _message, buttons) => { alerts.push({ title, buttons }); },
    loadActiveSession: async () => { if (active === "throws") throw new Error("read failed"); return active; },
    open: () => calls.push("open"),
    params: { mode: ALGORITHM_MODE_IDS.guidedPractice, trackId: CODING_INTERVIEW_TRACK_ID } as never,
    resume: (session) => calls.push(`resume:${session.id}`),
    t,
  });
  if (press !== undefined) { alerts[0]!.buttons[press]!.onPress?.(); await new Promise((resolve) => setTimeout(resolve, 0)); }
  return { alerts: alerts.length, calls, titles: alerts.map((alert) => alert.title) };
}

test("guard: no conflict opens the route without a dialog; a failed read falls back to the route screen", async () => {
  assert.deepEqual((await runGuard(null)).calls, ["open"]);
  assert.deepEqual((await runGuard(session(ALGORITHM_MODE_IDS.guidedPractice))).calls, ["open"]);
  assert.deepEqual((await runGuard("throws")).calls, ["open"]);
  assert.equal((await runGuard(null)).alerts, 0);
});

test("guard: conflict shows one dialog; Resume resumes without ending, End and start abandons then opens, Cancel does nothing", async () => {
  const conflicting = session(ALGORITHM_MODE_IDS.learnApproach);
  assert.deepEqual((await runGuard(conflicting)).calls, []);
  assert.deepEqual((await runGuard(conflicting, 0)).calls, ["resume:s1"]);
  assert.deepEqual((await runGuard(conflicting, 1)).calls, ["abandon:s1", "open"]);
  assert.deepEqual((await runGuard(conflicting, 2)).calls, []);
});

test("W5: a failed End does not open the route (no second confirmation) and shows one error instead", async () => {
  const result = await runGuard(session(ALGORITHM_MODE_IDS.learnApproach), 1, true);
  assert.deepEqual(result.calls, ["abandon:s1"]);
  assert.equal(result.alerts, 2);
  assert.equal(result.titles[1], "We couldn't end the session. Try again.");
});

const azSession = (extra: Record<string, unknown> = {}) => ({ ...session("certification-focus-practice", extra), id: "az1", trackId: AZ_104 }) as TrainingSession;

test("W5: a paused session of another track is named by its mode and track, never by a placeholder", async () => {
  const result = await runGuard(azSession());
  assert.equal(result.alerts, 1);
  // W11: the sheet title stays generic; the session is named once, in the message.
  assert.equal(result.titles[0], "Session in progress");
  assert.equal(conflictSessionLabel(azSession(), t, AZ_104), "Focus Practice");
  for (const modeId of ["certification-mixed-practice", "certification-exam-simulation", "design-interview-learn-framework"]) {
    assert.doesNotMatch(sessionModeTitle(modeId), /another learning session/);
  }
  const shown: string[] = [];
  presentActiveSessionConflictDialog({ active: azSession(), alert: (title, message, buttons) => { shown.push(title, message, ...buttons.map((button) => button.text)); }, onEndAndStart: () => undefined, onResume: () => undefined, requestedModeTitle: sessionModeTitle(ALGORITHM_MODE_IDS.learnApproach), requestedTrackId: CODING_INTERVIEW_TRACK_ID, t });
  assert.ok(shown.every((text) => !/another learning session/.test(text)), shown.join(" | "));
  // W11b (owner): names only in the message, short buttons.
  assert.equal(shown[1], "Focus Practice in Azure Administrator AZ-104 is still open. Resume it, or end it and start Learn Approach. Your saved answers stay.");
  assert.deepEqual(shown.slice(2), ["Resume session", "End and start new", "Cancel"]);
});

test("W5: End and start ends the session of another track (exact id) and then opens the requested session", async () => {
  assert.deepEqual((await runGuard(azSession(), 1)).calls, ["abandon:az1", "open"]);
});

test("W5: the reverse direction (Algorithms session active, Certification start) is guarded too", async () => {
  const calls: string[] = [];
  let title = "";
  await openPracticeSessionOrAskAboutConflict({
    abandonActiveSession: async () => { calls.push("abandon"); },
    alert: (_title, message) => { title = message; },
    loadActiveSession: async () => session(ALGORITHM_MODE_IDS.learnApproach),
    open: () => calls.push("open"),
    params: { mode: "certification-focus-practice", trackId: AZ_104 } as never,
    resume: () => calls.push("resume"),
    t,
  });
  assert.deepEqual(calls, []);
  assert.match(title, /^Learn Approach in Coding Interview is still open\. Resume it, or end it and start Focus Practice\./u);
  assert.equal(isActiveSessionConflict(azSession(), "certification-focus-practice", AZ_104), false);
});

test("W5: Resume of another track's session switches the active track first, then opens that session's own route", async () => {
  const calls: string[] = [];
  const target = await resumeConflictingSession({
    navigation: { navigate: (name: string) => { calls.push(`navigate:${name}`); } },
    params: { mode: ALGORITHM_MODE_IDS.learnApproach, trackId: CODING_INTERVIEW_TRACK_ID } as never,
    selectTrack: async (trackId) => { calls.push(`select:${trackId}`); },
    session: azSession(),
  });
  assert.equal(calls[0], `select:${AZ_104}`);
  assert.equal(calls.length, 2);
  // Without a materialized package in this unit test the exact route cannot be rebuilt: Today of the switched track resumes it.
  assert.ok(target.kind === "practice" || target.kind === "home");
  if (target.kind === "practice") assert.equal(target.params.trackId, AZ_104);
  const exam = resolveConflictResumeTarget({ ...azSession(), modeId: "certification-exam-simulation" } as TrainingSession, { mode: ALGORITHM_MODE_IDS.learnApproach, trackId: CODING_INTERVIEW_TRACK_ID } as never);
  assert.deepEqual(exam, { kind: "certification_exam", trackId: AZ_104, sessionId: "az1" });
});

test("W5: Resume within the same track does not switch tracks", async () => {
  const calls: string[] = [];
  const target = await resumeConflictingSession({
    navigation: { navigate: (name: string) => { calls.push(`navigate:${name}`); } },
    params: { mode: ALGORITHM_MODE_IDS.guidedPractice, trackId: CODING_INTERVIEW_TRACK_ID } as never,
    selectTrack: async (trackId) => { calls.push(`select:${trackId}`); },
    session: session(ALGORITHM_MODE_IDS.learnApproach),
  });
  assert.equal(target.kind, "practice");
  assert.deepEqual(calls, ["navigate:PracticeSession"].map((entry) => entry.replace("PracticeSession", ROUTES.PRACTICE_SESSION)));
});

test("both Start session entry points (hub and setup) go through the guard", () => {
  assert.match(readFileSync(new URL("./PracticeSetupScreen.tsx", import.meta.url), "utf8"), /openPracticeSessionOrAskAboutConflict/);
  assert.match(readFileSync(new URL("./PracticeHubScreen.tsx", import.meta.url), "utf8"), /openPracticeSessionOrAskAboutConflict/);
});

test("W11b: a session of the same track is named without its track, and the buttons stay short", () => {
  const shown: string[] = [];
  presentActiveSessionConflictDialog({ active: session(ALGORITHM_MODE_IDS.learnApproach), alert: (title, message, buttons) => { shown.push(title, message, ...buttons.map((button) => button.text)); }, onEndAndStart: () => undefined, onResume: () => undefined, requestedModeTitle: sessionModeTitle(ALGORITHM_MODE_IDS.guidedPractice), requestedTrackId: CODING_INTERVIEW_TRACK_ID, t });
  assert.deepEqual(shown, ["Session in progress", "Learn Approach is still open. Resume it, or end it and start Guided Practice. Your saved answers stay.", "Resume session", "End and start new", "Cancel"]);
});
