import assert from "node:assert/strict";
import test from "node:test";

import { LearningPlanMutationRuntimeCore } from "./learningPlanMutationRuntimeCore";
import type { LearningPlanMutationRuntimeDependencies } from "./learningPlanMutationRuntimeCore";
import type { LearningPlanAcceptResult, LearningPlanEditorCommitResult, LearningPlanSnapshot } from "./LearningPlanEditorCoordinator";
import type { LearningPlanReminderResult } from "../notificationPreferences";
import { createLearningPlanSlotId, type LearningPlan, type TrackId } from "../../domain";
const ARTIFACT_SHA256 = "a".repeat(64);

const trackId = "backend-system-design-interview" as TrackId;
const snapshot: LearningPlanSnapshot = {
  plan: {
    schemaVersion: 1,
    planId: "plan:runtime",
    trackId,
    goalRevision: 1,
    status: "accepted",
    timezone: "Europe/Warsaw",
    contentVersion: "content-v1",
    artifactSha256: ARTIFACT_SHA256,
    acceptedTarget: { meaning: "none", targetDate: null },
    createdAt: "2027-01-01T10:00:00.000Z",
    updatedAt: "2027-01-01T10:00:00.000Z",
    planRevision: 1,
    commandId: "command:runtime",
    slots: [{ slotId: createLearningPlanSlotId("runtime:slot:mon"), day: "mon", localTime: "09:00", sessionLength: 10 }],
  } satisfies LearningPlan,
  revision: 1,
};


function dependencies(overrides: Partial<LearningPlanMutationRuntimeDependencies> = {}): LearningPlanMutationRuntimeDependencies {
  return {
    acceptProposal: async () => ({ kind: "accepted", snapshot }) as LearningPlanAcceptResult,
    commit: async () => ({ kind: "saved", snapshot }) as LearningPlanEditorCommitResult,
    reconcile: async () => ({ kind: "synced", status: "synced", identities: [], schedules: [] }) as LearningPlanReminderResult,
    retry: async () => ({ kind: "synced", status: "synced", identities: [], schedules: [] }) as LearningPlanReminderResult,
    ...overrides,
  };
}

test("plan accept saves first and returns the synced reminder outcome", async () => {
  let acceptCalls = 0;
  let reconcileCalls = 0;
  const runtime = new LearningPlanMutationRuntimeCore(dependencies({
    acceptProposal: async () => { acceptCalls += 1; return { kind: "accepted", snapshot }; },
    reconcile: async () => { reconcileCalls += 1; return { kind: "synced", status: "synced", identities: [], schedules: [] }; },
  }));

  const result = await runtime.acceptProposal("proposal-1", trackId);

  assert.equal(result.kind, "plan_saved_reminders_synced");
  assert.equal(acceptCalls, 1);
  assert.equal(reconcileCalls, 1);
});

test("a saved plan remains successful with a durable pending reminder result", async () => {
  const pending: LearningPlanReminderResult = { kind: "scheduler_failure", status: "pending" };
  const runtime = new LearningPlanMutationRuntimeCore(dependencies({ reconcile: async () => pending }));

  const result = await runtime.commit("editor-1", trackId);

  assert.equal(result.kind, "plan_saved_reminders_pending");
  if (result.kind !== "plan_saved_reminders_pending") throw new Error("Expected pending reminder result.");
  assert.equal(result.snapshot, snapshot);
  assert.equal(result.reminder, pending);
});

test("a terminal cleared reminder outcome is not relabeled as pending", async () => {
  const cleared: LearningPlanReminderResult = { kind: "goal_paused", status: "cleared" };
  const runtime = new LearningPlanMutationRuntimeCore(dependencies({ reconcile: async () => cleared }));

  const result = await runtime.commit("editor-1", trackId);

  assert.equal(result.kind, "plan_saved_reminders_cleared");
  if (result.kind !== "plan_saved_reminders_cleared") throw new Error("Expected cleared reminder result.");
  assert.equal(result.reminder, cleared);
});


test("stale acceptance and failed evidence do not reconcile local reminders", async () => {
  let reconciles = 0;
  const runtime = new LearningPlanMutationRuntimeCore(dependencies({
    acceptProposal: async () => ({ kind: "stale", reason: "proposal" }),
    commit: async () => ({ kind: "storage_error" }),
    reconcile: async () => { reconciles++; throw new Error("must not reconcile"); },
  }));
  assert.deepEqual(await runtime.acceptProposal("old", trackId), { kind: "stale", reason: "proposal" });
  assert.deepEqual(await runtime.commit("old", trackId), { kind: "storage_error" });
  assert.equal(reconciles, 0);
});
