import { learningPlanEditorCoordinator } from "./LearningPlanEditorCoordinator";
import {
  reconcileLearningPlanReminders,
  enableLearningPlanReminders,
} from "../notificationPreferences";
import { expoNotificationPlatform } from "../../infrastructure/notifications/expoNotificationPlatform";
import {
  LearningPlanMutationRuntimeCore,
  type LearningPlanAcceptRuntimeResult,
  type LearningPlanCommitRuntimeResult,
  type LearningPlanMutationRuntimeDependencies,
  type LearningPlanSavedReminderResult,
} from "./learningPlanMutationRuntimeCore";
import type { TrackId } from "../../domain";
import { takeGoalPlanAcceptanceInterruptionHook } from "../runtimeAuditability/goalPlanAcceptanceInterruptionCommand";

export type {
  LearningPlanAcceptRuntimeResult,
  LearningPlanCommitRuntimeResult,
  LearningPlanMutationRuntimeDependencies,
  LearningPlanSavedReminderResult,
} from "./learningPlanMutationRuntimeCore";

function defaultDependencies(): LearningPlanMutationRuntimeDependencies {
  return {
    acceptProposal: (proposalId, trackId, beforePlanWrite) => learningPlanEditorCoordinator.acceptProposal(proposalId, trackId, beforePlanWrite),
    commit: (editorId, trackId) => learningPlanEditorCoordinator.commit(editorId, trackId),
    reconcile: () => reconcileLearningPlanReminders(expoNotificationPlatform),
    retry: () => enableLearningPlanReminders(expoNotificationPlatform),
  };
}

export class LearningPlanMutationRuntime extends LearningPlanMutationRuntimeCore {
  constructor(dependencies: LearningPlanMutationRuntimeDependencies = defaultDependencies()) {
    super(dependencies);
  }
}

export const learningPlanMutationRuntime = new LearningPlanMutationRuntime();

export function acceptPlanWithReminders(proposalId: string, trackId: TrackId): Promise<LearningPlanAcceptRuntimeResult> {
  return learningPlanMutationRuntime.acceptProposal(proposalId, trackId, takeGoalPlanAcceptanceInterruptionHook(proposalId, trackId));
}

export function commitPlanWithReminders(editorId: string, trackId: TrackId): Promise<LearningPlanCommitRuntimeResult> {
  return learningPlanMutationRuntime.commit(editorId, trackId);
}

export function retryPlanReminders() {
  return learningPlanMutationRuntime.retryReminders();
}
