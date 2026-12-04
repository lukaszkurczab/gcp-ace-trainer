import type { AccountState } from "../application/account/AccountSessionProvider";

const READY_AUTHENTICATED_DATA_STATUSES: readonly string[] = ["synced", "resumeRequired", "remoteDeletionPending", "localCleanupPending"];
// Failure codes that only mean "changes are durable on this device and wait for the network".
const NETWORK_WAIT_FAILURE_CODES: readonly (string | null)[] = [null, "offline", "local_dataset_changed_during_sync"];

type AccountData = Extract<AccountState, { kind: "authenticated" }>["accountData"];

/**
 * offlinePending keeps the app usable (Settings shows the attention state with retry,
 * P0.2-RECHECK) unless it carries a repair state that the account recovery screen must own.
 */
function isNetworkWaitOnly(accountData: AccountData): boolean {
  return accountData.status === "offlinePending"
    && NETWORK_WAIT_FAILURE_CODES.includes(accountData.lastFailureCode)
    && accountData.blockingConflictCode === null
    && !accountData.syncConflict;
  // activeSessionBlocked is not checked: an ordinary sync that meets the session being finished
  // sets it (P0.2-RECHECK simulator, 03.12.2026); the adoption block has its own failure code.
}

/** Whether the main application stack (Home, sessions, Settings) may be shown for this account state. */
export function isApplicationSessionReady(state: AccountState): boolean {
  return state.kind === "guest" || state.kind === "localOffline" || state.kind === "signingOut" || state.kind === "deleting"
    || (state.kind === "authenticated" && (READY_AUTHENTICATED_DATA_STATUSES.includes(state.accountData.status) || isNetworkWaitOnly(state.accountData)));
}
