import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const screen = readFileSync("src/features/home/GoalCadenceScreen.tsx", "utf8");
const calendar = readFileSync("src/features/home/GoalTargetDateCalendar.tsx", "utf8");
const progress = readFileSync("src/features/home/tabs/ProgressTab.tsx", "utf8");
const home = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
const settings = readFileSync("src/features/home/tabs/SettingsTab.tsx", "utf8");
const navigator = readFileSync("src/navigation/RootNavigator.tsx", "utf8");
const navigationTypes = readFileSync("src/navigation/types.ts", "utf8");
const repositoryIndex = readFileSync("src/storage/repositories/index.ts", "utf8");
const enCommon = JSON.parse(readFileSync("src/locales/en/common.json", "utf8")) as Record<string, string>;
const plCommon = JSON.parse(readFileSync("src/locales/pl/common.json", "utf8")) as Record<string, string>;
const targetDateLocaleCopy = ["en", "pl", "de", "fr", "es", "it", "et"].map((locale) =>
  JSON.parse(readFileSync(`src/locales/${locale}/common.json`, "utf8")) as Record<string, string>,
);

test("goal cadence is a reachable root route backed by the canonical repository", () => {
  assert.match(navigator, /name=\{ROUTES\.GOAL_CADENCE\}[\s\S]*?component=\{GoalCadenceScreen\}/);
  assert.match(repositoryIndex, /export \* from "\.\/goalRepository"/);
  assert.match(screen, /loadGoal\(savedTrackId\)/);
  assert.match(screen, /persistGoalPlanStatus\(goal\.trackId\)/);
  assert.doesNotMatch(screen, /persistGoal\(nextGoal\)/);
  assert.match(screen, /style=\{styles\.title\}[^>]*>\{t\("Set learning rhythm for this track"\)\}/);
  assert.match(navigator, /title: t\("Goal"\)/);
  assert.doesNotMatch(screen + navigator, /Goal & cadence|Goal and cadence/);
  assert.match(screen, /normalizeGoalRecord\(normalizeGoalForExplicitSave\(\{/);
  assert.match(screen, /selectedGoalType === "learn_at_own_pace"/);
  assert.match(screen, /This goal type does not use a target date\./);
  assert.match(screen, /projectGoalTargetDate\(goal\)/);
  assert.match(screen, /ignored_legacy/);
  assert.match(screen, /<ChoiceRow|accessibilityRole="radio"/);
  assert.match(screen, /Preferred days/);
  assert.match(screen, /Choose at least one practice day\./);
  assert.match(screen, /weeklySessionTarget: preferredDays\.length/);
  assert.doesNotMatch(screen, /No preferred days/);
  assert.doesNotMatch(screen, /stepper|onSetWeeklyTarget|Weekly cadence|Sessions per week|Decrease sessions per week|Increase sessions per week/);
  assert.match(screen, /<ReminderDraft preferredDays=\{selectedDays\} state=\{reminderState\} t=\{t\} tNotifications=\{tNotifications\} \/>/);
  assert.doesNotMatch(screen, /<ReminderDraft preferredDays=\{goal\.preferredDays\}/);
  assert.match(screen, /testID="goal-reminder-draft"/);
  assert.match(screen, /Accept a learning plan first\./);
  assert.match(screen, /Choose exact reminder times next\./);
  assert.match(screen, /Then you can turn reminders on\./);
  assert.match(screen, /!state\.acceptedPlan \?/);
  assert.doesNotMatch(screen, /onOpenNotifications|goal-summary-reminders/);
  assert.doesNotMatch(screen, /Managed in notification settings|Notification settings/);
  assert.match(screen, /status === "paused"/);
  assert.match(screen, /header: \{ gap: spacing\.sm \}/);
  assert.match(screen, /trackContext[\s\S]*?trackAccent[\s\S]*?trackLabel/);
  assert.match(screen, /title: \{[^}]*fontSize: 28[^}]*fontWeight: "600"[^}]*lineHeight: 34/);
  assert.match(screen, /trackContext: \{[^}]*backgroundColor: palette\.surface[^}]*borderRadius: radius\.lg[^}]*padding: spacing\.lg/);
  assert.match(screen, /trackAccent: \{[^}]*backgroundColor: palette\.primary[^}]*width: 3/);
  assert.match(screen, /trackLabel: \{[^}]*flexShrink: 1[^}]*fontSize: 20[^}]*lineHeight: 28/);
  assert.doesNotMatch(screen, /statusRow|statusBadge|pausedBadge/);
  assert.doesNotMatch(screen, /styles\.trackDot|styles\.description/);
  assert.match(screen, /summaryCard:[\s\S]*?gap: 14[\s\S]*?padding: spacing\.lg/);
  assert.match(screen, /summaryDivider:[\s\S]*?height: StyleSheet\.hairlineWidth/);
  assert.match(screen, /dayBadges:[\s\S]*?gap: 6/);
  assert.match(screen, /dayBadge:[\s\S]*?backgroundColor: colorWithOpacity\(palette\.primary, 0\.12\)/);
  assert.doesNotMatch(screen, /getKeyValueStorage|MMKV/);
});

