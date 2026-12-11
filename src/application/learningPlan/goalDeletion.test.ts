import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { beforeEach } from "node:test";

import { createDefaultGoal, createLearningPlan, createLearningPlanSlotId } from "../../domain";
import { requireGoalPolicy } from "../../domain/tracks/trackGoalPolicies";
import { MemoryKeyValueStorage, installKeyValueStorageForTests } from "../../infrastructure/storage/mmkvClient";
import { STORAGE_KEYS } from "../../storage/keys";
import { saveActiveTrackId } from "../../storage/repositories/activeTrackRepository";
import {
  ensureAccountOutboxFromLocalDataset,
  finishAccountMaterialization,
  getAccountSyncState,
  isDeletedAccountDataRecord,
  saveAccountSyncState,
  splitAccountSyncBatches,
} from "../../storage/repositories/accountDataRepository";
import { writeCanonicalJson } from "../../storage/repositories/canonicalRecordCodec";
import { getGoalSnapshot, saveGoalSnapshot } from "../../storage/repositories/goalRepository";
import { dismissGoalOnboarding, isGoalOnboardingDismissed } from "../../storage/repositories/goalOnboardingPreferenceRepository";
import { bindGuestInstallationToAccount, provisionGuestInstallation } from "../../storage/repositories/guestInstallationRepository";
import { getLearningPlanSnapshot, saveLearningPlanAtomically } from "../../storage/repositories/learningPlanRepository";
import { getDeviceReminderSettings, saveDeviceReminderSettings } from "../../storage/repositories/notificationSettingsRepository";
import type { NotificationPlatform } from "../notificationPreferences";
import { productionLearningDataAdmissionContext } from "../tracks/trackAdmissionContext";
import { defaultGoalDeletionDependencies, deleteGoal, GoalDeletionBlockedError, type GoalDeletionDependencies } from "./goalDeletion";

const TRACK_ID = "coding-interview-dsa-problem-solving" as const;
const OTHER_TRACK_ID = "frontend-system-design-interview" as const;
const ACCOUNT_ID = "55555555-5555-4555-8555-555555555555";
const INSTALLATION_ID = "66666666-6666-4666-8666-666666666666";
const policy = requireGoalPolicy(TRACK_ID);

let storage: MemoryKeyValueStorage;
beforeEach(async () => {
  storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);
  await provisionGuestInstallation({ async create() { return { installationId: INSTALLATION_ID, localDatasetId: "77777777-7777-4777-8777-777777777777" }; } });
});

async function seedGoalAndPlan(): Promise<void> {
  await saveGoalSnapshot(createDefaultGoal(policy), null, policy);
  saveLearningPlanAtomically({ policy, expectedGoalRevision: 1, expectedPlanStorageRevision: null, plan: createLearningPlan({
    schemaVersion: 1,
    planId: "plan:delete",
    trackId: TRACK_ID,
    goalRevision: 1,
    status: "accepted",
    timezone: "Europe/Warsaw",
    contentVersion: "test",
    artifactSha256: "a".repeat(64),
    acceptedTarget: { meaning: "none", targetDate: null },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    planRevision: 1,
    commandId: "command:delete",
    slots: [{ slotId: createLearningPlanSlotId("slot:mon"), day: "mon", localTime: "18:00", sessionLength: 10 }],
  }) });
}

function fakePlatform(): NotificationPlatform & { cancelled: string[] } {
  const cancelled: string[] = [];
  return {
    cancelled,
    async cancelReminder(id) { cancelled.push(id); },
    async getPermission() { return "granted"; },
    async listScheduledReminders() { return []; },
    async requestPermission() { return "granted"; },
    async scheduleWeeklyReminder() { throw new Error("deletion never schedules"); },
  };
}

function spies(platform: NotificationPlatform, overrides: Partial<GoalDeletionDependencies> = {}) {
  const calls = { markPending: 0, sync: 0 };
  const dependencies: GoalDeletionDependencies = {
    ...defaultGoalDeletionDependencies(platform),
    markAccountDataPending: async () => { calls.markPending += 1; },
    requestAccountSync: () => { calls.sync += 1; },
    ...overrides,
  };
  return { calls, dependencies };
}

test("deleting a goal removes the goal, plan and reminders and brings the Today invitation back", async () => {
  await seedGoalAndPlan();
  await saveActiveTrackId(TRACK_ID);
  dismissGoalOnboarding(TRACK_ID);
  saveDeviceReminderSettings({ schemaVersion: 1, enabled: true, identity: null, schedules: [], legacyNotificationIds: ["native-reminder"], pending: null }, null);
  const platform = fakePlatform();
  const { calls, dependencies } = spies(platform);

  const result = await deleteGoal(TRACK_ID, dependencies);

  assert.deepEqual(result, { goal: { removedGoal: true, removedPlan: true }, reminders: "cleared" });
  assert.equal(await getGoalSnapshot(TRACK_ID, policy), null);
  assert.equal(getLearningPlanSnapshot(TRACK_ID, policy), null);
  assert.deepEqual(platform.cancelled, ["native-reminder"]);
  assert.equal(getDeviceReminderSettings()?.enabled, false);
  assert.deepEqual(getDeviceReminderSettings()?.schedules, []);
  assert.deepEqual(calls, { markPending: 1, sync: 1 });
  // Today shows "Set a goal" when the active track has no goal and the invitation is not dismissed.
  assert.equal(isGoalOnboardingDismissed(TRACK_ID), false);
  const home = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
  assert.match(home, /&& homeActiveSession === null && data\.goal === null && !data\.goalOnboardingDismissed/);
});

