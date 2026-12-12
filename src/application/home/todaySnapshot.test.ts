import assert from "node:assert/strict";
import test from "node:test";


class MemoryKeyValueStorage {
  private readonly values = new Map<string, string>();
  getAllKeys(): readonly string[] { return [...this.values.keys()]; }
  getString(key: string): string | undefined { return this.values.get(key); }
  setString(key: string, value: string): void { this.values.set(key, value); }
  remove(key: string): void { this.values.delete(key); }
}
import { STORAGE_KEYS } from "../../storage/keys";
import { TODAY_REVISION_KEY, TODAY_SNAPSHOT_FRESH_MS, TODAY_SNAPSHOT_KEY, clearTodaySnapshotMemory, invalidateTodaySnapshot, isTodayInputKey, readTodaySnapshot, readTodayStoreRevision, resetTodayRevisionForTests, todaySnapshotAppBuildKey, writeTodaySnapshot } from "./todaySnapshot";
import { createProfileScopedStorage } from "../../infrastructure/storage/profileStorageRouter";
import { notifyActorBoundary } from "../bootstrap/parallelBoot";

test.afterEach(() => { clearTodaySnapshotMemory(); resetTodayRevisionForTests(); });

type ScopedStorage = Readonly<{ getAllKeys(): readonly string[]; getString(key: string): string | undefined; setString(key: string, value: string): void; remove(key: string): void }>;

/** The active profile store as the app sees it: writes go through the scoped store and its observer. */
function scoped(base: MemoryKeyValueStorage = new MemoryKeyValueStorage(), profileId = "p1"): ScopedStorage {
  return createProfileScopedStorage(base as never, { id: profileId, kind: "guest", accountId: null } as never) as ScopedStorage;
}

const revisionOf = (storage: ScopedStorage, profileId = "p1") => readTodayStoreRevision(profileId, storage);

function seeded(): ScopedStorage {
  const storage = scoped();
  storage.setString(STORAGE_KEYS.ACTIVE_TRACK, "{\"track\":\"a\"}");
  storage.setString(STORAGE_KEYS.trainingAttempt("a1"), "{\"attempt\":1}");
  storage.setString(STORAGE_KEYS.TRAINING_ATTEMPT_INDEX, "[\"a1\"]");
  storage.setString(STORAGE_KEYS.reviewEntry("r1"), "{\"due\":\"x\"}");
  storage.setString(STORAGE_KEYS.ACCOUNT_SYNC, "{\"lastSuccessfulSyncAt\":\"t1\"}");
  storage.setString(STORAGE_KEYS.ACTIVE_TRAINING_SESSION_DRAFT, "{\"draft\":1}");
  return storage;
}

test("the store revision token follows every Today input write and ignores sync bookkeeping, drafts and the snapshot itself", () => {
  const base = new MemoryKeyValueStorage();
  const storage = scoped(base);
  storage.setString(STORAGE_KEYS.ACTIVE_TRACK, "{\"track\":\"a\"}");
  storage.setString(STORAGE_KEYS.trainingAttempt("a1"), "{\"attempt\":1}");
  const first = revisionOf(storage);
  assert.equal(revisionOf(storage), first, "stable while nothing changes");
  assert.equal(storage.getString(TODAY_REVISION_KEY), first, "persisted in the profile store for the next start");

  storage.setString(STORAGE_KEYS.ACCOUNT_SYNC, "{\"lastSuccessfulSyncAt\":\"t2\"}");
  storage.setString(STORAGE_KEYS.ACTIVE_TRAINING_SESSION_DRAFT, "{\"draft\":2}");
  storage.setString(TODAY_SNAPSHOT_KEY, "{}");
  assert.equal(revisionOf(storage), first, "an unchanged sync, an answer draft or the cache do not invalidate Today");

  storage.setString(STORAGE_KEYS.reviewEntry("r1"), "{\"due\":\"y\"}");
  assert.equal(storage.getString(TODAY_REVISION_KEY), undefined, "dropped before the write lands");
  const updated = revisionOf(storage);
  assert.notEqual(updated, first, "an in-place record update");
  storage.setString(STORAGE_KEYS.trainingAttempt("a2"), "{\"attempt\":2}");
  storage.setString(STORAGE_KEYS.trainingAttempt("a3"), "{\"attempt\":3}");
  const afterBatch = revisionOf(storage);
  assert.notEqual(afterBatch, updated, "a new record");
  storage.remove(STORAGE_KEYS.trainingAttempt("a2"));
  assert.notEqual(revisionOf(storage), afterBatch, "a removal");
  const beforeGoal = revisionOf(storage);
  storage.setString(STORAGE_KEYS.goal("track"), "{\"goal\":1}");
  assert.notEqual(revisionOf(storage), beforeGoal, "goal");

  // Next launch (module state gone): the persisted token is reused, and the first input write still drops it.
  resetTodayRevisionForTests();
  const relaunched = scoped(base);
  const persisted = revisionOf(relaunched);
  assert.equal(persisted, revisionOf(storage));
  resetTodayRevisionForTests();
  relaunched.setString(STORAGE_KEYS.trainingAttempt("a4"), "{\"attempt\":4}");
  assert.notEqual(revisionOf(relaunched), persisted, "a write on the next launch, before any read");

  // Another profile's writes leave this profile's token alone.
  const mine = revisionOf(storage);
  const other = scoped(base, "p2");
  other.setString(STORAGE_KEYS.trainingAttempt("b1"), "{\"attempt\":1}");
  assert.equal(revisionOf(storage), mine, "a write in another profile");

  assert.equal(isTodayInputKey(STORAGE_KEYS.learningPlan("t")), true);
  assert.equal(isTodayInputKey(STORAGE_KEYS.ACTIVE_FOREGROUND_TIMER), false);
  assert.equal(isTodayInputKey(STORAGE_KEYS.SETTINGS), false);
  assert.equal(isTodayInputKey(TODAY_REVISION_KEY), false);
});