test("Progress owns the goal entry point for the active track", () => {
  assert.match(progress, /onOpenGoal\?: \(\) => void/);
  assert.match(progress, /testID=\{runtimeSelectors\.progress\.goal\(\)\}/);
  assert.match(progress, /goal \? "Manage goal" : "Set a goal"/);
  assert.match(home, /onOpenGoal=\{\(\) => navigation\.navigate\(ROUTES\.GOAL_CADENCE, \{ returnTo: "progress", trackId: activeTrack\.id \}\)\}/);
});

test("Settings opens the shared goal screen with its return context", () => {
  assert.match(navigationTypes, /GOAL_CADENCE\]: \{ trackId\?: TrackId; returnTo\?: GoalCadenceReturnTo \}/);
  assert.match(settings, /onOpenGoal: \(\) => void/);
  assert.match(settings, /onPress=\{onOpenGoal\}/);
  assert.match(settings, /testID="settings-goal"/);
  assert.match(home, /onOpenGoal=\{\(\) => navigation\.navigate\(ROUTES\.GOAL_CADENCE, \{ returnTo: "settings", trackId: activeTrack\.id \}\)\}/);
  assert.match(navigationTypes, /export type GoalCadenceReturnTo = "home" \| "progress" \| "settings"/);
  assert.match(screen, /const returnTo: GoalCadenceReturnTo = route\.params\?\.returnTo \?\? "progress"/);
  assert.match(screen, /returnTo === "home" \? "Today" : "Progress"/);
  assert.match(screen, /navigation\.canGoBack\(\)/);
  assert.match(screen, /navigation\.navigate\(ROUTES\.HOME, \{ initialTab: returnTo \}\)/);
  assert.match(screen, /<GoalLoadingSkeleton destinationLabel=\{backDestinationLabel\} onBack=\{handleBack\} \/>/);
  assert.match(screen, /backAction=\{\{ destinationLabel: backDestinationLabel, onPress: handleBack \}\}/);
  assert.match(screen, /await createAndOpenPlan\(track\.id, nextGoal, minutesPerStudyDay\)/);
  assert.match(screen, /navigation\.navigate\(ROUTES\.LEARNING_PLAN_PROPOSAL, \{ proposalId: result\.proposal\.proposalId, trackId: selectedTrackId \}\)/);
});

test("UI-16 the goal summary has one button, Edit in the header and pause as a switch", () => {
  const summary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  assert.match(screen, /footer=\{editing \? \([\s\S]*?tLearningPlan\("Review your learning plan"\)[\s\S]*?\) : \([\s\S]*?testID=\{runtimeSelectors\.learningPlan\.create\(\)\}>\{t\("Create plan"\)\}<\/Button>\s*\)\}/);
  assert.match(screen, /onPress=\{\(\) => \{ setDraft\(\{ \.\.\.current, preferredDays: \[\.\.\.current\.preferredDays\] \}\); setSaveError\(null\); \}\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.edit\(\)\}[\s\S]*?\{t\("Edit"\)\}/);
  assert.match(screen, /onTogglePause=\{\(\) => \{ void togglePause\(\); \}\}/);
  assert.match(screen, /canPause=\{acceptedPlan \|\| current\.status === "paused"\}/);
  assert.match(summary, /<Switch[\s\S]*?onValueChange=\{onTogglePause\}[\s\S]*?trackColor=\{\{ false: palette\.border, true: palette\.primary \}\}[\s\S]*?value=\{goal\.status === "active"\}/);
  assert.doesNotMatch(summary, /<Button|centerAction|Edit goal|Pause goal|Resume goal/);
  assert.doesNotMatch(screen, /centerAction/);
});

