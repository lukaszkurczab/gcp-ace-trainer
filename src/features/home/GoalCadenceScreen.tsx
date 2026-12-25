import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from "react-native";

import {
  Button,
  ChoiceRow,
  Icon,
  IconButton,
  Screen,
  SkeletonShape,
  SettingsBottomSheet,
  useSkeletonGlassMotion,
  ErrorState,
} from "../../components";
import { describeOperationalFailure } from "../../application/operationalDiagnostics";
import { captureProfileReadFence } from "../../application/profileReadFence";
import { learningPlanEditorCoordinator, learningPlanProposalCoordinator, type LearningPlanProposalResult } from "../../application/learningPlan";
import { loadActiveTrackId, loadGoal, loadLearningPlan, persistGoalPlanStatus } from "../../application/learningReadModels";
import { deleteGoalOnDevice, reconcileDeviceReminder, reminderNeedsAttention } from "../../preferences";
import { ROUTES } from "../../constants/routes";
import {
  createDefaultGoal,
  normalizeGoalRecord,
  normalizeGoalForExplicitSave,
  projectGoalTargetDate,
  togglePreferredDay,
  type GoalDay,
  type GoalRecord,
  type GoalTemplateId,
} from "../../domain";
import { getGoalPolicy, requireGoalPolicy } from "../../domain/tracks/trackGoalPolicies";
import { getTrackDisplay, isRegisteredTrackId, type TrackId } from "../../domain";
import type { GoalCadenceReturnTo, RootStackParamList } from "../../navigation";
import { useAppPreferences, useNotificationSettings, useThemedStyles, type AppLocale } from "../../preferences";
import { getGoalReminderRowPresentation, type GoalReminderRowPresentation } from "../../preferences/notificationSettingsPresentation";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import type { LearningPlanReminderFailure, LearningPlanReminderResult } from "../../application/notificationPreferences";
import type { LearningPlan } from "../../domain";
import { targetDatePickerValue, targetDateToLocalIso } from "./goalTargetDatePicker";
import { GoalTargetDateCalendar } from "./GoalTargetDateCalendar";
import { useRouteLifetime } from "./routeLifetime";
import { goalScreenPersistedState } from "./goalScreenFreshness";
import { failureDescription } from "./LearningPlanProposalScreen";
import { WeekdayChips, WeekdayPicker } from "./WeekdayPicker";
import {
  clearGoalFormFieldError,
  firstInvalidGoalFormField,
  GOAL_FORM_FIELD_MESSAGES,
  MINUTE_PRESETS,
  parseCustomMinutes,
  validateGoalForm,
  type GoalFormField,
  type GoalFormFieldErrors,
} from "./goalFormValidation";

type GoalCadenceScreenProps = NativeStackScreenProps<RootStackParamList, typeof ROUTES.GOAL_CADENCE>;
const GOAL_COPY: Readonly<Record<GoalTemplateId, Readonly<{ detail: string; title: string }>>> = {
  prepare_for_an_interview: { detail: "Structured practice for upcoming interviews", title: "Interview preparation" },
  prepare_for_a_certification: { detail: "Structured practice for an upcoming certification", title: "Certification preparation" },
  build_foundations: { detail: "Systematic skill building at your own pace", title: "Build foundations" },
  refresh_and_maintain_skills: { detail: "Regular practice to maintain proficiency", title: "Keep skills fresh" },
  learn_at_own_pace: { detail: "Flexible schedule with no target date", title: "Self-paced" },
};


export function GoalLoadingSkeleton({ destinationLabel, onBack }: Readonly<{ destinationLabel?: string; onBack: () => void }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const largeLayout = fontScale >= 1.8;
  const motion = useSkeletonGlassMotion();

  return (
    <Screen
      ambient
      ambientVariant="goal"
      edges={["top", "bottom"]}
      backAction={{ destinationLabel, onPress: onBack }}
      style={styles.loadingScreen}
    >
      <View
        accessibilityLabel={t("Loading goal")}
        accessibilityLiveRegion="polite"
        accessibilityRole="progressbar"
        accessibilityState={{ busy: true }}
        accessible
        style={styles.loadingRoot}
        testID="goal-loading-skeleton"
      >
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.loadingShapes}>
          <View style={styles.loadingTitleBlock}>
            <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingTitle, { height: 27 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingTrack, { height: 20 * textScale }]} />
          </View>
          <View style={[styles.loadingPanel, largeLayout ? styles.loadingPanelLarge : null]}>
            <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingSectionTitle, { height: 17 * textScale }]} />
            {[0, 1, 2].map((row) => (
              <View key={row} style={styles.loadingRow}>
                <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingRowTitle, { height: 16 * textScale }]} />
                <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingRowDetail, { height: 13 * textScale }]} />
              </View>
            ))}
          </View>
          <View style={styles.loadingPanel}>
            <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingSectionTitleShort, { height: 17 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingField, { height: 48 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingField, { height: 48 * textScale }]} />
          </View>
          <SkeletonShape motion={motion} style={[styles.loadingAction, { minHeight: 48 * textScale }]} />
        </View>
      </View>
    </Screen>
  );
}

