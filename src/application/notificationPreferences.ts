import { createArtifactSha256, getTrackDisplays, type GoalDay, type GoalSnapshot, type LearningPlan, type LearningPlanSnapshot, type ResolvedContentRef, type TrackId } from "../domain";
import { getGoalSnapshot, getLearningPlanSnapshot } from "../storage/repositories";
import { requireGoalPolicy } from "../domain/tracks/trackGoalPolicies";
import { CorruptStoredRecordError, StorageReadError, UnsupportedStoredRecordError } from "../storage/errors";
import { contentPackageRuntimeOwner, type ResolvedPackageRuntime } from "./contentPackageRuntimeOwner";
import {
  DEVICE_REMINDER_JOURNAL_VERSION,
  DEVICE_REMINDER_SETTINGS_VERSION,
  assertCurrentDeviceReminderRecords,
  clearDeviceReminderJournal,
  deviceReminderSlotKey,
  getDeviceReminderJournal,
  getDeviceReminderSettingsSnapshot,
  normalizeDeviceSlots,
  sameDeviceReminderSlot,
  saveDeviceReminderJournal,
  saveDeviceReminderSettings,
  type DeviceReminderJournal,
  type DeviceReminderPendingReason,
  type DeviceReminderSchedule,
  type DeviceReminderSettings,
  type DeviceReminderSlot,
  type NotificationPlanIdentity,
} from "../storage/repositories/notificationSettingsRepository";
export type { NotificationPlanIdentity } from "../storage/repositories/notificationSettingsRepository";

export type NotificationPermission = "denied" | "granted" | "undetermined";
/** The platform adapter writes the notification text, so every caller schedules the same copy. */
export type WeeklyReminderRequest = Readonly<DeviceReminderSlot & {
  identities: readonly NotificationPlanIdentity[];
  transactionId: string;
}>;
export type ScheduledReminderIdentity = Readonly<{
  day: GoalDay;
  identities?: readonly NotificationPlanIdentity[];
  localTime?: string;
  notificationId: string;
}>;
export type NotificationPlatform = Readonly<{
  cancelReminder: (notificationId: string) => Promise<void>;
  getPermission: () => Promise<NotificationPermission>;
  listScheduledReminders: (transactionId: string) => Promise<readonly ScheduledReminderIdentity[]>;
  requestPermission: () => Promise<NotificationPermission>;
  scheduleWeeklyReminder: (request: WeeklyReminderRequest) => Promise<string>;
}>;
export async function requestNotificationPermission(platform: NotificationPlatform): Promise<NotificationPermission> {
  const current = await platform.getPermission();
  return current === "undetermined" ? await platform.requestPermission() : current;
}

// ---------------------------------------------------------------------------
// ODK034: LearningPlan-owned device reminders. UI-74: they follow the accepted
// plan of every track with a goal, not only the selected track.
// ---------------------------------------------------------------------------

/** Why one goal has no reminders. It never blocks the reminders of the other goals. */
export type ReminderGoalFailure =
  | "missing_plan"
  | "identity_mismatch"
  | "goal_paused"
  | "plan_paused"
  | "plan_completed"
  | "no_slots"
  | "timezone_mismatch";

export type LearningPlanReminderFailure =
  | ReminderGoalFailure
  | "missing_goal"
  | DeviceReminderPendingReason;

export type LearningPlanReminderResult =
  | Readonly<{ kind: "synced"; status: "synced"; schedules: readonly DeviceReminderSchedule[] }>
  | Readonly<{ kind: "disabled"; status: "disabled" }>
  | Readonly<{ kind: ReminderGoalFailure | "missing_goal"; status: "cleared" }>
  | Readonly<{ kind: DeviceReminderPendingReason; status: "pending" }>;

export type LearningPlanReminderPackage = Readonly<{
  trackId: TrackId;
  contentVersion: string;
  artifactSha256: string;
}> | ResolvedPackageRuntime;

export type LearningPlanReminderDependencies = Readonly<{
  getTrackIds(): readonly TrackId[];
  getDeviceTimezone(): string;
  getGoalSnapshot(trackId: TrackId): Awaitable<GoalSnapshot | null>;
  getLearningPlanSnapshot(trackId: TrackId): Awaitable<LearningPlanSnapshot | null>;
  resolveExactArtifact(input: Pick<ResolvedContentRef, "trackId" | "contentVersion" | "artifactSha256">): Promise<LearningPlanReminderPackage>;
}>;

