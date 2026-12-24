import { reconcileLearningPlanReminders, type LearningPlanReminderResult } from "../application/notificationPreferences";
import { expoNotificationPlatform } from "../infrastructure/notifications/expoNotificationPlatform";

export async function reconcileDeviceReminder(): Promise<LearningPlanReminderResult> {
  return reconcileLearningPlanReminders(expoNotificationPlatform);
}

export function reminderNeedsAttention(result: LearningPlanReminderResult): result is LearningPlanReminderResult & { status: "pending"; kind: Exclude<LearningPlanReminderResult["kind"], "synced" | "disabled"> } {
  return result.status === "pending";
}
