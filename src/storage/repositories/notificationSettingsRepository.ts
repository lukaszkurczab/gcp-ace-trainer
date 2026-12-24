import { GOAL_DAY_IDS, createArtifactSha256, isArtifactSha256, isRegisteredTrackId, type GoalDay, type TrackId } from "../../domain";
import { STORAGE_KEYS } from "../keys";
import { readCanonicalEnvelope, removeCanonicalValue, writeCanonicalJson } from "./canonicalRecordCodec";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => key in value);
}

function dayIndex(day: GoalDay): number {
  return GOAL_DAY_IDS.indexOf(day);
}

function isGoalDay(value: unknown): value is GoalDay {
  return GOAL_DAY_IDS.includes(value as GoalDay);
}

/** Current device-local reminder persistence. Older shapes, including the single-plan version 1, are unsupported. */
export const DEVICE_REMINDER_SETTINGS_VERSION = 2 as const;
export const DEVICE_REMINDER_JOURNAL_VERSION = 2 as const;

export type NotificationPlanIdentity = Readonly<{
  trackId: TrackId;
  goalRevision: number;
  planId: string;
  planRevision: number;
  storageRevision: number;
  commandId: string;
  timezone: string;
  contentVersion: string;
  artifactSha256: string;
}>;

/** One weekly notification of this device. Goals that practise at the same day and time share it. */
export type DeviceReminderSlot = Readonly<{
  day: GoalDay;
  localTime: string;
  trackIds: readonly TrackId[];
}>;

export type DeviceReminderSchedule = Readonly<DeviceReminderSlot & { notificationId: string }>;
export type DeviceReminderPendingReason = "permission_denied" | "scheduler_failure" | "concurrent_change";
export type DeviceReminderPending = Readonly<{
  slots: readonly DeviceReminderSlot[];
  reason: DeviceReminderPendingReason;
}>;
export type DeviceReminderSettings = Readonly<{
  schemaVersion: typeof DEVICE_REMINDER_SETTINGS_VERSION;
  /** One switch for the reminders of every goal on this device. */
  enabled: boolean;
  /** Accepted plans whose slots are scheduled, at most one per track. */
  identities: readonly NotificationPlanIdentity[];
  schedules: readonly DeviceReminderSchedule[];
  /** Native IDs retained for cancellation after an uncertain current-plan cleanup. */
  legacyNotificationIds: readonly string[];
  pending: DeviceReminderPending | null;
}>;
export type DeviceReminderSettingsSnapshot = Readonly<{
  settings: DeviceReminderSettings;
  revision: number;
}>;
export type ReminderPreferencesForExport = Readonly<{
  revision: number | null;
  preferences: Readonly<{
    kind: "device";
    enabled: boolean;
    schedules: readonly Readonly<{ day: GoalDay; localTime: string }>[];
    pending: Readonly<{ enabled: boolean; slots: readonly Readonly<{ day: GoalDay; localTime: string }>[]; reason: DeviceReminderPendingReason }> | null;
  }> | null;
  hasPendingJournal: boolean;
}>;
export type DeviceReminderJournal = Readonly<{
  schemaVersion: typeof DEVICE_REMINDER_JOURNAL_VERSION;
  transactionId: string;
  identities: readonly NotificationPlanIdentity[];
  slots: readonly DeviceReminderSlot[];
  created: readonly DeviceReminderSchedule[];
  remainingOldIds: readonly string[];
}>;
export type CanonicalNotificationSettingsJournal = DeviceReminderJournal;

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isTimezone(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(); return true; } catch { return false; }
}

function isNotificationIdentity(value: unknown): value is NotificationPlanIdentity {
  return isRecord(value) && hasExactKeys(value, ["trackId", "goalRevision", "planId", "planRevision", "storageRevision", "commandId", "timezone", "contentVersion", "artifactSha256"]) &&
    typeof value.trackId === "string" && isRegisteredTrackId(value.trackId) && isPositiveInteger(value.goalRevision) && isNonEmptyString(value.planId) &&
    isPositiveInteger(value.planRevision) && isPositiveInteger(value.storageRevision) && isNonEmptyString(value.commandId) &&
    isTimezone(value.timezone) && isNonEmptyString(value.contentVersion) && isArtifactSha256(value.artifactSha256);
}

export function deviceReminderSlotKey(slot: Pick<DeviceReminderSlot, "day" | "localTime">): string {
  return `${slot.day} ${slot.localTime}`;
}

export function sameDeviceReminderSlot(left: DeviceReminderSlot, right: DeviceReminderSlot): boolean {
  return deviceReminderSlotKey(left) === deviceReminderSlotKey(right) && left.trackIds.join() === right.trackIds.join();
}

