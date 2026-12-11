import { defaultGoalDeletionDependencies, deleteGoal, type GoalDeletionResult } from "../application/learningPlan/goalDeletion";
import type { PracticeReminderCopy } from "../application/notificationPreferences";
import type { TrackId } from "../domain";
import { expoNotificationPlatform } from "../infrastructure/notifications/expoNotificationPlatform";

/** UI-18: deletes the track's goal and plan and clears this device's reminders for it. */
export function deleteGoalOnDevice(trackId: TrackId, copy?: PracticeReminderCopy): Promise<GoalDeletionResult> {
  return deleteGoal(trackId, defaultGoalDeletionDependencies(expoNotificationPlatform, copy));
}
