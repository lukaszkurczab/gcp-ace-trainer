import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { MemoryKeyValueStorage, installKeyValueStorageForTests } from "../../infrastructure/storage/mmkvClient";
import { STORAGE_KEYS } from "../keys";
import { writeCanonicalJson } from "./canonicalRecordCodec";
import { isCanonicalNotificationSettingsJournal, saveDeviceReminderJournal, clearDeviceReminderJournal, getDeviceReminderSettings, readReminderPreferencesForExport } from "./notificationSettingsRepository";
import { CorruptStoredRecordError, UnsupportedStoredRecordError } from "../errors";
import {
  DEVICE_REMINDER_JOURNAL_VERSION,
  DEVICE_REMINDER_SETTINGS_VERSION,
  getDeviceReminderJournal,
  getDeviceReminderSettingsSnapshot,
  isCanonicalDeviceReminderSettings,
  saveDeviceReminderSettings,
  type DeviceReminderSettings,
  type NotificationPlanIdentity,
} from "./notificationSettingsRepository";

const TRACK_ID = "coding-interview-dsa-problem-solving" as const;
const OTHER_TRACK_ID = "google-cloud-associate-cloud-engineer" as const;
const ARTIFACT_SHA256 = "a".repeat(64);

function identity(overrides: Partial<NotificationPlanIdentity> = {}): NotificationPlanIdentity {
  return {
    trackId: TRACK_ID,
    goalRevision: 3,
    planId: "plan:one",
    planRevision: 4,
    storageRevision: 7,
    commandId: "learning-plan:command:one",
    timezone: "Europe/Warsaw",
    contentVersion: "content-v4",
    artifactSha256: ARTIFACT_SHA256,
    ...overrides,
  };
}

function settings(overrides: Partial<DeviceReminderSettings> = {}): DeviceReminderSettings {
  return {
    schemaVersion: DEVICE_REMINDER_SETTINGS_VERSION,
    enabled: true,
    identities: [identity()],
    schedules: [{ day: "mon", localTime: "18:00", trackIds: [TRACK_ID], notificationId: "native-mon" }],
    legacyNotificationIds: [],
    pending: null,
    ...overrides,
  };
}

beforeEach(() => installKeyValueStorageForTests(new MemoryKeyValueStorage()));

test("true absence stays null and does not create reminder records", () => {
  const storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);

  assert.equal(getDeviceReminderSettingsSnapshot(), null);
  assert.equal(getDeviceReminderJournal(), null);
  assert.deepEqual(readReminderPreferencesForExport(), { revision: null, preferences: null, hasPendingJournal: false });
  assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
});

test("stores and reads the complete plan identity, slots, and envelope revision", () => {
  const saved = saveDeviceReminderSettings(settings(), null);
  const read = getDeviceReminderSettingsSnapshot();

  assert.equal(saved.revision, 1);
  assert.equal(read?.revision, 1);
  assert.deepEqual(read?.settings.identities, [identity()]);
  assert.deepEqual(read?.settings.schedules, settings().schedules);
  assert.equal(Object.isFrozen(read?.settings), true);
  assert.equal(Object.isFrozen(read?.settings.identities), true);
  assert.equal(Object.isFrozen(read?.settings.schedules), true);
});

test("current settings updates retain canonical revisions and reject stale compare-and-set", () => {
  const first = saveDeviceReminderSettings(settings(), null);
  const nextSettings = settings({ schedules: [{ day: "tue", localTime: "19:00", trackIds: [TRACK_ID], notificationId: "native-tue" }] });
  const second = saveDeviceReminderSettings(nextSettings, first.revision);

  assert.equal(first.revision, 1);
  assert.equal(second.revision, 2);
  assert.throws(() => saveDeviceReminderSettings(settings(), first.revision), UnsupportedStoredRecordError);
  assert.deepEqual(getDeviceReminderSettingsSnapshot(), second);
});
test("old settings are unsupported and remain byte-for-byte untouched by reads, export, and attempted save", () => {
  const storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);
  writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS, {
    practiceReminder: { mode: "by-day", commonTime: null, schedules: [{ day: "mon", time: { hour: 18, minute: 0 }, notificationId: "old-mon" }], trackId: TRACK_ID, transactionId: "old-transaction" },
  });
  const before = storage.snapshot();
  storage.resetCounters();

  assert.throws(() => getDeviceReminderSettingsSnapshot(), UnsupportedStoredRecordError);
  assert.throws(() => getDeviceReminderSettings(), UnsupportedStoredRecordError);
  assert.throws(() => readReminderPreferencesForExport(), UnsupportedStoredRecordError);
  assert.throws(() => saveDeviceReminderSettings(settings()), UnsupportedStoredRecordError);
  assert.deepEqual(storage.snapshot(), before);
  assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
});