export function GoalCadenceScreen({ navigation, route }: GoalCadenceScreenProps) {
  const lifetime = useRouteLifetime(route.key);
  useEffect(() => () => lifetime.remove(), [lifetime]);
  const styles = useThemedStyles(createStyles);
  const { colors: palette, locale } = useAppPreferences();
  const { t } = useTranslation("common");
  const { t: tLearningPlan } = useTranslation("learningPlan");
  const { t: tNotifications } = useTranslation("notifications");
  const notificationSettings = useNotificationSettings();
  const [trackId, setTrackId] = useState<TrackId | null>(null);
  const [goal, setGoal] = useState<GoalRecord | null>(null);
  const [acceptedPlan, setAcceptedPlan] = useState(false);
  const [draft, setDraft] = useState<GoalRecord | null>(null);
  const [minutesPerStudyDay, setMinutesPerStudyDay] = useState<number | null>(null);
  // Saved values the edit form starts from; Cancel restores them (goal edit path, 11.12.2026).
  const [savedMinutesPerStudyDay, setSavedMinutesPerStudyDay] = useState<number | null>(null);
  const [planSlots, setPlanSlots] = useState<LearningPlan["slots"]>([]);
  const [openDatePickerOnEdit, setOpenDatePickerOnEdit] = useState(false);
  const [suggestedDate, setSuggestedDate] = useState("");
  const [formRevision, setFormRevision] = useState(0);
  const [dateInput, setDateInput] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [readRevision, setReadRevision] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<GoalFormFieldErrors>({});
  const [errorFocus, setErrorFocus] = useState<Readonly<{ field: GoalFormField | "save"; key: string }> | null>(null);
  const errorAttempt = useRef(0);
  const minutesFieldRef = useRef<View>(null);
  const daysFieldRef = useRef<View>(null);
  const saveErrorRef = useRef<View>(null);
  // A failed action reports below the form, where the sticky footer can hide it: bring the message into view.
  useEffect(() => {
    if (!saveError) return;
    errorAttempt.current += 1;
    setErrorFocus({ field: "save", key: `${errorAttempt.current}:save` });
  }, [saveError]);
  const [reminderErrorKind, setReminderErrorKind] = useState<LearningPlanReminderFailure | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creatingPlan, setCreatingPlan] = useState(false);
  // UI-18: the "⋯" menu and the delete confirmation share one sheet, so no second modal opens over a closing one.
  const [goalSheet, setGoalSheet] = useState<"menu" | "confirm_delete" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const loadedPersistedState = useRef<Readonly<{ trackId: TrackId; state: string }> | null>(null);
  const returnTo: GoalCadenceReturnTo = route.params?.returnTo ?? "progress";
  // A pace warning ("Adjust schedule") opens the saved goal straight in its form; Back then returns where it came from.
  const openedForEdit = route.params?.edit === true;
  const context = t(returnTo === "settings" ? "Settings" : returnTo === "home" ? "Today" : "Progress");

  // Editing a saved goal happens in place: Back and Cancel return to its summary, not out of the goal screen.
  const editingSavedGoal = draft !== null && goal !== null;
  const cancelEdit = useCallback(() => {
    setDraft(null);
    setDateInput(goal?.targetDate ?? "");
    setMinutesPerStudyDay(savedMinutesPerStudyDay);
    setOpenDatePickerOnEdit(false);
    setSaveError(null);
    setFieldErrors({});
    setErrorFocus(null);
  }, [goal, savedMinutesPerStudyDay]);

  const leaveScreen = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate(ROUTES.HOME, { initialTab: returnTo });
  }, [navigation, returnTo]);

  const handleBack = useCallback(() => {
    if (editingSavedGoal && !openedForEdit) {
      cancelEdit();
      return;
    }
    leaveScreen();
  }, [cancelEdit, editingSavedGoal, leaveScreen, openedForEdit]);

  // The Android back button and the iOS edge swipe follow the header: while a saved goal is being edited they cancel the edit.
  const cancelEditRef = useRef(cancelEdit);
  cancelEditRef.current = cancelEdit;
  const editingSavedGoalRef = useRef(editingSavedGoal && !openedForEdit);
  editingSavedGoalRef.current = editingSavedGoal && !openedForEdit;
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !editingSavedGoal || openedForEdit });
  }, [editingSavedGoal, navigation, openedForEdit]);
  useEffect(() => navigation.addListener("beforeRemove", (event) => {
    if (!editingSavedGoalRef.current) return;
    const type = event.data.action.type;
    if (type !== "GO_BACK" && type !== "POP") return;
    event.preventDefault();
    cancelEditRef.current();
  }), [navigation]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setReadFailed(false);
    void (async () => {
      let assertCurrentProfile: (() => void) | undefined;
      try {
        assertCurrentProfile = captureProfileReadFence();
        const requestedTrackId = route.params?.trackId;
        const savedTrackId = requestedTrackId ?? await loadActiveTrackId();
        if (!active) return;
        assertCurrentProfile();
        if (!savedTrackId || !isRegisteredTrackId(savedTrackId)) {
          if (active) {
            setTrackId(null);
            setGoal(null);
            setAcceptedPlan(false);
            setDraft(null);
            setLoadError("Choose a track before setting a goal.");
            setLoading(false);
          }
          return;
        }
        const [savedGoal, savedPlan] = await Promise.all([loadGoal(savedTrackId), loadLearningPlan(savedTrackId)]);
        assertCurrentProfile();
        if (active) {
          loadedPersistedState.current = { trackId: savedTrackId, state: goalScreenPersistedState(savedGoal, savedPlan) };
          setTrackId(savedTrackId);
          setGoal(savedGoal);
          setAcceptedPlan(savedPlan?.plan.status === "accepted");
          // Only the first load honours `edit`: after an accepted plan the reload shows the updated summary.
          const startInForm = savedGoal !== null && route.params?.edit === true && readRevision === 0 && savedGoal.status === "active";
          setDraft(savedGoal ? startInForm ? { ...savedGoal, preferredDays: [...savedGoal.preferredDays] } : null : createDefaultGoal(requireGoalPolicy(savedTrackId)));
          setDateInput(savedGoal?.targetDate ?? "");
          const loadedMinutes = savedPlan?.plan.schemaVersion === 2 ? savedPlan.plan.minutesPerStudyDay : null;
          setMinutesPerStudyDay(loadedMinutes);
          setSavedMinutesPerStudyDay(loadedMinutes);
          setPlanSlots(savedPlan?.plan.status === "accepted" ? savedPlan.plan.slots : []);
          setOpenDatePickerOnEdit(false);
          setLoading(false);
        }
      } catch (error) {
        try { assertCurrentProfile?.(); } catch { return; }
        if (active) {
          setLoadError(describeOperationalFailure(error, "Goal data is unavailable."));
          setReadFailed(true);
          setLoading(false);
        }
      }
    })();
    return () => { active = false; };
  }, [route.params?.trackId, readRevision]);

  // Returning from the proposal route after an acceptance must not keep showing
  // the pre-acceptance draft. Re-read on refocus; reload only when the persisted
  // goal or plan changed, so an unchanged draft survives a plain Back.
  // The callback is stable, so it runs only on focus, never on state changes.
  useFocusEffect(useCallback(() => {
    const loaded = loadedPersistedState.current;
    if (loaded === null) return undefined;
    const focusedTrackId = loaded.trackId;
    let active = true;
    void (async () => {
      try {
        const assertCurrentProfile = captureProfileReadFence();
        const [savedGoal, savedPlan] = await Promise.all([loadGoal(focusedTrackId), loadLearningPlan(focusedTrackId)]);
        assertCurrentProfile();
        if (active && loadedPersistedState.current === loaded && goalScreenPersistedState(savedGoal, savedPlan) !== loaded.state) setReadRevision((revision) => revision + 1);
      } catch {
        // The explicit load path owns read-failure presentation.
      }
    })();
    return () => { active = false; };
  }, []));

  // A reload after the persisted goal or plan changed (for example a plan
  // accepted on the proposal route) must not keep the reminder status read
  // before that change.
  useEffect(() => {
    if (readRevision > 0) void notificationSettings.refresh();
  }, [readRevision]);

  const track = useMemo(() => trackId ? getTrackDisplay(trackId) : null, [trackId]);
  const editing = draft !== null;
  const reminderRow = getGoalReminderRowPresentation({
    ...notificationSettings,
    acceptedPlan,
    goal: notificationSettings.goals.find((entry) => entry.trackId === trackId) ?? null,
    goalPaused: goal?.status === "paused",
    manyGoals: notificationSettings.goals.length > 1,
  });
  const current = draft ?? goal;
  const goalPolicy = track ? getGoalPolicy(track.id) : null;
  const templates = goalPolicy?.validGoalTemplateIds ?? [];

  function startEdit(openDatePicker = false): void {
    if (!current) return;
    setDraft({ ...current, preferredDays: [...current.preferredDays] });
    setOpenDatePickerOnEdit(openDatePicker);
    setSaveError(null);
    setFieldErrors({});
  }

  // UI-76: a suggestion on the plan review leads to its field: the open date sheet, or the minutes or days in view.
  const requestedField = route.params?.field;
  useEffect(() => {
    if (requestedField === undefined || loading) return;
    setSuggestedDate(route.params?.suggestedDate ?? "");
    navigation.setParams({ field: undefined, suggestedDate: undefined });
    if (draft === null) {
      if (goal?.status !== "active") return;
      startEdit(requestedField === "date");
    } else if (requestedField === "date") {
      setOpenDatePickerOnEdit(true);
      setFormRevision((revision) => revision + 1);
    }
    if (requestedField === "date") return;
    errorAttempt.current += 1;
    setErrorFocus({ field: requestedField, key: `${errorAttempt.current}:${requestedField}` });
  }, [loading, requestedField]);

  async function toggleReminders(next: boolean): Promise<void> {
    setSaveError(null);
    setReminderErrorKind(null);
    if (next) await notificationSettings.enableReminders();
    else await notificationSettings.disableReminders();
  }

  function updateDraft(update: (currentDraft: GoalRecord) => GoalRecord): void {
    setDraft((currentDraft) => currentDraft ? update(currentDraft) : currentDraft);
    setSaveError(null);
    setReminderErrorKind(null);
  }

  function applyReminderResult(result: LearningPlanReminderResult): boolean {
    if (!reminderNeedsAttention(result)) {
      setReminderErrorKind(null);
      return false;
    }
    setReminderErrorKind(result.kind);
    const key = result.kind === "concurrent_change" ? "concurrentChangeDetail" : "schedulerFailureDetail";
    setSaveError(tNotifications(key));
    return true;
  }

  // UI-07: field errors sit under their fields; the form scrolls to the first one on every failed submit.
  function showFieldErrors(errors: GoalFormFieldErrors): void {
    setFieldErrors(errors);
    setSaveError(null);
    const field = firstInvalidGoalFormField(errors);
    errorAttempt.current += 1;
    setErrorFocus(field ? { field, key: `${errorAttempt.current}:${field}` } : null);
  }

  function selectMinutes(value: number | null): void {
    setMinutesPerStudyDay(value);
    setFieldErrors((errors) => clearGoalFormFieldError(errors, "minutes"));
  }

  function toggleDay(day: GoalDay): void {
    setFieldErrors((errors) => clearGoalFormFieldError(errors, "days"));
    updateDraft((currentDraft) => {
      const preferredDays = togglePreferredDay(currentDraft.preferredDays, day);
      return { ...currentDraft, preferredDays, weeklySessionTarget: preferredDays.length };
    });
  }

  async function save(): Promise<void> {
    if (!current || !track) return;
    const policy = getGoalPolicy(track.id);
    if (!policy) {
      setSaveError("Goal settings are unavailable for this track.");
      return;
    }
    const nextGoal = normalizeGoalRecord(normalizeGoalForExplicitSave({
      ...current,
      targetDate: dateInput.length > 0 ? dateInput : undefined,
    }), policy);
    const errors = validateGoalForm({ minutesPerStudyDay, preferredDays: nextGoal.preferredDays });
    if (firstInvalidGoalFormField(errors) !== null || minutesPerStudyDay === null) {
      showFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setSaveError(null);
    setReminderErrorKind(null);
    try {
      await createAndOpenPlan(track.id, nextGoal, minutesPerStudyDay);
    } catch (error) {
      if (lifetime.isCurrent()) setSaveError(describeOperationalFailure(error, "The goal could not be saved."));
    } finally {
      if (lifetime.isCurrent()) setSaving(false);
    }
  }

  async function createAndOpenPlan(selectedTrackId: TrackId, proposedGoal?: GoalRecord, proposedMinutesPerStudyDay?: number | null): Promise<void> {
    const availableMinutes = proposedMinutesPerStudyDay ?? minutesPerStudyDay;
    const goalToPropose = proposedGoal ?? goal;
    if (!goalToPropose) {
      setSaveError(t("Set an active goal before creating a plan."));
      return;
    }
    if (availableMinutes === null || availableMinutes === undefined) {
      setDraft({ ...goalToPropose, preferredDays: [...goalToPropose.preferredDays] });
      showFieldErrors({ minutes: GOAL_FORM_FIELD_MESSAGES.minutes });
      return;
    }
    setCreatingPlan(true);
    setSaveError(null);
    try {
      const result = await learningPlanProposalCoordinator.create(selectedTrackId, { goal: goalToPropose, minutesPerStudyDay: availableMinutes });
      if (isCreatedProposal(result)) {
        if (!lifetime.isCurrent()) {
          learningPlanProposalCoordinator.remove(result.proposal.proposalId);
          return;
        }
        navigation.navigate(ROUTES.LEARNING_PLAN_PROPOSAL, { proposalId: result.proposal.proposalId, trackId: selectedTrackId });
        return;
      }
      if (!lifetime.isCurrent()) return;
      if (result.kind === "budget_required") {
        setDraft((currentDraft) => currentDraft ?? { ...goalToPropose, preferredDays: [...goalToPropose.preferredDays] });
        showFieldErrors({ minutes: GOAL_FORM_FIELD_MESSAGES.minutes });
        return;
      }
      setSaveError(result.kind === "active_session_unavailable"
        ? tLearningPlan(failureDescription(result.kind, result.reason))
        : proposalCreationError(result.kind));
    } catch (error) {
      if (lifetime.isCurrent()) setSaveError(describeOperationalFailure(error, "The learning plan could not be opened."));
    } finally {
      if (lifetime.isCurrent()) setCreatingPlan(false);
    }
  }

  /** O14 W1: an accepted plan opens its own schedule editor; an out-of-date plan is reviewed again as a new proposal. */
  async function openExistingPlan(selectedTrackId: TrackId): Promise<void> {
    setCreatingPlan(true);
    setSaveError(null);
    try {
      const result = await learningPlanEditorCoordinator.startExistingEdit(selectedTrackId);
      if (result.kind === "ready") {
        if (!lifetime.isCurrent()) {
          learningPlanEditorCoordinator.discard(result.session.editorId);
          return;
        }
        navigation.navigate(ROUTES.LEARNING_PLAN_EDITOR, { editorId: result.session.editorId, trackId: selectedTrackId });
        return;
      }
      if (!lifetime.isCurrent()) return;
      if (result.kind === "stale") {
        await createAndOpenPlan(selectedTrackId);
        return;
      }
      setSaveError(tLearningPlan("The saved learning plan could not be opened. Try again."));
    } catch {
      if (lifetime.isCurrent()) setSaveError(tLearningPlan("The saved learning plan could not be opened. Try again."));
    } finally {
      if (lifetime.isCurrent()) setCreatingPlan(false);
    }
  }

  async function togglePause(): Promise<void> {
    if (!goal) return;
    setSaving(true);
    setSaveError(null);
    setReminderErrorKind(null);
    try {
      const pair = await persistGoalPlanStatus(goal.trackId);
      setGoal(pair.goal.record);
      try {
        const reminderResult = await reconcileDeviceReminder();
        applyReminderResult(reminderResult);
        await notificationSettings.refresh();
      } catch {
        setReminderErrorKind("scheduler_failure");
        setSaveError(tNotifications("schedulerFailureDetail"));
        await notificationSettings.refresh();
      }
    } catch (error) {
      setSaveError(describeOperationalFailure(error, "The goal status could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (!trackId) return;
    setDeleting(true);
    setSaveError(null);
    setReminderErrorKind(null);
    try {
      await deleteGoalOnDevice(trackId);
      if (!lifetime.isCurrent()) return;
      setGoalSheet(null);
      leaveScreen();
    } catch {
      if (!lifetime.isCurrent()) return;
      setGoalSheet(null);
      setSaveError("The goal could not be deleted. Try again.");
    } finally {
      if (lifetime.isCurrent()) setDeleting(false);
    }
  }

  // While a saved goal is edited, Back returns to its summary, so the header names the summary, not the tab behind the screen.
  const backDestinationLabel = editingSavedGoal && !openedForEdit ? t("Learning rhythm") : navigation.canGoBack() ? undefined : context;
  if (loading) return <GoalLoadingSkeleton destinationLabel={backDestinationLabel} onBack={handleBack} />;
  if (loadError || !track || !current) {
    return (
      <Screen
        edges={["top", "bottom"]}
        backAction={{ destinationLabel: backDestinationLabel, onPress: handleBack }}
        scroll={false}
      >
        <ErrorState
          actionLabel={readFailed ? t("Try again") : undefined}
          onActionPress={readFailed ? () => setReadRevision((revision) => revision + 1) : undefined}
          description={t(loadError ?? "Goal data is unavailable.")}
          title={t("Goal unavailable")}
        />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardAvoiding}>
      {/* The key gives the summary and the form their own scroll position, so the form opens at its top (UI-73). */}
      <Screen
        key={editing ? "form" : "summary"}
        ambient
        ambientVariant="goal"
        backAction={{ destinationLabel: backDestinationLabel, onPress: handleBack }}
        edges={["top", "bottom"]}
        footer={editing ? (
          <Button
            disabled={saving}
            loading={saving}
            onPress={() => { void save(); }}
            style={styles.footerButton}
            testID={runtimeSelectors.goal.save()}
          >
            {tLearningPlan("Review your learning plan")}
          </Button>
        ) : (
          // UI-16: the summary's only button sits in the sticky footer (D10), and only while there is no accepted plan.
          // Goal edit path (11.12.2026): with an accepted plan the schedule is its own "Practice time" row, so "Edit" under the summary is the one edit action.
          acceptedPlan ? undefined : (
            <Button disabled={goal?.status === "paused"} loading={creatingPlan} onPress={() => { void createAndOpenPlan(track.id); }} style={styles.footerButton} testID={runtimeSelectors.learningPlan.create()}>{t("Create plan")}</Button>
          )
        )}
        footerVariant="sticky"
        headerAccessory={editing ? undefined : (
          <IconButton
            accessibilityLabel={t("Goal options")}
            icon="dots-horizontal"
            onPress={() => setGoalSheet("menu")}
            testID={runtimeSelectors.goalSummary.menu()}
          />
        )}
        scrollFocus={errorFocus ? { key: errorFocus.key, target: errorFocus.field === "save" ? saveErrorRef : errorFocus.field === "minutes" ? minutesFieldRef : daysFieldRef } : undefined}
        style={styles.screenContent}
      >
        {/* UI-15, UI-75: a short title and the track name once, as its subtitle, both in the summary and in the form. */}
        <View style={styles.header}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t(editingSavedGoal ? "Edit goal" : "Learning rhythm")}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.summaryTrack}>{t(track.shortTitle)}</Text>
        </View>

        {editing ? (
          <CreateGoalForm
            key={formRevision}
            daysFieldRef={daysFieldRef}
            dateInput={dateInput}
            fieldErrors={fieldErrors}
            goalTypeLast={editingSavedGoal}
            locale={locale}
            minutesFieldRef={minutesFieldRef}
            onChangeDate={setDateInput}
            openDatePickerOnMount={openDatePickerOnEdit}
            suggestedDate={suggestedDate}
            onSelectGoalType={(goalType) => updateDraft((currentDraft) => ({ ...currentDraft, goalType }))}
            onSelectMinutes={selectMinutes}
            onToggleDay={toggleDay}
            palette={palette}
            selectedDays={current.preferredDays}
            selectedGoalType={current.goalType}
            selectedMinutes={minutesPerStudyDay}
            templates={templates}
            t={t}
          />
        ) : (
          <ActiveGoalSummary
            canPause={acceptedPlan || current.status === "paused"}
            goal={current}
            minutesPerStudyDay={savedMinutesPerStudyDay}
            planSlots={acceptedPlan ? planSlots : null}
            reminderRow={reminderRow}
            locale={locale}
            onEdit={() => startEdit()}
            onEditTargetDate={() => startEdit(true)}
            onOpenPracticeTime={goal?.status === "paused" || creatingPlan ? undefined : () => { void openExistingPlan(track.id); }}
            onOpenReminders={() => navigation.navigate(ROUTES.NOTIFICATION_SETTINGS, { source: "settings" })}
            onToggleReminders={(next) => { void toggleReminders(next); }}
            onTogglePause={() => { void togglePause(); }}
            palette={palette}
            pausing={saving}
            t={t}
          />
        )}
        {saveError ? <View collapsable={false} ref={saveErrorRef}><Text accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.error} testID={reminderErrorKind ? runtimeSelectors.notifications.error(reminderErrorKind) : undefined}>{t(saveError)}</Text></View> : null}
        <GoalOptionsSheet
          deleting={deleting}
          onClose={() => { if (!deleting) setGoalSheet(null); }}
          onConfirmDelete={() => { void confirmDelete(); }}
          onRequestDelete={() => setGoalSheet("confirm_delete")}
          sheet={editing ? null : goalSheet}
          t={t}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function CreateGoalForm({ dateInput, daysFieldRef, fieldErrors, goalTypeLast, locale, minutesFieldRef, onChangeDate, onSelectGoalType, onSelectMinutes, onToggleDay, openDatePickerOnMount = false, suggestedDate = "", palette, selectedDays, selectedGoalType, selectedMinutes, templates, t }: Readonly<{
  dateInput: string;
  daysFieldRef: RefObject<View | null>;
  fieldErrors: GoalFormFieldErrors;
  /** A saved goal rarely changes its type, so the form starts with what does: date, minutes, days (UI-75). */
  goalTypeLast: boolean;
  locale: AppLocale;
  minutesFieldRef: RefObject<View | null>;
  onChangeDate: (value: string) => void;
  onSelectGoalType: (value: GoalTemplateId) => void;
  onSelectMinutes: (value: number | null) => void;
  onToggleDay: (value: GoalDay) => void;
  /** Opened from the summary's date row: the form starts with the date sheet open. */
  openDatePickerOnMount?: boolean;
  suggestedDate?: string;
  palette: AppColors;
  selectedDays: readonly GoalDay[];
  selectedGoalType: GoalTemplateId;
  selectedMinutes: number | null;
  templates: readonly GoalTemplateId[];
  t: (value: string, options?: Record<string, unknown>) => string;
}>) {
  const styles = useThemedStyles(createStyles);
  const [datePickerVisible, setDatePickerVisible] = useState(openDatePickerOnMount && selectedGoalType !== "learn_at_own_pace");
  const [pendingDate, setPendingDate] = useState(() => targetDatePickerValue(openDatePickerOnMount && suggestedDate ? suggestedDate : dateInput, new Date()));

  function openDatePicker(): void {
    setPendingDate(targetDatePickerValue(dateInput, new Date()));
    setDatePickerVisible(true);
  }

  function applyTargetDate(): void {
    onChangeDate(targetDateToLocalIso(pendingDate));
    setDatePickerVisible(false);
  }

  function cancelTargetDate(): void {
    setDatePickerVisible(false);
  }

  function clearTargetDate(): void {
    onChangeDate("");
    setDatePickerVisible(false);
  }

  const goalTypeSection = (
    <View style={styles.formSection}>
      <Text maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t("Goal")}</Text>
      <View style={styles.choiceGroup}>
        {templates.map((goalType) => {
          const copy = GOAL_COPY[goalType];
          return (
            <ChoiceRow
              accessibilityLabel={t(copy.title)}
              key={goalType}
              onPress={() => onSelectGoalType(goalType)}
              selected={selectedGoalType === goalType}
              testID={runtimeSelectors.goal.goalType(goalType)}
              title={t(copy.title)}
              detail={t(copy.detail)}
            />
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={styles.form} testID={runtimeSelectors.goal.root()}>
      {goalTypeLast ? null : goalTypeSection}

      {selectedGoalType === "learn_at_own_pace" ? (
        // Goal edit path (11.12.2026): the target date is not hidden without a way back; the self-paced goal says how to get one.
        <View style={styles.formSection}>
          <Text maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t("Target date")}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.sectionSubtitle} testID="goal-target-date-self-paced">{t("Self-paced has no target date. Choose another goal to set one.")}</Text>
        </View>
      ) : (
        <View style={styles.formSection}>
          <Text maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t("Target date")}</Text>
          <Pressable
            accessibilityLabel={dateInput ? `${t("Target date")}: ${formatGoalDate(dateInput, locale)}` : t("Add target date")}
            accessibilityRole="button"
            onPress={openDatePicker}
            style={({ pressed }) => [styles.dateField, pressed ? styles.menuRowPressed : null]}
            testID="goal-target-date-open"
          >
            <Text maxFontSizeMultiplier={2} style={styles.targetDateValue} testID={runtimeSelectors.goal.dateInput()}>{dateInput ? formatGoalDate(dateInput, locale) : t("Add target date")}</Text>
            <Icon color={palette.textSecondary} name="chevron-right" size={18} />
          </Pressable>
          <SettingsBottomSheet
            closeLabel={t("Cancel")}
            onClose={cancelTargetDate}
            title={t("Target date")}
            visible={datePickerVisible}
          >
            <GoalTargetDateCalendar
              locale={locale}
              onChange={setPendingDate}
              value={pendingDate}
            />
            <Button onPress={applyTargetDate} testID="goal-target-date-set">{t("Set date")}</Button>
            {dateInput ? <Button onPress={clearTargetDate} testID="goal-target-date-clear" variant="ghost">{t("Clear date")}</Button> : null}
          </SettingsBottomSheet>
        </View>
      )}

      <View collapsable={false} ref={minutesFieldRef} style={styles.formSection} testID="goal-track-availability">
        <Text maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t("Minutes per study day")}</Text>
        <View style={styles.minutesChoices}>
          {MINUTE_PRESETS.map((minutes) => {
            const selected = selectedMinutes === minutes;
            return <Pressable accessibilityRole="button" accessibilityState={{ selected }} key={minutes} onPress={() => onSelectMinutes(minutes)} style={[styles.minuteChoice, selected ? styles.minuteChoiceSelected : null]}><Text maxFontSizeMultiplier={2} style={[styles.minuteChoiceText, selected ? styles.minuteChoiceTextSelected : null]}>{t("{{count}} min", { count: minutes })}</Text></Pressable>;
          })}
        </View>
        <View style={[styles.minutesField, fieldErrors.minutes ? styles.fieldInvalid : null]}>
          <TextInput
            accessibilityHint={fieldErrors.minutes}
            accessibilityLabel={t("Custom minutes per study day for this track")}
            keyboardType="number-pad"
            maxLength={4}
            onChangeText={(value) => onSelectMinutes(parseCustomMinutes(value))}
            placeholder={t("Other (1–1440)")}
            placeholderTextColor={palette.textSecondary}
            style={styles.minutesInput}
            value={selectedMinutes !== null && !MINUTE_PRESETS.includes(selectedMinutes) ? String(selectedMinutes) : ""}
          />
          <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={2} style={styles.minutesUnit}>{t("min / day")}</Text>
        </View>
        <FieldError label={t("Minutes per study day")} message={fieldErrors.minutes ? t(fieldErrors.minutes) : undefined} testID={runtimeSelectors.goal.fieldError("minutes")} />
      </View>

      <View collapsable={false} ref={daysFieldRef} style={styles.formSection}>
        <Text maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t("Preferred days")}</Text>
        <WeekdayPicker invalid={Boolean(fieldErrors.days)} onToggleDay={onToggleDay} selectedDays={selectedDays} testIDForDay={runtimeSelectors.goal.day} />
        <FieldError label={t("Preferred days")} message={fieldErrors.days ? t(fieldErrors.days) : undefined} testID={runtimeSelectors.goal.fieldError("days")} />
      </View>

      {goalTypeLast ? goalTypeSection : null}
    </View>
  );
}

