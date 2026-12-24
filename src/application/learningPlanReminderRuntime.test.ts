import assert from "node:assert/strict";
import { requireGoalPolicy } from "../domain/tracks/trackGoalPolicies";
import test, { beforeEach } from "node:test";

import {
  disableLearningPlanReminders,
  enableLearningPlanReminders,
  readReminderGoals,
  reconcileLearningPlanReminders,
  type LearningPlanReminderDependencies,
  type LearningPlanReminderPackage,
  type NotificationPlanIdentity,
  type NotificationPermission,
  type NotificationPlatform,
  type ScheduledReminderIdentity,
  type WeeklyReminderRequest,
} from "./notificationPreferences";
import {
  createDefaultGoal,
  createLearningPlanSlotId,
  type GoalSnapshot,
  type LearningPlan,
  type LearningPlanSnapshot,
  type TrackId,
} from "../domain";
import { MemoryKeyValueStorage, installKeyValueStorageForTests } from "../infrastructure/storage/mmkvClient";
import { STORAGE_KEYS } from "../storage/keys";
import { CorruptStoredRecordError, UnsupportedStoredRecordError } from "../storage/errors";
import { writeCanonicalJson } from "../storage/repositories/canonicalRecordCodec";
import {
  getDeviceReminderJournal,
  getDeviceReminderSettings,
  saveDeviceReminderSettings,
} from "../storage/repositories/notificationSettingsRepository";

const TRACK_ID = "coding-interview-dsa-problem-solving" as const;
const ARTIFACT_SHA256 = "a".repeat(64);
const OTHER_TRACK_ID = "google-cloud-associate-cloud-engineer" as const;

class PlatformSpy implements NotificationPlatform {
  cancelFailure = false;
  permission: NotificationPermission = "granted";
  permissionRequests = 0;
  scheduleFailure = false;
  readonly requests: WeeklyReminderRequest[] = [];
  readonly cancelled: string[] = [];
  readonly live = new Map<string, ScheduledReminderIdentity & { transactionId: string }>();

  async cancelReminder(notificationId: string): Promise<void> {
    if (this.cancelFailure) throw new Error("cancellation failed");
    this.cancelled.push(notificationId);
    this.live.delete(notificationId);
  }

  async getPermission(): Promise<NotificationPermission> { return this.permission; }

  async requestPermission(): Promise<NotificationPermission> {
    this.permissionRequests += 1;
    return this.permission;
  }

  async listScheduledReminders(transactionId: string): Promise<readonly ScheduledReminderIdentity[]> {
    return [...this.live.values()].filter((entry) => entry.transactionId === transactionId).map(({ transactionId: _transactionId, ...entry }) => entry);
  }

  async scheduleWeeklyReminder(request: WeeklyReminderRequest): Promise<string> {
    if (this.scheduleFailure) throw new Error("scheduler failed");
    this.requests.push(request);
    const notificationId = `native-${this.requests.length}`;
    this.live.set(notificationId, { day: request.day, identities: request.identities, localTime: request.localTime, notificationId, transactionId: request.transactionId });
    return notificationId;
  }
}

function plan(overrides: Partial<Extract<LearningPlan, { schemaVersion: 1 }>> = {}): LearningPlan {
  return {
    schemaVersion: 1,
    planId: "plan:one",
    trackId: TRACK_ID,
    goalRevision: 1,
    status: "accepted",
    timezone: "Europe/Warsaw",
    contentVersion: "content-v1",
    artifactSha256: ARTIFACT_SHA256,
    acceptedTarget: { meaning: "event", targetDate: null },
    createdAt: "2027-01-01T10:00:00.000Z",
    updatedAt: "2027-01-01T10:00:00.000Z",
    planRevision: 1,
    commandId: "command:one",
    slots: [
      { slotId: createLearningPlanSlotId("slot:mon"), day: "mon", localTime: "18:05", sessionLength: 10 },
      { slotId: createLearningPlanSlotId("slot:sat"), day: "sat", localTime: "09:30", sessionLength: 10 },
    ],
    ...overrides,
  };
}

