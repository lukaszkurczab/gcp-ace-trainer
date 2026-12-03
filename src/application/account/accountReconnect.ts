/**
 * Unknown reachability never establishes either side of a reconnect transition, and it does not
 * erase the last confirmed side: Android reports false -> null -> true when airplane mode ends.
 */
export function observeReachability(previous: boolean | null, current: boolean | null): Readonly<{ next: boolean | null; reconnected: boolean }> {
  return { next: current ?? previous, reconnected: previous === false && current === true };
}

/** Run the initial reachability probe once per uninterrupted local-offline actor state. */
export function claimLocalOfflineInitialRefresh(input: Readonly<{
  stateKind: string;
  uid: string | null;
  attemptedUid: string | null;
}>): Readonly<{ shouldRefresh: boolean; attemptedUid: string | null }> {
  if (input.stateKind === "authenticated") {
    return { shouldRefresh: false, attemptedUid: null };
  }
  if (["signedOut", "guest", "guestAccessBlocked", "verificationPending", "signOutPending", "signingOut", "deleting", "deletionPending", "revokedSession"].includes(input.stateKind)) {
    return { shouldRefresh: false, attemptedUid: null };
  }
  if (input.stateKind !== "localOffline" || !input.uid) {
    return { shouldRefresh: false, attemptedUid: input.attemptedUid };
  }
  if (input.attemptedUid === input.uid) {
    return { shouldRefresh: false, attemptedUid: input.attemptedUid };
  }
  return { shouldRefresh: true, attemptedUid: input.uid };
}

/** A confirmed reconnect retries queued account changes of a signed-in actor (the account data service deduplicates runs). */
export function shouldRetryPendingAccountSyncOnReconnect(state: Readonly<{ kind: string; accountData?: Readonly<{ status: string; pendingMutationCount: number }> }>): boolean {
  if (state.kind !== "authenticated" || !state.accountData) return false;
  const { status, pendingMutationCount } = state.accountData;
  return status === "offlinePending" || (status === "synced" && pendingMutationCount > 0);
}
