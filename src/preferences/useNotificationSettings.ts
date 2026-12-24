import { AppState } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  enableLearningPlanReminders,
  disableLearningPlanReminders,
  reconcileLearningPlanReminders,
  readReminderGoals,
  type LearningPlanReminderFailure,
  type LearningPlanReminderResult,
  type NotificationPermission,
  type ReminderGoal,
} from "../application/notificationPreferences";
import { expoNotificationPlatform } from "../infrastructure/notifications/expoNotificationPlatform";
import { createNotificationSettingsRequestGuard, type NotificationSettingsRequestGuard } from "./notificationSettingsState";

export type NotificationSettingsOperation = "disable" | "enable" | "load" | "retry";
export type NotificationSettingsStatus = "loading" | "synced" | "disabled" | LearningPlanReminderFailure;
export type NotificationSettingsError = LearningPlanReminderFailure;
type NotificationSettingsBusyOperation = Exclude<NotificationSettingsOperation, "load">;

export type NotificationSettingsState = Readonly<{
  busy: boolean;
  busyOperation: NotificationSettingsBusyOperation | null;
  clearError: () => void;
  error: NotificationSettingsError | null;
  loading: boolean;
  pending: boolean;
  /** At least one goal has an accepted plan that can be scheduled. */
  planReady: boolean;
  permission: NotificationPermission | null;
  /** Every goal on this device with its plan slots, or the reason it has no reminders. */
  goals: readonly ReminderGoal[];
  refresh: () => Promise<void>;
  retryReminders: () => Promise<LearningPlanReminderResult | null>;
  status: NotificationSettingsStatus;
  enableReminders: () => Promise<LearningPlanReminderResult | null>;
  disableReminders: () => Promise<LearningPlanReminderResult | null>;
}>;

export function useNotificationSettings(): NotificationSettingsState {
  const [status, setStatus] = useState<NotificationSettingsStatus>("loading");
  const [error, setError] = useState<NotificationSettingsError | null>(null);
  const [goals, setGoals] = useState<readonly ReminderGoal[]>([]);
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyOperation, setBusyOperation] = useState<NotificationSettingsBusyOperation | null>(null);
  const mountedRef = useRef(true);
  const guardRef = useRef<NotificationSettingsRequestGuard | null>(null);
  if (guardRef.current === null) guardRef.current = createNotificationSettingsRequestGuard();
  const guard = guardRef.current;

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const commitResult = useCallback((result: LearningPlanReminderResult, nextGoals: readonly ReminderGoal[], currentPermission: NotificationPermission) => {
    if (!mountedRef.current) return;
    setStatus(result.kind);
    setError(result.kind === "synced" || result.kind === "disabled" ? null : result.kind);
    setGoals(nextGoals);
    setPermission(currentPermission);
    setPending(result.status === "pending");
  }, []);

  const refresh = useCallback(async () => {
    const token = guard.beginRead();
    if (token.startedWhileBusy) return;
    if (mountedRef.current) setLoading(true);
    try {
      const [result, currentPermission, nextGoals] = await Promise.all([
        reconcileLearningPlanReminders(expoNotificationPlatform),
        expoNotificationPlatform.getPermission().catch(() => "undetermined" as const),
        readReminderGoals(),
      ]);
      if (!guard.canCommitRead(token)) return;
      commitResult(result, nextGoals, currentPermission);
    } catch {
      if (mountedRef.current && guard.canCommitRead(token)) {
        setStatus("scheduler_failure");
        setError("scheduler_failure");
        setPending(true);
      }
    } finally {
      if (mountedRef.current && guard.canCommitRead(token)) setLoading(false);
    }
  }, [commitResult, guard]);

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const clearError = useCallback(() => setError(null), []);

  const runMutation = useCallback(async (
    operation: NotificationSettingsBusyOperation,
    action: () => Promise<LearningPlanReminderResult>,
  ): Promise<LearningPlanReminderResult | null> => {
    const revision = guard.beginMutation();
    if (revision === null) return null;
    if (mountedRef.current) {
      setBusy(true);
      setBusyOperation(operation);
      setError(null);
      setLoading(false);
    }
    try {
      const result = await action();
      const [currentPermission, nextGoals] = await Promise.all([
        expoNotificationPlatform.getPermission().catch(() => "undetermined" as const),
        readReminderGoals(),
      ]);
      if (mountedRef.current) commitResult(result, nextGoals, currentPermission);
      return result;
    } catch {
      if (mountedRef.current) {
        setStatus("scheduler_failure");
        setError("scheduler_failure");
        setPending(true);
      }
      return null;
    } finally {
      guard.finishMutation(revision);
      if (mountedRef.current) {
        setBusy(false);
        setBusyOperation(null);
      }
    }
  }, [commitResult, guard]);

  const enableReminders = useCallback(() => runMutation("enable", () => enableLearningPlanReminders(expoNotificationPlatform)), [runMutation]);
  const disableReminders = useCallback(() => runMutation("disable", () => disableLearningPlanReminders(expoNotificationPlatform)), [runMutation]);
  const retryReminders = useCallback(() => runMutation("retry", () => enableLearningPlanReminders(expoNotificationPlatform)), [runMutation]);

  return {
    busy,
    busyOperation,
    clearError,
    disableReminders,
    enableReminders,
    error,
    goals,
    loading,
    pending,
    planReady: goals.some((goal) => goal.failure === null),
    permission,
    refresh,
    retryReminders,
    status,
  };
}
