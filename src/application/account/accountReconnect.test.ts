import assert from "node:assert/strict";
import test from "node:test";

import { claimLocalOfflineInitialRefresh, observeReachability, shouldRetryPendingAccountSyncOnReconnect } from "./accountReconnect";

test("only confirmed offline to confirmed online is a reconnect", () => {
  assert.deepEqual(observeReachability(null, true), { next: true, reconnected: false });
  assert.deepEqual(observeReachability(null, false), { next: false, reconnected: false });
  assert.deepEqual(observeReachability(false, null), { next: false, reconnected: false });
  assert.deepEqual(observeReachability(null, true), { next: true, reconnected: false });
  assert.deepEqual(observeReachability(false, true), { next: true, reconnected: true });
  assert.deepEqual(observeReachability(true, true), { next: true, reconnected: false });
});

test("an unknown reachability report between offline and online keeps the confirmed offline side", () => {
  // P0.2-RECHECK Redmi 03.12.2026: leaving airplane mode reported false -> null -> true and the
  // reconnect retry never fired, so queued changes waited for the next Home focus.
  let previous: boolean | null = null;
  const reconnects: boolean[] = [];
  for (const reachable of [true, false, null, null, true, null, true]) {
    const transition = observeReachability(previous, reachable);
    previous = transition.next;
    reconnects.push(transition.reconnected);
  }
  assert.deepEqual(reconnects, [false, false, false, false, true, false, false]);
});

test("a failed initial local-offline probe does not rearm on its own preparation transitions", () => {
  let attemptedUid: string | null = null;
  const initial = claimLocalOfflineInitialRefresh({ stateKind: "localOffline", uid: "uid-a", attemptedUid });
  assert.equal(initial.shouldRefresh, true);
  attemptedUid = initial.attemptedUid;

  // The refresh itself advances generation and may publish preparation/error states before
  // returning to the same local actor. Those transitions must not trigger another NetInfo probe.
  for (const stateKind of ["profilePreparing", "backendUnavailable", "profilePreparing"]) {
    const transition = claimLocalOfflineInitialRefresh({ stateKind, uid: null, attemptedUid });
    assert.equal(transition.shouldRefresh, false);
    attemptedUid = transition.attemptedUid;
  }
  const failedRetry = claimLocalOfflineInitialRefresh({ stateKind: "localOffline", uid: "uid-a", attemptedUid });
  assert.equal(failedRetry.shouldRefresh, false);

  // A verified online session or an actual actor exit starts a new local-offline episode.
  const verifiedOnline = claimLocalOfflineInitialRefresh({ stateKind: "authenticated", uid: "uid-a", attemptedUid });
  assert.equal(verifiedOnline.attemptedUid, null);
  const afterOnline = claimLocalOfflineInitialRefresh({ stateKind: "localOffline", uid: "uid-a", attemptedUid: verifiedOnline.attemptedUid });
  assert.equal(afterOnline.shouldRefresh, true);
});

test("a reconnect retries only locally pending account changes of a signed-in actor", () => {
  // P0.2-RECHECK 03.12.2026: after an offline session the signed-in app stayed pending until
  // it was foregrounded again; reconnecting alone never retried the queued changes.
  assert.equal(shouldRetryPendingAccountSyncOnReconnect({ kind: "authenticated", accountData: { status: "offlinePending", pendingMutationCount: 0 } }), true);
  assert.equal(shouldRetryPendingAccountSyncOnReconnect({ kind: "authenticated", accountData: { status: "synced", pendingMutationCount: 2 } }), true);
  assert.equal(shouldRetryPendingAccountSyncOnReconnect({ kind: "authenticated", accountData: { status: "synced", pendingMutationCount: 0 } }), false);
  for (const status of ["resumeRequired", "conflict", "failed", "previewReady", "syncing", "initialSyncRequired"]) {
    assert.equal(shouldRetryPendingAccountSyncOnReconnect({ kind: "authenticated", accountData: { status, pendingMutationCount: 1 } }), false, status);
  }
  assert.equal(shouldRetryPendingAccountSyncOnReconnect({ kind: "localOffline", accountData: { status: "offlinePending", pendingMutationCount: 1 } }), false);
  assert.equal(shouldRetryPendingAccountSyncOnReconnect({ kind: "guest" }), false);
});

test("the reconnect handler of the foreground sidecar retries pending sync through the shared predicate", async () => {
  const { readFileSync } = await import("node:fs");
  const sidecar = readFileSync("src/application/account/AccountForegroundRefreshSidecar.tsx", "utf8");
  assert.match(sidecar, /if \(!transition\.reconnected\) return;[\s\S]*?if \(current\.kind === "authenticated"\) \{\s*if \(shouldRetryPendingAccountSyncOnReconnect\(current\)\) void accountRef\.current\.retryPendingAccountSync\(\);/u);
});
