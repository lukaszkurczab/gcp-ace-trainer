import type { LearningPlanReminderFailure } from "../application/notificationPreferences";
import type { NotificationSettingsStatus } from "./useNotificationSettings";

const PENDING_FAILURES = new Set<LearningPlanReminderFailure>([
  "permission_denied",
  "scheduler_failure",
  "concurrent_change",
]);

export type NotificationSettingsPresentation = Readonly<{
  showPermission: boolean;
  showPlanSchedule: boolean;
  showEnable: boolean;
  showDisable: boolean;
  showRetry: boolean;
  showCancelRequest: boolean;
  showPending: boolean;
}>;

export function getNotificationSettingsPresentation(input: Readonly<{
  error: LearningPlanReminderFailure | null;
  loading: boolean;
  pending: boolean;
  planReady: boolean;
  status: NotificationSettingsStatus;
}>): NotificationSettingsPresentation {
  const actionable = !input.loading && input.planReady;
  const pendingFailure = input.error !== null && PENDING_FAILURES.has(input.error);
  const structuralFailure = input.error !== null && !pendingFailure;
  const canPresentReadyPlan = actionable && !structuralFailure;
  const showPending = input.pending || pendingFailure;

  return Object.freeze({
    showPermission: canPresentReadyPlan,
    showPlanSchedule: canPresentReadyPlan,
    showEnable: canPresentReadyPlan && !showPending && input.status === "disabled" && input.error === null,
    showDisable: canPresentReadyPlan && !showPending && input.status === "synced",
    showRetry: canPresentReadyPlan && showPending,
    showCancelRequest: !input.loading && showPending,
    showPending: !input.loading && showPending,
  });
}

/**
 * Goal edit path (owner defect 11.12.2026): the goal summary turns reminders on and off in place with the same
 * operations as Settings → Reminders. A goal without an accepted plan shows the switch disabled with the reason;
 * a failure the switch cannot fix (permission, pending schedule, plan state) links to the full Reminders screen.
 */
export type GoalReminderRowPresentation = Readonly<{
  visible: boolean;
  value: boolean;
  enabled: boolean;
  /** Key in the `notifications` namespace for the line under the switch, or null. */
  captionKey: string | null;
  showSettingsLink: boolean;
}>;

const GOAL_REMINDER_CAPTION: Readonly<Partial<Record<LearningPlanReminderFailure, string>>> = {
  goal_paused: "goalPausedDetail",
  plan_paused: "planPausedDetail",
  plan_completed: "planCompletedDetail",
  no_slots: "noSlotsDetail",
  timezone_mismatch: "timezoneMismatchDetail",
  identity_mismatch: "identityMismatchDetail",
  permission_denied: "permissionDeniedDetail",
  scheduler_failure: "schedulerFailureDetail",
  concurrent_change: "concurrentChangeDetail",
};

export function getGoalReminderRowPresentation(input: Readonly<{
  acceptedPlan: boolean;
  busy: boolean;
  error: LearningPlanReminderFailure | null;
  goalPaused: boolean;
  loading: boolean;
  matchesTrack: boolean;
  pending: boolean;
  permission: "granted" | "denied" | "undetermined" | null;
  planReady: boolean;
  status: NotificationSettingsStatus;
}>): GoalReminderRowPresentation {
  if (!input.acceptedPlan) return Object.freeze({ visible: true, value: false, enabled: false, captionKey: "missingPlanDetail", showSettingsLink: false });
  if (input.goalPaused) return Object.freeze({ visible: true, value: false, enabled: false, captionKey: "goalPausedDetail", showSettingsLink: false });
  // Reminders belong to the active track's plan; the reminder state of another track is not this goal's.
  if (!input.matchesTrack) return Object.freeze({ visible: false, value: false, enabled: false, captionKey: null, showSettingsLink: false });
  if (input.loading) return Object.freeze({ visible: true, value: input.status === "synced", enabled: false, captionKey: null, showSettingsLink: false });
  const presentation = getNotificationSettingsPresentation(input);
  const failure = input.error ?? (input.status === "synced" || input.status === "disabled" || input.status === "loading" ? null : input.status);
  if (presentation.showPending || failure !== null) {
    const pendingRequest = presentation.showPending;
    return Object.freeze({
      visible: true,
      value: pendingRequest,
      // A pending request can still be cancelled with the switch; a blocking state is fixed on the Reminders screen.
      enabled: pendingRequest && !input.busy,
      captionKey: failure ? GOAL_REMINDER_CAPTION[failure] ?? "pendingDetail" : "pendingDetail",
      showSettingsLink: true,
    });
  }
  if (input.status === "disabled" && input.permission === "denied") {
    return Object.freeze({ visible: true, value: false, enabled: false, captionKey: "permissionDeniedDetail", showSettingsLink: true });
  }
  return Object.freeze({ visible: true, value: input.status === "synced", enabled: !input.busy && (presentation.showEnable || presentation.showDisable), captionKey: null, showSettingsLink: false });
}
