import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Linking, StyleSheet, Text, View } from "react-native";

import { Button, Card, EmptyState, Icon, InfoBlock, Screen, ScreenHeader } from "../../components";
import { ROUTES } from "../../constants/routes";
import type { RootStackParamList } from "../../navigation";
import { useAppPreferences, useNotificationSettings, useThemedStyles } from "../../preferences";
import type { LearningPlanReminderFailure } from "../../application/notificationPreferences";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { getTrackDisplay, type GoalDay } from "../../domain";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { getNotificationSettingsPresentation } from "../../preferences/notificationSettingsPresentation";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.NOTIFICATION_SETTINGS>;

const ERROR_COPY: Readonly<Record<LearningPlanReminderFailure, Readonly<{ title: string; detail: string }>>> = {
  missing_track: { title: "missingTrackTitle", detail: "missingTrackDetail" },
  missing_goal: { title: "missingGoalTitle", detail: "missingGoalDetail" },
  missing_plan: { title: "missingPlanTitle", detail: "missingPlanDetail" },
  identity_mismatch: { title: "identityMismatchTitle", detail: "identityMismatchDetail" },
  goal_paused: { title: "goalPausedTitle", detail: "goalPausedDetail" },
  plan_paused: { title: "planPausedTitle", detail: "planPausedDetail" },
  plan_completed: { title: "planCompletedTitle", detail: "planCompletedDetail" },
  no_slots: { title: "noSlotsTitle", detail: "noSlotsDetail" },
  timezone_mismatch: { title: "timezoneMismatchTitle", detail: "timezoneMismatchDetail" },
  permission_denied: { title: "permissionDeniedTitle", detail: "permissionDeniedDetail" },
  scheduler_failure: { title: "schedulerFailureTitle", detail: "schedulerFailureDetail" },
  concurrent_change: { title: "concurrentChangeTitle", detail: "concurrentChangeDetail" },
};

/** UI-28: failures the user fixes outside this screen. Each one gets one action that leads to the fix (no dead end). */
type FixTarget = "chooseTrack" | "goal";
const FIX_ACTIONS: Readonly<Partial<Record<LearningPlanReminderFailure, Readonly<{ label: string; target: FixTarget }>>>> = {
  missing_track: { label: "actionChooseTrack", target: "chooseTrack" },
  missing_goal: { label: "actionSetGoal", target: "goal" },
  missing_plan: { label: "actionCreatePlan", target: "goal" },
  no_slots: { label: "actionOpenGoal", target: "goal" },
  identity_mismatch: { label: "actionOpenGoal", target: "goal" },
  goal_paused: { label: "actionOpenGoal", target: "goal" },
  plan_paused: { label: "actionOpenGoal", target: "goal" },
  plan_completed: { label: "actionOpenGoal", target: "goal" },
};

/** Failures the reminders screen shows as its own pending state (retry / cancel), not as a "fix it elsewhere" state. */
const PENDING_FAILURES: ReadonlySet<LearningPlanReminderFailure> = new Set(["permission_denied", "scheduler_failure", "concurrent_change"]);

/** Same full day names as the goal and plan editors (learningPlan namespace). */
const DAY_KEYS: Readonly<Record<GoalDay, string>> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