export type ReminderPlanSlot = Pick<LearningPlan["slots"][number], "slotId" | "day" | "localTime">;
/** A track with a goal: its plan slots when it is ready for reminders, otherwise the reason it is not. */
export type ReminderGoal = Readonly<{ trackId: TrackId } & (
  | { failure: null; identity: NotificationPlanIdentity; slots: readonly ReminderPlanSlot[] }
  | { failure: ReminderGoalFailure; identity: null; slots: readonly ReminderPlanSlot[] }
)>;

type Awaitable<T> = T | Promise<T>;
type ReminderSource = Readonly<{
  identities: readonly NotificationPlanIdentity[];
  slots: readonly DeviceReminderSlot[];
}>;
type ReminderSourceRead = Readonly<({ kind: "ready" } & ReminderSource) | { kind: ReminderGoalFailure | "missing_goal" }>;

let learningPlanReminderCoordinatorTail: Promise<void> = Promise.resolve();

function serializeReminderOperation<T>(operation: () => Promise<T>): Promise<T> {
  const run = learningPlanReminderCoordinatorTail.then(operation, operation);
  learningPlanReminderCoordinatorTail = run.then(() => undefined, () => undefined);
  return run;
}

function hasExactKeys(value: object, expected: readonly string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === expected.length && keys.every((key) => expected.includes(key));
}

const IDENTITY_KEYS = ["trackId", "goalRevision", "planId", "planRevision", "storageRevision", "commandId", "timezone", "contentVersion", "artifactSha256"] as const satisfies readonly (keyof NotificationPlanIdentity)[];

/** The right side may come from native notification data, so its shape is not trusted. */
function sameIdentities(left: readonly NotificationPlanIdentity[], right: readonly NotificationPlanIdentity[] | undefined): boolean {
  return Array.isArray(right) && left.length === right.length &&
    left.every((identity, index) => IDENTITY_KEYS.every((key) => identity[key] === right[index]?.[key]));
}

function sameSlots(left: readonly DeviceReminderSlot[], right: readonly DeviceReminderSlot[]): boolean {
  return left.length === right.length && left.every((slot, index) => sameDeviceReminderSlot(slot, right[index]!));
}

function sameSource(left: ReminderSource, right: ReminderSource): boolean {
  return sameIdentities(left.identities, right.identities) && sameSlots(left.slots, right.slots);
}

function isReminderRecordReadFailure(error: unknown): boolean {
  return error instanceof CorruptStoredRecordError || error instanceof UnsupportedStoredRecordError || error instanceof StorageReadError;
}

function pendingResult(kind: DeviceReminderPendingReason): LearningPlanReminderResult {
  return Object.freeze({ kind, status: "pending" as const });
}

function packageIdentity(value: LearningPlanReminderPackage): Readonly<{ trackId: TrackId; contentVersion: string; artifactSha256: string }> {
  const source = "track" in value ? value.track : value;
  if (!("track" in value) && !hasExactKeys(value, ["trackId", "contentVersion", "artifactSha256"])) {
    throw new Error("Resolved reminder package must contain exactly trackId, contentVersion, and artifactSha256.");
  }
  return { trackId: source.trackId, contentVersion: source.contentVersion, artifactSha256: createArtifactSha256(source.artifactSha256) };
}

/** shortcut: iOS keeps 64 pending notifications; 9 tracks x 7 days is 63. Revisit when a tenth track or a second daily slot is added. */
function mergeSlots(goals: readonly ReminderGoal[]): readonly DeviceReminderSlot[] {
  const merged = new Map<string, DeviceReminderSlot>();
  for (const goal of goals) {
    for (const { day, localTime } of goal.slots) {
      const key = deviceReminderSlotKey({ day, localTime });
      merged.set(key, { day, localTime, trackIds: [...(merged.get(key)?.trackIds ?? []), goal.trackId] });
    }
  }
  return normalizeDeviceSlots([...merged.values()]);
}

function defaultLearningPlanReminderDependencies(): LearningPlanReminderDependencies {
  return {
    getTrackIds: () => getTrackDisplays().map((track) => track.id),
    getDeviceTimezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    getGoalSnapshot: (trackId) => getGoalSnapshot(trackId, requireGoalPolicy(trackId)),
    getLearningPlanSnapshot: (trackId) => getLearningPlanSnapshot(trackId, requireGoalPolicy(trackId)),
    resolveExactArtifact: (input) => contentPackageRuntimeOwner.resolveExactArtifact(input),
  };
}