function fixture(options: { plan?: LearningPlan | null; timezone?: string; permission?: NotificationPermission } = {}): Readonly<{
  dependencies: LearningPlanReminderDependencies;
  goal: GoalSnapshot;
  platform: PlatformSpy;
  setPlan(next: LearningPlan | null): void;
  setTimezone(next: string): void;
}> {
  let currentPlan = options.plan === undefined ? plan() : options.plan;
  let timezone = options.timezone ?? "Europe/Warsaw";
  const goal: GoalSnapshot = { record: createDefaultGoal(requireGoalPolicy(TRACK_ID)), revision: 1 };
  const platform = new PlatformSpy();
  if (options.permission) platform.permission = options.permission;
  const packageResult: LearningPlanReminderPackage = { trackId: TRACK_ID, contentVersion: "content-v1", artifactSha256: ARTIFACT_SHA256 };
  const dependencies: LearningPlanReminderDependencies = {
    getTrackIds: () => [TRACK_ID],
    getDeviceTimezone: () => timezone,
    getGoalSnapshot: async () => goal,
    getLearningPlanSnapshot: () => currentPlan ? ({ plan: currentPlan, revision: currentPlan.planRevision } satisfies LearningPlanSnapshot) : null,
    resolveExactArtifact: async () => packageResult,
  };
  return { dependencies, goal, platform, setPlan(next) { currentPlan = next; }, setTimezone(next) { timezone = next; } };
}

beforeEach(() => installKeyValueStorageForTests(new MemoryKeyValueStorage()));

test("explicit enable materializes only the exact accepted plan slots and full identity", async () => {
  const f = fixture();
  const result = await enableLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "synced");
  assert.deepEqual(f.platform.requests.map((request) => ({ day: request.day, localTime: request.localTime, trackIds: request.trackIds })), [
    { day: "mon", localTime: "18:05", trackIds: [TRACK_ID] },
    { day: "sat", localTime: "09:30", trackIds: [TRACK_ID] },
  ]);
  assert.equal(f.platform.requests[0]?.transactionId, "learning-plan-reminder:command:one");
  assert.equal(f.platform.requests[0]?.identities[0]?.storageRevision, 1);
  assert.deepEqual(getDeviceReminderSettings()?.identities, [{
    trackId: TRACK_ID,
    goalRevision: 1,
    planId: "plan:one",
    planRevision: 1,
    storageRevision: 1,
    commandId: "command:one",
    timezone: "Europe/Warsaw",
    contentVersion: "content-v1",
    artifactSha256: ARTIFACT_SHA256,
  }]);
});

test("reconcile never requests permission and returns permission_denied as pending", async () => {
  const f = fixture({ permission: "undetermined" });
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const result = await reconcileLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "permission_denied");
  assert.equal(result.status, "pending");
  assert.equal(f.platform.permissionRequests, 0);
  assert.deepEqual(f.platform.requests, []);
});

test("explicit enable is the only path that requests permission and persists a denied retry", async () => {
  const f = fixture({ permission: "undetermined" });

  const result = await enableLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "permission_denied");
  assert.equal(result.status, "pending");
  assert.equal(f.platform.permissionRequests, 1);
  assert.equal(getDeviceReminderSettings()?.pending?.reason, "permission_denied");
  assert.equal(getDeviceReminderJournal(), null);
});

test("unsupported or malformed reminder settings and journals block every mutation before permission and native effects", async () => {
  const records = [
    { key: STORAGE_KEYS.NOTIFICATION_SETTINGS, kind: "unsupported", payload: { dailyReminder: { hour: 9, minute: 15, notificationId: "old-native" } } },
    { key: STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, kind: "unsupported", payload: { version: 2, created: [], desired: null, remainingOldIds: [], transactionId: "old-journal" } },
    { key: STORAGE_KEYS.NOTIFICATION_SETTINGS, kind: "corrupt", payload: "{broken" },
    { key: STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, kind: "corrupt", payload: "{broken" },
  ] as const;
  const operations = [
    (f: ReturnType<typeof fixture>) => enableLearningPlanReminders(f.platform, f.dependencies),
    (f: ReturnType<typeof fixture>) => reconcileLearningPlanReminders(f.platform, f.dependencies),
    (f: ReturnType<typeof fixture>) => disableLearningPlanReminders(f.platform, f.dependencies),
  ];

  for (const record of records) {
    for (const operation of operations) {
      const storage = new MemoryKeyValueStorage();
      installKeyValueStorageForTests(storage);
      if (record.kind === "corrupt") storage.setString(record.key, record.payload);
      else writeCanonicalJson(record.key, record.payload);
      const before = storage.snapshot();
      storage.resetCounters();
      const f = fixture({ permission: "undetermined" });

      const expectedError = record.kind === "corrupt" ? CorruptStoredRecordError : UnsupportedStoredRecordError;
      await assert.rejects(() => operation(f), expectedError);
      assert.equal(f.platform.permissionRequests, 0);
      assert.deepEqual(f.platform.requests, []);
      assert.deepEqual(f.platform.cancelled, []);
      assert.deepEqual(storage.snapshot(), before);
      assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
    }
  }
});

