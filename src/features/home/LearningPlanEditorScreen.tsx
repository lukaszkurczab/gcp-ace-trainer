import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { KeyboardAvoidingView, Platform, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import {
  learningPlanEditorCoordinator,
  type LearningPlanEditorValidationCode,
  type LearningPlanEditorMutationResult,
  type LearningPlanEditorSession,
} from "../../application/learningPlan";
import { commitPlanWithReminders, retryPlanReminders } from "../../application/learningPlan/learningPlanMutationRuntime";
import { AppShellHeader, Button, Card, EmptyState, InfoBlock, Screen } from "../../components";
import { ROUTES } from "../../constants/routes";
import type { GoalDay, LearningPlan } from "../../domain";
import type { RootStackParamList } from "../../navigation";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { scheduleDaysOf } from "./learningPlanScheduleDays";
import { normalizeTypedTime, pendingScheduleTimes, scheduleUsesSeparateTimes, sharedScheduleTime } from "./learningPlanEditorTimes";
import { WEEKDAY_LABEL_KEYS, WeekdayPicker } from "./WeekdayPicker";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.LEARNING_PLAN_EDITOR>;
type EditorErrorSource = "commit" | "start-existing" | "mutation";
type EditorState = { kind: "loading" } | { kind: "ready"; session: LearningPlanEditorSession } | { kind: "stale" } | { kind: "error"; source: EditorErrorSource; errorKind: "validation" | "storage"; message: string };


export function LearningPlanEditorScreen({ navigation, route }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("learningPlan");
  const { t: tCommon } = useTranslation("common");
  const { editorId, trackId } = route.params;
  const [state, setState] = useState<EditorState>({ kind: "loading" });
  const [savedPlan, setSavedPlan] = useState<LearningPlan | null>(null);
  const [savedReminderPending, setSavedReminderPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftTimes, setDraftTimes] = useState<Partial<Record<GoalDay, string>>>({});
  // UI-09: one time for every day by default; per-day times behind a switch.
  const [separateTimes, setSeparateTimes] = useState(false);
  const [sharedDraft, setSharedDraft] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const notification = useMemo(() => ({ body: t("notificationBody", { ns: "notifications" }), title: t("notificationTitle", { ns: "notifications" }) }), [t]);

  useEffect(() => {
    const session = learningPlanEditorCoordinator.getSession(editorId, trackId);
    if (session) openSession(session);
    else setState({ kind: "stale" });
  }, [editorId, trackId]);

  function openSession(session: LearningPlanEditorSession): void {
    setDraftTimes({});
    setSharedDraft(null);
    setSeparateTimes(scheduleUsesSeparateTimes(session.slots));
    setState({ kind: "ready", session });
  }

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate(ROUTES.HOME);
  };

  function showMutation(result: LearningPlanEditorMutationResult): void {
    if (result.kind === "updated") { setInlineError(null); setState({ kind: "ready", session: result.session }); }
    else if (result.kind === "stale") { setSavedPlan(null); setSavedReminderPending(false); setState({ kind: "stale" }); }
    else if (result.kind === "validation_error") setInlineError(t(validationCopyKey(result.code)));
    else { setSavedPlan(null); setSavedReminderPending(false); setState({ kind: "error", source: "mutation", errorKind: "storage", message: t("The schedule could not be updated. Try again.") }); }
  }

  function toggleDay(day: GoalDay): void {
    if (state.kind !== "ready") return;
    const selected = state.session.slots.some((slot) => slot.day === day);
    const days = selected ? state.session.slots.filter((slot) => slot.day !== day).map((slot) => slot.day) : [...state.session.slots.map((slot) => slot.day), day];
    let result = learningPlanEditorCoordinator.updateDays(editorId, trackId, days);
    if (result.kind === "updated" && !selected && !separateTimes) {
      // A day added in shared mode takes the shared time, not the coordinator's default slot time.
      const applied = learningPlanEditorCoordinator.updateSlotTime(editorId, trackId, day, normalizeTypedTime(sharedDraft ?? sharedScheduleTime(state.session.slots, draftTimes)));
      if (applied.kind === "updated") result = applied;
    }
    showMutation(result);
  }

  function updateTime(day: GoalDay, value: string): void {
    setDraftTimes((previous) => ({ ...previous, [day]: value }));
    showMutation(learningPlanEditorCoordinator.updateSlotTime(editorId, trackId, day, normalizeTypedTime(value)));
  }

  function applyTimeToAllDays(value: string): void {
    if (state.kind !== "ready") return;
    let result: LearningPlanEditorMutationResult | null = null;
    for (const slot of state.session.slots) {
      result = learningPlanEditorCoordinator.updateSlotTime(editorId, trackId, slot.day, value);
      if (result.kind !== "updated") break;
    }
    if (result) showMutation(result);
  }

  function updateSharedTime(value: string): void {
    setSharedDraft(value);
    applyTimeToAllDays(normalizeTypedTime(value));
  }

  function changeSeparateTimes(next: boolean): void {
    if (state.kind !== "ready") return;
    // Back to one time: every day takes the first day's time (its saved value if the typed one is incomplete).
    if (!next) {
      const first = state.session.slots[0];
      const typed = normalizeTypedTime(sharedScheduleTime(state.session.slots, draftTimes));
      applyTimeToAllDays(first && !/^\d{2}:\d{2}$/u.test(typed) ? first.localTime : typed);
    }
    setDraftTimes({});
    setSharedDraft(null);
    setSeparateTimes(next);
  }

  async function commit(): Promise<void> {
    if (state.kind === "ready") {
      const pending = pendingScheduleTimes({ separateTimes, slots: state.session.slots, draftTimes, sharedDraft });
      for (const [day, localTime] of Object.entries(pending) as [GoalDay, string][]) {
        const result = learningPlanEditorCoordinator.updateSlotTime(editorId, trackId, day, localTime);
        if (result.kind !== "updated") { showMutation(result); return; }
      }
    }
    setBusy(true);
    const result = await commitPlanWithReminders(editorId, trackId, notification);
    setBusy(false);
    if (result.kind === "staged") {
      navigation.goBack();
      return;
    }
    if (result.kind === "plan_saved_reminders_synced" || result.kind === "plan_saved_reminders_pending" || result.kind === "plan_saved_reminders_cleared") {
      setSavedPlan(result.snapshot.plan);
      setSavedReminderPending(result.kind === "plan_saved_reminders_pending");
    }
    else if (result.kind === "stale") { setSavedPlan(null); setSavedReminderPending(false); setState({ kind: "stale" }); }
    else { setSavedPlan(null); setSavedReminderPending(false); setState({ kind: "error", source: "commit", errorKind: result.kind === "validation_error" ? "validation" : "storage", message: result.kind === "validation_error" ? t(validationCopyKey(result.code)) : t("The plan could not be saved. Try again.") }); }
  }

  async function retryReminders(): Promise<void> {
    setBusy(true);
    const result = await retryPlanReminders(notification);
    setBusy(false);
    setSavedReminderPending(result.kind !== "synced" && result.kind !== "disabled");
  }

  async function editSavedPlan(): Promise<void> {
    setBusy(true);
    const result = await learningPlanEditorCoordinator.startExistingEdit(trackId);
    setBusy(false);
    if (result.kind === "ready") {
      setSavedPlan(null);
      setSavedReminderPending(false);
      openSession(result.session);
      navigation.setParams({ editorId: result.session.editorId, trackId });
    } else if (result.kind === "stale") {
      setSavedPlan(null);
      setSavedReminderPending(false);
      setState({ kind: "stale" });
    } else {
      setSavedPlan(null);
      setSavedReminderPending(false);
      setState({ kind: "error", source: "start-existing", errorKind: "storage", message: t("The saved plan could not be loaded. Try again.") });
    }
  }

  const header = <AppShellHeader backAction={{ destinationLabel: navigation.canGoBack() ? undefined : tCommon("Today"), onPress: goBack }} context={t("Learning plan")} placement="stack" />;
  if (state.kind === "loading") return <Screen edges={["bottom"]} header={header}><Text style={styles.body}>{t("Preparing your plan")}</Text></Screen>;
  if (savedPlan) return <SavedPlanView plan={savedPlan} t={t} busy={busy} remindersPending={savedReminderPending} onEdit={() => { void editSavedPlan(); }} onRetryReminders={() => { void retryReminders(); }} header={header} />;
  if (state.kind === "stale") return <Screen edges={["bottom"]} header={header}><View style={styles.root} testID={runtimeSelectors.learningPlan.editorStale()}><EmptyState description={t("This plan is out of date. Review it again.")} title={t("This plan is out of date")} /></View></Screen>;
  if (state.kind === "error") {
    const canRetryCommit = state.source === "commit" && state.errorKind === "storage" && learningPlanEditorCoordinator.getSession(editorId, trackId) !== null;
    const canRetryStartExisting = state.source === "start-existing" && state.errorKind === "storage";
    const retry = canRetryCommit
      ? <Button loading={busy} onPress={() => { void commit(); }} testID={runtimeSelectors.learningPlan.editorRetry()}>{t("Retry save")}</Button>
      : canRetryStartExisting
        ? <Button loading={busy} onPress={() => { void editSavedPlan(); }} testID={runtimeSelectors.learningPlan.editorRetry("start-existing")}>{t("Retry loading plan")}</Button>
        : null;
    const errorSelector = state.source === "start-existing"
      ? runtimeSelectors.learningPlan.editorError("start-existing-storage")
      : runtimeSelectors.learningPlan.editorError(state.errorKind);
    const errorTitle = state.source === "start-existing" ? t("The saved plan could not be loaded. Try again.") : state.errorKind === "validation" ? t("Review the schedule and try again.") : t("The plan could not be saved. Try again.");
    return <Screen edges={["bottom"]} footer={retry ?? undefined} footerVariant="sticky" header={header}><View style={styles.root} testID={errorSelector}><InfoBlock accessibilityAlert body={state.message} title={errorTitle} tone="warning" /></View></Screen>;
  }

  const session = state.session;
  const selectedDays = scheduleDaysOf(session.slots);
  // O14 W2: like the goal form, the editor shrinks above the keyboard so the focused time chip stays visible (Android included).
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardAvoiding}>
    <Screen edges={["bottom"]} footer={<Button loading={busy} onPress={() => { void commit(); }} testID={runtimeSelectors.learningPlan.editorCommit()}>{t("Save schedule")}</Button>} footerVariant="sticky" header={header}>
      <View style={styles.root} testID={runtimeSelectors.learningPlan.editorRoot(editorId)}>
        <View testID={runtimeSelectors.learningPlan.editorState("ready")}><Text maxFontSizeMultiplier={2} style={styles.title}>{t("Edit schedule")}</Text></View>
        <Card>
          <Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{t("Days")}</Text>
          <WeekdayPicker onToggleDay={toggleDay} selectedDays={selectedDays} testIDForDay={runtimeSelectors.learningPlan.editorDay} />
        </Card>
        <Card style={styles.timesCard}>
          {separateTimes ? null : (
            <View style={styles.timeRow}>
              <Text maxFontSizeMultiplier={2} style={styles.timeLabel}>{t("Time")}</Text>
              <TimeChip accessibilityLabel={t("Time")} onChangeText={updateSharedTime} testID={runtimeSelectors.learningPlan.editorSharedTime()} value={sharedDraft ?? sharedScheduleTime(session.slots, draftTimes)} />
            </View>
          )}
          <View style={[styles.timeRow, separateTimes ? null : styles.rowDivider]}>
            <Text maxFontSizeMultiplier={2} style={styles.switchLabel}>{t("Different time per day")}</Text>
            <Switch accessibilityLabel={t("Different time per day")} ios_backgroundColor={palette.border} onValueChange={changeSeparateTimes} testID={runtimeSelectors.learningPlan.editorSeparateTimes()} trackColor={{ false: palette.border, true: palette.primary }} value={separateTimes} />
          </View>
          {separateTimes ? session.slots.map((slot) => (
            <View key={slot.slotId} style={[styles.timeRow, styles.rowDivider]}>
              <Text maxFontSizeMultiplier={2} style={styles.slotDay}>{tCommon(WEEKDAY_LABEL_KEYS[slot.day])}</Text>
              <TimeChip accessibilityLabel={t("Time for {{day}}", { day: tCommon(WEEKDAY_LABEL_KEYS[slot.day]) })} onChangeText={(value) => updateTime(slot.day, value)} testID={runtimeSelectors.learningPlan.editorTime(slot.day)} value={draftTimes[slot.day] ?? slot.localTime} />
            </View>
          )) : null}
          {inlineError ? <InfoBlock accessibilityAlert body={inlineError} title={t("Review the schedule and try again.")} testID={runtimeSelectors.learningPlan.editorError("validation")} tone="warning" /> : null}
        </Card>
      </View>
    </Screen>
    </KeyboardAvoidingView>
  );
}