async function readReminderGoal(trackId: TrackId, dependencies: LearningPlanReminderDependencies): Promise<ReminderGoal | null> {
  // The async wrappers also turn a synchronous read error into a missing record.
  const goal = await (async () => dependencies.getGoalSnapshot(trackId))().catch(() => null);
  if (!goal) return null;
  const blocked = (failure: ReminderGoalFailure, slots: readonly ReminderPlanSlot[] = []): ReminderGoal => Object.freeze({ trackId, failure, identity: null, slots });
  if (goal.record.status === "paused") return blocked("goal_paused");
  const snapshot = await (async () => dependencies.getLearningPlanSnapshot(trackId))().catch(() => null);
  if (!snapshot) return blocked("missing_plan");
  const { plan } = snapshot;
  if (plan.trackId !== trackId || plan.goalRevision !== goal.revision) return blocked("identity_mismatch");
  const slots = Object.freeze(plan.slots.map(({ slotId, day, localTime }) => Object.freeze({ slotId, day, localTime })));
  const timezone = dependencies.getDeviceTimezone();
  if (plan.timezone !== timezone) return blocked("timezone_mismatch", slots);
  if (plan.status === "paused") return blocked("plan_paused", slots);
  if (plan.status === "completed") return blocked("plan_completed");
  if (slots.length === 0) return blocked("no_slots");
  try {
    const resolved = packageIdentity(await dependencies.resolveExactArtifact({ trackId, contentVersion: plan.contentVersion, artifactSha256: plan.artifactSha256 }));
    if (resolved.trackId !== trackId || resolved.contentVersion !== plan.contentVersion || resolved.artifactSha256 !== plan.artifactSha256) return blocked("identity_mismatch");
  } catch {
    return blocked("identity_mismatch");
  }
  return Object.freeze({
    trackId,
    failure: null,
    identity: Object.freeze({
      trackId,
      goalRevision: goal.revision,
      planId: plan.planId,
      planRevision: plan.planRevision,
      storageRevision: snapshot.revision,
      commandId: plan.commandId,
      timezone,
      contentVersion: plan.contentVersion,
      artifactSha256: plan.artifactSha256,
    }),
    slots,
  });
}

/** Every track with a goal, in catalog order, with its reminder readiness. */
export async function readReminderGoals(dependencies: LearningPlanReminderDependencies = defaultLearningPlanReminderDependencies()): Promise<readonly ReminderGoal[]> {
  const goals = await Promise.all(dependencies.getTrackIds().map((trackId) => readReminderGoal(trackId, dependencies)));
  return Object.freeze(goals.filter((goal): goal is ReminderGoal => goal !== null));
}

export class LearningPlanReminderCoordinator {
  constructor(private readonly dependencies: LearningPlanReminderDependencies = defaultLearningPlanReminderDependencies()) {}

  /** Follows the saved switch and never asks for permission. */
  reconcile(platform: NotificationPlatform): Promise<LearningPlanReminderResult> {
    return serializeReminderOperation(async () => {
      assertCurrentDeviceReminderRecords();
      const source = await this.readSource();
      if (source.kind !== "ready") return await this.clearForSource(platform, source.kind);
      if (!getDeviceReminderSettingsSnapshot()?.settings.enabled) {
        return await this.cancelAll(platform) ? Object.freeze({ kind: "disabled" as const, status: "disabled" as const }) : pendingResult("scheduler_failure");
      }
      const permission = await platform.getPermission().catch(() => "undetermined" as const);
      return permission === "granted" ? await this.materialize(platform, source) : this.persistPending(source, "permission_denied");
    });
  }

  /** Turns the switch on, or tries again after a pending result. The only path that asks for permission. */
  enable(platform: NotificationPlatform): Promise<LearningPlanReminderResult> {
    return serializeReminderOperation(async () => {
      assertCurrentDeviceReminderRecords();
      const source = await this.readSource();
      if (source.kind !== "ready") return await this.clearForSource(platform, source.kind);
      const permission = await requestNotificationPermission(platform).catch(() => "denied" as const);
      return permission === "granted" ? await this.materialize(platform, source) : this.persistPending(source, "permission_denied");
    });
  }

