import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type {
  NotificationPermission,
  NotificationPlanIdentity,
  NotificationPlatform,
} from "../../application/notificationPreferences";
import { GOAL_DAY_IDS, getTrackDisplay, type GoalDay, type TrackId } from "../../domain";
import i18n from "../../i18n";

const PRACTICE_REMINDER_CHANNEL_ID = "patternly-practice-reminder";
const EXPO_WEEKDAY: Readonly<Record<GoalDay, number>> = Object.freeze({
  sun: 1,
  mon: 2,
  tue: 3,
  wed: 4,
  thu: 5,
  fri: 6,
  sat: 7,
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(PRACTICE_REMINDER_CHANNEL_ID, {
    importance: Notifications.AndroidImportance.DEFAULT,
    name: "Practice reminders",
    sound: null,
    vibrationPattern: [0],
  });
}

function toPermission(status: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return "granted";
  return status.canAskAgain ? "undetermined" : "denied";
}

/** shortcut: a scheduled text keeps the language it was scheduled in until the plan or its reminders change. Reschedule on a language change if that is reported. */
function reminderText(trackIds: readonly TrackId[]): Readonly<{ body: string; title: string }> {
  const tracks = trackIds.map((trackId) => i18n.t(getTrackDisplay(trackId).shortTitle, { ns: "common" })).join(", ");
  return { body: i18n.t("notificationBody", { ns: "notifications", tracks }), title: i18n.t("notificationTitle", { ns: "notifications" }) };
}

export const expoNotificationPlatform: NotificationPlatform = {
  async cancelReminder(notificationId) {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  },

  async getPermission() {
    return toPermission(await Notifications.getPermissionsAsync());
  },

  async requestPermission() {
    await ensureAndroidChannel();
    return toPermission(await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: false },
    }));
  },

  async listScheduledReminders(transactionId) {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.flatMap((request) => {
      const data = request.content.data;
      const day = data?.day;
      return data?.source === "practice-reminder" && data.transactionId === transactionId &&
        typeof day === "string" && GOAL_DAY_IDS.includes(day as GoalDay)
        ? [{
          day: day as GoalDay,
          identities: Array.isArray(data.identities) ? data.identities as NotificationPlanIdentity[] : undefined,
          localTime: typeof data.localTime === "string" ? data.localTime : undefined,
          notificationId: request.identifier,
        }]
        : [];
    });
  },

  async scheduleWeeklyReminder({ day, identities, localTime, trackIds, transactionId }) {
    await ensureAndroidChannel();
    const hour = Number(localTime.slice(0, 2));
    const minute = Number(localTime.slice(3, 5));
    return await Notifications.scheduleNotificationAsync({
      content: {
        ...reminderText(trackIds),
        data: { day, identities, localTime, source: "practice-reminder", transactionId },
        sound: false,
      },
      trigger: {
        channelId: Platform.OS === "android" ? PRACTICE_REMINDER_CHANNEL_ID : undefined,
        hour,
        minute,
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: EXPO_WEEKDAY[day],
      },
    });
  },
};

export function goalDayToExpoWeekday(day: GoalDay): number { return EXPO_WEEKDAY[day]; }