test("a snapshot is reused only for the same revision and owner; a mismatching persisted copy is removed", () => {
  const storage = seeded();
  const revision = revisionOf(storage);
  const owner = { profileKey: "account:p1:acc-1|premium:allowed|content:x", trackId: "track-a" };
  const now = Date.parse("2026-11-13T10:00:00.000Z");
  writeTodaySnapshot({ revision, owner, capturedAt: "2026-11-13T10:00:00.000Z", data: { value: 1 }, storage });
  assert.ok(storage.getString(TODAY_SNAPSHOT_KEY));

  const memory = readTodaySnapshot<{ value: number }>({ revision, owner, nowMs: now + 1_000, storage });
  assert.equal(memory?.source, "memory");
  assert.equal(memory?.fresh, true);
  assert.deepEqual(memory?.snapshot.data, { value: 1 });

  clearTodaySnapshotMemory(); // cold start
  const persisted = readTodaySnapshot<{ value: number }>({ revision, owner, nowMs: now + TODAY_SNAPSHOT_FRESH_MS + 1, storage });
  assert.equal(persisted?.source, "persisted");
  assert.equal(persisted?.fresh, false, "an old snapshot is shown, then revalidated");

  clearTodaySnapshotMemory();
  assert.equal(readTodaySnapshot({ revision, owner: { ...owner, trackId: "track-b" }, nowMs: now, storage }), null, "another track");
  assert.equal(storage.getString(TODAY_SNAPSHOT_KEY), undefined, "no derived copy outlives a mismatch");

  writeTodaySnapshot({ revision, owner, capturedAt: "2026-11-13T10:00:00.000Z", data: { value: 1 }, storage });
  clearTodaySnapshotMemory();
  assert.equal(readTodaySnapshot({ revision, owner: { ...owner, profileKey: "account:p2:acc-2|premium:allowed|content:x" }, nowMs: now, storage }), null, "another profile or account");
  writeTodaySnapshot({ revision, owner, capturedAt: "2026-11-13T10:00:00.000Z", data: { value: 1 }, storage });
  clearTodaySnapshotMemory();
  assert.equal(readTodaySnapshot({ revision: "other", owner, nowMs: now, storage }), null, "a changed store");
  storage.setString(TODAY_SNAPSHOT_KEY, "{not json");
  assert.equal(readTodaySnapshot({ revision, owner, nowMs: now, storage }), null, "a corrupt copy");
  assert.equal(storage.getString(TODAY_SNAPSHOT_KEY), undefined);
});

test("a snapshot is persisted to the profile store", () => {
  const storage = seeded();
  writeTodaySnapshot({ revision: "r", owner: { profileKey: "k", trackId: null }, capturedAt: "2026-11-13T10:00:00.000Z", data: {}, storage });
  assert.ok(storage.getString(TODAY_SNAPSHOT_KEY), "owner decision 2026-11-13");
});