function ActiveGoalSummary({ canPause, goal, locale, minutesPerStudyDay, onEdit, onEditTargetDate, onOpenPracticeTime, onOpenReminders, onTogglePause, onToggleReminders, palette, pausing, planSlots, reminderRow, t }: Readonly<{
  /** Pause and resume need an accepted plan pair (`transitionGoalPlanStatus`). */
  canPause: boolean;
  goal: GoalRecord;
  locale: AppLocale;
  minutesPerStudyDay: number | null;
  onEdit: () => void;
  onEditTargetDate: () => void;
  /** Opens the accepted plan's schedule editor; undefined while that is not possible (paused goal, busy). */
  onOpenPracticeTime?: () => void;
  onOpenReminders: () => void;
  onTogglePause: () => void;
  onToggleReminders: (next: boolean) => void;
  palette: AppColors;
  pausing: boolean;
  /** Slots of the accepted plan, or null without one. */
  planSlots: LearningPlan["slots"] | null;
  reminderRow: GoalReminderRowPresentation;
  t: (value: string, options?: Record<string, unknown>) => string;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t: tNotifications } = useTranslation("notifications");
  const copy = GOAL_COPY[goal.goalType];
  const target = projectGoalTargetDate(goal);
  const targetLabel = target.meaning === "event" ? t("Event date") : target.meaning === "deadline" ? t("Target date") : target.meaning === "checkpoint" ? t("Checkpoint") : t("Target date");
  const targetValue = target.availability === "ignored_legacy" || target.availability === "not_applicable" ? t("Not applicable for this goal") : target.targetDate ? formatGoalDate(target.targetDate, locale) : t("No target date");
  const practiceTime = planSlots ? sharedPracticeTime(planSlots) : null;
  return (
    <View style={styles.form} testID={runtimeSelectors.goal.root()}>
      <View style={styles.summaryCard}>
        <SummaryRow label={t("Goal")} value={t(copy.title)} />
        <View style={styles.summaryDivider} />
        {/* Goal edit path (11.12.2026): the target is changed from its own row, which opens the form with the date sheet. */}
        <SummaryLinkRow label={targetLabel} onPress={onEditTargetDate} palette={palette} testID={runtimeSelectors.goalSummary.targetDate()} value={targetValue} />
        <View style={styles.summaryDivider} />
        <SummaryRow label={t("Time per day")} value={minutesPerStudyDay === null ? t("Not set") : t("{{count}} min", { count: minutesPerStudyDay })} />
        <View style={styles.summaryDivider} />
        <View style={styles.summaryRow}>
          <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>{t("Preferred days")}</Text>
          {goal.preferredDays.length ? (
            <WeekdayChips days={goal.preferredDays} />
          ) : <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>{t("Choose at least one practice day.")}</Text>}
        </View>
        {planSlots ? (
          <>
            <View style={styles.summaryDivider} />
            <SummaryLinkRow disabled={!onOpenPracticeTime} label={t("Practice time")} onPress={onOpenPracticeTime ?? noop} palette={palette} testID={runtimeSelectors.goalSummary.practiceTime()} value={practiceTime ?? t("Varies by day")} />
          </>
        ) : null}
        {/* Goal edit path (11.12.2026): reminders are switched here with the same operations as Settings → Reminders. */}
        <View style={styles.summaryDivider} />
        <View style={styles.summaryRow}>
          <View style={styles.summarySwitchRow}>
            <Text maxFontSizeMultiplier={2} style={[styles.summaryValue, styles.summarySwitchLabel]}>{t("Reminders")}</Text>
            <Switch
              accessibilityHint={reminderRow.captionKey ? tNotifications(reminderRow.captionKey) : undefined}
              accessibilityLabel={t("Reminders")}
              disabled={!reminderRow.enabled}
              onValueChange={onToggleReminders}
              testID={runtimeSelectors.goalSummary.reminders()}
              trackColor={{ false: palette.border, true: palette.primary }}
              value={reminderRow.value}
            />
          </View>
          {reminderRow.captionKey ? <Text maxFontSizeMultiplier={2} style={styles.summaryCaption} testID={runtimeSelectors.goalSummary.remindersCaption()}>{tNotifications(reminderRow.captionKey)}</Text> : null}
          {reminderRow.showSettingsLink ? (
            <Pressable accessibilityRole="button" onPress={onOpenReminders} style={({ pressed }) => [styles.summaryInlineLink, pressed ? styles.menuRowPressed : null]} testID={runtimeSelectors.goalSummary.reminderSettings()}>
              <Text maxFontSizeMultiplier={2} style={styles.inlineLinkLabel}>{t("Reminder settings")}</Text>
            </Pressable>
          ) : null}
        </View>
        {canPause ? (
          <>
            <View style={styles.summaryDivider} />
            {/* UI-16: pausing is reversible, so it is a switch without a confirmation. */}
            <View style={styles.summarySwitchRow}>
              <Text maxFontSizeMultiplier={2} style={[styles.summaryValue, styles.summarySwitchLabel]}>{t("Goal active")}</Text>
              <Switch
                accessibilityLabel={t("Goal active")}
                disabled={pausing}
                onValueChange={onTogglePause}
                testID={runtimeSelectors.goalSummary.activeSwitch()}
                trackColor={{ false: palette.border, true: palette.primary }}
                value={goal.status === "active"}
              />
            </View>
          </>
        ) : null}
      </View>
      {/* UI-73: a visible button next to the values it changes; the header keeps only "⋯". */}
      <Button onPress={onEdit} testID={runtimeSelectors.goalSummary.edit()} variant="secondary">{t("Edit")}</Button>
    </View>
  );
}

