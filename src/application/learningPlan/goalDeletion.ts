import type { TrackId } from "../../domain";
import { getAccountSyncState, markAccountDataPending } from "../../storage/repositories/accountDataRepository";
import { getActiveTrackId } from "../../storage/repositories/activeTrackRepository";
import { deleteGoalPlanPair, type GoalPlanDeletionOutcome } from "../../storage/repositories/goalPlanDeletionRepository";
import { restoreGoalOnboarding } from "../../storage/repositories/goalOnboardingPreferenceRepository";
import { getDeviceReminderSettings } from "../../storage/repositories/notificationSettingsRepository";
import { requestAccountSync } from "../account/accountSyncSchedule";
import { recoverPendingMutation } from "../learningMutations/recoverPendingMutation";
import { withLocalLearningWriteOperation } from "../learningMutations/localLearningWriteOperation";
import { disableLearningPlanReminders, type LearningPlanReminderResult, type NotificationPlatform, type PracticeReminderCopy } from "../notificationPreferences";
import { productionLearningDataAdmissionContext } from "../tracks/trackAdmissionContext";

export class GoalDeletionBlockedError extends Error {
  constructor() { super("The goal cannot be deleted while account data is being restored."); this.name = "GoalDeletionBlockedError"; }
}

export type GoalDeletionResult = Readonly<{
  goal: GoalPlanDeletionOutcome;
  /** `cleared`: device reminders for this track are off and their notifications cancelled. */
  reminders: "cleared" | "not_affected" | "pending";
}>;

export type GoalDeletionDependencies = Readonly<{
  /** Serializes the removal with every other local learning commit and account materialization. */
  withLearningWrite: <T>(operation: () => Promise<T>) => Promise<T>;
  recoverPendingMutation: () => Promise<void>;
  isAccountTransitionInProgress: () => Promise<boolean>;
  deleteGoalPlanPair: (trackId: TrackId) => GoalPlanDeletionOutcome;
  restoreGoalOnboarding: (trackId: TrackId) => void;
  markAccountDataPending: () => Promise<void>;
  requestAccountSync: () => void;
  readActiveTrackId: () => Promise<TrackId | null>;
  readReminderTrackId: () => TrackId | null;
  disableReminders: () => Promise<LearningPlanReminderResult>;
}>;

export function defaultGoalDeletionDependencies(platform: NotificationPlatform, copy?: PracticeReminderCopy): GoalDeletionDependencies {
  return {
    withLearningWrite: withLocalLearningWriteOperation,
    recoverPendingMutation,
    isAccountTransitionInProgress: async () => {
      const state = await getAccountSyncState(productionLearningDataAdmissionContext);
      return Boolean(state.materialization || state.pendingConfirmation || state.resetGuard);
    },
    deleteGoalPlanPair,
    restoreGoalOnboarding,
    markAccountDataPending: () => markAccountDataPending(productionLearningDataAdmissionContext),
    requestAccountSync: () => requestAccountSync("local_change"),
    readActiveTrackId: getActiveTrackId,
    readReminderTrackId: () => getDeviceReminderSettings()?.identity?.trackId ?? null,
    disableReminders: () => disableLearningPlanReminders(platform, copy),
  };
}

/**
 * UI-18 (D2, owner 10.12.2026): physical goal deletion. After it the track looks as if no goal had
 * ever been set: no goal, no accepted plan, no reminders or scheduled local notifications for it,
 * the Today invitation is back, and a signed-in account receives tombstones for the goal and plan
 * on the next sync. Learning history (attempts, results, reviews, content pins) is not touched.
 */
export async function deleteGoal(trackId: TrackId, dependencies: GoalDeletionDependencies): Promise<GoalDeletionResult> {
  const goal = await dependencies.withLearningWrite(async () => {
    // A pending goal/plan journal must finish first; deletion never races an acceptance.
    await dependencies.recoverPendingMutation();
    if (await dependencies.isAccountTransitionInProgress()) throw new GoalDeletionBlockedError();
    const outcome = dependencies.deleteGoalPlanPair(trackId);
    dependencies.restoreGoalOnboarding(trackId);
    await dependencies.markAccountDataPending();
    return outcome;
  });
  dependencies.requestAccountSync();
  return Object.freeze({ goal, reminders: await clearTrackReminders(trackId, dependencies) });
}

async function clearTrackReminders(trackId: TrackId, dependencies: GoalDeletionDependencies): Promise<GoalDeletionResult["reminders"]> {
  // Device reminders follow the active track's accepted plan only.
  let affected: boolean;
  try {
    affected = dependencies.readReminderTrackId() === trackId || await dependencies.readActiveTrackId() === trackId;
  } catch {
    affected = true;
  }
  if (!affected) return "not_affected";
  try {
    return (await dependencies.disableReminders()).kind === "disabled" ? "cleared" : "pending";
  } catch {
    return "pending";
  }
}
