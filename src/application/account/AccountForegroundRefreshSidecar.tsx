import { beginStartupSpan, markStartup } from "../../infrastructure/diagnostics/startupTrace";
import { useEffect, useRef } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";
import NetInfo from "@react-native-community/netinfo";

import { createRevenueCatGateway, readPurchaseConfig } from "../../infrastructure/purchases";
import { usePatternlyAccount, type AccountSessionContextValue, type AccountState } from "./AccountSessionProvider";
import { createAccountForegroundRefreshScheduler, type AccountForegroundRefreshIntent } from "./accountForegroundRefresh";
import { claimLocalOfflineInitialRefresh, observeReachability, shouldRetryPendingAccountSyncOnReconnect } from "./accountReconnect";

type ForegroundRefreshIntent = AccountForegroundRefreshIntent & Readonly<{ sessionGeneration: number }>;

function reconnectableUid(state: AccountState): string | null {
  return state.kind === "authenticated" || state.kind === "localOffline" ? state.user.uid : null;
}

/** Owns the process-wide app-return signal while the provider owns refresh semantics. */
export function AccountForegroundRefreshSidecar() {
  const account = usePatternlyAccount();
  const accountRef = useRef<AccountSessionContextValue>(account);
  accountRef.current = account;
  const sessionUidRef = useRef<string | null>(null);
  const sessionGenerationRef = useRef(0);
  const foregroundGenerationRef = useRef(0);
  const bootstrappedAccountRef = useRef<string | null>(null);
  const localOfflineInitialRefreshUidRef = useRef<string | null>(null);
  const currentUid = reconnectableUid(account.state);
  const currentAccountId = account.state.kind === "authenticated" ? account.state.backendUser.id : null;
  const currentRecoveryIncidentId = account.state.kind === "authenticated" ? account.state.accountData.learningPlanRecovery?.incidentId ?? null : null;
  if (currentUid !== sessionUidRef.current) {
    sessionUidRef.current = currentUid;
    sessionGenerationRef.current += 1;
  }

  useEffect(() => {
    if (!currentUid || !currentAccountId) { bootstrappedAccountRef.current = null; return; }
    const key = `${currentUid}\u0000${currentAccountId}\u0000${currentRecoveryIncidentId ?? ""}`;
    if (bootstrappedAccountRef.current === key) return;
    bootstrappedAccountRef.current = key;
    void accountRef.current.refreshPremiumEntitlement(currentAccountId);
    void accountRef.current.retryLearningPlanRecovery(currentAccountId);
  }, [currentUid, currentAccountId, currentRecoveryIncidentId]);

  useEffect(() => {
    const claim = claimLocalOfflineInitialRefresh({
      stateKind: account.state.kind,
      uid: account.state.kind === "localOffline" ? account.state.user.uid : null,
      attemptedUid: localOfflineInitialRefreshUidRef.current,
    });
    localOfflineInitialRefreshUidRef.current = claim.attemptedUid;
    if (!claim.shouldRefresh) return;
    let live = true;
    void NetInfo.fetch().then((network) => {
      if (live && network.isInternetReachable === true) void accountRef.current.refreshAccountIdentity();
    }).catch(() => undefined);
    return () => { live = false; };
  }, [account.state.kind, currentUid]);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const current = accountRef.current.state;
    if (current.kind !== "authenticated" || !readPurchaseConfig(process.env, current.backendUser.id)) return;
    const actor = accountRef.current.capturePremiumPurchaseActor();
    if (!actor) return;
    // No CustomerInfo payload enters the entitlement cache or the candidate journal.
    return createRevenueCatGateway().subscribe?.(() => {
      if (actor.isCurrent()) void actor.refresh().catch(() => undefined);
    });
  }, [account.state]);

  useEffect(() => {
    let previousReachability: boolean | null = null;
    const unsubscribe = NetInfo.addEventListener(({ isInternetReachable }) => {
      const transition = observeReachability(previousReachability, isInternetReachable);
      previousReachability = transition.next;
      if (!transition.reconnected) return;
      const current = accountRef.current.state;
      if (current.kind === "localOffline") {
        void accountRef.current.refreshAccountIdentity();
        return;
      }
      if (current.kind === "authenticated") {
        if (shouldRetryPendingAccountSyncOnReconnect(current)) void accountRef.current.retryPendingAccountSync();
        void accountRef.current.refreshPremiumEntitlement(current.backendUser.id);
        void accountRef.current.retryLearningPlanRecovery(current.backendUser.id);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const scheduler = createAccountForegroundRefreshScheduler<ForegroundRefreshIntent>({
      isCurrent: (intent) => {
        const current = accountRef.current.state;
        return (current.kind === "authenticated" || current.kind === "localOffline")
          && current.user.uid === intent.uid
          && foregroundGenerationRef.current === intent.generation
          && sessionGenerationRef.current === intent.sessionGeneration;
      },
      refresh: async (intent) => {
        const endSpan = beginStartupSpan("account_foreground_refresh");
        let result: Awaited<ReturnType<AccountSessionContextValue["refreshAccountIdentity"]>>;
        let outcome: "success" | "failure" = "failure";
        try {
          result = await accountRef.current.refreshAccountIdentity();
          outcome = result.kind === "success" ? "success" : "failure";
        } finally {
          markStartup(`account_foreground_refresh:${outcome}`);
          endSpan();
        }
        if (result.kind !== "success") return;
        const current = accountRef.current.state;
        if (current.kind === "authenticated" && current.user.uid === intent.uid) {
          await accountRef.current.refreshPremiumEntitlement(current.backendUser.id);
          await accountRef.current.retryLearningPlanRecovery(current.backendUser.id);
        }
      },
    });
    let previousState: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener("change", (nextState) => {
      markStartup(`app:${nextState}`);
      const returnedToForeground = previousState !== "active" && nextState === "active";
      previousState = nextState;
      if (!returnedToForeground) return;
      const current = accountRef.current.state;
      if (current.kind !== "authenticated" && current.kind !== "localOffline") return;
      foregroundGenerationRef.current += 1;
      scheduler.request({
        generation: foregroundGenerationRef.current,
        sessionGeneration: sessionGenerationRef.current,
        uid: current.user.uid,
      });
    });
    return () => {
      subscription.remove();
      scheduler.dispose();
    };
  }, []);

  useEffect(() => {
    if (!currentUid || !currentAccountId || !currentRecoveryIncidentId) return;
    const timer = setInterval(() => {
      if (AppState.currentState !== "active") return;
      const current = accountRef.current.state;
      if (current.kind !== "authenticated" || current.user.uid !== currentUid || current.backendUser.id !== currentAccountId
        || current.accountData.learningPlanRecovery?.incidentId !== currentRecoveryIncidentId) return;
      void accountRef.current.retryLearningPlanRecovery(currentAccountId);
    }, 30_000);
    return () => clearInterval(timer);
  }, [currentUid, currentAccountId, currentRecoveryIncidentId]);

  return null;
}
