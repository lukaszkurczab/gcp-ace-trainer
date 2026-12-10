import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { CODING_INTERVIEW_TRACK_ID, type TrainingSession } from "../../domain";
import { ALGORITHM_MODE_IDS } from "../../tracks/coding-interview/domain";
import { isAlgorithmsSessionConflict, openPracticeSessionOrAskAboutConflict, presentActiveSessionConflictDialog, resolveConflictResumeTarget } from "./activeSessionConflict";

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
  assert.match(buttons[0]!.text, /^Resume /);
  assert.equal(buttons[1]!.style, "destructive");
  assert.equal(buttons[1]!.text, "End and start Guided Practice");
  assert.equal(buttons[2]!.style, "cancel");
  buttons[0]!.onPress!();
  buttons[1]!.onPress!();
  assert.deepEqual(calls, ["resume", "end"]);
});

test("resume target: same route with the active mode, interview simulation profile, or home", () => {
  const params = { mode: ALGORITHM_MODE_IDS.guidedPractice, trackId: CODING_INTERVIEW_TRACK_ID } as never;
  const practice = resolveConflictResumeTarget(session(ALGORITHM_MODE_IDS.learnApproach), params);
  assert.equal(practice.kind, "practice");
  assert.equal((practice as { params: { mode: string } }).params.mode, ALGORITHM_MODE_IDS.learnApproach);
  assert.deepEqual(resolveConflictResumeTarget(session(ALGORITHM_MODE_IDS.interviewSimulation, { simulationProfileId: "p1" }), params), { kind: "interview_simulation", profileId: "p1" });
  assert.equal(resolveConflictResumeTarget(session(ALGORITHM_MODE_IDS.interviewSimulation), params).kind, "interview_simulation_unavailable");
  assert.equal(resolveConflictResumeTarget(session("not-an-algorithm-mode"), params).kind, "home");
});

test("the Practice hub checks for a conflict before opening the session route, and the route screen keeps its fallback", () => {
  const hub = readFileSync(new URL("./PracticeHubScreen.tsx", import.meta.url), "utf8");
  assert.match(hub, /openPracticeSessionOrAskAboutConflict/);
  assert.ok((hub.match(/openPracticeSession\(/g) ?? []).length >= 3, "default and primary-mode starts go through the conflict check");
  const screen = readFileSync(new URL("./PracticeSessionScreen.tsx", import.meta.url), "utf8");
  assert.match(screen, /active_session_conflict/);
});

async function runGuard(active: TrainingSession | null | "throws", press?: number) {
  const calls: string[] = [];
  const alerts: { buttons: readonly { onPress?: () => void }[] }[] = [];
  await openPracticeSessionOrAskAboutConflict({
    abandonActiveSession: async () => { calls.push("abandon"); },
    alert: (_title, _message, buttons) => { alerts.push({ buttons }); },
    loadActiveSession: async () => { if (active === "throws") throw new Error("read failed"); return active; },
    open: () => calls.push("open"),
    params: { mode: ALGORITHM_MODE_IDS.guidedPractice, trackId: CODING_INTERVIEW_TRACK_ID } as never,
    resume: (target) => calls.push(`resume:${target.kind}`),
    t,
  });
  if (press !== undefined) { alerts[0]!.buttons[press]!.onPress?.(); await new Promise((resolve) => setTimeout(resolve, 0)); }
  return { alerts: alerts.length, calls };
}

test("guard: no conflict opens the route without a dialog; a failed read falls back to the route screen", async () => {
  assert.deepEqual(await runGuard(null), { alerts: 0, calls: ["open"] });
  assert.deepEqual(await runGuard(session(ALGORITHM_MODE_IDS.guidedPractice)), { alerts: 0, calls: ["open"] });
  assert.deepEqual(await runGuard("throws"), { alerts: 0, calls: ["open"] });
});

test("guard: conflict shows one dialog; Resume resumes without ending, End and start abandons then opens, Cancel does nothing", async () => {
  const conflicting = session(ALGORITHM_MODE_IDS.learnApproach);
  assert.deepEqual(await runGuard(conflicting), { alerts: 1, calls: [] });
  assert.deepEqual(await runGuard(conflicting, 0), { alerts: 1, calls: ["resume:practice"] });
  assert.deepEqual(await runGuard(conflicting, 1), { alerts: 1, calls: ["abandon", "open"] });
  assert.deepEqual(await runGuard(conflicting, 2), { alerts: 1, calls: [] });
});

test("both Start session entry points (hub and setup) go through the guard", () => {
  assert.match(readFileSync(new URL("./PracticeSetupScreen.tsx", import.meta.url), "utf8"), /openPracticeSessionOrAskAboutConflict/);
  assert.match(readFileSync(new URL("./PracticeHubScreen.tsx", import.meta.url), "utf8"), /openPracticeSessionOrAskAboutConflict/);
});
