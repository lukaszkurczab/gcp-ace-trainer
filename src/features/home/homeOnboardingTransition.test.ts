import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/features/home/HomeScreen.tsx", "utf8");

test("choosing the first track reloads Home data for that selected track", () => {
  assert.match(source, /const \[shellReload, setShellReload\] = useState\(0\)/);
  assert.match(source, /\}, \[shellReload\]\),/);
  assert.match(source, /onTrackSelected=\{\(trackId\) => \{\s*setActiveTrackId\(trackId\);\s*setShellReload\(\(reload\) => reload \+ 1\);/);
});

test("a failed Home shell read keeps the learner in a retryable state on the canonical load path", () => {
  assert.match(source, /setShellReadError\("We couldn't load your Patternly data\. Check your connection and try again\."\);/);
  assert.match(source, /<ErrorState actionLabel=\{t\("Try again"\)\} description=\{t\(shellReadError\)\} onActionPress=\{\(\) => setShellReload\(\(reload\) => reload \+ 1\)\} reassurance=\{t\("Your saved progress is safe on this device\."\)\} title=\{t\("Patternly is unavailable"\)} \/>/);
  assert.match(source, /useFocusEffect\([\s\S]*?\}, \[shellReload\]\),/);
});

test("Home focus retries only eligible pending account data and clears route tab suppression on local navigation", () => {
  assert.match(source, /useState<HomeShellTab>\(route\.params\?\.initialTab \?\? "home"\)/);
  assert.match(source, /if \(!shellReadReady\.current \|\| activeTab !== "home" \|\| \(initialRouteTabRef\.current !== null && initialRouteTabRef\.current !== "home"\)\) return undefined;/);
  assert.match(source, /if \(accountState\.kind !== "authenticated" \|\| accountState\.accountData\.status === "resumeRequired"\) return undefined;\s*const idleTask = requestIdleCallback\(/);
  assert.match(source, /\}, \[activeTab, data\]\),/);
  assert.match(source, /function handleHomeTabChange\(tab: HomeShellTab\) \{\s*initialRouteTabRef\.current = null;\s*setActiveTab\(tab\);/);
  assert.match(source, /function handleHomeTabChange\(tab: HomeShellTab\) \{[\s\S]*?navigation\.setParams\(\{ initialTab: tab \}\);/);
});

test("Home keeps resume-required handling internal instead of showing sync implementation details", () => {
  assert.doesNotMatch(source, /home-account-resume-required/);
  assert.doesNotMatch(source, /const accountResumeRequired/);
  assert.match(source, /accountState\.accountData\.status === "resumeRequired"/);
  assert.match(source, /if \(!activeSessionForSync\) \{\s*await accountRef\.current\.retryAccountSync\(\);/);
});

test("the first Home visit replaces repeated empty metrics with one honest next-step state", () => {
  const homeTab = readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8");

  assert.match(homeTab, /const isFirstUse = !hasActiveSession && history\.isEmpty/);
  assert.match(homeTab, /: hasActiveSession \|\| isFirstUse \? null : \{ label: t\(isRecommendationSettingsAction \? "Manage settings" : "Choose another topic"\)/);
  // A pace warning's repair (11.12.2026) is Today's secondary action even on a first visit.
  assert.match(homeTab, /const renderedSecondary = planRepairAction && homePlanPresentation\?\.secondaryLabel/);
  assert.match(homeTab, /Your learning starts here/);
  assert.match(homeTab, /Your progress and activity will appear in Progress after your first session\./);
  assert.match(homeTab, /const showFirstUse = isFirstUse && !showGoalInvitation && !homePlanReady && reviewHomePlan === null && secondaryPlan === null;/);
  // UI-42 (D3): Today has no overview, focus or recent-activity sections; those live on Progress.
  assert.doesNotMatch(homeTab, /styles\.overviewSection|t\("Overview"\)|t\("Recent activity"\)|t\("Current focus"\)/);
  assert.match(homeTab, /firstUseState:\s*\{[\s\S]*?backgroundColor: palette\.surface/);
});

test("goal invitation stays optional for guest and healthy account, reloads after Goal, and persists dismissal per track", () => {
  const homeTab = readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8");
  const navigation = readFileSync("src/navigation/types.ts", "utf8");

  assert.match(source, /loadGoalOnboardingDismissed\(savedTrackId\)/);
  assert.match(source, /catch \{ goalOnboardingDismissed = true; \}/);
  assert.match(source, /account\.state\.kind === "guest" \|\| \(account\.state\.kind === "authenticated"/);
  assert.match(source, /account\.state\.accountData\.status === "synced"/);
  assert.match(source, /&& homeActiveSession === null && data\.goal === null && !data\.goalOnboardingDismissed/);
  assert.match(source, /persistGoalOnboardingDismissal\(activeTrack\.id\)/);
  assert.match(source, /returnTo: "home", trackId: activeTrack\.id/);
  assert.match(navigation, /GoalCadenceReturnTo = "home" \| "progress" \| "settings"/);
  assert.match(homeTab, /testID=\{runtimeSelectors\.goalOnboarding\.root\(\)\}/);
  assert.match(homeTab, /runtimeSelectors\.home\.primaryAction\(\)/);
  assert.match(homeTab, /goalInvitationAudience === "account" \? "No goal is set for this track" : "Set a goal for this track"/);
  assert.match(homeTab, /"Choose when and why you want to practise \{\{trackName\}\}\."/);
  assert.match(homeTab, /testID=\{runtimeSelectors\.goalOnboarding\.setGoal\(\)\}/);
  assert.match(homeTab, /testID=\{runtimeSelectors\.goalOnboarding\.notNow\(\)\}/);
  assert.match(homeTab, /We couldn't hide this goal invitation\. Try again\. Your goal data was not changed\./);
  assert.match(homeTab, /minHeight: 44/);
});