test("disable cancels every native reminder before persisting disabled state and fails closed on cancellation errors", async () => {
  const f = fixture();
  assert.equal((await enableLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  const scheduledIds = [...f.platform.live.keys()];

  const disabled = await disableLearningPlanReminders(f.platform, f.dependencies);
  assert.deepEqual(disabled, { kind: "disabled", status: "disabled" });
  assert.deepEqual(f.platform.cancelled, scheduledIds);
  assert.equal(f.platform.live.size, 0);
  assert.equal(getDeviceReminderSettings()?.enabled, false);
  assert.deepEqual(getDeviceReminderSettings()?.schedules, []);

  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  const failing = fixture();
  assert.equal((await enableLearningPlanReminders(failing.platform, failing.dependencies)).kind, "synced");
  failing.platform.cancelFailure = true;
  const pending = await disableLearningPlanReminders(failing.platform, failing.dependencies);
  assert.equal(pending.kind, "scheduler_failure");
  assert.equal(pending.status, "pending");
  assert.equal(failing.platform.live.size, 2);
});

test("permission pending retains existing native IDs for a later retry", async () => {
  const f = fixture();
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await enableLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  const existingIds = [...f.platform.live.keys()];

  f.platform.permission = "undetermined";
  const pending = await reconcileLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(pending.kind, "permission_denied");
  assert.deepEqual(getDeviceReminderSettings()?.legacyNotificationIds, existingIds);
  assert.deepEqual([...f.platform.live.keys()], existingIds);

  f.platform.permission = "granted";
  const retry = await enableLearningPlanReminders(f.platform, f.dependencies);
  assert.equal(retry.kind, "synced");
  assert.deepEqual([...f.platform.live.keys()], existingIds);
});

test("timezone mismatch clears durable and native schedules without publishing", async () => {
  const f = fixture({ timezone: "America/New_York" });
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: ["legacy-native"], pending: null }, null);

  const result = await reconcileLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "timezone_mismatch");
  assert.equal(result.status, "cleared");
  assert.deepEqual(f.platform.cancelled, ["legacy-native"]);
  assert.deepEqual(getDeviceReminderSettings()?.schedules, []);
});

test("source absence and terminal plan states are separate closed outcomes", async () => {
  const missing = fixture({ plan: null });
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await reconcileLearningPlanReminders(missing.platform, missing.dependencies)).kind, "missing_plan");

  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  const paused = fixture({ plan: plan({ status: "paused" }) });
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await reconcileLearningPlanReminders(paused.platform, paused.dependencies)).kind, "plan_paused");

  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  const completed = fixture({ plan: plan({ status: "completed" }) });
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await reconcileLearningPlanReminders(completed.platform, completed.dependencies)).kind, "plan_completed");

  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  const missingGoal = fixture();
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await reconcileLearningPlanReminders(missingGoal.platform, { ...missingGoal.dependencies, getGoalSnapshot: async () => null })).kind, "missing_goal");

  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  const noSlots = fixture({ plan: plan({ slots: [] }) });
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await reconcileLearningPlanReminders(noSlots.platform, noSlots.dependencies)).kind, "no_slots");
});

