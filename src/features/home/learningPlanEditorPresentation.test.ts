import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const screen = readFileSync("src/features/home/LearningPlanEditorScreen.tsx", "utf8");
const coordinator = readFileSync("src/application/learningPlan/LearningPlanEditorCoordinator.ts", "utf8");
const routes = readFileSync("src/navigation/types.ts", "utf8");
const navigator = readFileSync("src/navigation/RootNavigator.tsx", "utf8");

test("editor route carries only editor identity and never silently loads a plan", () => {
  assert.match(routes, /LEARNING_PLAN_EDITOR\]: \{ editorId: string; trackId: TrackId \}/);
  assert.match(navigator, /name=\{ROUTES\.LEARNING_PLAN_EDITOR\}[\s\S]*?component=\{LearningPlanEditorScreen\}/);
  assert.match(screen, /getSession\(editorId, trackId\)/);
  assert.doesNotMatch(screen, /getLearningPlanSnapshot|loadLearningPlanSnapshot/);
});

test("editor commits through the runtime wrapper and keeps reminder retry visible", () => {
  assert.match(screen, /commitPlanWithReminders\(editorId, trackId, notification\)/);
  assert.doesNotMatch(screen, /learningPlanEditorCoordinator\.commit\(/);
  assert.match(screen, /plan_saved_reminders_synced/);
  assert.match(screen, /plan_saved_reminders_pending/);
  assert.match(screen, /editorReminderPending\(\)/);
  assert.match(screen, /editorReminderRetry\(\)/);
  assert.match(screen, /retryPlanReminders\(notification\)/);
  // Goal edit path (11.12.2026): a saved schedule returns to where the editor opened; only pending reminders keep the saved view.
  assert.match(screen, /if \(result\.kind === "plan_saved_reminders_synced" \|\| result\.kind === "plan_saved_reminders_cleared"\) \{\s*goBack\(\);\s*return;\s*\}/);
  assert.match(screen, /if \(result\.kind === "plan_saved_reminders_pending"\) \{\s*setSavedPlan\(result\.snapshot\.plan\);\s*setSavedReminderPending\(true\);/);
  assert.doesNotMatch(screen, /startExistingEdit|start-existing|editSavedPlan/, "the saved view no longer reopens the editor");
  assert.match(screen, /setSavedPlan\(null\)[\s\S]*setState\(\{ kind: "stale" \}\)/);
  assert.match(screen, /useTranslation\("learningPlan"\)/);
  assert.doesNotMatch(coordinator, /validation_error[^\n]*message/);
});

test("UI-09: every editor state leaves the top safe area to the stack header", () => {
  // AppShellHeader placement="stack" already pads the top inset; edges with "top" counted it twice.
  assert.match(screen, /placement="stack"/);
  assert.doesNotMatch(screen, /edges=\{\[[^\]]*"top"/);
  const screens = screen.match(/<Screen\b/g) ?? [];
  assert.ok(screens.length >= 4);
  assert.equal((screen.match(/<Screen edges=\{\["bottom"\]\}/g) ?? []).length, screens.length);
});

test("UI-09: one shared time by default, per-day time chips behind a switch", () => {
  const ready = screen.slice(screen.indexOf("const session = state.session;"), screen.indexOf("function TimeChip"));
  assert.match(screen, /setSeparateTimes\(scheduleUsesSeparateTimes\(session\.slots\)\)/, "mode follows the saved schedule");
  assert.match(ready, /\{separateTimes \? null : \([\s\S]*?<TimeChip[^>]*onChangeText=\{updateSharedTime\}[^>]*testID=\{runtimeSelectors\.learningPlan\.editorSharedTime\(\)\}/);
  assert.match(ready, /<Switch accessibilityLabel=\{t\("Different time per day"\)\}[^>]*onValueChange=\{changeSeparateTimes\}[^>]*testID=\{runtimeSelectors\.learningPlan\.editorSeparateTimes\(\)\}[^>]*trackColor=\{\{ false: palette\.border, true: palette\.primary \}\}/);
  assert.match(ready, /\{separateTimes \? session\.slots\.map\(\(slot\) => \([\s\S]*?tCommon\(WEEKDAY_LABEL_KEYS\[slot\.day\]\)\}<\/Text>[\s\S]*?testID=\{runtimeSelectors\.learningPlan\.editorTime\(slot\.day\)\}/);
  assert.doesNotMatch(screen, /t\("Local times"\)/);
  assert.match(screen, /pendingScheduleTimes\(\{ separateTimes, slots: state\.session\.slots, draftTimes, sharedDraft \}\)/, "commit applies typed times of the visible mode");
  assert.match(screen, /!selected && !separateTimes\)[\s\S]*?updateSlotTime\(editorId, trackId, day, normalizeTypedTime\(sharedDraft \?\? sharedScheduleTime/, "a day added in shared mode takes the shared time");
});

test("UI-09: the time chip centres its text without an input lineHeight", () => {
  const chip = screen.match(/timeChip: \{[^}]*\}/)?.[0] ?? "";
  assert.match(chip, /borderRadius: radius\.pill/);
  assert.match(chip, /textAlign: "center"/);
  assert.match(chip, /paddingVertical: 0/);
  assert.doesNotMatch(chip, /lineHeight|\.\.\.typography/);
});

test("UI-09: the header chevron is the only way back; no description under the title", () => {
  assert.doesNotMatch(screen, /t\("Go back"\)/);
  assert.doesNotMatch(screen, /Choose days and set a local time for each day\./);
  assert.match(screen, /footer=\{<Button loading=\{busy\} onPress=\{\(\) => \{ void commit\(\); \}\} testID=\{runtimeSelectors\.learningPlan\.editorCommit\(\)\}>\{t\("Save schedule"\)\}<\/Button>\} footerVariant="sticky"/);
  assert.match(screen, /footer=\{retry \?\? undefined\} footerVariant="sticky"/);
  const saved = screen.slice(screen.indexOf("function SavedPlanView"), screen.indexOf("const createStyles"));
  assert.match(saved, /footer=\{<Button disabled=\{busy\} onPress=\{onDone\} testID=\{runtimeSelectors\.learningPlan\.done\(\)\}>\{t\("Done"\)\}<\/Button>\}/);
  assert.doesNotMatch(saved, /Edit schedule|editSchedule/, "no second Edit schedule after saving");
  assert.match(saved, /styles\.pendingBlock[\s\S]*?editorReminderPending\(\)[\s\S]*?editorReminderRetry\(\)[\s\S]*?variant="secondary"/, "reminder retry sits with its warning in the content");
  assert.doesNotMatch(saved, /onBack/);
});

test("O14 W2: the time chip opens a number keyboard on Android, normalises typed digits, and the form avoids the keyboard", () => {
  const chip = screen.slice(screen.indexOf("function TimeChip"), screen.indexOf("function validationCopyKey"));
  assert.match(chip, /keyboardType=\{Platform\.OS === "android" \? "number-pad" : "numbers-and-punctuation"\}/);
  assert.match(chip, /onEndEditing=\{finishEditing\}/);
  assert.match(chip, /normalizeTypedTime\(value\)/);
  assert.match(screen, /updateSlotTime\(editorId, trackId, day, normalizeTypedTime\(value\)\)/, "per-day typing applies the normalised time");
  assert.match(screen, /applyTimeToAllDays\(normalizeTypedTime\(value\)\)/, "shared typing applies the normalised time");
  const ready = screen.slice(screen.indexOf("const session = state.session;"), screen.indexOf("function TimeChip"));
  assert.match(ready, /<KeyboardAvoidingView behavior=\{Platform\.OS === "ios" \? "padding" : "height"\} style=\{styles\.keyboardAvoiding\}>\s*<Screen edges=\{\["bottom"\]\}[\s\S]*?footerVariant="sticky"[\s\S]*?<\/Screen>\s*<\/KeyboardAvoidingView>/);
});