export function NotificationSettingsScreen({ navigation }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppPreferences();
  const { t } = useTranslation("notifications");
  const { t: tPlan } = useTranslation("learningPlan");
  const context = t("settings");
  const copy = useMemo(() => ({ body: t("notificationBody"), title: t("notificationTitle") }), [t]);
  const notifications = useNotificationSettings(copy);
  const [openSettingsError, setOpenSettingsError] = useState(false);

  const handleBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace(ROUTES.HOME, { initialTab: "settings" });
    }
  }, [navigation]);

  const openDeviceSettings = useCallback(async () => {
    setOpenSettingsError(false);
    try { await Linking.openSettings(); } catch { setOpenSettingsError(true); }
  }, []);

  // UI-28: the user fixes the blocking state on another screen and comes back here, so re-read when this screen regains focus.
  const { refresh } = notifications;
  const firstFocus = useRef(true);
  useEffect(() => navigation.addListener("focus", () => {
    if (firstFocus.current) { firstFocus.current = false; return; }
    void refresh();
  }), [navigation, refresh]);

  const errorCopy = notifications.error ? ERROR_COPY[notifications.error] : null;
  const activeTrack = notifications.trackId ? getTrackDisplay(notifications.trackId) : null;
  const canAct = !notifications.loading && !notifications.busy;
  const presentation = getNotificationSettingsPresentation(notifications);
  const denied = notifications.permission === "denied";
  const fixAction = !notifications.loading && notifications.error ? FIX_ACTIONS[notifications.error] ?? null : null;
  const fixState = !notifications.loading && notifications.error !== null && !PENDING_FAILURES.has(notifications.error) && !presentation.showPermission;
  const openFix = useCallback((target: FixTarget) => {
    if (target === "chooseTrack") navigation.navigate(ROUTES.SELECT_TRACK);
    else navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo: "settings", ...(notifications.trackId ? { trackId: notifications.trackId } : {}) });
  }, [navigation, notifications.trackId]);

  const settingsButton = (variant: "primary" | "secondary") => (
    <Button onPress={() => { void openDeviceSettings(); }} style={styles.footerButton} testID={runtimeSelectors.notifications.openSettings()} variant={variant}>{t("openDeviceSettings")}</Button>
  );
  // D10: one main action and short content => sticky footer; several actions (pending: retry + cancel) stay in the content.
  let footer: ReactNode = null;
  let settingsInFooter = false;
  if (!notifications.loading) {
    if (fixState && fixAction) {
      footer = <Button onPress={() => openFix(fixAction.target)} style={styles.footerButton} testID={runtimeSelectors.notifications.fixAction()}>{t(fixAction.label)}</Button>;
    } else if (presentation.showEnable) {
      settingsInFooter = denied;
      footer = denied ? settingsButton("primary") : (
        <Button disabled={!canAct} loading={notifications.busyOperation === "enable"} onPress={() => { void notifications.enableReminders(); }} style={styles.footerButton} testID={runtimeSelectors.notifications.enable()}>{t("enableReminder")}</Button>
      );
    } else if (presentation.showDisable) {
      footer = <Button disabled={!canAct} loading={notifications.busyOperation === "disable"} onPress={() => { void notifications.disableReminders(); }} style={styles.footerButton} testID={runtimeSelectors.notifications.disable()} variant="secondary">{t("disableReminder")}</Button>;
    }
  }

  return (
    <Screen backAction={{ destinationLabel: navigation.canGoBack() ? undefined : context, onPress: handleBack }} edges={["top", "bottom"]} footer={footer} footerVariant="sticky">
      <ScreenHeader title={t("reminders")} />
      <View style={styles.content} testID={runtimeSelectors.notifications.root()}>
        {notifications.loading ? <InfoBlock body={t("loadingDetail")} title={t("loading")} testID={runtimeSelectors.notifications.state("loading")} /> : null}
        {fixState && errorCopy && notifications.error ? (
          <View style={styles.emptyState} testID={runtimeSelectors.notifications.error(notifications.error)}>
            <EmptyState descriptionTone="secondary" description={t(errorCopy.detail)} fill icon={<Icon color={colors.textSecondary} name="bell" size={32} />} title={t(errorCopy.title)} />
          </View>
        ) : null}
        {!fixState && errorCopy && notifications.error && !(notifications.error === "permission_denied" && presentation.showPermission) ? (
          <View style={styles.errorGroup}>
            <InfoBlock accessibilityAlert body={t(errorCopy.detail)} title={t(errorCopy.title)} testID={runtimeSelectors.notifications.error(notifications.error)} tone="warning" />
          </View>
        ) : null}
        {openSettingsError ? <InfoBlock accessibilityAlert body={t("openSettingsErrorDetail")} title={t("openSettingsErrorTitle")} testID={runtimeSelectors.notifications.openSettingsError()} tone="warning" /> : null}
        {presentation.showPermission && notifications.permission !== "undetermined" ? <>
          <Text maxFontSizeMultiplier={2} style={styles.sectionLabel}>{t("permissionSection")}</Text>
          <PermissionCard colors={colors} detail={notifications.permission === "granted" ? t("permissionGrantedDetail") : denied ? t("permissionDeniedDetail") : t("permissionCheckingDetail")} openSettingsAction={denied && !settingsInFooter ? settingsButton("secondary") : null} permission={notifications.permission} />
        </> : null}
        {presentation.showPlanSchedule ? <Card testID={runtimeSelectors.notifications.planSchedule()}>
          <Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{activeTrack ? t(activeTrack.shortTitle, { ns: "common" }) : t("planSchedule")}</Text>
          {notifications.planSlots.length > 0 ? notifications.planSlots.map((slot) => (
            <View key={slot.slotId} style={styles.slotRow} testID={runtimeSelectors.notifications.slot(slot.slotId)}>
              <Text maxFontSizeMultiplier={2} style={styles.slotDay}>{tPlan(DAY_KEYS[slot.day])}</Text>
              <Text maxFontSizeMultiplier={2} style={styles.slotTime}>{slot.localTime}</Text>
            </View>
          )) : <Text maxFontSizeMultiplier={2} style={styles.body}>{t("planScheduleEmpty")}</Text>}
        </Card> : null}
        {presentation.showPending ? <InfoBlock body={t("pendingDetail")} title={t("pendingTitle")} testID={runtimeSelectors.notifications.pending()} tone="warning" /> : null}
        {presentation.showRetry ? <Button disabled={!canAct} loading={notifications.busyOperation === "retry"} onPress={() => { void notifications.retryReminders(); }} testID={runtimeSelectors.notifications.retry()} variant="secondary">{t("retry")}</Button> : null}
        {presentation.showCancelRequest ? <Button disabled={!canAct} loading={notifications.busyOperation === "disable"} onPress={() => { void notifications.disableReminders(); }} testID={runtimeSelectors.notifications.cancelRequest()} variant="secondary">{t("cancelReminderRequest")}</Button> : null}
      </View>
    </Screen>
  );
}