test("UI-15 the goal summary shows the track once, no Active badge and one Reminders On/Off row", () => {
  const summary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  assert.match(screen, /\) : \(\s*\/\/ UI-15[^\n]*\n\s*<View style=\{styles\.header\}>\s*<Text accessibilityRole="header" maxFontSizeMultiplier=\{2\} style=\{styles\.title\}>\{t\("Learning rhythm"\)\}<\/Text>\s*<Text maxFontSizeMultiplier=\{2\} style=\{styles\.summaryTrack\}>\{t\(track\.shortTitle\)\}<\/Text>/);
  assert.doesNotMatch(summary, /ReminderDraft|Reminder draft|trackContext/);
  assert.match(summary, /reminderState\.acceptedPlan && reminderState\.matchesTrack && !reminderState\.loading \?/);
  assert.match(summary, /onPress=\{onOpenReminders\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.reminders\(\)\}[\s\S]*?t\("Reminders"\)[\s\S]*?t\(reminderState\.status === "synced" \? "On" : "Off"\)/);
  assert.match(screen, /onOpenReminders=\{\(\) => navigation\.navigate\(ROUTES\.NOTIFICATION_SETTINGS, \{ source: "settings" \}\)\}/);
  assert.match(screen, /useNotificationSettings\(reminderCopy\)/);
  assert.match(screen, /await notificationSettings\.refresh\(\)/);
  assert.doesNotMatch(summary, /\bsuccess\b|\bwarning\b/, "goal state is not coloured as a result (D10)");
});

test("selected day labels use onPrimary on filled backgrounds", () => {
  assert.match(screen, /dayButtonSelected: \{ backgroundColor: palette\.primary,/);
  assert.match(screen, /dayLabelSelected: \{ color: palette\.onPrimary \}/);
});

test("large text keeps every day choice tappable and reminder copy inside the card", () => {
  assert.match(screen, /daysRow: \{[^}]*flexWrap: "wrap"/);
  assert.match(screen, /dayButton: \{[^}]*flexBasis: "20%"[^}]*minHeight: 44[^}]*minWidth: 44/);
  assert.doesNotMatch(screen, /dayButton: \{[^}]*\b(?:width|height): 44|dayButton: \{[^}]*\bheight: 36/);
  assert.match(screen, /reminderDraft: \{[^}]*width: "100%"/);
  assert.match(screen, /reminderDetail: \{ \.\.\.typography\.small, color: palette\.textSecondary \}/);
});

test("proposal creation uses the canonical coordinator without temporary diagnostics", () => {
  assert.match(screen, /learningPlanProposalCoordinator\.create\(selectedTrackId, \{ goal: goalToPropose, minutesPerStudyDay: availableMinutes \}\)/);
  assert.doesNotMatch(screen, /proposalFailureDiagnostic|goal-proposal-diagnostic|observeDevelopmentFailure/);
});

test("budget choices update the selected per-track minutes without diagnostic event state", () => {
  assert.match(screen, /onSelectMinutes=\{setMinutesPerStudyDay\}/);
  assert.match(screen, /const validValue = \/\^\\d\{1,4\}\$\/u\.test\(value\)[\s\S]*?onSelectMinutes\(validValue\)/);
  assert.doesNotMatch(screen, /BudgetDiagnostic|goal-budget-diagnostic|onBudgetTextChange/);
});

test("preferred-day shortcuts preserve domain ids and translate every EN/PL label", () => {
  const expected = {
    mon: ["Mon", "Pon."],
    tue: ["Tue", "Wt."],
    wed: ["Wed", "Śr."],
    thu: ["Thu", "Czw."],
    fri: ["Fri", "Pt."],
    sat: ["Sat", "Sob."],
    sun: ["Sun", "Niedz."],
  } as const;

  for (const [day, [english, polish]] of Object.entries(expected)) {
    assert.equal(enCommon[english], english);
    assert.equal(plCommon[english], polish);
    assert.match(screen, new RegExp(`\\b${day}: "${english}"`));
  }

  const goalForm = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  const activeGoalSummary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  assert.match(goalForm, /selectedDays\.includes\(day\)/);
  assert.match(goalForm, /\{t\(DAY_SHORT_LABELS\[day\]\)\}/);
  assert.match(activeGoalSummary, /\{t\(DAY_SHORT_LABELS\[day\]\)\}/);
  assert.match(screen, /const preferredDays = togglePreferredDay\(currentDraft\.preferredDays, day\)/);
  assert.match(screen, /preferredDays, weeklySessionTarget: preferredDays\.length/);
  assert.match(screen, /createAndOpenPlan\(track\.id, nextGoal, minutesPerStudyDay\)/);
  assert.doesNotMatch(screen.slice(screen.indexOf("async function save()"), screen.indexOf("async function createAndOpenPlan")), /persistGoal|reconcileDeviceReminder/);
});

