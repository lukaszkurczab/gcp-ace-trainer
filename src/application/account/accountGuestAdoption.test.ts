import assert from "node:assert/strict";
import test from "node:test";

import { CODING_INTERVIEW_TRACK_ID, GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID } from "../../domain";
import { accountDataRecordFingerprint } from "../../storage/repositories/accountDataRepository";
import type { PatternlyApiClient } from "../../infrastructure/clients/PatternlyApiClientAdapter";
import type { StorageManifestStore } from "../../infrastructure/storage/encryptedStorageBootstrap";
import { MemoryKeyValueStorage, activatePreparedProfile, closeActiveProfileStorage, getActiveStorageProfileOrNull, installKeyValueStorageForTests, prepareProfileStorage, setProfileStoragePreparationFactoryForTests } from "../../infrastructure/storage/mmkvClient";
import { openProfileStorageRouter } from "../../infrastructure/storage/profileStorageRouter";
import { getActiveTrackId, saveActiveTrackId } from "../../storage/repositories/activeTrackRepository";
import { getGuestInstallation } from "../../storage/repositories/guestInstallationRepository";
import { prepareAuthenticatedAccountBootstrap, isLocalFirstAccountStartEligible, type AccountBootstrapPreparationPorts, type ProfilePreparationAttempt } from "../bootstrap/accountBootstrap";
import { createProfilePreparationHandoffOwner } from "./profilePreparationHandoff";
import { confirmAccountDataAdoption, discardGuestDataAndLoadAccount, loadAccountDataSession } from "./accountDataService";
import { accountSessionFailureState, classifyAccountFailure, createAccountSessionCoordinator, isAuthoritativeIdentityProofDenial, runAccountIdentityProof, type AccountState } from "./AccountSessionProvider";

const ACCOUNT_ID = "existing-account";
const USER = { uid: "adoption-uid", email: "person@example.test", emailVerified: true, providers: ["password"] } as const;

test.afterEach(() => {
  closeActiveProfileStorage();
  setProfileStoragePreparationFactoryForTests(null);
  installKeyValueStorageForTests(new MemoryKeyValueStorage());
});

async function createFixture(options: Readonly<{ localAccountProfile: boolean; guestTrack: string | null }>) {
  const base = new MemoryKeyValueStorage();
  const values = new Map<string, string>();
  const control: StorageManifestStore = {
    async get(key) { return values.get(key) ?? null; },
    async set(key, value) { values.set(key, value); },
    async remove(key) { values.delete(key); },
  };
  let next = 10;
  const uuid = () => `00000000-0000-4000-8000-${String(next++).padStart(12, "0")}`;
  const identity = { async create() { return { installationId: uuid(), localDatasetId: uuid() }; } };
  const open = () => openProfileStorageRouter(base, control, { identity });
  const restart = async () => {
    closeActiveProfileStorage();
    setProfileStoragePreparationFactoryForTests(null);
    const router = await open();
    setProfileStoragePreparationFactoryForTests(async () => ({ base, router }));
    await prepareProfileStorage();
    return router;
  };
  if (options.localAccountProfile) await (await open()).selectAccount(ACCOUNT_ID);
  const guest = await (await open()).selectGuest();
  await restart();
  activatePreparedProfile(guest.id, guest.kind);
  if (options.guestTrack) await saveActiveTrackId(options.guestTrack);
  return { guest, restart, profiles: async () => (await open()).registry.profiles };
}

function createPorts() {
  const coordinator = createAccountSessionCoordinator<void>(() => undefined);
  const generation = coordinator.begin(USER.uid);
  const states: AccountState[] = [{ kind: "guest" }];
  const ports = {
    profilePreparationRef: { current: null as ProfilePreparationAttempt | null },
    profilePreparationHandoffRef: { current: createProfilePreparationHandoffOwner<void>() },
    sessionCoordinator: coordinator,
    stateRef: { get current() { return states.at(-1)!; } },
    setState: (state: AccountState) => { states.push(state); },
    logoutControlSnapshotRef: { current: { blocked: null, completed: [], pending: [], version: 2 } },
    sessionExchangeUidRef: { current: null },
    classifyAccountFailure,
    accountSessionFailureState,
    preparedProfileState: { selectedProfile: null },
    observerBlockedUidRef: { current: null },
    setAccountEntryMode: () => undefined,
    beginIdentityProofBarrier: async () => null,
    resolveIdentityProofBarrier: async () => { throw new Error("unexpected identity barrier"); },
    logoutControl: { blockAndQueueRevoke: async () => ({ blocked: null, completed: [], pending: [], version: 2 }) },
    setLogoutControlSnapshot: () => undefined,
    legalAcceptancePendingRef: { current: false },
    runAccountIdentityProof,
    isAuthoritativeIdentityProofDenial,
    isLocalAccountStartupUnavailable: () => false,
    revokeBindingForAuthoritativeIdentityDenial: async () => false,
  } as unknown as AccountBootstrapPreparationPorts;
  return { ports, generation };
}