function isUnique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function isUniqueStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString) && isUnique(value);
}

function isIdentityList(value: unknown): value is NotificationPlanIdentity[] {
  return Array.isArray(value) && value.every(isNotificationIdentity) && isUnique(value.map((entry) => entry.trackId));
}

function isSlotShape(value: Record<string, unknown>): boolean {
  return isGoalDay(value.day) && isLocalTime(value.localTime) && isUniqueStringList(value.trackIds) &&
    value.trackIds.length > 0 && value.trackIds.every(isRegisteredTrackId);
}

/** Slots of the listed plans only, one per day and time. */
function isSlotList(value: unknown, identities: readonly NotificationPlanIdentity[]): value is DeviceReminderSlot[] {
  return Array.isArray(value) && value.every((entry) => isRecord(entry) && hasExactKeys(entry, ["day", "localTime", "trackIds"]) && isSlotShape(entry)) &&
    isSlotSetOf(value as DeviceReminderSlot[], identities);
}

function isScheduleList(value: unknown, identities: readonly NotificationPlanIdentity[]): value is DeviceReminderSchedule[] {
  return Array.isArray(value) && value.every((entry) => isRecord(entry) && hasExactKeys(entry, ["day", "localTime", "trackIds", "notificationId"]) && isSlotShape(entry) && isNonEmptyString(entry.notificationId)) &&
    isSlotSetOf(value as DeviceReminderSchedule[], identities);
}

function isSlotSetOf(slots: readonly DeviceReminderSlot[], identities: readonly NotificationPlanIdentity[]): boolean {
  return isUnique(slots.map(deviceReminderSlotKey)) &&
    slots.every((slot) => slot.trackIds.every((trackId) => identities.some((identity) => identity.trackId === trackId)));
}

function isDeviceReminderSettings(value: unknown): value is DeviceReminderSettings {
  if (!isRecord(value) || !hasExactKeys(value, ["schemaVersion", "enabled", "identities", "schedules", "legacyNotificationIds", "pending"]) ||
    value.schemaVersion !== DEVICE_REMINDER_SETTINGS_VERSION || typeof value.enabled !== "boolean" ||
    !isIdentityList(value.identities) || !isScheduleList(value.schedules, value.identities) || !isUniqueStringList(value.legacyNotificationIds)) return false;
  if (!value.enabled && (value.identities.length > 0 || value.schedules.length > 0)) return false;
  const pending = value.pending;
  return pending === null || (isRecord(pending) && hasExactKeys(pending, ["slots", "reason"]) && isSlotList(pending.slots, value.identities) &&
    (pending.reason === "permission_denied" || pending.reason === "scheduler_failure" || pending.reason === "concurrent_change"));
}

function isDeviceReminderJournal(value: unknown): value is DeviceReminderJournal {
  if (!isRecord(value) || !hasExactKeys(value, ["schemaVersion", "transactionId", "identities", "slots", "created", "remainingOldIds"]) ||
    value.schemaVersion !== DEVICE_REMINDER_JOURNAL_VERSION || !isNonEmptyString(value.transactionId) ||
    !isIdentityList(value.identities) || !isSlotList(value.slots, value.identities) || value.slots.length === 0 ||
    !isScheduleList(value.created, value.identities) || !isUniqueStringList(value.remainingOldIds)) return false;
  const slots = value.slots;
  return value.created.every((entry) => slots.some((slot) => sameDeviceReminderSlot(slot, entry)));
}

function normalizeIdentities(values: readonly NotificationPlanIdentity[]): readonly NotificationPlanIdentity[] {
  return Object.freeze(values.map((value) => Object.freeze({ ...value, artifactSha256: createArtifactSha256(value.artifactSha256) })));
}

export function normalizeDeviceSlots<T extends DeviceReminderSlot>(values: readonly T[]): readonly T[] {
  return Object.freeze(values
    .map((value) => Object.freeze({ ...value, trackIds: Object.freeze([...value.trackIds]) }))
    .sort((left, right) => dayIndex(left.day) - dayIndex(right.day) || left.localTime.localeCompare(right.localTime)));
}

function normalizeDeviceSettings(value: DeviceReminderSettings): DeviceReminderSettings {
  return Object.freeze({
    schemaVersion: DEVICE_REMINDER_SETTINGS_VERSION,
    enabled: value.enabled,
    identities: normalizeIdentities(value.identities),
    schedules: normalizeDeviceSlots(value.schedules),
    legacyNotificationIds: Object.freeze([...value.legacyNotificationIds]),
    pending: value.pending ? Object.freeze({ slots: normalizeDeviceSlots(value.pending.slots), reason: value.pending.reason }) : null,
  });
}