function PermissionCard({ colors, detail, openSettingsAction, permission }: Readonly<{
  colors: AppColors;
  detail: string;
  openSettingsAction: ReactNode;
  permission: ReturnType<typeof useNotificationSettings>["permission"];
}>) {
  const styles = useThemedStyles(createPermissionStyles);
  const { t } = useTranslation("notifications");
  const granted = permission === "granted";
  const denied = permission === "denied";
  const title = granted ? "permissionGranted" : denied ? "permissionDenied" : "permissionChecking";
  const icon = granted ? "shield-check" : denied ? "alert-triangle" : "settings";
  return (
    <View style={[styles.permissionCard, denied ? styles.permissionWarning : null]} testID={runtimeSelectors.notifications.permission(permission ?? "checking")}>
      <View style={styles.permissionHeader}><Icon color={granted ? colors.success : denied ? colors.warning : colors.textSecondary} name={icon} size={20} /><View style={styles.permissionCopy}><Text maxFontSizeMultiplier={2} style={styles.permissionTitle}>{t(title)}</Text><Text maxFontSizeMultiplier={2} style={styles.permissionDetail}>{detail}</Text></View></View>
      {openSettingsAction}
    </View>
  );
}

const createPermissionStyles = (palette: AppColors) => StyleSheet.create({
  permissionCard: { backgroundColor: palette.listRow.surface, borderRadius: radius.button, gap: spacing.md, padding: spacing.lg },
  permissionWarning: { backgroundColor: palette.warningSoft },
  permissionHeader: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  permissionCopy: { flex: 1, gap: spacing.xxs },
  permissionTitle: { color: palette.textPrimary, ...typography.bodyStrong },
  permissionDetail: { color: palette.textSecondary, ...typography.small },
});

const createStyles = (palette: AppColors) => StyleSheet.create({
  content: { flex: 1, gap: spacing.lg },
  emptyState: { flex: 1 },
  errorGroup: { gap: spacing.sm },
  footerButton: { width: "100%" },
  sectionLabel: { color: palette.textMuted, fontSize: 11, fontWeight: "600", letterSpacing: 0.8, lineHeight: 13, textTransform: "uppercase" },
  cardTitle: { ...typography.bodyStrong, color: palette.textPrimary, marginBottom: spacing.sm },
  body: { ...typography.body, color: palette.textSecondary },
  slotRow: { alignItems: "center", borderTopColor: palette.effects.divider, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: "row", justifyContent: "space-between", paddingVertical: spacing.sm },
  slotDay: { ...typography.bodyStrong, color: palette.textPrimary },
  slotTime: { ...typography.body, color: palette.textSecondary },
});
