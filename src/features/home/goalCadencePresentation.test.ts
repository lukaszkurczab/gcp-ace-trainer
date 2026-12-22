import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const screen = readFileSync("src/features/home/GoalCadenceScreen.tsx", "utf8");
const weekdayPicker = readFileSync("src/features/home/WeekdayPicker.tsx", "utf8");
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
  assert.match(screen, /style=\{styles\.title\}[^>]*>\{t\(editingSavedGoal \? "Edit goal" : "Learning rhythm"\)\}/);
  assert.match(navigator, /title: t\("Goal"\)/);
  assert.doesNotMatch(screen + navigator, /Goal & cadence|Goal and cadence/);
  assert.match(screen, /normalizeGoalRecord\(normalizeGoalForExplicitSave\(\{/);
  assert.match(screen, /selectedGoalType === "learn_at_own_pace"/);
  assert.match(screen, /Self-paced has no target date\. Choose another goal to set one\./);
  assert.match(screen, /projectGoalTargetDate\(goal\)/);
  assert.match(screen, /ignored_legacy/);
  assert.match(screen, /<ChoiceRow|accessibilityRole="radio"/);
  assert.match(screen, /Preferred days/);
  assert.match(screen, /Choose at least one practice day\./);
  assert.match(screen, /weeklySessionTarget: preferredDays\.length/);
  assert.doesNotMatch(screen, /No preferred days/);
  assert.doesNotMatch(screen, /stepper|onSetWeeklyTarget|Weekly cadence|Sessions per week|Decrease sessions per week|Increase sessions per week/);
  // UI-05 removed the reminder draft from the form and UI-15 from the summary, so it is gone entirely.
  assert.doesNotMatch(screen, /ReminderDraft|goal-reminder-draft|reminderStatusCopy|Reminder draft/);
  assert.doesNotMatch(screen, /onOpenNotifications|goal-summary-reminders/);
  assert.doesNotMatch(screen, /Managed in notification settings|Notification settings/);
  assert.match(screen, /status === "paused"/);
  assert.match(screen, /header: \{ gap: spacing\.sm \}/);
  assert.match(screen, /title: \{[^}]*fontSize: 28[^}]*fontWeight: "600"[^}]*lineHeight: 34/);
  assert.doesNotMatch(screen, /statusRow|statusBadge|pausedBadge/);
  assert.doesNotMatch(screen, /trackContext|trackAccent|trackLabel/i, "UI-75: the track is a subtitle, not a box that looks like a field");
  assert.doesNotMatch(screen, /styles\.trackDot|styles\.description/);
  assert.match(screen, /summaryCard:[\s\S]*?gap: 14[\s\S]*?padding: spacing\.lg/);
  assert.match(screen, /summaryDivider:[\s\S]*?height: StyleSheet\.hairlineWidth/);
  assert.doesNotMatch(screen, /dayBadge/, "summary day chips come from the shared WeekdayChips");
  assert.doesNotMatch(screen, /getKeyValueStorage|MMKV/);
});

test("Progress owns the goal entry point for the active track", () => {
  assert.match(progress, /onOpenGoal\?: \(\) => void/);
  assert.match(progress, /testID=\{runtimeSelectors\.progress\.goal\(\)\}/);
  assert.match(progress, /goal \? "Manage goal" : "Set a goal"/);
  assert.match(home, /onOpenGoal=\{\(\) => navigation\.navigate\(ROUTES\.GOAL_CADENCE, \{ returnTo: "progress", trackId: activeTrack\.id \}\)\}/);
});