function normalizeDeviceJournal(value: DeviceReminderJournal): DeviceReminderJournal {
  return Object.freeze({
    schemaVersion: DEVICE_REMINDER_JOURNAL_VERSION,
    transactionId: value.transactionId,
    identities: normalizeIdentities(value.identities),
    slots: normalizeDeviceSlots(value.slots),
    created: normalizeDeviceSlots(value.created),
    remainingOldIds: Object.freeze([...value.remainingOldIds]),
  });
}

/** Pure owner guards for inventory/preflight callers; they never normalize or write. */
export function isCanonicalNotificationSettings(value: unknown): boolean {
  return isDeviceReminderSettings(value);
}

export function isCanonicalNotificationSettingsJournal(value: unknown): value is CanonicalNotificationSettingsJournal {
  return isDeviceReminderJournal(value);
}

/** Pure export projection: no legacy migration, scheduler IDs, transaction IDs, or journal payload. */
export function readReminderPreferencesForExport(): ReminderPreferencesForExport {
  const envelope = readCanonicalEnvelope(STORAGE_KEYS.NOTIFICATION_SETTINGS, isDeviceReminderSettings);
  const journal = readCanonicalEnvelope(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, isCanonicalNotificationSettingsJournal);
  if (!envelope) return Object.freeze({ revision: null, preferences: null, hasPendingJournal: journal !== null });

  const stored = envelope.payload;
  const preferences = Object.freeze({
    kind: "device" as const,
    enabled: stored.enabled,
    schedules: Object.freeze(normalizeDeviceSlots(stored.schedules).map((entry) => Object.freeze({ day: entry.day, localTime: entry.localTime }))),
    pending: stored.pending ? Object.freeze({
      enabled: stored.enabled,
      slots: Object.freeze(normalizeDeviceSlots(stored.pending.slots).map((entry) => Object.freeze({ day: entry.day, localTime: entry.localTime }))),
      reason: stored.pending.reason,
    }) : null,
  });
  return Object.freeze({ revision: envelope.revision, preferences, hasPendingJournal: journal !== null });
}

/** Reads the current device reminder record without migrating or rewriting it. */
export function getDeviceReminderSettingsSnapshot(): DeviceReminderSettingsSnapshot | null {
  const envelope = readCanonicalEnvelope(STORAGE_KEYS.NOTIFICATION_SETTINGS, isDeviceReminderSettings);
  if (!envelope) return null;
  return Object.freeze({ settings: normalizeDeviceSettings(envelope.payload), revision: envelope.revision });
}

export function getDeviceReminderSettings(): DeviceReminderSettings | null {
  return getDeviceReminderSettingsSnapshot()?.settings ?? null;
}

export function saveDeviceReminderSettings(settings: DeviceReminderSettings, expectedRevision?: number | null): DeviceReminderSettingsSnapshot {
  if (!isDeviceReminderSettings(settings)) throw new Error("INVALID_DEVICE_REMINDER_SETTINGS: unsupported record.");
  readCanonicalEnvelope(STORAGE_KEYS.NOTIFICATION_SETTINGS, isDeviceReminderSettings);
  const saved = writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS, normalizeDeviceSettings(settings), expectedRevision);
  return Object.freeze({ settings: normalizeDeviceSettings(saved.payload), revision: saved.revision });
}

export function getDeviceReminderJournal(): DeviceReminderJournal | null {
  const envelope = readCanonicalEnvelope(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, isDeviceReminderJournal);
  if (!envelope) return null;
  return normalizeDeviceJournal(envelope.payload);
}

export function saveDeviceReminderJournal(journal: DeviceReminderJournal): void {
  if (!isDeviceReminderJournal(journal)) throw new Error("INVALID_DEVICE_REMINDER_JOURNAL: unsupported journal.");
  readCanonicalEnvelope(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, isDeviceReminderJournal);
  writeCanonicalJson(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL, normalizeDeviceJournal(journal));
}

export function clearDeviceReminderJournal(): void {
  if (!getDeviceReminderJournal()) return;
  removeCanonicalValue(STORAGE_KEYS.NOTIFICATION_SETTINGS_JOURNAL);
}

/** Preflights both durable reminder records before any permission or native scheduler side effect. */
export function assertCurrentDeviceReminderRecords(): void {
  getDeviceReminderSettingsSnapshot();
  getDeviceReminderJournal();
}

export function isCanonicalDeviceReminderSettings(value: unknown): value is DeviceReminderSettings { return isDeviceReminderSettings(value); }
export function isCanonicalDeviceReminderJournal(value: unknown): value is DeviceReminderJournal { return isDeviceReminderJournal(value); }

function isLocalTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(value);
}