/**
 * Time as a chip (UI-09): HH:mm typed in place, text centred in the pill.
 * O14 W2: Android gets the number pad (its "numbers-and-punctuation" falls back to letters); digits like "930" become "09:30" when editing ends.
 */
function TimeChip({ accessibilityLabel, onChangeText, testID, value }: Readonly<{ accessibilityLabel: string; onChangeText(value: string): void; testID: string; value: string }>) {
  const styles = useThemedStyles(createStyles);
  const finishEditing = () => {
    const normalized = normalizeTypedTime(value);
    if (normalized !== value) onChangeText(normalized);
  };
  return <TextInput accessibilityLabel={accessibilityLabel} keyboardType={Platform.OS === "android" ? "number-pad" : "numbers-and-punctuation"} maxFontSizeMultiplier={2} maxLength={5} onChangeText={onChangeText} onEndEditing={finishEditing} placeholder="18:00" placeholderTextColor={styles.placeholder.color as string} returnKeyType="done" selectTextOnFocus style={styles.timeChip} testID={testID} value={value} />;
}

function validationCopyKey(code: LearningPlanEditorValidationCode): string {
  if (code === "invalid_days") return "Choose between one and seven unique days.";
  if (code === "session_length_unavailable") return "The session length is unavailable.";
  if (code === "invalid_local_time") return "Enter a time in HH:mm format.";
  if (code === "missing_day") return "Choose an existing day.";
  if (code === "unsupported_session_length") return "Choose a positive session length supported by this plan.";
  return "Every day needs a valid supported time and session length.";
}

