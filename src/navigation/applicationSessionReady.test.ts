import assert from "node:assert/strict";
import test from "node:test";
import { isApplicationSessionReady } from "./applicationSessionReady";
import type { AccountState } from "../application/account/AccountSessionProvider";

function authenticated(status: string, extra: Record<string, unknown> = {}): AccountState {
  return { kind: "authenticated", accountData: { status, lastFailureCode: null, blockingConflictCode: null, syncConflict: null, activeSessionBlocked: false, ...extra } } as unknown as AccountState;
}

test("locally saved account changes waiting for the network keep the application usable", () => {
  // P0.2-RECHECK 03.12.2026: finishing a session offline moved the whole navigator to the
  // account recovery screen and dropped the session result.
  assert.equal(isApplicationSessionReady(authenticated("offlinePending")), true);
  assert.equal(isApplicationSessionReady(authenticated("offlinePending", { lastFailureCode: "offline" })), true);
  assert.equal(isApplicationSessionReady(authenticated("offlinePending", { lastFailureCode: "local_dataset_changed_during_sync" })), true);
  // Observed on the simulator right after finishing a session offline.
  assert.equal(isApplicationSessionReady(authenticated("offlinePending", { lastFailureCode: "offline", pendingMutationCount: 18, activeSessionBlocked: true })), true);
});

test("pending changes that carry a repair state still open the account recovery screen", () => {
  for (const extra of [
    { lastFailureCode: "journal_recovery_required" },
    { lastFailureCode: "account_binding_mismatch" },
    { lastFailureCode: "active_session_adoption_blocked" },
    { blockingConflictCode: "version_conflict" },
    { syncConflict: { code: "version_conflict" } },
    { lastFailureCode: "active_session_adoption_blocked", activeSessionBlocked: true },
  ]) assert.equal(isApplicationSessionReady(authenticated("offlinePending", extra)), false, JSON.stringify(extra));
});

test("application readiness keeps every previously admitted state and still gates repair states", () => {
  for (const status of ["synced", "resumeRequired", "remoteDeletionPending", "localCleanupPending"]) assert.equal(isApplicationSessionReady(authenticated(status)), true, status);
  for (const kind of ["guest", "localOffline", "signingOut", "deleting"]) assert.equal(isApplicationSessionReady({ kind } as unknown as AccountState), true, kind);
  for (const status of ["initialSyncRequired", "previewReady", "syncing", "conflict", "failed", "signOutPending"]) assert.equal(isApplicationSessionReady(authenticated(status)), false, status);
  for (const kind of ["signedOut", "verificationPending", "backendUnavailable", "revokedSession", "signOutPending", "deletionPending"]) assert.equal(isApplicationSessionReady({ kind } as unknown as AccountState), false, kind);
});