test("old journals are unsupported and remain byte-for-byte untouched by reads, export, save, and clear", () => {
  const storage = new MemoryKeyValueStorage();
  installKeyValueStorageForTests(storage);
  writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, {
    version: 2,
    created: [{ day: "mon", time: { hour: 8, minute: 0 }, notificationId: "old-created" }],
    desired: null,
    remainingOldIds: ["old-remaining"],
    transactionId: "old-journal",
  });
  const before = storage.snapshot();
  storage.resetCounters();

  assert.throws(() => getDeviceReminderJournal(), UnsupportedStoredRecordError);
  assert.throws(() => readReminderPreferencesForExport(), UnsupportedStoredRecordError);
  assert.throws(() => saveDeviceReminderJournal({
    schemaVersion: DEVICE_REMINDER_JOURNAL_VERSION,
    transactionId: "new-journal", identities: [identity()],
    slots: [{ day: "mon", localTime: "18:00", trackIds: [TRACK_ID] }], created: [], remainingOldIds: [],
  }), UnsupportedStoredRecordError);
  assert.throws(() => clearDeviceReminderJournal(), UnsupportedStoredRecordError);
  assert.deepEqual(storage.snapshot(), before);
  assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
});

test("malformed settings and journal bytes are corrupt and are never repaired implicitly", () => {
  for (const key of [STORAGE_KEYS.NOTIFICATION_SETTINGS, STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL]) {
    const storage = new MemoryKeyValueStorage();
    installKeyValueStorageForTests(storage);
    storage.setString(key, "{broken");
    const before = storage.snapshot();
    storage.resetCounters();
    assert.throws(() => key === STORAGE_KEYS.NOTIFICATION_SETTINGS ? getDeviceReminderSettingsSnapshot() : getDeviceReminderJournal(), CorruptStoredRecordError);
    assert.deepEqual(storage.snapshot(), before);
    assert.equal(storage.operations.some((entry) => entry.kind === "write" || entry.kind === "remove"), false);
  }
});

test("the canonical journal guard accepts only the current typed journal shape", () => {
  const legacy = {
    created: [{ day: "sat", notificationId: "legacy-notification" }],
    desired: null,
    remainingOldIds: ["old-notification"],
    transactionId: "legacy-reminder-transaction",
  };
  assert.equal(isCanonicalNotificationSettingsJournal(legacy), false);
  assert.equal(isCanonicalNotificationSettingsJournal({ ...legacy, remainingOldIds: [""] }), false);
  assert.equal(isCanonicalNotificationSettingsJournal({ ...legacy, unexpected: true }), false);
});

test("two goals may practise on one day, but one day and time is always one notification", () => {
  const identities = [identity(), identity({ trackId: OTHER_TRACK_ID, planId: "plan:other", commandId: "learning-plan:command:other" })];
  const early = { day: "mon", localTime: "18:00", trackIds: [TRACK_ID, OTHER_TRACK_ID], notificationId: "native-one" } as const;
  const late = { day: "mon", localTime: "19:00", trackIds: [OTHER_TRACK_ID], notificationId: "native-two" } as const;

  assert.equal(isCanonicalDeviceReminderSettings(settings({ identities, schedules: [early, late] })), true);

  const duplicateTime = settings({ identities, schedules: [early, { ...late, localTime: "18:00" }] });
  const duplicateTrack = settings({ identities: [identity(), identity()] });
  const slotWithoutPlan = settings({ schedules: [late] });
  for (const invalid of [duplicateTime, duplicateTrack, slotWithoutPlan]) {
    assert.equal(isCanonicalDeviceReminderSettings(invalid), false);
    assert.throws(() => saveDeviceReminderSettings(invalid), /INVALID_DEVICE_REMINDER_SETTINGS/);
  }
});

test("a disabled record keeps no plans or notifications", () => {
  assert.equal(isCanonicalDeviceReminderSettings(settings({ enabled: false })), false);
  assert.equal(isCanonicalDeviceReminderSettings(settings({ enabled: false, identities: [], schedules: [] })), true);
});

test("rejects identity without commandId, contentVersion, or a valid artifact SHA", () => {
  for (const invalid of [
    { commandId: "" },
    { contentVersion: "" },
    { artifactSha256: "" },
    { artifactSha256: "A".repeat(64) },
    { artifactSha256: "a".repeat(63) },
  ] as const) {
    const candidate = settings({ identities: [identity(invalid)] });
    assert.equal(isCanonicalDeviceReminderSettings(candidate), false);
  }
});
