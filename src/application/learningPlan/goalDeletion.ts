import type { TrackId } from "../../domain";
import { getAccountSyncState, markAccountDataPending } from "../../storage/repositories/accountDataRepository";
import { deleteGoalPlanPair, type GoalPlanDeletionOutcome } from "../../storage/repositories/goalPlanDeletionRepository";
import { restoreGoalOnboarding } from "../../storage/repositories/goalOnboardingPreferenceRepository";
import { requestAccountSync } from "../account/accountSyncSchedule";
import { recoverPendingMutation } from "../learningMutations/recoverPendingMutation";
import { withLocalLearningWriteOperation } from "../learningMutations/localLearningWriteOperation";
import { reconcileLearningPlanReminders, type LearningPlanReminderResult, type NotificationPlatform } from "../notificationPreferences";
import { productionLearningDataAdmissionContext } from "../tracks/trackAdmissionContext";

export class GoalDeletionBlockedError extends Error {
  constructor() { super("The goal cannot be deleted while account data is being restored."); this.name = "GoalDeletionBlockedError"; }
}

export type GoalDeletionResult = Readonly<{
  goal: GoalPlanDeletionOutcome;
  /** `cleared`: no notification is scheduled for this goal any more; reminders of other goals stay. */
  reminders: "cleared" | "pending";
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
  reconcileReminders: () => Promise<LearningPlanReminderResult>;
}>;

export function defaultGoalDeletionDependencies(platform: NotificationPlatform): GoalDeletionDependencies {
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
    reconcileReminders: () => reconcileLearningPlanReminders(platform),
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
  return Object.freeze({ goal, reminders: await clearTrackReminders(dependencies) });
}

async function clearTrackReminders(dependencies: GoalDeletionDependencies): Promise<GoalDeletionResult["reminders"]> {
  try {
    return (await dependencies.reconcileReminders()).status === "pending" ? "pending" : "cleared";
  } catch {
    return "pending";
  }
}