  disable(platform: NotificationPlatform): Promise<LearningPlanReminderResult> {
    return serializeReminderOperation(async () => {
      assertCurrentDeviceReminderRecords();
      return await this.clear(platform, false) ? Object.freeze({ kind: "disabled" as const, status: "disabled" as const }) : pendingResult("scheduler_failure");
    });
  }

  private async readSource(): Promise<ReminderSourceRead> {
    const goals = await readReminderGoals(this.dependencies);
    const ready = goals.filter((goal) => goal.failure === null);
    if (ready.length > 0) return { kind: "ready", identities: Object.freeze(ready.map((goal) => goal.identity)), slots: mergeSlots(ready) };
    return { kind: goals[0]?.failure ?? "missing_goal" };
  }

  private async materialize(platform: NotificationPlatform, source: ReminderSource): Promise<LearningPlanReminderResult> {
    try {
      const existing = getDeviceReminderSettingsSnapshot()?.settings;
      if (!getDeviceReminderJournal() && existing && existing.pending === null && existing.legacyNotificationIds.length === 0 &&
        sameIdentities(existing.identities, source.identities) && sameSlots(existing.schedules, source.slots)) {
        return await this.sourceChanged(source) ? this.persistPending(source, "concurrent_change") : Object.freeze({ kind: "synced" as const, status: "synced" as const, schedules: existing.schedules });
      }

      let journal = await this.prepareJournal(platform, source, existing);
      const staleIds = new Set(journal.remainingOldIds);
      const recorded = new Map(journal.created.map((entry) => [entry.notificationId, deviceReminderSlotKey(entry)] as const));
      const createdBySlot = new Map<string, DeviceReminderSchedule>();
      // A journal entry is not proof that a native notification belongs to the current plans: its own data must match.
      const discovered = await platform.listScheduledReminders(journal.transactionId);
      for (const entry of [...discovered].sort((left, right) => Number(recorded.has(right.notificationId)) - Number(recorded.has(left.notificationId)))) {
        const slot = source.slots.find((candidate) => candidate.day === entry.day && candidate.localTime === entry.localTime);
        const key = slot ? deviceReminderSlotKey(slot) : null;
        if (!slot || key === null || !sameIdentities(source.identities, entry.identities) || createdBySlot.has(key)) staleIds.add(entry.notificationId);
        else createdBySlot.set(key, Object.freeze({ ...slot, notificationId: entry.notificationId }));
      }
      for (const slot of source.slots) {
        const key = deviceReminderSlotKey(slot);
        if (createdBySlot.has(key)) continue;
        const notificationId = await platform.scheduleWeeklyReminder({ ...slot, identities: source.identities, transactionId: journal.transactionId });
        createdBySlot.set(key, Object.freeze({ ...slot, notificationId }));
        journal = { ...journal, created: [...createdBySlot.values()] };
        saveDeviceReminderJournal(journal);
      }
      const schedules = Object.freeze(source.slots.map((slot) => createdBySlot.get(deviceReminderSlotKey(slot))!));
      for (const notificationId of staleIds) {
        if (schedules.some((entry) => entry.notificationId === notificationId)) continue;
        await platform.cancelReminder(notificationId);
        journal = { ...journal, remainingOldIds: journal.remainingOldIds.filter((id) => id !== notificationId) };
        saveDeviceReminderJournal(journal);
      }
      if (await this.sourceChanged(source)) return this.persistPending(source, "concurrent_change");
      saveDeviceReminderSettings({ schemaVersion: DEVICE_REMINDER_SETTINGS_VERSION, enabled: true, identities: source.identities, schedules, legacyNotificationIds: [], pending: null }, getDeviceReminderSettingsSnapshot()?.revision ?? null);
      clearDeviceReminderJournal();
      return Object.freeze({ kind: "synced" as const, status: "synced" as const, schedules });
    } catch (error) {
      if (isReminderRecordReadFailure(error)) throw error;
      return this.persistPending(source, "scheduler_failure");
    }
  }

  /** A goal or plan saved while notifications were being scheduled must not be reported as synced. */
  private async sourceChanged(source: ReminderSource): Promise<boolean> {
    const latest = await this.readSource();
    return latest.kind !== "ready" || !sameSource(latest, source);
  }