function noop(): void {}

/** One time when every practice day uses it, otherwise null ("Varies by day"). */
function sharedPracticeTime(slots: LearningPlan["slots"]): string | null {
  const first = slots[0];
  if (!first) return null;
  return slots.every((slot) => slot.localTime === first.localTime) ? first.localTime : null;
}

/**
 * UI-18: rare and destructive goal actions live only behind "⋯". Deleting asks once, says what goes
 * (plan, reminders) and what stays (progress, history); "Keep goal" is the main action and only the
 * delete action uses `danger` (D10), without a red fill.
 */
function GoalOptionsSheet({ deleting, onClose, onConfirmDelete, onRequestDelete, sheet, t }: Readonly<{
  deleting: boolean;
  onClose: () => void;
  onConfirmDelete: () => void;
  onRequestDelete: () => void;
  sheet: "menu" | "confirm_delete" | null;
  t: (value: string) => string;
}>) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  return (
    <SettingsBottomSheet closeLabel={t("Cancel")} onClose={onClose} title={t(sheet === "confirm_delete" ? "Delete this goal?" : "Goal options")} visible={sheet !== null}>
      {sheet === "confirm_delete" ? (
        <View style={styles.sheetActions}>
          <Text maxFontSizeMultiplier={2} style={styles.sheetMessage}>{t("Your plan and scheduled reminders will be removed. Your progress and history stay.")}</Text>
          <Button disabled={deleting} onPress={onClose} testID={runtimeSelectors.goalSummary.keep()}>{t("Keep goal")}</Button>
          <Button disabled={deleting} labelStyle={styles.dangerLabel} loading={deleting} onPress={onConfirmDelete} testID={runtimeSelectors.goalSummary.confirmDelete()} variant="secondary">{t("Delete goal")}</Button>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={onRequestDelete} style={({ pressed }) => [styles.menuRow, pressed ? styles.menuRowPressed : null]} testID={runtimeSelectors.goalSummary.delete()}>
          <Icon color={palette.danger} name="trash" size={20} />
          <Text maxFontSizeMultiplier={2} style={[styles.menuRowLabel, styles.dangerLabel]}>{t("Delete goal")}</Text>
        </Pressable>
      )}
    </SettingsBottomSheet>
  );
}