function createApi() {
  const calls = { previews: [] as Parameters<PatternlyApiClient["previewAccountAdoption"]>[0][], confirmations: [] as Parameters<PatternlyApiClient["confirmAccountAdoption"]>[0][] };
  const api = {
    getMe: async () => ({ user: { id: ACCOUNT_ID, email: USER.email, emailVerified: true, providers: ["password"], identity: { subject: USER.uid } } }),
    getProgress: async () => ({ accountRevision: 0, records: [] }),
    syncProgress: async () => ({ accountRevision: 0, applied: [], duplicates: [], conflicts: [] }),
    previewAccountAdoption: async (snapshot: Parameters<PatternlyApiClient["previewAccountAdoption"]>[0]) => {
      calls.previews.push(snapshot);
      return { preview: { operationId: "operation-1", fingerprint: "a".repeat(64), goalPlanConflictGroups: [] }, plan: { conflictRecordIds: [], localRecordCount: snapshot.records.length, remoteRecordCount: 0 } };
    },
    confirmAccountAdoption: async (input: Parameters<PatternlyApiClient["confirmAccountAdoption"]>[0]) => {
      calls.confirmations.push(input);
      return { operationId: "operation-1", accountRevision: 1, mutationIds: [], records: input.snapshot.records };
    },
  } as unknown as PatternlyApiClient;
  return { api, calls };
}

async function signIn(api: PatternlyApiClient) {
  const { ports, generation } = createPorts();
  const auth = { getSnapshot: () => USER, getAuthorizationGeneration: async () => 7, signInWithSessionToken: async () => USER };
  const attempt = await prepareAuthenticatedAccountBootstrap(ports, auth as never, api, USER, generation);
  assert.ok(attempt);
  assert.equal(attempt.bootstrapFailure, undefined);
  return attempt;
}

const load = (api: PatternlyApiClient, guestAdoption: "allow" | "discard" = "discard") => loadAccountDataSession(api, ACCOUNT_ID, { guestAdoption });

test("sign-in to an account with a local profile offers the guest data for adoption and survives a restart", async () => {
  const fixture = await createFixture({ localAccountProfile: true, guestTrack: CODING_INTERVIEW_TRACK_ID });
  const { api, calls } = createApi();

  const attempt = await signIn(api);
  assert.equal(attempt.profile.accountId, ACCOUNT_ID);
  const session = await load(api);
  assert.equal(session.status, "previewReady");
  assert.deepEqual(calls.previews[0]?.records.map((record) => record.recordType), ["active_track"]);
  assert.equal(await isLocalFirstAccountStartEligible(ACCOUNT_ID), false);

  const router = await fixture.restart();
  activatePreparedProfile(router.profile.id, router.profile.kind);
  assert.equal((await load(api)).status, "previewReady");

  const confirmed = await confirmAccountDataAdoption(api, ACCOUNT_ID, session.preview!, [], []);
  assert.equal(confirmed.status, "synced");
  assert.equal(calls.confirmations[0]?.deviceId, calls.previews[0]?.guestUserId);
  assert.equal(await getActiveTrackId(), CODING_INTERVIEW_TRACK_ID);
  assert.equal((await fixture.profiles()).some((profile) => profile.id === fixture.guest.id), false);
  assert.equal((await load(api)).status, "synced");
});