test("goal reminders are a read-only preferred-day draft in the goal form", () => {
  const required = [
    "Reminder draft",
    "Accept a learning plan first.",
    "Choose exact reminder times next.",
    "Then you can turn reminders on.",
  ];
  for (const [index, locale] of targetDateLocaleCopy.entries()) {
    for (const key of required) {
      assert.equal(typeof locale[key], "string", `locale index ${index} missing ${key}`);
      assert.ok(locale[key]!.trim().length > 0);
      if (index > 0) assert.notEqual(locale[key], targetDateLocaleCopy[0]![key], `locale index ${index} must translate ${key}`);
    }
  }
  assert.match(screen, /function ReminderDraft\(\{ preferredDays, state, t, tNotifications \}: Readonly/);
  assert.match(screen, /const days = preferredDays\.map\(\(day\) => t\(DAY_SHORT_LABELS\[day\]\)\)\.join\(", "\)/);
  const reminderDraft = screen.slice(screen.indexOf("function ReminderDraft"), screen.indexOf("function reminderStatusCopy"));
  assert.match(reminderDraft, /reminderSteps\.map\(\(step, index\) => \([\s\S]*?index === 1 \? \([\s\S]*?accessible accessibilityLabel=\{step\.replace\(\/\\n\/gu, " "\)\}[\s\S]*?accessibilityElementsHidden[\s\S]*?step\.split\("\\n"\)\.map\(\(fragment\) => \([\s\S]*?<Text key=\{fragment\} maxFontSizeMultiplier=\{2\} style=\{styles\.reminderDetail\}>\{fragment\}<\/Text>[\s\S]*?\)\)[\s\S]*?\) : \([\s\S]*?\{step\}[\s\S]*?\)\)/);
  assert.doesNotMatch(reminderDraft, /numberOfLines|onTextLayout|reminder-layout-probe/);
  const goalForm = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.doesNotMatch(goalForm, /onOpenNotifications|ROUTES\.NOTIFICATION_SETTINGS/, "the goal form must not navigate to notification settings");
  // UI-15: only the accepted-plan summary links its one Reminders row to Settings → Reminders.
  assert.equal(screen.match(/ROUTES\.NOTIFICATION_SETTINGS/g)?.length, 1);
});

test("the reminder-time instruction preserves its full translation across authored fragments", () => {
  const expected = [
    "Choose exact reminder times next.",
    "Następnie wybierz dokładne godziny przypomnień.",
    "Wähle als Nächstes genaue Erinnerungszeiten.",
    "Choisissez ensuite les horaires précis des rappels.",
    "Después, elige las horas exactas de los recordatorios.",
    "Poi scegli gli orari esatti dei promemoria.",
    "Vali järgmisena täpsed meeldetuletusajad.",
  ];
  for (const [index, locale] of targetDateLocaleCopy.entries()) {
    const value = locale["Choose exact reminder times next."]!;
    const fragments = value.split("\n");
    assert.ok(fragments.length >= 2, `locale index ${index} should have authored fragments`);
    assert.ok(fragments.every((fragment) => fragment.trim().length > 0), `locale index ${index} should not contain empty fragments`);
    assert.equal(value.replace(/\s+/gu, " "), expected[index]);
  }
  assert.doesNotMatch(screen, /ReminderProbe|probeFrame|isPatternlySmokeRuntime|reminder-layout-probe/);
});

test("time-budget translations use the canonical source keys in every locale", () => {
  const timeKey = "Choose how much time you can spend on this track each study day.";
  const minuteKey = "{{count}} min";
  for (const [index, locale] of targetDateLocaleCopy.entries()) {
    assert.equal(typeof locale[timeKey], "string", `locale index ${index} missing canonical time key`);
    assert.ok(locale[timeKey]!.trim().length > 0);
    assert.equal(typeof locale[minuteKey], "string", `locale index ${index} missing canonical minute key`);
    assert.ok(locale[minuteKey]!.includes("{{count}}"));
  }
  assert.equal(targetDateLocaleCopy[0]![minuteKey], targetDateLocaleCopy[3]![minuteKey], "French uses the same abbreviated minute label as English");
  assert.equal("Wähle, wie viel Zeit du an jedem Lerntag für diesen Lernpfad hast." in targetDateLocaleCopy[2]!, false);
});

test("target dates use the shared localized calendar with cancellable drafts and an explicit ISO commit", () => {
  const saveStart = screen.indexOf("async function save()");
  const saveEnd = screen.indexOf("async function createAndOpenPlan", saveStart);
  const save = screen.slice(saveStart, saveEnd);
  const form = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.match(form, /t\(dateInput \? "Change target date" : "Add target date"\)/);
  assert.match(form, /testID="goal-target-date-open"/);
  assert.match(form, /formatGoalDate\(dateInput, locale\)/);
  assert.match(form, /onPress=\{clearTargetDate\} testID="goal-target-date-clear"[\s\S]*?t\("Clear date"\)/);
  assert.match(form, /function openDatePicker\(\): void \{\s*setPendingDate\(targetDatePickerValue\(dateInput, new Date\(\)\)\);\s*setDatePickerVisible\(true\);/);
  assert.match(form, /function cancelTargetDate\(\): void \{\s*setDatePickerVisible\(false\);\s*\}/);
  assert.match(form, /<SettingsBottomSheet[\s\S]*?closeLabel=\{t\("Cancel"\)\}[\s\S]*?onClose=\{cancelTargetDate\}[\s\S]*?visible=\{datePickerVisible\}/);
  assert.doesNotMatch(form, /<SettingsBottomSheet[^>]*\bintro=/, "the target date sheet title and calendar need no intro");
  assert.match(form, /<GoalTargetDateCalendar\s+locale=\{locale\}\s+onChange=\{setPendingDate\}\s+value=\{pendingDate\}\s+\/>/);
  assert.match(calendar, /formatGoalCalendarMonth\(visibleMonth, locale\)/);
  assert.match(calendar, /formatGoalCalendarWeekdayLabels\(locale\)/);
  assert.match(calendar, /accessibilityLabel=\{formatGoalCalendarAccessibleDate\(date, locale\)\}/);
  assert.match(calendar, /accessibilityState=\{\{ selected \}\}/);
  assert.match(calendar, /onChange\(date\)/);
  assert.doesNotMatch(screen + calendar, /DateTimePicker|@expo\/ui|timeZoneName/);
  assert.match(form, /function applyTargetDate\(\): void \{\s*onChangeDate\(targetDateToLocalIso\(pendingDate\)\);\s*setDatePickerVisible\(false\);/);
  assert.match(form, /testID="goal-target-date-set"\s*>\{t\("Set date"\)\}/);
  assert.match(form, /function clearTargetDate\(\): void \{\s*onChangeDate\(""\);/);
  assert.doesNotMatch(form, /Keyboard\.dismiss|isIsoDate|dateError|YYYY-MM-DD \(optional\)|Use a valid date in YYYY-MM-DD format\./);
  assert.match(screen, /onChangeDate=\{setDateInput\}/);
  assert.match(save, /targetDate: dateInput\.length > 0 \? dateInput : undefined/);
  assert.match(save, /await createAndOpenPlan\(track\.id, nextGoal, minutesPerStudyDay\)/);
  assert.doesNotMatch(save, /persistGoal|reconcileDeviceReminder/);
  assert.match(screen, /selectedGoalType === "learn_at_own_pace"[\s\S]*?This goal type does not use a target date\./);
  for (const key of ["Add target date", "Change target date", "Clear date", "Previous month", "Next month", "Set date"]) {
    const translations = targetDateLocaleCopy.map((copy) => copy[key]);
    assert.ok(translations.every((value) => value?.trim()), `${key} must be translated in all locales`);
    assert.equal(new Set(translations).size, targetDateLocaleCopy.length, `${key} must be translated, not copied from EN`);
  }
  for (const copy of targetDateLocaleCopy) {
    assert.equal("YYYY-MM-DD (optional)" in copy, false);
    assert.equal("Use a valid date in YYYY-MM-DD format." in copy, false);
  }
});

test("goal editing uses local keyboard avoidance while preserving the shared sticky footer", () => {
  assert.match(screen, /import \{ KeyboardAvoidingView, Platform,[^}]+\} from "react-native"/);
  assert.match(screen, /<KeyboardAvoidingView behavior=\{Platform\.OS === "ios" \? "padding" : "height"\} style=\{styles\.keyboardAvoiding\}>[\s\S]*?<Screen[\s\S]*?footerVariant="sticky"/);
  assert.match(screen, /keyboardAvoiding: \{ flex: 1 \}/);
});

test("goal loading uses the shared named return action outside the busy content announcement", () => {
  assert.match(screen, /export function GoalLoadingSkeleton\(\{ destinationLabel, onBack \}/);
  assert.match(screen, /backAction=\{\{ destinationLabel, onPress: onBack \}\}/);
  const loadingSkeleton = screen.slice(screen.indexOf("export function GoalLoadingSkeleton"), screen.indexOf("export function GoalCadenceScreen"));
  assert.doesNotMatch(loadingSkeleton, /IconButton/);
  assert.doesNotMatch(screen, /loadingContext|headerContext/);
  assert.match(screen, /onPress: onBack/);
  assert.match(screen, /accessibilityRole="progressbar"[\s\S]*?accessibilityState=\{\{ busy: true \}\}/);
  assert.match(screen, /<View accessible=\{false\} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style=\{styles\.loadingShapes\}>/);
  assert.match(screen, /loadingTrackContext[\s\S]*?loadingTrackAccent[\s\S]*?loadingTrack/);
  assert.match(screen, /if \(loading\) return <GoalLoadingSkeleton destinationLabel=\{backDestinationLabel\} onBack=\{handleBack\} \/>/);
  assert.match(screen, /useEffect\(\(\) => \{[\s\S]*?\}, \[route\.params\?\.trackId, readRevision\]\);/);
  // ODK-E2E-023: refocus must not overwrite an unsaved draft. The only focus
  // effect re-reads storage and reloads solely when the persisted goal/plan
  // changed (OBS-8E2-GOAL-STALE); it never sets the draft itself.
  const focusEffect = screen.slice(screen.indexOf("useFocusEffect(useCallback"), screen.indexOf("}, []));"));
  assert.match(focusEffect, /goalScreenPersistedState\(savedGoal, savedPlan\) !== loaded\.state\) setReadRevision/);
  assert.doesNotMatch(focusEffect, /setDraft|setDateInput/);
  assert.equal(screen.match(/useFocusEffect\(/g)?.length, 1);
  const pendingBranch = screen.slice(screen.indexOf("if (loading)"), screen.indexOf("if (loadError"));
  assert.doesNotMatch(pendingBranch, /scroll=\{false\}/);
});

test("a reload after the persisted goal or plan changed also refreshes the reminder status", () => {
  // RECHECK 8E.2 R2 (26.11.2026): after Accept plan → Go back the goal screen
  // reloaded the saved goal but kept the reminder status read before
  // acceptance ("Set an active goal before enabling plan reminders").
  assert.match(screen, /useEffect\(\(\) => \{\s*if \(readRevision > 0\) void notificationSettings\.refresh\(\);\s*\}, \[readRevision\]\);/u);
});

test("UI-18 goal deletion sits behind the header menu and asks once before the physical delete", () => {
  const optionsSheet = screen.slice(screen.indexOf("function GoalOptionsSheet"), screen.indexOf("type ReminderPresentationState"));
  assert.match(screen, /headerAccessory=\{editing \? undefined : \(/);
  assert.match(screen, /icon="dots-horizontal"[\s\S]*?onPress=\{\(\) => setGoalSheet\("menu"\)\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.menu\(\)\}/);
  assert.match(optionsSheet, /onPress=\{onRequestDelete\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.delete\(\)\}/);
  assert.match(optionsSheet, /Your plan and scheduled reminders will be removed\. Your progress and history stay\./);
  // "Keep goal" is the main action; only the delete action uses danger, without a red fill (D10).
  assert.match(optionsSheet, /<Button disabled=\{deleting\} onPress=\{onClose\} testID=\{runtimeSelectors\.goalSummary\.keep\(\)\}>\{t\("Keep goal"\)\}<\/Button>/);
  assert.match(optionsSheet, /labelStyle=\{styles\.dangerLabel\}[\s\S]*?variant="secondary">\{t\("Delete goal"\)\}/);
  assert.doesNotMatch(optionsSheet, /variant="destructive"/);
  assert.match(screen, /await deleteGoalOnDevice\(trackId, reminderCopy\);[\s\S]*?handleBack\(\);/);
  assert.match(screen, /sheet=\{editing \? null : goalSheet\}/);
});