function isCreatedProposal(result: LearningPlanProposalResult): result is Extract<LearningPlanProposalResult, { proposal: unknown }> {
  return "proposal" in result;
}

function proposalCreationError(kind: LearningPlanProposalResult["kind"]): string {
  if (kind === "no_goal") return "Set an active goal before creating a plan.";
  if (kind === "goal_paused") return "Resume the goal before creating a plan.";
  if (kind === "budget_required") return "Choose how much time you can spend on this track each study day.";
  if (kind === "package_unavailable") return "This learning package is not available for planning.";
  return "The learning plan could not be prepared. Try again.";
}

/** Message under an invalid field, announced with the field name (UI-07, same pattern as the sign-in fields). */
function FieldError({ label, message, testID }: Readonly<{ label: string; message: string | undefined; testID: string }>) {
  const styles = useThemedStyles(createStyles);
  if (!message) return null;
  return <Text accessibilityLabel={`${label}. ${message}`} accessibilityLiveRegion="polite" accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.fieldError} testID={testID}>{message}</Text>;
}

function SummaryRow({ label, value }: Readonly<{ label: string; value: string }>) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.summaryRow}><Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>{label}</Text><Text maxFontSizeMultiplier={2} style={styles.summaryValue}>{value}</Text></View>;
}

/** A summary row that opens the place where its value is changed (chevron, 44 pt target). */
function SummaryLinkRow({ disabled = false, label, onPress, palette, testID, value }: Readonly<{ disabled?: boolean; label: string; onPress: () => void; palette: AppColors; testID: string; value: string }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityLabel={`${label}: ${value}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.summaryLinkRow, pressed ? styles.menuRowPressed : null, disabled ? styles.summaryLinkRowDisabled : null]}
      testID={testID}
    >
      <View style={styles.summaryLinkCopy}>
        <Text maxFontSizeMultiplier={2} style={styles.summaryLabel}>{label}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.summaryValue}>{value}</Text>
      </View>
      <Icon color={palette.textSecondary} name="chevron-right" size={18} />
    </Pressable>
  );
}

function formatGoalDate(value: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" }).format(new Date(`${value}T00:00:00Z`));
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  keyboardAvoiding: { flex: 1 },
  loadingAction: { backgroundColor: palette.progress.loadingTrack, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, width: "100%" },
  loadingField: { backgroundColor: palette.surfaceInput, borderRadius: radius.lg, width: "100%" },
  loadingLine: { backgroundColor: palette.progress.loadingTrack, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1 },
  loadingPanel: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, gap: spacing.md, padding: spacing.lg },
  loadingPanelLarge: { gap: spacing.lg },
  loadingRoot: { gap: spacing.xxl },
  loadingRow: { gap: spacing.xs },
  loadingRowDetail: { width: "64%" },
  loadingRowTitle: { width: "82%" },
  loadingScreen: { gap: spacing.xxl, paddingBottom: spacing.xxl, paddingTop: 28 },
  loadingSectionTitle: { width: "34%" },
  loadingSectionTitleShort: { width: "27%" },
  loadingShapes: { gap: spacing.xl },
  loadingTitle: { width: "66%" },
  loadingTitleBlock: { gap: spacing.sm },
  loadingTrack: { width: "52%" },
  screenContent: { gap: spacing.xxl, paddingBottom: spacing.xxl, paddingTop: 28 },
  header: { gap: spacing.sm },
  title: { color: palette.textPrimary, fontSize: 28, fontWeight: "600", lineHeight: 34 },
  summaryTrack: { ...typography.body, color: palette.textSecondary },
  form: { gap: 28 },
  formSection: { gap: spacing.sm },
  minutesChoices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  minuteChoice: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, justifyContent: "center", minHeight: 44, minWidth: 56, paddingHorizontal: spacing.sm },
  minuteChoiceSelected: { backgroundColor: palette.primary, borderColor: palette.primary },
  minuteChoiceText: { color: palette.textSecondary, fontSize: 13, fontWeight: "600" },
  minuteChoiceTextSelected: { color: palette.onPrimary },
  minutesField: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, flexDirection: "row", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md },
  // No lineHeight on the input: on iOS it pushes single-line text below the vertical centre.
  minutesInput: { color: palette.textPrimary, flex: 1, fontSize: typography.body.fontSize, minHeight: 46, paddingVertical: 0 },
  minutesUnit: { ...typography.small, color: palette.textSecondary },
  sectionTitle: { color: palette.textPrimary, fontSize: 14, fontWeight: "700", lineHeight: 18 },
  sectionSubtitle: { ...typography.small, color: palette.textSecondary, lineHeight: 18 },
  choiceGroup: { gap: spacing.md },
  dateField: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, flexDirection: "row", gap: spacing.md, justifyContent: "space-between", minHeight: 48, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  targetDateValue: { ...typography.body, color: palette.textPrimary, flexShrink: 1 },
  summaryCard: { backgroundColor: palette.surface, borderColor: palette.effects.subtleBorder, borderRadius: 14, borderWidth: 1, gap: 14, padding: spacing.lg },
  summaryRow: { gap: spacing.xs },
  summaryDivider: { backgroundColor: palette.effects.divider, height: StyleSheet.hairlineWidth, width: "100%" },
  summaryLabel: { color: palette.primary, fontSize: 12, fontWeight: "400", lineHeight: 15 },
  summaryValue: { color: palette.textPrimary, fontSize: 14, fontWeight: "500", lineHeight: 18 },
  summarySwitchRow: { alignItems: "center", flexDirection: "row", gap: spacing.md, justifyContent: "space-between", minHeight: 44 },
  summarySwitchLabel: { flexShrink: 1 },
  summaryLinkRow: { alignItems: "center", flexDirection: "row", gap: spacing.md, justifyContent: "space-between", minHeight: 44 },
  summaryLinkRowDisabled: { opacity: 0.5 },
  summaryLinkCopy: { flex: 1, gap: spacing.xs },
  summaryCaption: { ...typography.small, color: palette.textSecondary },
  summaryInlineLink: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44 },
  inlineLinkLabel: { ...typography.bodyStrong, color: palette.primary },
  error: { color: palette.danger, fontSize: 13, lineHeight: 18 },
  sheetActions: { gap: spacing.md },
  sheetMessage: { ...typography.body, color: palette.textSecondary },
  menuRow: { alignItems: "center", flexDirection: "row", gap: spacing.md, minHeight: 48, paddingVertical: spacing.sm },
  menuRowPressed: { opacity: 0.6 },
  menuRowLabel: { ...typography.bodyStrong, flexShrink: 1 },
  dangerLabel: { color: palette.danger },
  fieldInvalid: { borderColor: palette.danger },
  fieldError: { ...typography.small, color: palette.danger },
  footerButton: { width: "100%" },
});