test("Settings opens the shared goal screen with its return context", () => {
  assert.match(navigationTypes, /GOAL_CADENCE\]: \{ trackId\?: TrackId; returnTo\?: GoalCadenceReturnTo; edit\?: boolean; field\?: "date" \| "minutes" \| "days" \}/);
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

test("UI-16/UI-73 the goal summary has one edit action, a button under the summary, and pause as a switch", () => {
  const summary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  // Goal edit path (11.12.2026): with an accepted plan the footer has no second "Edit schedule"; "Create plan" only without one.
  assert.match(screen, /footer=\{editing \? \([\s\S]*?tLearningPlan\("Review your learning plan"\)[\s\S]*?\) : \([\s\S]*?acceptedPlan \? undefined : \([\s\S]*?testID=\{runtimeSelectors\.learningPlan\.create\(\)\}>\{t\("Create plan"\)\}<\/Button>\s*\)\s*\)\}/);
  assert.doesNotMatch(screen, /runtimeSelectors\.learningPlan\.editSchedule\(\)|tLearningPlan\("Edit schedule"\)/);
  // O14 W1: an accepted plan opens its own editor (now from the "Practice time" row); a stale one is reviewed again as a new proposal.
  const openExisting = screen.slice(screen.indexOf("async function openExistingPlan"), screen.indexOf("async function togglePause"));
  assert.match(openExisting, /learningPlanEditorCoordinator\.startExistingEdit\(selectedTrackId\)/);
  assert.match(openExisting, /navigation\.navigate\(ROUTES\.LEARNING_PLAN_EDITOR, \{ editorId: result\.session\.editorId, trackId: selectedTrackId \}\)/);
  assert.match(openExisting, /result\.kind === "stale"\) \{\s*await createAndOpenPlan\(selectedTrackId\);/);
  assert.match(screen, /onOpenPracticeTime=\{goal\?\.status === "paused" \|\| creatingPlan \? undefined : \(\) => \{ void openExistingPlan\(track\.id\); \}\}/);
  assert.match(summary, /label=\{t\("Practice time"\)\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.practiceTime\(\)\}/);
  const startEdit = screen.slice(screen.indexOf("function startEdit"), screen.indexOf("async function toggleReminders"));
  assert.match(startEdit, /setDraft\(\{ \.\.\.current, preferredDays: \[\.\.\.current\.preferredDays\] \}\);/);
  assert.match(screen, /onEdit=\{\(\) => startEdit\(\)\}/);
  assert.match(summary, /<Button [^>]*onPress=\{onEdit\} testID=\{runtimeSelectors\.goalSummary\.edit\(\)\} variant="secondary">\{t\("Edit"\)\}<\/Button>/);
  assert.equal(screen.match(/t\("Edit"\)/g)?.length, 1, "one Edit on the screen");
  assert.match(screen, /headerAccessory=\{editing \? undefined : \(\s*<IconButton/, "the header keeps only the goal options");
  assert.match(screen, /onTogglePause=\{\(\) => \{ void togglePause\(\); \}\}/);
  assert.match(screen, /canPause=\{acceptedPlan \|\| current\.status === "paused"\}/);
  assert.match(summary, /<Switch[\s\S]*?onValueChange=\{onTogglePause\}[\s\S]*?trackColor=\{\{ false: palette\.border, true: palette\.primary \}\}[\s\S]*?value=\{goal\.status === "active"\}/);
  assert.doesNotMatch(summary, /centerAction|Pause goal|Resume goal/);
  assert.doesNotMatch(screen, /centerAction/);
});

test("goal edit path: the target date row opens the form with the date sheet, and Back cancels an edit of a saved goal", () => {
  const summary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  const form = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.match(summary, /<SummaryLinkRow label=\{targetLabel\} onPress=\{onEditTargetDate\}[^>]*testID=\{runtimeSelectors\.goalSummary\.targetDate\(\)\}/);
  assert.match(screen, /onEditTargetDate=\{\(\) => startEdit\(true\)\}/);
  assert.match(screen, /openDatePickerOnMount=\{openDatePickerOnEdit\}/);
  assert.match(form, /useState\(openDatePickerOnMount && selectedGoalType !== "learn_at_own_pace"\)/);
  assert.match(summary, /label=\{t\("Time per day"\)\}/);
  // Back in the form of a saved goal returns to its summary; header, Android back and the iOS swipe agree.
  assert.match(screen, /const editingSavedGoal = draft !== null && goal !== null;/);
  assert.match(screen, /const handleBack = useCallback\(\(\) => \{\s*if \(editingSavedGoal && !openedForEdit\) \{\s*cancelEdit\(\);\s*return;\s*\}\s*leaveScreen\(\);/);
  assert.match(screen, /navigation\.setOptions\(\{ gestureEnabled: !editingSavedGoal \|\| openedForEdit \}\)/);
  // Tight target (11.12.2026): a pace warning opens the saved goal straight in its form; Back then leaves the screen.
  assert.match(screen, /const openedForEdit = route\.params\?\.edit === true;/);
  assert.match(screen, /const startInForm = savedGoal !== null && route\.params\?\.edit === true && readRevision === 0 && savedGoal\.status === "active";/);
  assert.match(screen, /const editingSavedGoalRef = useRef\(editingSavedGoal && !openedForEdit\);/);
  assert.match(screen, /navigation\.addListener\("beforeRemove", \(event\) => \{[\s\S]*?type !== "GO_BACK" && type !== "POP"[\s\S]*?event\.preventDefault\(\);\s*cancelEditRef\.current\(\);/);
  const cancel = screen.slice(screen.indexOf("const cancelEdit = useCallback"), screen.indexOf("const leaveScreen = useCallback"));
  assert.match(cancel, /setDraft\(null\);\s*setDateInput\(goal\?\.targetDate \?\? ""\);\s*setMinutesPerStudyDay\(savedMinutesPerStudyDay\);/);
});

test("UI-15 the goal summary shows the track once, no Active badge and one Reminders switch", () => {
  const summary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  assert.match(screen, /<View style=\{styles\.header\}>\s*<Text accessibilityRole="header"[^\n]*<\/Text>\s*<Text maxFontSizeMultiplier=\{2\} style=\{styles\.summaryTrack\}>\{t\(track\.shortTitle\)\}<\/Text>/);
  assert.equal(screen.match(/t\(track\.shortTitle\)/g)?.length, 1);
  assert.doesNotMatch(summary, /ReminderDraft|Reminder draft|trackContext/);
  // Goal edit path (11.12.2026): reminders are switched in place with the Settings → Reminders operations.
  assert.match(summary, /reminderRow\.visible \?/);
  assert.match(summary, /<Switch[\s\S]*?disabled=\{!reminderRow\.enabled\}[\s\S]*?onValueChange=\{onToggleReminders\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.reminders\(\)\}[\s\S]*?value=\{reminderRow\.value\}/);
  assert.match(summary, /reminderRow\.showSettingsLink \?[\s\S]*?onPress=\{onOpenReminders\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.reminderSettings\(\)\}[\s\S]*?t\("Reminder settings"\)/);
  const toggle = screen.slice(screen.indexOf("async function toggleReminders"), screen.indexOf("function updateDraft"));
  assert.match(toggle, /if \(next\) await notificationSettings\.enableReminders\(\);\s*else await notificationSettings\.disableReminders\(\);/);
  assert.match(screen, /getGoalReminderRowPresentation\(\{/);
  assert.match(screen, /onOpenReminders=\{\(\) => navigation\.navigate\(ROUTES\.NOTIFICATION_SETTINGS, \{ source: "settings" \}\)\}/);
  assert.match(screen, /useNotificationSettings\(reminderCopy\)/);
  assert.match(screen, /await notificationSettings\.refresh\(\)/);
  assert.doesNotMatch(summary, /\bsuccess\b|\bwarning\b/, "goal state is not coloured as a result (D10)");
});

test("selected day labels use onPrimary on filled backgrounds", () => {
  assert.doesNotMatch(screen, /statusBadge|pausedBadge/, "UI-15: no goal state badge");
  assert.match(weekdayPicker, /daySelected: \{ backgroundColor: palette\.primary,/);
  assert.match(weekdayPicker, /dayLabelSelected: \{ color: palette\.onPrimary \}/);
});

test("large text keeps every day choice tappable", () => {
  assert.match(weekdayPicker, /grid: \{[^}]*flexWrap: "wrap"/);
  assert.match(weekdayPicker, /day: \{[^}]*flexBasis: "20%"[^}]*minHeight: 44[^}]*minWidth: 44/);
  assert.doesNotMatch(weekdayPicker, /day: \{[^}]*\b(?:width|height): 44|day: \{[^}]*\bheight: 36/);
});

test("proposal creation uses the canonical coordinator without temporary diagnostics", () => {
  assert.match(screen, /learningPlanProposalCoordinator\.create\(selectedTrackId, \{ goal: goalToPropose, minutesPerStudyDay: availableMinutes \}\)/);
  assert.doesNotMatch(screen, /proposalFailureDiagnostic|goal-proposal-diagnostic|observeDevelopmentFailure/);
});

test("budget choices update the selected per-track minutes without diagnostic event state", () => {
  assert.match(screen, /onSelectMinutes=\{selectMinutes\}/);
  assert.match(screen, /function selectMinutes\(value: number \| null\): void \{\s*setMinutesPerStudyDay\(value\);/);
  assert.match(screen, /onChangeText=\{\(value\) => onSelectMinutes\(parseCustomMinutes\(value\)\)\}/);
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
    assert.match(weekdayPicker, new RegExp(`\\b${day}: "${english}"`));
  }

  const goalForm = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  const activeGoalSummary = screen.slice(screen.indexOf("function ActiveGoalSummary"), screen.indexOf("function GoalOptionsSheet"));
  assert.match(goalForm, /<WeekdayPicker invalid=\{Boolean\(fieldErrors\.days\)\} onToggleDay=\{onToggleDay\} selectedDays=\{selectedDays\} testIDForDay=\{runtimeSelectors\.goal\.day\} \/>/);
  assert.match(weekdayPicker, /const selected = selectedDays\.includes\(day\)/);
  assert.match(weekdayPicker, /\{t\(WEEKDAY_SHORT_LABEL_KEYS\[day\]\)\}/);
  assert.match(activeGoalSummary, /<WeekdayChips days=\{goal\.preferredDays\} \/>/);
  assert.doesNotMatch(screen, /DAY_SHORT_LABELS|DAY_LABELS/, "one source of weekday keys (WeekdayPicker)");
  assert.match(screen, /const preferredDays = togglePreferredDay\(currentDraft\.preferredDays, day\)/);
  assert.match(screen, /preferredDays, weeklySessionTarget: preferredDays\.length/);
  assert.match(screen, /createAndOpenPlan\(track\.id, nextGoal, minutesPerStudyDay\)/);
  assert.doesNotMatch(screen.slice(screen.indexOf("async function save()"), screen.indexOf("async function createAndOpenPlan")), /persistGoal|reconcileDeviceReminder/);
});

test("the goal form and summary have no reminder draft; only the summary links to Reminders", () => {
  for (const [index, locale] of targetDateLocaleCopy.entries()) {
    for (const key of ["Reminder draft", "Accept a learning plan first.", "Choose exact reminder times next.", "Then you can turn reminders on."]) {
      assert.equal(key in locale, false, `locale index ${index} retained dead reminder-draft key ${key}`);
    }
  }
  const goalForm = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.doesNotMatch(goalForm, /reminderState|onOpenNotifications|ROUTES\.NOTIFICATION_SETTINGS/, "UI-05: the goal form has no reminder content");
  // UI-15: only the accepted-plan summary links its one Reminders row to Settings → Reminders.
  assert.equal(screen.match(/ROUTES\.NOTIFICATION_SETTINGS/g)?.length, 1);
});

test("UI-05: the goal form names the minutes field once, with a unit, and drops instruction captions", () => {
  const form = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.match(form, /style=\{styles\.sectionTitle\}>\{t\("Minutes per study day"\)\}/);
  assert.match(form, /\{t\("min \/ day"\)\}/);
  assert.match(form, /placeholder=\{t\("Other \(1–1440\)"\)\}/);
  assert.doesNotMatch(form, /Time available for this track|Minutes on each chosen study day|Or enter 1–1440 minutes/);
  assert.doesNotMatch(form, /sectionSubtitle\}>\{t\("Choose at least one practice day\."\)/, "the minimum-days rule is a validation error, not a caption");
  assert.match(screen, /minuteChoiceSelected: \{ backgroundColor: palette\.primary, borderColor: palette\.primary \}/, "D10: selection uses primary");
  assert.doesNotMatch(screen, /palette\.success[^\n]*(?:dayButtonSelected|minuteChoiceSelected)|(?:dayButtonSelected|minuteChoiceSelected)[^\n]*palette\.success/);
  for (const key of ["Minutes per study day", "min / day", "Other (1–1440)"]) {
    const translations = targetDateLocaleCopy.map((copy) => copy[key]);
    assert.ok(translations.every((value) => value?.trim()), `${key} must exist in every locale`);
    assert.equal(new Set(translations).size, targetDateLocaleCopy.length, `${key} must be translated, not copied from EN`);
  }
  for (const copy of targetDateLocaleCopy) {
    assert.equal("Minutes on each chosen study day. This applies to this track only." in copy, false);
    assert.equal("Or enter 1–1440 minutes" in copy, false);
  }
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
  assert.match(form, /\{dateInput \? formatGoalDate\(dateInput, locale\) : t\("Add target date"\)\}/);
  assert.equal(form.match(/testID="goal-target-date-open"/g)?.length, 1, "UI-75: the date is one row");
  assert.ok(form.indexOf("<SettingsBottomSheet") < form.indexOf("goal-target-date-clear"), "UI-75: the date is cleared in its sheet");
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
  assert.match(form, /function clearTargetDate\(\): void \{\s*onChangeDate\(""\);\s*setDatePickerVisible\(false\);/);
  assert.doesNotMatch(form, /Keyboard\.dismiss|isIsoDate|dateError|YYYY-MM-DD \(optional\)|Use a valid date in YYYY-MM-DD format\./);
  assert.match(screen, /onChangeDate=\{setDateInput\}/);
  assert.match(save, /targetDate: dateInput\.length > 0 \? dateInput : undefined/);
  assert.match(save, /await createAndOpenPlan\(track\.id, nextGoal, minutesPerStudyDay\)/);
  assert.doesNotMatch(save, /persistGoal|reconcileDeviceReminder/);
  assert.match(screen, /selectedGoalType === "learn_at_own_pace"[\s\S]*?Self-paced has no target date\. Choose another goal to set one\./);
  for (const key of ["Add target date", "Clear date", "Previous month", "Next month", "Set date"]) {
    const translations = targetDateLocaleCopy.map((copy) => copy[key]);
    assert.ok(translations.every((value) => value?.trim()), `${key} must be translated in all locales`);
    assert.equal(new Set(translations).size, targetDateLocaleCopy.length, `${key} must be translated, not copied from EN`);
  }
  for (const copy of targetDateLocaleCopy) {
    assert.equal("YYYY-MM-DD (optional)" in copy, false);
    assert.equal("Use a valid date in YYYY-MM-DD format." in copy, false);
  }
});

test("UI-75: editing a saved goal starts with date, minutes and days; the goal type comes last", () => {
  const form = screen.slice(screen.indexOf("function CreateGoalForm"), screen.indexOf("function ActiveGoalSummary"));
  assert.match(screen, /goalTypeLast=\{editingSavedGoal\}/);
  const order = ["{goalTypeLast ? null : goalTypeSection}", "goal-target-date-open", "ref={minutesFieldRef}", "ref={daysFieldRef}", "{goalTypeLast ? goalTypeSection : null}"].map((part) => form.indexOf(part));
  assert.ok(order.every((index) => index > 0));
  assert.deepEqual(order, [...order].sort((left, right) => left - right));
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
  const optionsSheet = screen.slice(screen.indexOf("function GoalOptionsSheet"), screen.indexOf("function isCreatedProposal"));
  assert.match(screen, /headerAccessory=\{editing \? undefined : \(/);
  assert.match(screen, /icon="dots-horizontal"[\s\S]*?onPress=\{\(\) => setGoalSheet\("menu"\)\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.menu\(\)\}/);
  assert.match(optionsSheet, /onPress=\{onRequestDelete\}[\s\S]*?testID=\{runtimeSelectors\.goalSummary\.delete\(\)\}/);
  assert.match(optionsSheet, /Your plan and scheduled reminders will be removed\. Your progress and history stay\./);
  // "Keep goal" is the main action; only the delete action uses danger, without a red fill (D10).
  assert.match(optionsSheet, /<Button disabled=\{deleting\} onPress=\{onClose\} testID=\{runtimeSelectors\.goalSummary\.keep\(\)\}>\{t\("Keep goal"\)\}<\/Button>/);
  assert.match(optionsSheet, /labelStyle=\{styles\.dangerLabel\}[\s\S]*?variant="secondary">\{t\("Delete goal"\)\}/);
  assert.doesNotMatch(optionsSheet, /variant="destructive"/);
  assert.match(screen, /await deleteGoalOnDevice\(trackId, reminderCopy\);[\s\S]*?leaveScreen\(\);/);
  assert.match(screen, /sheet=\{editing \? null : goalSheet\}/);
});

test("goal edit path copy is translated in every locale, not copied from EN", () => {
  for (const key of ["Time per day", "Not set", "Practice time", "Varies by day", "Reminder settings", "Edit goal", "Self-paced has no target date. Choose another goal to set one."]) {
    const translations = targetDateLocaleCopy.map((copy) => copy[key]);
    assert.ok(translations.every((value) => value?.trim()), `${key} must be translated in all locales`);
    assert.equal(new Set(translations).size, targetDateLocaleCopy.length, `${key} must be translated, not copied from EN`);
  }
  for (const copy of targetDateLocaleCopy) {
    assert.equal("This goal type does not use a target date." in copy, false);
    assert.equal("Sessions/week" in copy, false);
  }
});

test("goal edit path: while a saved goal is edited, the back label names the goal summary it returns to", () => {
  assert.match(screen, /const backDestinationLabel = editingSavedGoal && !openedForEdit \? t\("Learning rhythm"\) : navigation\.canGoBack\(\) \? undefined : context;/);
});