test("a paused goal is a separate closed outcome and clears native schedules", async () => {
  const f = fixture();
  const pausedGoal: GoalSnapshot = { ...f.goal, record: { ...f.goal.record, status: "paused" } };
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: ["old-goal-reminder"], pending: null }, null);

  const result = await reconcileLearningPlanReminders(f.platform, {
    ...f.dependencies,
    getGoalSnapshot: async () => pausedGoal,
  });

  assert.equal(result.kind, "goal_paused");
  assert.equal(result.status, "cleared");
  assert.deepEqual(f.platform.cancelled, ["old-goal-reminder"]);
  assert.equal(getDeviceReminderSettings()?.pending, null);
});

test("full source identity mismatch is fail-closed before scheduling", async () => {
  const f = fixture();
  const mismatchedArtifactSha256 = "b".repeat(64);
  const dependencies: LearningPlanReminderDependencies = {
    ...f.dependencies,
    resolveExactArtifact: async () => ({ trackId: TRACK_ID, contentVersion: "content-v1", artifactSha256: mismatchedArtifactSha256 }),
  };
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const result = await reconcileLearningPlanReminders(f.platform, dependencies);

  assert.equal(result.kind, "identity_mismatch");
  assert.deepEqual(f.platform.requests, []);
});

test("legacy journal is retained and blocks scheduling until explicit recovery is available", async () => {
  const f = fixture();
  const storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, {
    version: 2,
    created: [{ day: "mon", time: { hour: 8, minute: 0 }, notificationId: "old-native" }],
    desired: { mode: "same-time", commonTime: { hour: 8, minute: 0 }, days: [{ day: "mon", time: { hour: 8, minute: 0 } }], trackId: TRACK_ID },
    remainingOldIds: [],
    transactionId: "old-transaction",
  });
  const before = storage.snapshot();
  storage.resetCounters();

  await assert.rejects(() => enableLearningPlanReminders(f.platform, f.dependencies), UnsupportedStoredRecordError);
  assert.deepEqual(f.platform.cancelled, []);
  assert.deepEqual(f.platform.requests, []);
  assert.deepEqual(storage.snapshot(), before);
  assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
});

test("journal-created slots are trusted only when the discovered native identity and day match", async () => {
  const f = fixture();
  const identity: NotificationPlanIdentity = {
    trackId: TRACK_ID,
    goalRevision: 1,
    planId: "plan:one",
    planRevision: 1,
    storageRevision: 1,
    commandId: "command:one",
    timezone: "Europe/Warsaw",
    contentVersion: "content-v1",
    artifactSha256: ARTIFACT_SHA256,
  };
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, {
    schemaVersion: 2,
    transactionId: "learning-plan-reminder:command:one",
    identities: [identity],
    slots: [
      { day: "mon", localTime: "18:05", trackIds: [TRACK_ID] },
      { day: "sat", localTime: "09:30", trackIds: [TRACK_ID] },
    ],
    created: [{ day: "mon", localTime: "18:05", trackIds: [TRACK_ID], notificationId: "foreign-native" }],
    remainingOldIds: [],
  });
  f.platform.live.set("foreign-native", {
    day: "tue",
    identities: [identity],
    localTime: "18:05",
    notificationId: "foreign-native",
    transactionId: "learning-plan-reminder:command:one",
  });

  const result = await enableLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "synced");
  assert.deepEqual(f.platform.cancelled, ["foreign-native"]);
  assert.deepEqual(f.platform.requests.map((request) => request.day), ["mon", "sat"]);
});

test("post-read plan change is concurrent_change and leaves a retryable journal", async () => {
  const f = fixture();
  let reads = 0;
  const changed = plan({ planRevision: 2, commandId: "command:two", updatedAt: "2027-01-02T10:00:00.000Z" });
  const dependencies: LearningPlanReminderDependencies = {
    ...f.dependencies,
    getLearningPlanSnapshot: () => {
      reads += 1;
      const current = reads === 1 ? plan() : changed;
      return { plan: current, revision: current.planRevision };
    },
  };
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const result = await enableLearningPlanReminders(f.platform, dependencies);

  assert.equal(result.kind, "concurrent_change");
  assert.equal(result.status, "pending");
  assert.equal(getDeviceReminderJournal()?.transactionId, "learning-plan-reminder:command:one");
  assert.equal(getDeviceReminderSettings()?.pending?.reason, "concurrent_change");
});