test("adopting a guest whose active track differs from the account's opens the account on the device track", async () => {
  const accountTrack = GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID;
  const record = { recordId: "current", recordType: "active_track" as const, state: { trackId: accountTrack }, trackId: accountTrack, version: 1 };
  await createFixture({ localAccountProfile: true, guestTrack: CODING_INTERVIEW_TRACK_ID });
  const { api } = createApi();
  await signIn(api);
  const session = await load(api);
  const merged = { ...api, confirmAccountAdoption: async (input: Parameters<PatternlyApiClient["confirmAccountAdoption"]>[0]) => ({ ...await api.confirmAccountAdoption(input), records: [...input.snapshot.records, { ...record, fingerprint: accountDataRecordFingerprint(record) }] }) } as unknown as PatternlyApiClient;

  const confirmed = await confirmAccountDataAdoption(merged, ACCOUNT_ID, session.preview!, [], []);
  assert.deepEqual([confirmed.status, confirmed.lastFailureCode], ["synced", null]);
  assert.equal(await getActiveTrackId(), CODING_INTERVIEW_TRACK_ID);
});

test("an adoption interrupted after the server ACK finishes on the next load and only then retires the guest", async () => {
  const fixture = await createFixture({ localAccountProfile: true, guestTrack: CODING_INTERVIEW_TRACK_ID });
  const { api, calls } = createApi();
  await signIn(api);
  const session = await load(api);

  const unreadable = { ...api, confirmAccountAdoption: async (input: Parameters<PatternlyApiClient["confirmAccountAdoption"]>[0]) => ({ ...await api.confirmAccountAdoption(input), records: [input.snapshot.records[0]!, input.snapshot.records[0]!] }) };
  assert.notEqual((await confirmAccountDataAdoption(unreadable, ACCOUNT_ID, session.preview!, [], [])).status, "synced");
  assert.equal((await fixture.profiles()).some((profile) => profile.id === fixture.guest.id), true);

  const router = await fixture.restart();
  activatePreparedProfile(router.profile.id, router.profile.kind);
  const merged = { ...api, getProgress: async () => ({ accountRevision: 1, records: calls.previews[0]!.records.map(({ recordId, ...record }) => ({ ...record, targetId: recordId, updatedAt: "2026-01-01T00:00:00.000Z" })) }) } as unknown as PatternlyApiClient;
  const resumed = await load(merged);
  assert.deepEqual([resumed.status, resumed.lastFailureCode], ["synced", null]);
  assert.equal(await getActiveTrackId(), CODING_INTERVIEW_TRACK_ID);
  assert.equal((await fixture.profiles()).some((profile) => profile.id === fixture.guest.id), false);
});

test("starting fresh retires the guest and keeps the account data", async () => {
  const fixture = await createFixture({ localAccountProfile: true, guestTrack: CODING_INTERVIEW_TRACK_ID });
  const { api, calls } = createApi();
  await signIn(api);
  assert.equal((await load(api)).status, "previewReady");

  const discarded = await discardGuestDataAndLoadAccount(api, ACCOUNT_ID);
  assert.equal(discarded.status, "synced");
  assert.equal(calls.confirmations.length, 0);
  assert.equal(await getActiveTrackId(), null);
  assert.equal((await fixture.profiles()).some((profile) => profile.id === fixture.guest.id), false);
});

test("without a local account profile the guest stays active and awaits adoption", async () => {
  const fixture = await createFixture({ localAccountProfile: false, guestTrack: CODING_INTERVIEW_TRACK_ID });
  const { api } = createApi();

  const attempt = await signIn(api);
  assert.equal(attempt.profile.id, fixture.guest.id);
  assert.equal(attempt.guestAdoption, true);
  assert.equal((await getGuestInstallation())?.bindingState, "adoption_pending");
  assert.equal((await load(api, "allow")).status, "previewReady");
});

test("a guest without data is not offered for adoption", async () => {
  for (const localAccountProfile of [true, false]) {
    const fixture = await createFixture({ localAccountProfile, guestTrack: null });
    const { api, calls } = createApi();

    const attempt = await signIn(api);
    assert.equal(attempt.profile.kind, "account");
    assert.equal(getActiveStorageProfileOrNull()?.accountId, ACCOUNT_ID);
    assert.equal((await load(api)).status, "synced");
    assert.equal(calls.previews.length, 0);
    assert.equal((await fixture.profiles()).some((profile) => profile.id === fixture.guest.id), true);
    closeActiveProfileStorage();
    setProfileStoragePreparationFactoryForTests(null);
  }
});
