import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const screen = readFileSync("src/features/home/LearningPlanProposalScreen.tsx", "utf8");
const runtime = readFileSync("src/features/home/learningPlanProposalRuntime.ts", "utf8");
const goal = readFileSync("src/features/home/GoalCadenceScreen.tsx", "utf8");
const routes = readFileSync("src/navigation/types.ts", "utf8");
const navigator = readFileSync("src/navigation/RootNavigator.tsx", "utf8");
const home = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
const learningPlanLocales = ["de", "en", "es", "et", "fr", "it", "pl"].map((locale) => ({
  locale,
  copy: JSON.parse(readFileSync(`src/locales/${locale}/learningPlan.json`, "utf8")) as Record<string, string>,
}));

test("proposal route carries only identity and resolves the in-memory proposal", () => {
  assert.match(routes, /LEARNING_PLAN_PROPOSAL\]: \{ proposalId: string; trackId: TrackId \}/);
  assert.match(navigator, /name=\{ROUTES\.LEARNING_PLAN_PROPOSAL\}[\s\S]*?component=\{LearningPlanProposalScreen\}/);
  assert.match(screen, /runtime\.resolve\(proposalId, trackId\)/);
  assert.match(screen, /runtime = productionLearningPlanProposalRuntime/);
  assert.match(runtime, /resolve: \(proposalId, trackId\) => learningPlanProposalCoordinator\.resolve\(proposalId, trackId\)/);
  assert.match(screen, /navigation\.replace\(ROUTES\.LEARNING_PLAN_PROPOSAL, \{ proposalId: result\.proposal\.proposalId, trackId \}\)/);
  assert.doesNotMatch(routes, /LEARNING_PLAN_PROPOSAL\]:[^\n]*(outcome|goalRevision|contentVersion|packagePin|timezone)/);
});