test("deleting a goal keeps learning history and every other record byte for byte", async () => {
  await seedGoalAndPlan();
  await saveActiveTrackId(TRACK_ID);
  writeCanonicalJson(STORAGE_KEYS.trainingAttempt("attempt-1"), { history: "attempt" });
  writeCanonicalJson(STORAGE_KEYS.TRAINING_ATTEMPT_INDEX, ["attempt-1"]);
  writeCanonicalJson(STORAGE_KEYS.trainingSessionResult("session-1"), { history: "result" });
  writeCanonicalJson(STORAGE_KEYS.reviewEntry("review-1"), { history: "review" });
  writeCanonicalJson(STORAGE_KEYS.REVIEW_INDEX, ["review-1"]);
  writeCanonicalJson(STORAGE_KEYS.archivalHistory("session-0"), { pin: "content" });
  const before = storage.snapshot();

  const { dependencies } = spies(fakePlatform(), { readActiveTrackId: async () => OTHER_TRACK_ID });
  await deleteGoal(TRACK_ID, dependencies);

  const after = storage.snapshot();
  const removed = [...before.keys()].filter((key) => !after.has(key)).sort();
  assert.deepEqual(removed, [STORAGE_KEYS.goal(TRACK_ID), STORAGE_KEYS.learningPlan(TRACK_ID)].sort());
  for (const [key, raw] of before) if (after.has(key)) assert.equal(after.get(key), raw, `${key} must stay unchanged`);
});

test("another track's reminders are not touched", async () => {
  await seedGoalAndPlan();
  let disabled = 0;
  const { dependencies } = spies(fakePlatform(), {
    readActiveTrackId: async () => OTHER_TRACK_ID,
    readReminderTrackId: () => null,
    disableReminders: async () => { disabled += 1; return { kind: "disabled", status: "disabled" }; },
  });
  const result = await deleteGoal(TRACK_ID, dependencies);
  assert.equal(result.reminders, "not_affected");
  assert.equal(disabled, 0);
});

test("a reminder cancellation failure still deletes the goal and reports reminders as pending", async () => {
  await seedGoalAndPlan();
  const { dependencies } = spies(fakePlatform(), {
    readActiveTrackId: async () => TRACK_ID,
    disableReminders: async () => { throw new Error("scheduler down"); },
  });
  const result = await deleteGoal(TRACK_ID, dependencies);
  assert.equal(result.reminders, "pending");
  assert.equal(await getGoalSnapshot(TRACK_ID, policy), null);
});

test("deletion waits for an account data transition and changes nothing", async () => {
  await seedGoalAndPlan();
  const { calls, dependencies } = spies(fakePlatform(), { isAccountTransitionInProgress: async () => true });
  await assert.rejects(deleteGoal(TRACK_ID, dependencies), GoalDeletionBlockedError);
  assert.notEqual(await getGoalSnapshot(TRACK_ID, policy), null);
  assert.notEqual(getLearningPlanSnapshot(TRACK_ID, policy), null);
  assert.deepEqual(calls, { markPending: 0, sync: 0 });
});

test("an interruption after the plan removal leaves a goal without a plan, never a plan without its goal", async () => {
  await seedGoalAndPlan();
  storage.setFailurePlan({ kind: "fail_on_key_remove", key: STORAGE_KEYS.goal(TRACK_ID) });
  const { dependencies } = spies(fakePlatform());
  await assert.rejects(deleteGoal(TRACK_ID, dependencies));
  storage.setFailurePlan(null);
  assert.equal(getLearningPlanSnapshot(TRACK_ID, policy), null);
  assert.notEqual(await getGoalSnapshot(TRACK_ID, policy), null);

  await deleteGoal(TRACK_ID, dependencies);
  assert.equal(await getGoalSnapshot(TRACK_ID, policy), null);
});

test("a signed-in account gets goal and plan tombstones in one sync batch", async () => {
  await bindGuestInstallationToAccount(ACCOUNT_ID);
  saveAccountSyncState({ ...await getAccountSyncState(productionLearningDataAdmissionContext), accountId: ACCOUNT_ID, status: "synced" }, productionLearningDataAdmissionContext);
  await seedGoalAndPlan();
  const created = await ensureAccountOutboxFromLocalDataset(productionLearningDataAdmissionContext);
  await finishAccountMaterialization(created.outbox.map(({ fingerprint, recordId, recordType, state, trackId }) => ({ fingerprint, recordId, recordType, state, trackId, version: 1 })), ACCOUNT_ID, 2, "2026-01-01T00:00:00.000Z", productionLearningDataAdmissionContext);
  assert.equal((await getAccountSyncState(productionLearningDataAdmissionContext)).status, "synced");

  let syncRequests = 0;
  await deleteGoal(TRACK_ID, { ...defaultGoalDeletionDependencies(fakePlatform()), requestAccountSync: () => { syncRequests += 1; } });
  assert.equal(syncRequests, 1);
  assert.equal((await getAccountSyncState(productionLearningDataAdmissionContext)).status, "offlinePending");

  const pending = await ensureAccountOutboxFromLocalDataset(productionLearningDataAdmissionContext);
  assert.deepEqual(pending.outbox.map((entry) => entry.recordType).sort(), ["goal", "learning_plan"]);
  assert.ok(pending.outbox.every((entry) => isDeletedAccountDataRecord(entry) && entry.expectedVersion === 1));
  const batches = splitAccountSyncBatches({ entries: pending.outbox, expectedAccountRevision: 2, sessionId: "session-delete", highWatermark: pending.highWatermark }, productionLearningDataAdmissionContext);
  assert.equal(batches.length, 1, "goal and plan tombstones travel together, as the server bundle rule requires");
});