test("post-read device timezone change is concurrent_change and does not publish", async () => {
  const f = fixture();
  let reads = 0;
  const dependencies: LearningPlanReminderDependencies = {
    ...f.dependencies,
    getDeviceTimezone: () => {
      reads += 1;
      return reads === 1 ? "Europe/Warsaw" : "America/New_York";
    },
  };
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const result = await enableLearningPlanReminders(f.platform, dependencies);

  assert.equal(result.kind, "concurrent_change");
  assert.equal(result.status, "pending");
  assert.equal(getDeviceReminderSettings()?.pending?.reason, "concurrent_change");
  assert.equal(getDeviceReminderJournal()?.transactionId, "learning-plan-reminder:command:one");
});

test("scheduler failure is pending and never reports synced", async () => {
  const f = fixture();
  f.platform.scheduleFailure = true;
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const result = await enableLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "scheduler_failure");
  assert.equal(result.status, "pending");
  assert.notEqual(result.kind, "synced");
  assert.equal(getDeviceReminderJournal()?.transactionId, "learning-plan-reminder:command:one");
});

test("serialized duplicate enables schedule each accepted slot only once", async () => {
  const f = fixture();
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const results = await Promise.all([
    enableLearningPlanReminders(f.platform, f.dependencies),
    enableLearningPlanReminders(f.platform, f.dependencies),
  ]);

  assert.deepEqual(results.map((result) => result.kind), ["synced", "synced"]);
  assert.deepEqual(f.platform.requests.map((request) => request.day), ["mon", "sat"]);
});

test("retry resumes a durable journal after scheduler failure", async () => {
  const f = fixture();
  f.platform.scheduleFailure = true;
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);

  const first = await enableLearningPlanReminders(f.platform, f.dependencies);
  assert.equal(first.kind, "scheduler_failure");
  assert.ok(getDeviceReminderJournal());

  f.platform.scheduleFailure = false;
  const second = await enableLearningPlanReminders(f.platform, f.dependencies);
  assert.equal(second.kind, "synced");
  assert.equal(getDeviceReminderJournal(), null);
  assert.equal(getDeviceReminderSettings()?.pending, null);
});

test("retry reuses a native schedule when journal persistence failed after scheduling", async () => {
  const f = fixture();
  const storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  storage.setFailurePlan({ kind: "fail_on_key_write_occurrence", key: STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, occurrence: 2 });

  const first = await enableLearningPlanReminders(f.platform, f.dependencies);
  assert.equal(first.kind, "scheduler_failure");
  assert.equal(f.platform.requests.length, 1);
  assert.ok(getDeviceReminderJournal());

  storage.setFailurePlan(null);
  const second = await enableLearningPlanReminders(f.platform, f.dependencies);
  assert.equal(second.kind, "synced");
  assert.equal(f.platform.requests.length, 2);
  assert.deepEqual(f.platform.requests.map((request) => request.day), ["mon", "sat"]);
  assert.equal(getDeviceReminderJournal(), null);
});

test("a newer accepted plan replaces schedules and cancels the previous native IDs", async () => {
  const f = fixture();
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  assert.equal((await enableLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  const previousIds = [...f.platform.live.keys()];

  f.setPlan(plan({ planRevision: 2, commandId: "command:two", slots: [{ slotId: createLearningPlanSlotId("slot:tue"), day: "tue", localTime: "19:45", sessionLength: 10 }] }));
  const result = await enableLearningPlanReminders(f.platform, f.dependencies);

  assert.equal(result.kind, "synced");
  assert.deepEqual(f.platform.cancelled, previousIds);
  assert.deepEqual(f.platform.requests.map((request) => request.day), ["mon", "sat", "tue"]);
  assert.equal(getDeviceReminderSettings()?.identities[0]?.planRevision, 2);
});

test("corrupt durable journal blocks before publishing or rewriting reminder state", async () => {
  const f = fixture();
  const storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);
  saveDeviceReminderSettings({ schemaVersion: 2, enabled: true, identities: [], schedules: [], legacyNotificationIds: [], pending: null }, null);
  writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, { corrupt: true });
  const before = storage.snapshot();
  storage.resetCounters();

  await assert.rejects(() => enableLearningPlanReminders(f.platform, f.dependencies));
  assert.deepEqual(f.platform.requests, []);
  assert.deepEqual(f.platform.cancelled, []);
  assert.deepEqual(storage.snapshot(), before);
  assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
});