test("proposal lifetime discards only after route removal and preserves async commit/editor guards", () => {
  assert.match(screen, /useRouteLifetime\(JSON\.stringify\(\[route\.key, proposalId, trackId\]\)\)/);
  assert.match(screen, /lifetime\.remove\(\(\) => runtime\.discardProposal\(proposalId\)\)/);
  assert.match(screen, /const finish = lifetime\.beginAction\(\)/);
  assert.match(screen, /if \(!lifetime\.isCurrent\(\)\) \{\s*if \(result\.kind === "ready"\) runtime\.discardEditor\(result\.session\.editorId\)/);
  assert.match(runtime, /discardProposal: \(proposalId\) => learningPlanProposalCoordinator\.remove\(proposalId\)/);
  assert.match(runtime, /discardEditor: \(editorId\) => learningPlanEditorCoordinator\.discard\(editorId\)/);
  assert.match(goal, /if \(!lifetime\.isCurrent\(\)\) \{\s*learningPlanProposalCoordinator\.remove\(result\.proposal\.proposalId\)/);
  assert.match(home, /if \(!lifetime\.isCurrent\(\)\) \{\s*learningPlanEditorCoordinator\.discard\(result\.session\.editorId\)/);
  const focusEffect = screen.slice(screen.indexOf("useFocusEffect("), screen.indexOf("let identityMatches"));
  assert.doesNotMatch(focusEffect, /discardProposal/);
});

test("proposal accepts through the plan/reminder runtime and preserves pending saves", () => {
  assert.match(screen, /runtime\.accept\(proposalId, trackId, notification\)/);
  assert.match(runtime, /accept: \(proposalId, trackId, copy\) => acceptPlanWithReminders\(proposalId, trackId, copy\)/);
  assert.doesNotMatch(screen, /learningPlanEditorCoordinator\.acceptProposal/);
  assert.match(screen, /plan_saved_reminders_synced/);
  assert.match(screen, /plan_saved_reminders_pending/);
  assert.match(screen, /runtimeSelectors\.learningPlan\.retryReminders\(\)/);
  assert.match(screen, /runtime\.retryReminders\(notification\)/);
  assert.match(runtime, /retryReminders: \(copy\) => retryPlanReminders\(copy\)/);
  assert.match(screen, /setState\(\{ kind: "stale" \}\)/);
});

test("proposal keeps explicit states, edit actions and localized copy", () => {
  for (const state of ["loading", "stale", "no_goal", "goal_paused", "package_error", "package_unavailable", "generator_error", "shortfall", "shortened", "ready"]) assert.match(screen, new RegExp(state));
  assert.match(screen, /runtime\.startProposalEdit\(proposalId, trackId\)/);
  // Goal edit path (11.12.2026): an accepted plan returns to the goal summary; the saved view stays only for pending reminders, with "Done".
  assert.doesNotMatch(screen, /runtime\.startExistingEdit\(trackId\)|editAcceptedPlan/);
  assert.match(screen, /result\.kind === "plan_saved_reminders_synced" \|\| result\.kind === "plan_saved_reminders_cleared"\) \{[\s\S]*?returnToGoal\(\);/);
  assert.match(screen, /if \(routes\[routes\.length - 2\]\?\.name === ROUTES\.GOAL_CADENCE\) navigation\.goBack\(\);\s*else navigation\.replace\(ROUTES\.GOAL_CADENCE, \{ trackId, returnTo: "progress" \}\);/);
  const persisted = screen.slice(screen.indexOf("function PersistedPlanView("), screen.indexOf("function PlanActionError"));
  assert.match(persisted, /testID=\{runtimeSelectors\.learningPlan\.done\(\)\}/);
  assert.doesNotMatch(persisted, /editSchedule|Edit schedule/);
  assert.match(screen, /runtimeSelectors\.learningPlan\.actionError\(kind\)/);
  assert.match(screen, /useTranslation\("learningPlan"\)/);
  assert.match(screen, /footerVariant="sticky"/);
  assert.doesNotMatch(screen, /numberOfLines=/);
});

test("every proposal screen branch leaves the top safe area to its stack header", () => {
  const screenEdges = [...screen.matchAll(/<Screen\b[\s\S]*?\bedges=\{\[([^\]]+)\]\}/g)];
  assert.equal(screenEdges.length, 6);
  for (const match of screenEdges) assert.equal(match[1]?.trim(), '"bottom"');
  assert.match(screen, /placement="stack"/);
});

test("ready and shortened proposals use the review title, Edit in the header and one sticky main action (UI-06)", () => {
  assert.match(screen, /<PlanHeader testID=\{__DEV__ && isPatternlySmokeRuntime\(\) \? runtimeSelectors\.learningPlan\.proposalIdentity\(proposalId\) : undefined\} title=\{t\("Review your learning plan"\)\} track=\{tCommon\(track\.shortTitle\)\} \/>/);
  assert.match(screen, /function PlanHeader\([\s\S]*?<Text[^>]*style=\{styles\.title\} testID=\{testID\}>\{title\}<\/Text>/);
  assert.doesNotMatch(screen, /title=\{t\("Your proposed rhythm"\)\}/);
  assert.match(screen, /const editAction = doesNotFit \? undefined : <HeaderTextAction[^\n]*onPress=\{\(\) => \{ void editProposal\(\); \}\} testID=\{runtimeSelectors\.learningPlan\.editSchedule\(\)\}/);
  assert.match(screen, /<Screen edges=\{\["bottom"\]\} footer=\{footer\} footerVariant="sticky" header=\{headerWith\(editAction\)\}>/);
  assert.match(screen, /: <Button loading=\{updating\} onPress=\{\(\) => \{ void acceptProposal\(\); \}\} testID=\{runtimeSelectors\.learningPlan\.accept\(\)\}>\{t\("Accept plan"\)\}<\/Button>;/);
  assert.doesNotMatch(screen, /t\("Go back"\)/);
  assert.match(screen, /state\.kind === "shortened"[\s\S]*?A shorter path is available/);
});

test("a plan that does not fit leads with Adjust schedule, keeps Accept anyway (D1); its one repair opens the goal form with the target date (UI-06, 11.12.2026)", () => {
  assert.match(screen, /const doesNotFit = review\.fit\.kind === "does_not_fit"/);
  assert.match(screen, /doesNotFit\s*\? <View style=\{styles\.footerActions\}><Button disabled=\{updating\} onPress=\{openGoal\} testID=\{runtimeSelectors\.learningPlan\.adjustGoal\(\)\}>\{t\("review\.action\.adjustSchedule"\)\}<\/Button><Button loading=\{updating\} onPress=\{\(\) => \{ void acceptProposal\(\); \}\} testID=\{runtimeSelectors\.learningPlan\.accept\(\)\} variant="ghost">\{t\("review\.action\.acceptAnyway"\)\}/);
  assert.match(screen, /navigation\.navigate\(ROUTES\.GOAL_CADENCE, \{ trackId, returnTo: "progress", edit: true \}\)/);
  // The warning card repeats no general repair; its suggestions lead to single fields of the same form (UI-76).
  assert.match(screen, /function FitWarning\([\s\S]*?<Card variant="warning">[\s\S]*?name="alert-triangle"/);
  assert.doesNotMatch(screen, /onChangeDate|review\.fit\.changeDate/);
  assert.match(screen, /<FitWarning advice=\{buildFitAdvice\(state\.proposal\)\} disabled=\{updating\} fit=\{review\.fit\} locale=\{locale\} onOpenField=\{openGoalField\} /);
});

test("tight target: a plan that fits at a faster pace names the questions per study day and its time (11.12.2026)", () => {
  assert.match(screen, /review\.fit\.kind === "accelerated" \? <FitAccelerated fit=\{review\.fit\}/);
  assert.match(screen, /function FitAccelerated\([\s\S]*?review\.fit\.accelerated[\s\S]*?review\.fit\.acceleratedPace", \{ count: fit\.questionsPerStudyDay, base: fit\.baseQuestions, date \}/);
  assert.match(screen, /fit\.typicalMinutes > fit\.minutesPerStudyDay\s*\? t\("review\.fit\.acceleratedOverBudget"/);
});

test("one facts card with local dates and day chips, one next-session line; no estimate ranges or internal jargon (UI-06)", () => {
  assert.match(screen, /const review = buildProposalReview\(state\.proposal\)/);
  assert.match(screen, /function ReviewFactsCard\([\s\S]*?formatReviewDate\(review\.targetDate, locale\)[\s\S]*?<WeekdayChips days=\{review\.days\} style=\{styles\.dayChips\} testID="learning-plan-review-days" \/>[\s\S]*?review\.fact\.timePerDay/);
  assert.match(screen, /function NextSessionLine\(/);
  assert.match(screen, /tCommon\(GOAL_LABELS\[goalType\]\)/);
  for (const goalType of ["prepare_for_an_interview", "prepare_for_a_certification", "build_foundations", "refresh_and_maintain_skills", "learn_at_own_pace"]) {
    assert.match(screen, new RegExp(`${goalType}:`));
  }
  for (const removed of ["ExecutionSummary", "CalendarAndScopeSummary", "FullGoalWorkloadSummary", "FactCard", "Estimated time", "session(s)", "legal", "Target: {{target}}", "Days: {{days}}", "DAY_KEYS"]) {
    assert.ok(!screen.includes(removed), `screen still contains ${removed}`);
  }
});

test("review copy is complete in all seven locales and the removed proposal copy is dead (UI-06)", () => {
  const forms = ["one", "few", "many", "other"];
  const singular = ["review.fact.timePerDay", "review.next.title", "review.next.titleAt", "review.next.unscheduled", "review.next.about", "review.fit.fits", "review.fit.doesNotFit", "review.fit.pastTarget", "review.fit.notEnoughTime", "review.fit.pastTargetDetail", "review.fit.accelerated", "review.fit.acceleratedTime", "review.fit.acceleratedOverBudget", "review.action.adjustSchedule", "review.action.acceptAnyway", "Review your learning plan", "Accept plan", "Edit schedule"];
  const plurals = ["review.fact.targetDaysLeft", "review.next.diagnosis", "review.next.review", "review.next.continue", "review.next.upTo", "review.fit.sessions", "review.fit.missingSessions", "review.fit.acceleratedPace"];
  for (const { locale, copy } of learningPlanLocales) {
    for (const key of singular) assert.ok(typeof copy[key] === "string" && copy[key]!.length > 0, `${locale}: ${key}`);
    for (const key of plurals) for (const form of forms) assert.match(copy[`${key}_${form}`] ?? "", /\{\{count\}\}/, `${locale}: ${key}_${form}`);
    for (const key of Object.keys(copy)) {
      assert.doesNotMatch(key, /\blegal\b|session\(s\)|review\(s\)|Estimated time: \{\{min\}\}/, `${locale}: removed jargon key ${key}`);
    }
    for (const key of ["review.fit.changeDate", "Goal context", "Your proposed rhythm", "Target: {{target}}", "Days: {{days}}", "Material priority", "Full required workload", "Go back"]) {
      assert.equal(Object.hasOwn(copy, key), false, `${locale}: dead key ${key}`);
    }
  }
  assert.equal(learningPlanLocales.find(({ locale }) => locale === "pl")?.copy["Time for {{day}}"], "Godzina: {{day}}");
});

test("shortfall and saved-plan actions retain their existing semantics", () => {
  assert.match(screen, /<PlanHeader subtitle=\{t\("A proposal based on your current goal"\)\} title=\{t\("Not enough material for this plan"\)\}/);
  assert.match(screen, /<Card variant="warning"><Text[^>]*>{t\("The package needs/);
  assert.match(screen, /runtimeSelectors\.learningPlan\.adjustGoal\(\)/);
  assert.match(screen, /runtimeSelectors\.learningPlan\.backToPractice\(\)/);
  assert.match(screen, /title=\{t\("Saved learning plan"\)\}/);
  assert.match(screen, /testID=\{runtimeSelectors\.learningPlan\.retryReminders\(\)\}/);
  assert.match(screen, /testID=\{runtimeSelectors\.learningPlan\.persisted\(\)\}/);
  assert.match(screen, /loading=\{updating\} onPress=\{\(\) => \{ void acceptProposal\(\); \}\}/);
  assert.match(screen, /runtime\.create\(trackId\)/);
  assert.match(screen, /setUpdating\(true\);[\s\S]*?runtime\.accept\(proposalId, trackId, notification\)/);
  assert.match(screen, /backAction=\{\{ destinationLabel: backDestinationLabel, onPress: goBack \}\}/);
});

test("persisted rhythm does not present the saved initial-diagnosis policy as the upcoming session", () => {
  const start = screen.indexOf("function PersistedPlanView(");
  const end = screen.indexOf("function PlanActionError(", start);
  assert.ok(start >= 0 && end > start);
  const persistedView = screen.slice(start, end);
  assert.match(persistedView, /t\("Weekly schedule"\)/);
  assert.match(persistedView, /Recurring practice: \{\{count\}\} questions in each scheduled session\./);
  assert.doesNotMatch(persistedView, /diagnos/i);
  assert.match(persistedView, /tCommon\(WEEKDAY_LABEL_KEYS\[slot\.day\]\)/);
});

test("goal and time remain staged until the accepted plan; reminders reconcile after acceptance", () => {
  const saveStart = goal.indexOf("async function save()");
  const proposalStart = goal.indexOf("async function createAndOpenPlan", saveStart);
  const save = goal.slice(saveStart, proposalStart);
  assert.match(save, /await createAndOpenPlan\(track\.id, nextGoal, minutesPerStudyDay\)/);
  assert.doesNotMatch(save, /persistGoal|reconcileDeviceReminder/);
  assert.match(goal, /learningPlanProposalCoordinator\.create\(selectedTrackId, \{ goal: goalToPropose, minutesPerStudyDay: availableMinutes \}\)/);
  assert.doesNotMatch(goal, /proposalFailureDiagnostic|goal-proposal-diagnostic|observeDevelopmentFailure/);
  const acceptance = runtime.indexOf("acceptPlanWithReminders");
  assert.ok(acceptance >= 0);
  assert.match(runtime, /acceptPlanWithReminders\(proposalId, trackId, copy\)/);
});

test("target guidance retry performs a real canonical snapshot reload", () => {
  assert.match(home, /if \(action\.kind === "try_again"\) \{\s*setShellReload\(\(reload\) => reload \+ 1\);\s*return;\s*\}/);
});