function SavedPlanView({ plan, t, busy, remindersPending, onEdit, onRetryReminders, header }: Readonly<{ plan: LearningPlan; t: (key: string, options?: Record<string, unknown>) => string; busy: boolean; remindersPending: boolean; onEdit(): void; onRetryReminders(): void; header: React.ReactNode }>) {
  const { t: tCommon } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  // UI-09 (D10): one main action in the sticky footer; the reminder retry belongs to its warning, in the content; the header chevron is the only way back.
  return (
    <Screen edges={["bottom"]} footer={<Button loading={busy} onPress={onEdit} testID={runtimeSelectors.learningPlan.editSchedule()}>{t("Edit schedule")}</Button>} footerVariant="sticky" header={header}>
      <View style={styles.root} testID={runtimeSelectors.learningPlan.persisted()}>
        <Text maxFontSizeMultiplier={2} style={styles.title}>{t("Saved learning plan")}</Text>
        {remindersPending ? (
          <View style={styles.pendingBlock}>
            <InfoBlock body={t("The plan was saved, but reminders are pending. Try again.")} title={t("Reminders are pending")} testID={runtimeSelectors.learningPlan.editorReminderPending()} tone="warning" />
            <Button loading={busy} onPress={onRetryReminders} testID={runtimeSelectors.learningPlan.editorReminderRetry()} variant="secondary">{t("Retry reminders")}</Button>
          </View>
        ) : null}
        <Card>{plan.slots.map((slot) => <View key={slot.slotId} style={styles.slotRow}><Text maxFontSizeMultiplier={2} style={styles.slotDay}>{tCommon(WEEKDAY_LABEL_KEYS[slot.day])}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{slot.localTime}</Text></View>)}</Card>
      </View>
    </Screen>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  keyboardAvoiding: { flex: 1 },
  root: { gap: spacing.lg },
  title: { ...typography.title, color: palette.textPrimary },
  body: { ...typography.body, color: palette.textSecondary },
  cardTitle: { ...typography.bodyStrong, color: palette.textPrimary, marginBottom: spacing.md },
  slotRow: { alignItems: "center", borderTopColor: palette.effects.divider, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.md, justifyContent: "space-between", paddingVertical: spacing.sm },
  slotDay: { ...typography.bodyStrong, color: palette.textPrimary, flex: 1 },
  placeholder: { color: palette.textMuted },
  timesCard: { gap: 0, paddingVertical: spacing.xs },
  timeRow: { alignItems: "center", flexDirection: "row", gap: spacing.md, justifyContent: "space-between", minHeight: 52, paddingVertical: spacing.xs },
  rowDivider: { borderTopColor: palette.effects.divider, borderTopWidth: StyleSheet.hairlineWidth },
  timeLabel: { ...typography.bodyStrong, color: palette.textPrimary, flex: 1 },
  switchLabel: { ...typography.body, color: palette.textPrimary, flex: 1 },
  // No lineHeight: on iOS a TextInput lineHeight pushes the digits below the centre of the field (UI-09 d).
  timeChip: { backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.pill, borderWidth: 1, color: palette.textPrimary, fontSize: 17, fontVariant: ["tabular-nums"], fontWeight: "600", height: 40, minWidth: 84, paddingHorizontal: spacing.md, paddingVertical: 0, textAlign: "center" },
  pendingBlock: { gap: spacing.sm },
});