/** UI-74: two tracks with a goal each; both plans practise on Monday at 18:05. */
function twoGoals() {
  const f = fixture();
  const goals = new Map<TrackId, GoalSnapshot>([
    [TRACK_ID, f.goal],
    [OTHER_TRACK_ID, { record: createDefaultGoal(requireGoalPolicy(OTHER_TRACK_ID)), revision: 1 }],
  ]);
  const plans = new Map<TrackId, LearningPlan>([
    [TRACK_ID, plan()],
    [OTHER_TRACK_ID, plan({
      planId: "plan:other",
      trackId: OTHER_TRACK_ID,
      commandId: "command:other",
      slots: [
        { slotId: createLearningPlanSlotId("slot:mon"), day: "mon", localTime: "18:05", sessionLength: 10 },
        { slotId: createLearningPlanSlotId("slot:tue"), day: "tue", localTime: "07:00", sessionLength: 10 },
      ],
    })],
  ]);
  const dependencies: LearningPlanReminderDependencies = {
    ...f.dependencies,
    getTrackIds: () => [TRACK_ID, OTHER_TRACK_ID],
    getGoalSnapshot: (trackId) => goals.get(trackId) ?? null,
    getLearningPlanSnapshot: (trackId) => {
      const current = plans.get(trackId);
      return current ? { plan: current, revision: current.planRevision } : null;
    },
    resolveExactArtifact: async (input) => ({ ...input }),
  };
  const scheduled = () => (getDeviceReminderSettings()?.schedules ?? []).map(({ day, localTime, trackIds }) => ({ day, localTime, trackIds: [...trackIds] }));
  return { dependencies, goals, plans, platform: f.platform, scheduled };
}

const ONLY_FIRST_GOAL = [
  { day: "mon", localTime: "18:05", trackIds: [TRACK_ID] },
  { day: "sat", localTime: "09:30", trackIds: [TRACK_ID] },
];

test("UI-74 two goals are reminded together and share one notification at the same day and time", async () => {
  const f = twoGoals();

  assert.equal((await enableLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");

  assert.deepEqual(f.scheduled(), [
    { day: "mon", localTime: "18:05", trackIds: [TRACK_ID, OTHER_TRACK_ID] },
    { day: "tue", localTime: "07:00", trackIds: [OTHER_TRACK_ID] },
    { day: "sat", localTime: "09:30", trackIds: [TRACK_ID] },
  ]);
  assert.equal(f.platform.live.size, 3);
  assert.deepEqual(getDeviceReminderSettings()?.identities.map((identity) => identity.trackId), [TRACK_ID, OTHER_TRACK_ID]);
});

test("UI-74 a goal without a usable plan does not block the reminders of the other goal", async () => {
  const f = twoGoals();
  f.plans.delete(OTHER_TRACK_ID);

  assert.equal((await enableLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  assert.deepEqual(f.scheduled(), ONLY_FIRST_GOAL);
  assert.deepEqual((await readReminderGoals(f.dependencies)).map(({ trackId, failure }) => ({ trackId, failure })), [
    { trackId: TRACK_ID, failure: null },
    { trackId: OTHER_TRACK_ID, failure: "missing_plan" },
  ]);
});

test("UI-74 pausing, resuming and deleting one goal keeps the reminders of the other goal", async () => {
  const f = twoGoals();
  const other = f.goals.get(OTHER_TRACK_ID)!;
  assert.equal((await enableLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  const both = f.scheduled();

  f.goals.set(OTHER_TRACK_ID, { ...other, record: { ...other.record, status: "paused" } });
  assert.equal((await reconcileLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  assert.deepEqual(f.scheduled(), ONLY_FIRST_GOAL);
  assert.equal(f.platform.live.size, 2);

  f.goals.set(OTHER_TRACK_ID, other);
  assert.equal((await reconcileLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  assert.deepEqual(f.scheduled(), both);

  f.goals.delete(OTHER_TRACK_ID);
  assert.equal((await reconcileLearningPlanReminders(f.platform, f.dependencies)).kind, "synced");
  assert.deepEqual(f.scheduled(), ONLY_FIRST_GOAL);
  assert.equal(f.platform.live.size, 2);
});
