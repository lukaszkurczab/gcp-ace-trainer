import assert from "node:assert/strict";
import test from "node:test";

import type { TrainingSession } from "../../domain";
import { abandonConflictingSessionWith } from "./abandonConflictingSession";
import { TrainingApplicationFailure } from "../trainingLifecycle/contracts";

const azSession = (timer: string) => ({ id: "az1", trackId: "microsoft-azure-administrator-associate-az-104", modeId: "certification-focus-practice", status: "active", configurationSnapshot: { timer } }) as unknown as TrainingSession;

function ports(active: TrainingSession | null, calls: string[], abandonFails = false) {
  return {
    abandon: async (sessionId: string) => { calls.push(`abandon:${sessionId}`); if (abandonFails) throw new TrainingApplicationFailure("persistence_failure", "write failed"); return { ...active!, status: "abandoned" } as TrainingSession; },
    leaveForeground: async (session: TrainingSession) => { calls.push(`leave:${session.id}`); },
    loadActiveSession: async () => active,
  };
}

test("W5: ends the exact active session of another track (not only Algorithms sessions)", async () => {
  const calls: string[] = [];
  const ended = await abandonConflictingSessionWith(ports(azSession("none"), calls), { id: "az1" });
  assert.equal(ended.status, "abandoned");
  assert.deepEqual(calls, ["abandon:az1"], "a session without a foreground timer is not checkpointed");
});

test("W5: a foreground-timed session checkpoints its timer before it ends", async () => {
  for (const timer of ["elapsedForeground", "countdownForeground"]) {
    const calls: string[] = [];
    await abandonConflictingSessionWith(ports(azSession(timer), calls), { id: "az1" });
    assert.deepEqual(calls, ["leave:az1", "abandon:az1"], timer);
  }
});

test("W5: nothing ends when the shown session is no longer the active one", async () => {
  for (const active of [null, { ...azSession("none"), id: "other" } as TrainingSession]) {
    const calls: string[] = [];
    await assert.rejects(abandonConflictingSessionWith(ports(active, calls), { id: "az1" }), (error: unknown) => error instanceof TrainingApplicationFailure && error.code === "active_session_conflict");
    assert.deepEqual(calls, []);
  }
});

test("W5: an abandonment failure propagates to the caller (it is not swallowed)", async () => {
  const calls: string[] = [];
  await assert.rejects(abandonConflictingSessionWith(ports(azSession("none"), calls, true), { id: "az1" }), /write failed/);
  assert.deepEqual(calls, ["abandon:az1"]);
});
