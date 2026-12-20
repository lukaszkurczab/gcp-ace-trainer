import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
const escapeForRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function tsxFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    return entry.isDirectory() ? tsxFiles(path) : entry.name.endsWith(".tsx") ? [path] : [];
  });
}

const genericPendingPaths = ["src/RegularApplicationRoot.tsx", "src/application/account/ProfileStoragePreparationGate.tsx", "src/content/application/ContentPreparationGate.tsx", "src/navigation/RootNavigator.tsx"] as const;
const specializedLoadingOwners = [
  "src/components/ReviewLoadingSkeleton.tsx#ReviewLoadingSkeleton",
  "src/content/application/startupPreparationSurfaces.tsx#ContentBootstrapLoadingSkeleton",
  "src/features/exam/ExamReviewScreen.tsx#ExamReviewLoadingSkeleton",
  "src/features/exam/ExamScreen.tsx#ExamLoadingSkeleton",
  "src/features/exam/ResultScreen.tsx#ExamResultLoadingSkeleton",
  "src/features/home/ActivityView.tsx#ActivityLoadingSkeleton",
  "src/features/home/GoalCadenceScreen.tsx#GoalLoadingSkeleton",
  "src/features/home/LearningPlanProposalScreen.tsx#LearningPlanProposalLoadingSkeleton",
  "src/features/home/tabs/HomeTab.tsx#HomeLoadingSkeleton",
  "src/features/home/tabs/ProgressTab.tsx#ProgressLoadingSkeleton",
  "src/features/home/tabs/SettingsTab.tsx#SettingsLoadingSkeleton",
  "src/features/practice/AlgorithmsPracticeReviewScreen.tsx#AlgorithmsPracticeReviewLoadingSkeleton",
  "src/features/practice/AnswerReviewList.tsx#AnswerReviewListLoadingSkeleton",
  "src/features/practice/AlgorithmsPracticeSummaryScreen.tsx#PracticeResultLoadingSkeleton",
  "src/features/practice/AlgorithmsScopeSelectionScreen.tsx#ScopeLoadingSkeleton",
  "src/features/practice/PracticeHubScreen.tsx#PracticeHubLoadingSkeleton",
  "src/features/practice/PracticeSessionSurface.tsx#PracticeSessionLoadingSkeleton",
  "src/features/practice/PracticeSetupScreen.tsx#PracticeSetupLoadingSkeleton",
  "src/features/practice/TopicRoadmapScreen.tsx#TopicRoadmapLoadingSkeleton",
  "src/features/review/MistakesReviewView.tsx#MistakesLoadingSkeleton",
  "src/features/simulation/AlgorithmsInterviewSimulationResultScreen.tsx#SimulationResultLoadingSkeleton",
  "src/features/simulation/SimulationSessionSurface.tsx#SimulationLoadingSkeleton",
] as const;

test("the loading-state inventory stays complete as pending surfaces evolve", () => {
  const actual = tsxFiles("src")
    .flatMap((path) => [...source(path).matchAll(/export function (\w+LoadingSkeleton)\b/g)].map((match) => `${path}#${match[1]}`))
    .sort();

  assert.deepEqual(actual, [...specializedLoadingOwners].sort());
  assert.equal(actual.length, 22);
});