test("foreign actor or lease, an old revision and a corrupt entry are ignored, removed and never throw", () => {
  const storage = seeded();
  const revision = revisionOf(storage);
  const mine = { profileKey: "uid:a|account:p1:acc-1|premium:allowed|content:x", trackId: "t" };
  const now = Date.parse("2026-11-13T10:00:00.000Z");
  const write = () => { writeTodaySnapshot({ revision, owner: mine, capturedAt: "2026-11-13T10:00:00.000Z", data: { v: 1 }, storage }); clearTodaySnapshotMemory(); };
  write();
  assert.equal(readTodaySnapshot({ revision, owner: { ...mine, profileKey: "uid:b|account:p1:acc-1|premium:allowed|content:x" }, nowMs: now, storage }), null, "another actor on the same profile");
  assert.equal(storage.getString(TODAY_SNAPSHOT_KEY), undefined);
  write();
  assert.equal(readTodaySnapshot({ revision, owner: { ...mine, profileKey: "uid:a|account:p2:acc-1|premium:allowed|content:x" }, nowMs: now, storage }), null, "another profile lease");
  write();
  storage.setString(STORAGE_KEYS.trainingAttempt("new"), "{\"attempt\":3}");
  assert.equal(readTodaySnapshot({ revision: revisionOf(storage), owner: mine, nowMs: now, storage }), null, "old revision after a new attempt");
  for (const corrupt of ["", "null", "[]", "{\"schema\":2}", JSON.stringify({ schema: 1, revision, owner: mine, capturedAt: "not a date", data: {} }), JSON.stringify({ schema: 1, revision, owner: mine, capturedAt: "2026-11-13T10:00:00.000Z", data: null })]) {
    storage.setString(TODAY_SNAPSHOT_KEY, corrupt);
    assert.doesNotThrow(() => assert.equal(readTodaySnapshot({ revision, owner: mine, nowMs: now, storage }), null, corrupt));
    assert.equal(storage.getString(TODAY_SNAPSHOT_KEY), undefined, corrupt);
  }
  const throwing = { getString: () => { throw new Error("store closed"); }, remove: () => { throw new Error("store closed"); } };
  assert.equal(readTodaySnapshot({ revision, owner: mine, nowMs: now, storage: throwing }), null, "an unreadable store never blocks the start");
});

test("sign-out, deletion or actor change drops both layers (account provider boundary)", () => {
  const storage = seeded();
  const revision = revisionOf(storage);
  const owner = { profileKey: "uid:a|account:p1:acc-1|premium:allowed|content:x", trackId: "t" };
  writeTodaySnapshot({ revision, owner, capturedAt: "2026-11-13T10:00:00.000Z", data: { v: 1 }, storage });
  notifyActorBoundary(storage);
  assert.equal(storage.getString(TODAY_SNAPSHOT_KEY), undefined, "removed by the provider boundary even if Home never loaded");
  writeTodaySnapshot({ revision, owner, capturedAt: "2026-11-13T10:00:00.000Z", data: { v: 1 }, storage });
  invalidateTodaySnapshot(null);
  assert.equal(readTodaySnapshot({ revision, owner, nowMs: Date.parse("2026-11-13T10:00:01.000Z"), storage: null }), null, "memory dropped too");
});

test("a snapshot written by another app build is dropped on the next cold start", () => {
  const storage = seeded();
  const revision = revisionOf(storage);
  const now = Date.parse("2026-11-13T10:00:00.000Z");
  const ownerFor = (build: string) => ({ profileKey: `account:p1:acc-1|premium:allowed|content:x|app:${build}`, trackId: "track-a" });
  const oldBuild = todaySnapshotAppBuildKey({ version: "0.1.1", android: { versionCode: 9 }, ios: { buildNumber: "1" } });
  const newBuild = todaySnapshotAppBuildKey({ version: "0.1.1", android: { versionCode: 10 }, ios: { buildNumber: "1" } });
  assert.notEqual(oldBuild, newBuild);
  assert.notEqual(todaySnapshotAppBuildKey({ version: "0.1.1", ios: { buildNumber: "1" } }), todaySnapshotAppBuildKey({ version: "0.1.1", ios: { buildNumber: "2" } }));
  assert.equal(todaySnapshotAppBuildKey(null), todaySnapshotAppBuildKey(undefined));

  writeTodaySnapshot({ revision, owner: ownerFor(oldBuild), capturedAt: "2026-11-13T10:00:00.000Z", data: { value: 1 }, storage });
  clearTodaySnapshotMemory(); // the app is updated and started again
  assert.equal(readTodaySnapshot({ revision, owner: ownerFor(newBuild), nowMs: now, storage }), null, "an older build's projection is never shown");
  assert.equal(storage.getString(TODAY_SNAPSHOT_KEY), undefined, "and it is removed");
});