  private async prepareJournal(platform: NotificationPlatform, source: ReminderSource, existing: DeviceReminderSettings | undefined): Promise<DeviceReminderJournal> {
    const prior = getDeviceReminderJournal();
    if (prior) {
      if (sameSource(prior, source)) return prior;
      for (const id of new Set([...prior.remainingOldIds, ...prior.created.map((entry) => entry.notificationId)])) await platform.cancelReminder(id);
      clearDeviceReminderJournal();
    }
    const journal: DeviceReminderJournal = {
      schemaVersion: DEVICE_REMINDER_JOURNAL_VERSION,
      transactionId: `learning-plan-reminder:${source.identities.map((identity) => identity.commandId).join("+")}`,
      identities: source.identities,
      slots: source.slots,
      created: [],
      remainingOldIds: retainedNotificationIds(existing),
    };
    saveDeviceReminderJournal(journal);
    return journal;
  }

  private async clearForSource(platform: NotificationPlatform, kind: ReminderGoalFailure | "missing_goal"): Promise<LearningPlanReminderResult> {
    return await this.clear(platform) ? Object.freeze({ kind, status: "cleared" as const }) : pendingResult("scheduler_failure");
  }

  /** Cancels every notification and empties the record; the switch keeps its value unless one is given. */
  private async clear(platform: NotificationPlatform, enabled?: boolean): Promise<boolean> {
    const cancelled = await this.cancelAll(platform);
    try {
      const current = getDeviceReminderSettingsSnapshot();
      if (!current) return cancelled;
      saveDeviceReminderSettings(cancelled
        ? { schemaVersion: DEVICE_REMINDER_SETTINGS_VERSION, enabled: enabled ?? current.settings.enabled, identities: [], schedules: [], legacyNotificationIds: [], pending: null }
        : { ...current.settings, schedules: [], legacyNotificationIds: retainedNotificationIds(current.settings), pending: { slots: [], reason: "scheduler_failure" } }, current.revision);
      return cancelled;
    } catch (error) {
      if (isReminderRecordReadFailure(error)) throw error;
      return false;
    }
  }

  private async cancelAll(platform: NotificationPlatform): Promise<boolean> {
    try {
      const journal = getDeviceReminderJournal();
      const ids = new Set([
        ...retainedNotificationIds(getDeviceReminderSettingsSnapshot()?.settings),
        ...(journal?.remainingOldIds ?? []),
        ...(journal?.created.map((entry) => entry.notificationId) ?? []),
      ]);
      for (const id of ids) await platform.cancelReminder(id);
      if (journal) clearDeviceReminderJournal();
      return true;
    } catch (error) {
      if (isReminderRecordReadFailure(error)) throw error;
      return false;
    }
  }

  private persistPending(source: ReminderSource, reason: DeviceReminderPendingReason): LearningPlanReminderResult {
    try {
      const current = getDeviceReminderSettingsSnapshot();
      saveDeviceReminderSettings({
        schemaVersion: DEVICE_REMINDER_SETTINGS_VERSION,
        enabled: true,
        identities: source.identities,
        schedules: [],
        legacyNotificationIds: retainedNotificationIds(current?.settings),
        pending: { slots: source.slots, reason },
      }, current?.revision ?? null);
    } catch (error) {
      if (isReminderRecordReadFailure(error)) throw error;
      // The journal remains the durable source of truth when this write fails.
    }
    return pendingResult(reason);
  }
}

function retainedNotificationIds(settings: DeviceReminderSettings | undefined): readonly string[] {
  return [...new Set([...(settings?.legacyNotificationIds ?? []), ...(settings?.schedules.map((entry) => entry.notificationId) ?? [])])];
}

function coordinator(dependencies?: LearningPlanReminderDependencies): LearningPlanReminderCoordinator {
  return new LearningPlanReminderCoordinator(dependencies);
}

export function reconcileLearningPlanReminders(platform: NotificationPlatform, dependencies?: LearningPlanReminderDependencies): Promise<LearningPlanReminderResult> {
  return coordinator(dependencies).reconcile(platform);
}

export function enableLearningPlanReminders(platform: NotificationPlatform, dependencies?: LearningPlanReminderDependencies): Promise<LearningPlanReminderResult> {
  return coordinator(dependencies).enable(platform);
}

export function disableLearningPlanReminders(platform: NotificationPlatform, dependencies?: LearningPlanReminderDependencies): Promise<LearningPlanReminderResult> {
  return coordinator(dependencies).disable(platform);
}