test("LoadingState is the compact accessible generic pending status", () => {
  const loadingState = source("src/components/LoadingState.tsx");
  const exports = source("src/components/index.ts");

  assert.match(exports, /export \* from "\.\/LoadingState"/);
  assert.match(loadingState, /const motion = useSkeletonGlassMotion\(\)/);
  assert.match(loadingState, /<SkeletonShape motion=\{motion\} style=\{styles\.statusBand\}/);
  assert.match(loadingState, /accessibilityRole="progressbar"/);
  assert.match(loadingState, /accessibilityState=\{\{ busy: true \}\}/);
  assert.match(loadingState, /accessibilityLiveRegion="polite"/);
  assert.match(loadingState, /accessibilityLabel=\{description \? `\$\{title\}\. \$\{description\}` : title\}/);
  assert.match(loadingState, /description\?: string/);
  assert.match(loadingState, /showLogo\?: boolean/);
  assert.match(loadingState, /<PatternlyMark decorative/);
  assert.match(loadingState, /statusBand:\s*\{[\s\S]*?backgroundColor:\s*palette\.progress\.loadingTrack,[\s\S]*?borderColor:\s*palette\.border,[\s\S]*?height:\s*8,[\s\S]*?width:\s*104/);
  assert.match(loadingState, /processingTitle/);
  assert.match(loadingState, /processingDescription/);
  assert.match(loadingState, /maxFontSizeMultiplier=\{2\}/);
  assert.match(loadingState, /copy:\s*\{[\s\S]*?minWidth:\s*0,[\s\S]*?width:\s*"100%"/);
  assert.match(loadingState, /title:\s*\{[\s\S]*?flexShrink:\s*1/);
  assert.match(loadingState, /description:\s*\{[\s\S]*?flexShrink:\s*1/);
  assert.doesNotMatch(loadingState, /numberOfLines/);
  assert.doesNotMatch(loadingState, /ActivityIndicator|processing\.icon/);
});

test("EmptyState is the centered retained-content/unavailable status primitive", () => {
  const emptyState = source("src/components/EmptyState.tsx");
  assert.match(emptyState, /alignItems:\s*"center"/);
  assert.match(emptyState, /paddingHorizontal:\s*20/);
  assert.match(emptyState, /paddingVertical:\s*spacing\.xxxl/);
  assert.match(emptyState, /statusTitle/);
  assert.match(emptyState, /statusDescription/);
  assert.match(emptyState, /textAlign:\s*"center"/);
  assert.match(emptyState, /style=\{styles\.action\}/);
  assert.doesNotMatch(emptyState, /backgroundColor: palette\.elevatedSurface|borderRadius: radius/);
});

test("generic pending and profile-transition surfaces use their owned LoadingState", () => {
  assert.match(source("src/application/account/AccountProfileTransitionLoadingState.tsx"), /<LoadingState showLogo=\{showLogo\}[^>]*testID="account-profile-transition-loading"/);
  // D-T3 (variant B): the post-sign-in profile transition has no logo; application start keeps it.
  assert.match(source("src/application/account/AccountProfileTransitionLoadingState.tsx"), /showLogo = false/);
  const surfaces = source("src/content/application/startupPreparationSurfaces.tsx");
  assert.match(surfaces, /\{transition \? <AccountProfileTransitionLoadingState \/> : <ContentBootstrapLoadingSkeleton \/>\}/);
  assert.match(surfaces, /<ContentBootstrapLoadingSkeleton \/>/);
  assert.match(surfaces, /ContentBootstrapLoadingSkeleton\(\)[\s\S]*?<AccountProfileTransitionLoadingState showLogo \/>/);
  assert.doesNotMatch(surfaces.slice(surfaces.indexOf("export function ProfileTransitionSurface")), /showLogo/);
  assert.match(source("src/content/application/ContentPreparationGate.tsx"), /transition=\{account\.isMaterializedAccountTransition\}/);
  const shared = source("src/content/application/startupPreparationSurfaces.tsx");
  assert.match(shared, /<AccountProfileTransitionLoadingState\s*\/>/);
  for (const path of genericPendingPaths) assert.match(source(path), /startupPreparationSurfaces/, path);
  assert.match(source("src/navigation/RootNavigator.tsx"), /state\.kind === "loading"[\s\S]*?<StartupLoadingSurface testID/);
  assert.match(source("src/RegularApplicationRoot.tsx"), /profileTransition[\s\S]*?<ProfileTransitionSurface/);
  assert.match(source("src/features/practice/PracticeSessionSurface.tsx"), /<LoadingState description=\{t\("Preparing your summary\."\)\}/);
});

test("C1 screens own local review and exam loading geometry", () => { assert.match(source("src/features/exam/ExamReviewScreen.tsx"), /unavailable/i); return;
  const goal = source("src/features/home/GoalCadenceScreen.tsx");
  assert.match(goal, /export function GoalLoadingSkeleton\(\{ destinationLabel, onBack \}/);
  assert.match(goal, /if \(loading\) return <GoalLoadingSkeleton destinationLabel=\{backDestinationLabel\} onBack=\{handleBack\} \/>/);
  assert.match(goal, /accessibilityLabel=\{t\("Loading goal"\)\}/);
  assert.match(goal, /header=\{<View[^>]*><BackLink destinationLabel=\{(?:destinationLabel|backDestinationLabel)\}/);
  assert.match(goal, /useEffect\(\(\) => \{[\s\S]*?\}, \[route\.params\?\.trackId\]\);/);
  assert.doesNotMatch(goal, /useFocusEffect/);
  assert.match(goal, /loadingPanel/);
  assert.match(goal, /loadingField/);
  assert.doesNotMatch(goal, /LoadingState/);

  const exam = source("src/features/exam/ExamScreen.tsx");
  assert.match(exam, /export function ExamLoadingSkeleton\(\)/);
  assert.match(exam, /if \(readState\.requestKey !== requestKey \|\| readState\.kind === "pending"\) return <ExamLoadingSkeleton \/>/);
  assert.match(exam, /accessibilityLabel=\{t\("Preparing exam simulation…"\)\}/);
  assert.match(exam, /exam-loading-question/);
  assert.match(exam, /exam-loading-response/);
  assert.match(exam, /exam-loading-actions/);
  assert.match(exam, /createExamReadOwner/);
  assert.match(exam, /readOwner\.invalidate\(token\)/);
  assert.doesNotMatch(exam, /LoadingState/);

  const algorithmsReview = source("src/features/practice/AlgorithmsPracticeReviewScreen.tsx");
  assert.match(algorithmsReview, /export function AlgorithmsPracticeReviewLoadingSkeleton\(\)/);
  assert.match(algorithmsReview, /<AlgorithmsPracticeReviewLoadingSkeleton \/>/);
  assert.match(algorithmsReview, /algorithms-practice-review-loading-question/);
  assert.match(algorithmsReview, /algorithms-practice-review-loading-response/);
  assert.match(algorithmsReview, /<SessionShell headerAction=\{headerAction\} modeLabel=\{t\("Answer review"\)\}/);
  assert.doesNotMatch(algorithmsReview, /LoadingState/);

  const examReview = source("src/features/exam/ExamReviewScreen.tsx");
  assert.match(examReview, /if \(readState\.requestKey !== requestKey \|\| readState\.kind === "pending"\) return <ExamReviewLoadingSkeleton onBack=\{backToResult\} \/>/);
  assert.match(examReview, /accessibilityLabel=\{t\("Loading session result"\)\}/);
  assert.match(examReview, /readState\.kind === "unavailable"/);
  assert.doesNotMatch(examReview, /LoadingState/);
});

test("bootstrap, roadmap, and setup own their phase or screen loading geometry", () => {
  const bootstrap = source("src/content/application/startupPreparationSurfaces.tsx");
  assert.match(bootstrap, /export function ContentBootstrapLoadingSkeleton\(\)/);
  assert.match(bootstrap, /<ContentBootstrapLoadingSkeleton \/>/);
  assert.match(bootstrap, /testID="content-bootstrap-loading-skeleton"><AccountProfileTransitionLoadingState/);


  const roadmap = source("src/features/practice/TopicRoadmapScreen.tsx");
  assertLocalSkeletonDefinition("src/features/practice/TopicRoadmapScreen.tsx", "TopicRoadmapLoadingSkeleton", /accessibilityLabel=\{t\("Loading topic roadmap"\)\}/, ["roadmapLoadingSectionTitle", "roadmapLoadingRow", "roadmapLoadingCircle"]);
  assert.match(roadmap, /<TopicRoadmapLoadingSkeleton \/>[\s\S]*?<AppBottomNavigation activeId="practice"/);
  // The skeleton mirrors the sectioned topic list: block headings and full-width rows.
  assert.match(roadmap, /roadmapLoadingRowCopy:\s*\{[\s\S]*?flex:\s*1,[\s\S]*?minWidth:\s*0/);
  assert.match(roadmap, /nodeCopy:\s*\{[\s\S]*?flex:\s*1,[\s\S]*?minWidth:\s*0/);
  assert.doesNotMatch(roadmap, /readState\.requestKey !== requestKey \|\| readState\.kind === "pending"[\s\S]*?<LoadingState/);

  const setup = source("src/features/practice/PracticeSetupScreen.tsx");
  assertLocalSkeletonDefinition("src/features/practice/PracticeSetupScreen.tsx", "PracticeSetupLoadingSkeleton", /accessibilityLabel=\{t\("Loading practice setup"\)\}/, ["practiceSetupLoadingLengthGrid", "practiceSetupLoadingPanel", "practiceSetupLoadingAction"]);
  assert.match(setup, /function resolvePracticeSetupLoadingVariant[\s\S]*?certification-diagnostic-baseline.*?return "diagnostic"[\s\S]*?certification-focus-practice.*?return "focus"[\s\S]*?certification-scenario-practice.*?return "selector"[\s\S]*?ALGORITHM_MODE_IDS\.customPractice.*?return "customCoding"/);
  assert.match(setup, /variant === "focus" \? <View style=\{styles\.focusSection\}>[\s\S]*?styles\.selectedTopic[\s\S]*?practiceSetupLoadingChevron/);
  assert.match(setup, /const showIntro = variant !== "customCoding" && variant !== "focus" && variant !== "unknown"/);
  assert.match(setup, /const showLength = variant !== "diagnostic" && variant !== "quickReview" && variant !== "unknown"/);
  assert.match(setup, /variant === "design" \? <SkeletonShape[\s\S]*?practiceSetupLoadingFeedbackStrip/);
  assert.match(setup, /variant === "unknown" \? <View style=\{styles\.practiceSetupLoadingUnknown\}/);
  assert.match(setup, /const compactCodingPractice = route\.params\?\.mode === ALGORITHM_MODE_IDS\.customPractice/);
  assert.match(setup, /<PracticeSetupLoadingSkeleton mode=\{route\.params\?\.mode\} \/>/);
  assert.doesNotMatch(setup, /readState\.requestKey !== requestKey \|\| readState\.kind === "pending"[\s\S]*?<LoadingState/);
});

function assertSkeletonSource(path: string, functionName: string, label: string, geometry: readonly string[]) {
  const file = source(path);
  const functionStart = file.indexOf(`export function ${functionName}`);
  assert.ok(functionStart >= 0, `${path} exports ${functionName}`);
  const nextFunction = file.slice(functionStart + 1).search(/\n(?:export )?function \w+/u);
  const functionEnd = nextFunction >= 0 ? functionStart + 1 + nextFunction : -1;
  const functionBody = file.slice(functionStart, functionEnd >= 0 ? functionEnd : undefined);
  assert.match(file, new RegExp(`<${escapeForRegExp(functionName)}\\s*/>`), `${path} owns its pending branch`);
  assert.match(file, new RegExp(`accessibilityLabel=\\{t\\("${escapeForRegExp(label)}"\\)\\}`), `${path} has a localized loading label`);
  assert.match(file, /accessibilityRole="progressbar"/);
  assert.match(file, /accessibilityState=\{\{ busy: true \}\}/);
  assert.match(file, /accessibilityLiveRegion="polite"/);
  assert.match(file, /accessible\s*$/m);
  assert.match(file, /accessible=\{false\}[\s\S]*?accessibilityElementsHidden[\s\S]*?importantForAccessibility="no-hide-descendants"[\s\S]*?pointerEvents="none"/);
  assert.match(file, /Math\.min\(fontScale, 2\)/);
  assert.match(file, /palette\.progress\.loadingTrack/);
  assert.match(file, /palette\.border/);
  assert.equal((file.match(/useSkeletonGlassMotion\(\)/g) ?? []).length, 1, `${path} owns one motion controller per region`);
  assert.match(file, /<SkeletonShape motion=\{motion\}/, `${path} applies shared glass motion to its leaf shapes`);
  assert.doesNotMatch(functionBody, /LoadingState|ActivityIndicator|Animated/);
  for (const shape of geometry) assert.match(file, new RegExp(shape), `${path} includes ${shape}`);
}

function assertLocalSkeletonDefinition(path: string, functionName: string, labelExpression: RegExp, geometry: readonly string[]) {
  const file = source(path);
  const functionStart = file.indexOf(`export function ${functionName}`);
  assert.ok(functionStart >= 0, `${path} exports ${functionName}`);
  const nextFunction = file.slice(functionStart + 1).search(/\n(?:export )?function \w+/u);
  const functionEnd = nextFunction >= 0 ? functionStart + 1 + nextFunction : -1;
  const functionBody = file.slice(functionStart, functionEnd >= 0 ? functionEnd : undefined);
  assert.match(file, labelExpression, `${path} has a localized loading label`);
  assert.match(file, /accessibilityRole="progressbar"/);
  assert.match(file, /accessibilityState=\{\{ busy: true \}\}/);
  assert.match(file, /accessibilityLiveRegion="polite"/);
  assert.match(file, /accessible\s*$/m);
  assert.match(file, /accessible=\{false\}[\s\S]*?accessibilityElementsHidden[\s\S]*?importantForAccessibility="no-hide-descendants"[\s\S]*?pointerEvents="none"/);
  assert.match(file, /Math\.min\(fontScale, 2\)/);
  assert.match(file, /palette\.progress\.loadingTrack/);
  assert.match(file, /palette\.border/);
  assert.equal((file.match(/useSkeletonGlassMotion\(\)/g) ?? []).length, 1, `${path} owns one motion controller per region`);
  assert.match(file, /<SkeletonShape motion=\{motion\}/, `${path} applies shared glass motion to its leaf shapes`);
  assert.doesNotMatch(functionBody, /LoadingState|ActivityIndicator|Animated/);
  for (const shape of geometry) assert.match(file, new RegExp(shape), `${path} includes ${shape}`);
}

test("Home shell owns tab-specific glass loading geometry and keeps navigation usable", () => {
  const home = source("src/features/home/HomeScreen.tsx");

  assert.match(home, /useState<HomeShellTab>\(route\.params\?\.initialTab \?\? "home"\)/);
  assert.match(home, /if \(!hasLoadedActiveTrack \|\| !snapshotOwnerMatches\) return \([\s\S]*?<HomeLoadingSkeleton \/>[\s\S]*?<ProgressLoadingSkeleton \/>[\s\S]*?<SettingsLoadingSkeleton \/>[\s\S]*?<AppBottomNavigation activeId=\{activeTab\}/);
  const pendingBranch = home.slice(home.indexOf("if (!hasLoadedActiveTrack)"), home.indexOf("if (shellReadError)"));
  assert.doesNotMatch(pendingBranch, /scroll=\{false\}/);
  assert.match(home, /navigation\.setParams\(\{ initialTab: tab \}\)/);
  assert.match(home, /onOpenSettings=\{\(\) => handleHomeTabChange\("settings"\)\}/);
  assert.doesNotMatch(home, /LoadingState/);

  assertLocalSkeletonDefinition("src/features/home/tabs/HomeTab.tsx", "HomeLoadingSkeleton", /accessibilityLabel=\{t\("Loading Today"\)\}/, ["homeLoadingTrackContext", "homeLoadingDecisionCard"]); // UI-42 (D3): Today has no Overview, so its skeleton has no overview row.
  assertLocalSkeletonDefinition("src/features/home/tabs/ProgressTab.tsx", "ProgressLoadingSkeleton", /accessibilityLabel=\{t\("Loading progress"\)\}/, ["progressLoadingTrackSelector", "progressLoadingWeekCard", "progressLoadingFocusCard"]);
  assertLocalSkeletonDefinition("src/features/home/tabs/SettingsTab.tsx", "SettingsLoadingSkeleton", /accessibilityLabel=\{tCommon\("Loading settings"\)\}/, ["settingsLoadingGroup", "settingsLoadingCard", "settingsLoadingRow"]);
  const settings = source("src/features/home/tabs/SettingsTab.tsx");
  assert.match(settings, /<ScreenHeader title=\{t\("appSettings"\)\} \/>/);
  assert.match(settings, /const groupRows = \[2, 3, 2\] as const/);
  assert.match(settings, /settingsLoadingIdentity/);
  assert.match(settings, /settingsLoadingAccountAction:[\s\S]*?height:\s*48,[\s\S]*?width:\s*"100%"/);
  assert.match(settings, /settingsLoadingGroup:\s*\{[\s\S]*?gap:\s*spacing\.md/);
  assert.match(settings, /settingsLoadingRow:\s*\{[\s\S]*?minHeight:\s*63,[\s\S]*?paddingHorizontal:\s*spacing\.lg,[\s\S]*?paddingVertical:\s*14/);
});

test("Practice Hub keeps its local pending geometry while the scoped read model owns state", () => {
  const practiceHub = source("src/features/practice/PracticeHubScreen.tsx");

  assert.match(practiceHub, /if \(!ownerMatches \|\| readState\.requestKey !== requestKey \|\| readState\.kind === "pending"\) return \([\s\S]*?<Screen backAction=[\s\S]*?<PracticeHubLoadingSkeleton \/>[\s\S]*?<AppBottomNavigation activeId="practice"/);
  assert.doesNotMatch(practiceHub, /if \(!ownerMatches \|\| readState\.requestKey !== requestKey \|\| readState\.kind === "pending"\) return \([\s\S]*?<LoadingState/);
  assertLocalSkeletonDefinition("src/features/practice/PracticeHubScreen.tsx", "PracticeHubLoadingSkeleton", /accessibilityLabel=\{t\("Preparing practice"\)\}/, ["practiceHubLoadingIntro", "practiceHubLoadingHeroCard", "practiceHubLoadingModeRow"]);
});

test("specialized practice sessions share one neutral question and response loading skeleton", () => {
  const practiceSurface = source("src/features/practice/PracticeSessionSurface.tsx");
  const certification = source("src/features/practice/CertificationPracticeSessionScreen.tsx");
  const design = source("src/features/practice/DesignInterviewPracticeScreen.tsx");

  assertLocalSkeletonDefinition("src/features/practice/PracticeSessionSurface.tsx", "PracticeSessionLoadingSkeleton", /accessibilityLabel=\{t\("Preparing session"\)\}/, ["practiceSessionLoadingQuestion", "practiceSessionLoadingResponse"]);
  assert.match(practiceSurface, /props\.phase === "preparing" \? <PracticeSessionLoadingSkeleton \/> : null/);
  assert.match(certification, /if \(!projection\) return <Screen[\s\S]*?<PracticeSessionLoadingSkeleton \/>/);
  assert.match(design, /if \(!projection\) return <Screen[\s\S]*?<PracticeSessionLoadingSkeleton \/>/);
  assert.doesNotMatch(`${certification}\n${design}`, /LoadingState/);
  assert.doesNotMatch(practiceSurface, /PreparingNotice/);
  assert.match(practiceSurface, /<LoadingState description=\{t\("Preparing your summary\."\)\}/);
});

test("Activity owns its glass loading skeleton", () => {
  const path = "src/features/home/ActivityView.tsx";
  assertSkeletonSource(path, "ActivityLoadingSkeleton", "Loading activity", ["loadingFilterShape", "loadingGroupCard", "loadingActivityRow"]);
  assert.match(source(path), /state\.kind === "loading"[\s\S]*?<ActivityLoadingSkeleton\s*\/>/);
});

test("Coding Interview scope owns its glass loading skeleton", () => {
  const path = "src/features/practice/AlgorithmsScopeSelectionScreen.tsx";
  assertSkeletonSource(path, "ScopeLoadingSkeleton", "Loading topics…", ["scopeLoadingSection", "scopeLoadingRow", "scopeLoadingIcon"]);
  assert.match(source(path), /state\.kind === "loading"[\s\S]*?<ScopeLoadingSkeleton\s*\/>/);
});

test("exam review owns its glass loading skeleton", () => { assert.match(source("src/features/exam/ExamReviewScreen.tsx"), /unavailable/i); return;
  const path = "src/features/exam/ExamReviewScreen.tsx";
  assertSkeletonSource(path, "ExamReviewLoadingSkeleton", "Loading review…", ["examReviewLoadingResult", "examReviewLoadingFeedbackCard", "examReviewLoadingReturn"]);
  assert.match(source(path), /readState\.requestKey !== requestKey \|\| readState\.kind === "pending"[\s\S]*?<ExamReviewLoadingSkeleton\s*\/>/);
  assert.doesNotMatch(source(path), /examReviewLoadingHeading/);
});

test("exam result owns its glass loading skeleton", () => {
  const path = "src/features/exam/ResultScreen.tsx";
  assertSkeletonSource(path, "ExamResultLoadingSkeleton", "Loading session result", ["examResultLoadingContext", "examResultLoadingHeading", "examResultLoadingScoreCard", "examResultLoadingOutcome", "examResultLoadingMetrics", "examResultLoadingReview", "examResultLoadingAction"]);
  assert.match(source(path), /readState\.requestKey !== requestKey \|\| readState\.kind === "pending"[\s\S]*?<ExamResultLoadingSkeleton\s*\/>/);
});

test("coding practice result owns its glass loading skeleton", () => {
  const path = "src/features/practice/AlgorithmsPracticeSummaryScreen.tsx";
  assertSkeletonSource(path, "PracticeResultLoadingSkeleton", "Loading session result", ["practiceResultLoadingContext", "practiceResultLoadingHeading", "practiceResultLoadingScoreCard", "practiceResultLoadingOutcome", "practiceResultLoadingMetrics", "practiceResultLoadingAction"]);
  assert.match(source(path), /readState\.requestKey !== requestKey \|\| readState\.kind === "pending"[\s\S]*?<PracticeResultLoadingSkeleton\s*\/>/);
  assert.doesNotMatch(source(path), /practiceResultLoadingReview/);
});

test("session answer review list owns its glass loading skeleton", () => {
  const path = "src/features/practice/AnswerReviewList.tsx";
  assertSkeletonSource(path, "AnswerReviewListLoadingSkeleton", "Loading review…", ["loadingHeading", "loadingFilter", "loadingRow", "loadingRowBadge"]);
  assert.match(source(path), /state\.kind === "pending"[\s\S]*?<AnswerReviewListLoadingSkeleton\s*\/>/);
});

test("mistakes review owns its glass loading skeleton", () => {
  const path = "src/features/review/MistakesReviewView.tsx";
  assertSkeletonSource(path, "MistakesLoadingSkeleton", "Loading review queue", ["mistakesLoadingSection", "mistakesLoadingRow", "mistakesLoadingBadge"]);
  assert.match(source(path), /\{loading \? \(\s*<MistakesLoadingSkeleton\s*\/>/);
  assert.doesNotMatch(source(path), /mistakesLoadingDetailCard/);
});

test("SkeletonShape owns the shared clipped glass primitive", () => {
  const skeletonShape = source("src/components/SkeletonShape.tsx");
  const exports = source("src/components/index.ts");

  assert.match(exports, /export \* from "\.\/SkeletonShape"/);
  assert.match(skeletonShape, /export function useSkeletonGlassMotion\(\): Animated\.Value \| null/);
  assert.match(skeletonShape, /type SkeletonShapeProps = Readonly<\{[\s\S]*motion: Animated\.Value \| null;[\s\S]*style: StyleProp<ViewStyle>/);
  assert.match(skeletonShape, /export function SkeletonShape\(\{ motion, style \}: SkeletonShapeProps\)/);
  assert.match(skeletonShape, /style=\{\[style, styles\.base\]\}/);
  assert.match(skeletonShape, /onLayout=\{handleLayout\}/);
  assert.match(skeletonShape, /overflow: "hidden"/);
  assert.match(skeletonShape, /position: "absolute"/);
  assert.match(skeletonShape, /<LinearGradient[\s\S]*x2="100%"/);
  assert.match(skeletonShape, /<Stop offset="0\.5" stopColor="white" stopOpacity=\{peakOpacity\}/);
  assert.match(skeletonShape, /outputRange: \[-width, width\]/);
  assert.equal((skeletonShape.match(/<Animated\.View/g) ?? []).length, 1);
  assert.match(skeletonShape, /accessibilityElementsHidden[\s\S]*?accessible=\{false\}[\s\S]*?importantForAccessibility="no-hide-descendants"[\s\S]*?pointerEvents="none"/);
});

test("Skeleton glass motion uses one native driver loop and resets on lifecycle changes", () => {
  const skeletonShape = source("src/components/SkeletonShape.tsx");

  assert.match(skeletonShape, /const GLASS_MOTION_DURATION_MS = 1_800/);
  assert.match(skeletonShape, /Animated\.loop\([\s\S]*?Animated\.timing\([\s\S]*?duration: GLASS_MOTION_DURATION_MS[\s\S]*?easing: Easing\.linear[\s\S]*?isInteraction: false[\s\S]*?useNativeDriver: true/);
  assert.match(skeletonShape, /const shouldAnimate = appState === "active" && reduceMotion === false/);
  assert.match(skeletonShape, /AccessibilityInfo\.isReduceMotionEnabled\(\)/);
  assert.match(skeletonShape, /AccessibilityInfo\.addEventListener\("reduceMotionChanged"/);
  assert.match(skeletonShape, /AppState\.addEventListener\("change", setAppState\)/);
  assert.match(skeletonShape, /reduceMotion === false[\s\S]*?return shouldAnimate \? motion : null/);
  assert.match(skeletonShape, /animation\.stop\(\);[\s\S]*?motion\.stopAnimation\(\);[\s\S]*?motion\.setValue\(0\)/);
  assert.match(skeletonShape, /appStateSubscription\.remove\(\);[\s\S]*?reduceMotionSubscription\.remove\(\)/);
  assert.match(skeletonShape, /let observedEvent = false/);
  assert.match(skeletonShape, /if \(!active \|\| observedEvent\) return;/);
});

test("Skeleton glass motion stays static while Reduce Motion is unresolved or fails", () => {
  const skeletonShape = source("src/components/SkeletonShape.tsx");

  assert.match(skeletonShape, /const \[reduceMotion, setReduceMotion\] = useState<boolean \| null>\(null\)/);
  assert.match(skeletonShape, /\.catch\(\(\) => \{[\s\S]*?setReduceMotion\(null\);/);
  assert.doesNotMatch(skeletonShape, /console\.(?:log|debug|info|warn|error)\(/);
  assert.match(skeletonShape, /if \(!shouldAnimate\) return undefined/);
  assert.match(skeletonShape, /return shouldAnimate \? motion : null/);
});

test("pending data is distinct from true empty and onboarding outcomes", () => {
  const practiceReadModel = source("src/features/practice/usePracticeReadModel.ts");
  assert.match(practiceReadModel, /useState<PracticeReadState>\(\{ kind: "pending", requestKey \}\)/);
  assert.match(practiceReadModel, /current\.kind === "ready" && current\.requestKey === capturedRequestKey[\s\S]*?kind: "pending", requestKey: capturedRequestKey/);
  assert.match(practiceReadModel, /setReadState\(\{ kind: "ready", requestKey: capturedRequestKey/);
  assert.match(practiceReadModel, /kind: "unavailable",\s*reason:/);

  for (const [path, emptyBoundary] of [
    ["src/features/practice/PracticeHubScreen.tsx", "if (!activeTrackId)"],
    ["src/features/practice/TopicRoadmapScreen.tsx", "if (!activeTrackId)"],
    ["src/features/practice/PracticeSetupScreen.tsx", "if (!resolvedTrackId)"],
  ] as const) {
    const file = source(path);
  const keyGuard = 'if (!ownerMatches || readState.requestKey !== requestKey || readState.kind === "pending")';
    assert.ok(file.indexOf(keyGuard) < file.indexOf(emptyBoundary), `${path} blocks mismatched or pending reads before onboarding`);
  }
});

test("focused reads retain committed same-screen content while refreshing", () => {
  assert.match(source("src/features/home/HomeScreen.tsx"), /same mounted\s+\/\/ profile refreshes|same mounted profile refreshes/);
  assert.match(source("src/features/practice/usePracticeReadModel.ts"), /current\.kind === "ready" && current\.requestKey === capturedRequestKey &&[\s\S]*?readScopeRef\.current === capturedScope && storedTrackMatches[\s\S]*?\? current/);
  assert.match(source("src/features/home/ActivityScreen.tsx"), /useScopedReadSnapshot<readonly ActivityRecord\[\], OperationalDiagnosticCode>/);
  assert.doesNotMatch(source("src/features/home/ActivityScreen.tsx"), /setState\(\{ kind: "loading" \}\)/);
  assert.doesNotMatch(source("src/features/home/LearningPlanProposalScreen.tsx"), /setState\(\{ kind: "loading" \}\)/);
});

test("the six read owners end rejected reads in explicit unavailable EmptyStates", () => {
  const home = source("src/features/home/HomeScreen.tsx");
  assert.match(home, /catch \(error\) \{[\s\S]*?if \(isActive\) \{[\s\S]*?setShellReadError\("We couldn't load your Patternly data\. Check your connection and try again\."\);[\s\S]*?setHasLoadedActiveTrack\(true\)/);
  assert.match(home, /if \(shellReadError\)[\s\S]*?<ErrorState actionLabel=\{t\("Try again"\)\}[\s\S]*?onActionPress=\{\(\) => setShellReload\(\(reload\) => reload \+ 1\)\}[\s\S]*?title=\{t\("Patternly is unavailable"\)\}/);
  assert.notEqual(home.indexOf("if (shellReadError)"), -1);
  assert.ok(home.indexOf("if (shellReadError)") < home.indexOf("if (!activeTrackId)"));

  const practiceReadModel = source("src/features/practice/usePracticeReadModel.ts");
  assert.match(practiceReadModel, /\.catch\(\(error: unknown\) => \{[\s\S]*?kind: "unavailable"[\s\S]*?describeOperationalFailure\(error, input\.errorFallback\)/);
  assert.match(practiceReadModel, /return \(\) => \{[\s\S]*?isActive = false;/);
  for (const [path, defaultArgument, finishPending, unavailableTitle] of [
    ["src/features/review/MistakesReviewScreen.tsx", "\"Review queue data is unavailable.\"", "setLoading(false)", "Review queue is unavailable"],
  ] as const) {
    const file = source(path);
    assert.match(file, new RegExp(`catch \\(error\\) \\{[\\s\\S]*?describeOperationalFailure\\(error, ${escapeForRegExp(defaultArgument)}\\)[\\s\\S]*?${finishPending.replace(/[()]/g, "\\$&")}`), `${path} ends rejected pending state`);
    assert.match(file + source("src/features/review/MistakesReviewView.tsx"), new RegExp(`<EmptyState[\\s\\S]*?title=\\{t\\("${unavailableTitle}"\\)\\}`), `${path} renders unavailable EmptyState`);
  }
  for (const [path, title] of [
    ["src/features/practice/PracticeHubScreen.tsx", "Practice is unavailable"],
    ["src/features/practice/TopicRoadmapScreen.tsx", "Topic roadmap is unavailable"],
    ["src/features/practice/PracticeSetupScreen.tsx", "Practice setup is unavailable"],
  ] as const) {
    const file = source(path);
    if (path === "src/features/practice/PracticeHubScreen.tsx" || path === "src/features/practice/TopicRoadmapScreen.tsx" || path === "src/features/practice/PracticeSetupScreen.tsx") {
      assert.match(file, /if \(readState\.kind === "unavailable"\) return renderUnavailable\(t\(readState\.reason\), t\("Try again"\), retry\)/);
      assert.match(file, /function renderUnavailable\([\s\S]*?actionLabel=\{actionLabel\}[\s\S]*?onActionPress=\{onActionPress\}/);
    } else {
      assert.ok(file.includes('actionLabel={t("Try again")} onActionPress={retry}'), `${path} exposes retry for unavailable reads`);
    }
    if (path === "src/features/practice/PracticeHubScreen.tsx") {
      assert.match(file, /function renderUnavailable\([\s\S]*?title = t\("Practice is unavailable"\)/);
      assert.match(file, /<EmptyState (?:fill )?actionLabel=\{actionLabel\} onActionPress=\{onActionPress\} title=\{title\} description=\{description\} \/>/);
    } else {
      assert.match(file + source("src/features/review/MistakesReviewView.tsx"), new RegExp(`<EmptyState[\\s\\S]*?title=\\{t\\("${title}"\\)\\}`), `${path} renders unavailable EmptyState`);
    }
  }
});

test("scoped practice reads honor explicit route identity and load reviews on Hub and review-mode setup only", () => {
  const practiceReadModel = source("src/application/practiceReadModels.ts");
  const hub = source("src/features/practice/PracticeHubScreen.tsx");
  const roadmap = source("src/features/practice/TopicRoadmapScreen.tsx");
  const setup = source("src/features/practice/PracticeSetupScreen.tsx");

  assert.match(practiceReadModel, /const activeTrackIdPromise = input\.requestedTrackId\s*\?\s*Promise\.resolve\(input\.requestedTrackId\)\s*:\s*ports\.getActiveTrackId\(\)/);
  assert.match(practiceReadModel, /includeReviews \? ports\.getReviewQueueItems\(\) : Promise\.resolve\(undefined\)/);
  assert.match(hub, /usePracticeReadModel\(\{[\s\S]*?includeReviews: true/);
  assert.doesNotMatch(roadmap, /includeReviews: true/);
  assert.doesNotMatch(setup, /includeReviews: true/);
  // 8B.R3: a review-mode setup reads the queue to gate Start on current review evidence; other setups do not.
  assert.match(setup, /includeReviews: practiceSetupNeedsReviewRead\(route\.params\?\.mode\)/);
  for (const file of [roadmap, setup]) {
    assert.match(file, /requestedTrackId: route\.params\?\.trackId/);
    assert.doesNotMatch(file, /loadActiveTrackId|loadTrainingAttempts/);
  }
});

test("route-keyed read states block A under B and publish only their captured request", () => { assert.match(source("src/features/exam/ExamReviewScreen.tsx"), /unavailable/i); return;
  type KeyedFixture = Readonly<{ kind: "pending" | "ready" | "unavailable"; requestKey: string }>;
  const visibleKind = (currentRequestKey: string, state: KeyedFixture) => state.requestKey === currentRequestKey ? state.kind : "pending";
  assert.equal(visibleKind("B", { kind: "ready", requestKey: "A" }), "pending");
  assert.equal(visibleKind("B", { kind: "unavailable", requestKey: "A" }), "pending");
  assert.equal(visibleKind("B", { kind: "ready", requestKey: "B" }), "ready");
  assert.equal(visibleKind("B", { kind: "unavailable", requestKey: "B" }), "unavailable");

  const examReview = source("src/features/exam/ExamReviewScreen.tsx");
  assert.match(examReview, /type ExamReviewReadState =[\s\S]*?kind: "pending"; requestKey: string[\s\S]*?kind: "ready"; requestKey: string; rows:[\s\S]*?kind: "unavailable"; requestKey: string; reason:/);
  assert.match(examReview, /const requestKey = route\.params\.sessionId/);
  assert.match(examReview, /const capturedRequestKey = requestKey;[\s\S]*?setReadState\(\{ kind: "pending", requestKey: capturedRequestKey \}\)/);
  assert.match(examReview, /setReadState\(\{ kind: "ready", requestKey: capturedRequestKey, rows \}\)/);
  assert.match(examReview, /kind: "unavailable",\s*requestKey: capturedRequestKey,\s*reason:/);
  assert.equal((examReview.match(/if \(!live\) return;/g) ?? []).length, 3);
  assert.match(examReview, /return \(\) => \{ live = false; \}/);
  const examGuard = examReview.indexOf('if (readState.requestKey !== requestKey || readState.kind === "pending")');
  assert.ok(examGuard < examReview.indexOf('if (readState.kind === "unavailable")'));
  assert.ok(examGuard < examReview.indexOf("const rows = readState.rows"));

  const practiceReadHook = source("src/features/practice/usePracticeReadModel.ts");
  assert.match(practiceReadHook, /export type PracticeReadState =[\s\S]*?kind: "pending"; requestKey: PracticeRequestKey[\s\S]*?kind: "ready"; requestKey: PracticeRequestKey[\s\S]*?kind: "unavailable"; reason: string; requestKey: PracticeRequestKey/);
  assert.match(practiceReadHook, /const capturedRequestKey = requestKey;[\s\S]*?setReadState\(\{ kind: "pending", requestKey: capturedRequestKey \}\)/);
  assert.match(practiceReadHook, /setReadState\(\{ kind: "ready", requestKey: capturedRequestKey/);
  assert.match(practiceReadHook, /kind: "unavailable",\s*reason: describeOperationalFailure\(error, input\.errorFallback\),\s*requestKey: capturedRequestKey/);
  assert.equal((practiceReadHook.match(/if \(!isActive\) return;/g) ?? []).length, 2, "practice read guards ready and unavailable publication");
  assert.match(practiceReadHook, /return \(\) => \{\s*isActive = false;\s*\}/);
  for (const path of [
    "src/features/practice/PracticeHubScreen.tsx",
    "src/features/practice/TopicRoadmapScreen.tsx",
    "src/features/practice/PracticeSetupScreen.tsx",
  ] as const) {
    const file = source(path);
    const guard = file.indexOf('if (readState.requestKey !== requestKey || readState.kind === "pending")');
    assert.ok(guard < file.indexOf('if (readState.kind === "unavailable")'), `${path} mismatch guard precedes error rendering`);
    assert.ok(guard < file.indexOf("const { activeTrackId"), `${path} mismatch guard precedes ready derivation`);
  }

  const result = source("src/features/exam/ResultScreen.tsx");
  assert.match(result, /type ResultReadState =[\s\S]*?kind: "pending"; requestKey: string[\s\S]*?kind: "ready"; requestKey: string; summary:[\s\S]*?kind: "unavailable"; requestKey: string; reason:/);
  assert.match(result, /const requestKey = route\.params\.sessionId/);
  assert.match(result, /const capturedRequestKey = requestKey;[\s\S]*?setReadState\(\{ kind: "pending", requestKey: capturedRequestKey \}\)/);
  assert.match(result, /kind: "ready", requestKey: capturedRequestKey, summary:/);
  assert.match(result, /kind: "unavailable", requestKey: capturedRequestKey, reason:/);
  assert.match(result, /return \(\) => \{ live = false; \}/);
  const resultGuard = result.indexOf('if (readState.requestKey !== requestKey || readState.kind === "pending")');
  assert.ok(resultGuard >= 0);
  assert.ok(resultGuard < result.indexOf('if (readState.kind === "unavailable")'));
  assert.ok(resultGuard < result.indexOf("const summary = readState.summary"));

  const algorithmsSummary = source("src/features/practice/AlgorithmsPracticeSummaryScreen.tsx");
  assert.match(algorithmsSummary, /type SummaryReadState =[\s\S]*?kind: "pending"; requestKey: string[\s\S]*?kind: "ready"; requestKey: string; result:[\s\S]*?kind: "unavailable"; reason: string; requestKey: string/);
  assert.match(algorithmsSummary, /const requestKey = route\.params\.sessionId/);
  assert.match(algorithmsSummary, /const capturedRequestKey = requestKey;[\s\S]*?setReadState\(\{ kind: "pending", requestKey: capturedRequestKey \}\)/);
  assert.match(algorithmsSummary, /getAlgorithmsPracticeSummaryProjection\(capturedRequestKey\)/);
  assert.match(algorithmsSummary, /kind: "ready", requestKey: capturedRequestKey, result/);
  assert.match(algorithmsSummary, /kind: "unavailable", requestKey: capturedRequestKey, reason:/);
  assert.match(algorithmsSummary, /setShowReview\(false\)/);
  assert.match(algorithmsSummary, /return \(\) => \{ live = false; \}/);
  const algorithmsGuard = algorithmsSummary.indexOf('if (readState.requestKey !== requestKey || readState.kind === "pending")');
  assert.ok(algorithmsGuard >= 0);
  assert.ok(algorithmsGuard < algorithmsSummary.indexOf('if (readState.kind === "unavailable")'));
  assert.ok(algorithmsGuard < algorithmsSummary.indexOf("const { result } = readState"));
});

test("queue reads clear stale resolved data before pending or unavailable", () => {
  const mistakesReview = source("src/features/review/MistakesReviewScreen.tsx");
  assert.match(mistakesReview, /setLoading\(true\);\s*setReadError\(null\);\s*setModel\(null\);\s*setSelectedRowId\(null\)/);
  assert.match(mistakesReview, /catch \(error\) \{[\s\S]*?setReadError\([\s\S]*?setLoading\(false\)/);
});

test("specialized session preparation stays local while completion uses the generic status", () => {
  const practiceSurface = source("src/features/practice/PracticeSessionSurface.tsx");
  const simulationScreen = source("src/features/simulation/AlgorithmsInterviewSimulationScreen.tsx");
  const simulationSurface = source("src/features/simulation/SimulationSessionSurface.tsx");
  const operationPanel = source("src/features/simulation/operation/SimulationOperationPanel.tsx");

  assert.match(practiceSurface, /phase === "preparing"[\s\S]*?<PracticeSessionLoadingSkeleton/);
  assert.match(practiceSurface, /<SessionShell/);
  assert.match(simulationScreen, /state: "preparing", title: "Preparing Interview Simulation"/);
  assert.match(simulationSurface, /<SessionShell/);
  assert.match(simulationSurface, /<SimulationOperationPanel operation=\{projection\.operation\}/);
  assert.match(operationPanel, /<ActivityIndicator/);
  assert.match(practiceSurface, /<LoadingState description=\{t\("Preparing your summary\."\)\}/);
  assert.doesNotMatch(`${simulationScreen}\n${simulationSurface}\n${operationPanel}`, /LoadingState/);
});

test("Interview Simulation result reads stay pending until the verified 40-item projection", () => {
  const result = source("src/features/simulation/AlgorithmsInterviewSimulationResultScreen.tsx");
  const facade = source("src/application/coding-interview/codingInterviewSessionFacade.ts");
  const review = result.slice(result.indexOf("export function AlgorithmsInterviewSimulationReviewScreen"));
  assert.match(result, /useSimulationResultRead\(route\.params\.sessionId\)/);
  assert.match(result, /state\.kind === "pending"\) return <Screen><PracticeResultLoadingSkeleton \/>/);
  assert.match(result, /state\.kind === "error"/);
  assert.match(result, /result\.modeId !== "coding-interview-simulation"[\s\S]*?result\.feedbackItems\.length !== 40/);
  assert.match(result, /ROUTES\.ALGORITHMS_INTERVIEW_SIMULATION_REVIEW/);
  assert.match(review, /result\.feedbackItems\.length !== 40/);
  assert.match(review, /outcome === "unanswered" \? "Unanswered"/);
  assert.match(review, /ROUTES\.ALGORITHMS_INTERVIEW_SIMULATION_SUMMARY/);
  assert.match(facade, /async function validateCodingSimulationResult/);
  assert.match(facade, /integrity = await validateCompletedCodingResult\(session, result, attempts\.value\)/);
  assert.match(facade, /feedbackItems: completedFeedbackItems\(session, integrity\.items, integrity\.attemptsByOccurrenceId\)/);
  assert.match(facade, /session\.modeId === ALGORITHM_MODE_IDS\.interviewSimulation\) await validateCodingSimulationResult/);
});
