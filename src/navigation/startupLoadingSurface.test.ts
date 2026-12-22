import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");

test("bootstrap owns one branded phase-aware loading surface with no synthetic completion", () => {
  const gate = source("src/content/application/ContentPreparationGate.tsx");
  const loadingState = source("src/components/LoadingState.tsx");

  const presentation = source("src/content/application/startupPreparationSurfaces.tsx");
  assert.match(presentation, /export function ContentBootstrapLoadingSkeleton\(/);
  assert.match(gate, /state\.kind === "loading"[\s\S]*?<StartupLoadingSurface testID=\{runtimeSelectors\.content\.preparing\(state\.phase\)\} status=\{t\(PREPARATION_PHASE_COPY\[state\.phase\]\)\} transition=\{account\.isMaterializedAccountTransition\}/);
  // One shared surface for every startup wait: no per-stage variant props.
  assert.doesNotMatch(presentation, /contentSkeleton|center\?:/);
  assert.match(presentation, /export function StartupLoadingSurface\([\s\S]*?<ContentBootstrapLoadingSkeleton status=\{status\} \/>/);
  assert.match(presentation, /testID="content-bootstrap-loading-skeleton"><AccountProfileTransitionLoadingState/);
  assert.match(gate, /runtimeSelectors\.content\.preparing\(state\.phase\)/);
  assert.match(source("src/application/account/AccountProfileTransitionLoadingState.tsx"), /testID="account-profile-transition-loading"/);
  assert.match(loadingState, /accessibilityRole="progressbar"[\s\S]*?accessibilityState=\{\{ busy: true \}\}/);
  assert.match(loadingState, /<SkeletonShape motion=\{motion\} style=\{styles\.statusBand\}/);
  assert.equal((loadingState.match(/useSkeletonGlassMotion\(\)/g) ?? []).length, 1);
  assert.match(loadingState, /palette\.progress\.loadingTrack/);
  assert.match(loadingState, /palette\.border/);
  assert.match(gate, /CONTENT_PREPARATION_TIMEOUT_MS\s*=\s*15_000/);
  assert.match(gate, /outcome\.publication === "timeout"[\s\S]*?preparationTimeoutReason\(currentPhase\)/);
  assert.match(gate, /Content preparation timed out while/);
  assert.match(gate, /ContentPreparationPhase[\s\S]*?"opening-storage"[\s\S]*?"recovering-learning-state"[\s\S]*?"verifying-content"[\s\S]*?"resuming-session"/);
  assert.match(gate, /runtimeSelectors\.content\.unavailable\(\)/);
  assert.match(gate, /setState\(\{ kind: "loading", phase: "opening-storage" \}\)/);
  assert.match(presentation, /<ErrorState[\s\S]*?actionLabel=\{t\("Try again"\)\}[\s\S]*?onActionPress=/);
  assert.doesNotMatch(`${gate}\n${loadingState}`, /Variant|startupProgress|startupContent|Preparing your questions/);
  assert.doesNotMatch(`${gate}\n${loadingState}`, /setInterval|delay\s*:/);
});

test("no startup gate draws its own full screen while loading; each passes a stage caption to the shared layout", () => {
  const gates = {
    "src/application/account/ProfileStoragePreparationGate.tsx": /state\.kind === "loading"\s*\? <StartupLoadingSurface testID="profile-storage-preparing" status=\{t\("Opening local learning data…"\)\} \/>/,
    "src/navigation/RootNavigator.tsx": /state\.kind === "loading" \|\| state\.kind === "profilePreparing"\) \{\s*return \(\s*<StartupLoadingSurface [^>]*status=\{t\(/,
    "src/content/application/ContentPreparationGate.tsx": /state\.kind === "loading"\s*\? <StartupLoadingSurface [^>]*status=\{t\(PREPARATION_PHASE_COPY\[state\.phase\]\)\}/,
    "src/infrastructure/runtime/EnvironmentGate.tsx": /if \(state\.kind === "loading"\) return <EnvironmentLoadingSurface \/>;/,
  };
  for (const [path, loadingBranch] of Object.entries(gates)) {
    assert.match(source(path), loadingBranch, path);
    assert.doesNotMatch(source(path), /ActivityIndicator|<LoadingState/, path);
  }
  const environment = source("src/infrastructure/runtime/EnvironmentLoadingSurface.tsx");
  assert.match(environment, /<LoadingState description=\{copy\["Checking app data…"\]\} showLogo title=\{copy\["Preparing Patternly"\]\} \/>/);
  // It runs before the environment fence: nothing that could open stored data.
  for (const [, specifier] of environment.matchAll(/from "([^"]+)";/g)) {
    assert.match(specifier!, /^(react-native|react-native-safe-area-context|\.\.\/\.\.\/(components\/(StartupFrame|LoadingState)|locales\/\w+\/common\.json|preferences\/appPreferencesContext))$/);
  }
});

test("UI-58: every startup stage shares one frame whose insets are known on its first frame", () => {
  const frame = source("src/components/StartupFrame.tsx");
  assert.match(frame, /useSafeAreaInsets\(\)/);
  // AmbientBackdrop draws random lines on every mount, so they jumped too. The native SafeAreaView has no insets on its first frame after mounting: the logo jumped 14 pt at each new stage.
  assert.doesNotMatch(frame, /<SafeAreaView|<ScrollView|<AmbientBackdrop/);
  for (const [, specifier] of frame.matchAll(/from "([^"]+)";/g)) {
    assert.match(specifier!, /^(react|react-native|react-native-safe-area-context|\.\.\/preferences\/appPreferencesContext|\.\.\/theme\/tokens)$/);
  }
  assert.match(source("src/infrastructure/runtime/EnvironmentLoadingSurface.tsx"), /<StartupFrame testID="environment-loading">/);
  assert.match(source("src/content/application/startupPreparationSurfaces.tsx"), /export function StartupLoadingSurface\([^\n]*\n  return <StartupFrame testID=\{testID\}>/);
  assert.match(source("src/RegularApplicationRoot.tsx"), /<SafeAreaProvider initialMetrics=\{initialWindowMetrics\}>/);
});

test("startup wires the real owner and monotonic watchdog with conditional lease and timer epochs", () => {
  const gate = source("src/content/application/ContentPreparationGate.tsx");
  assert.match(gate, /lease === null \|\| isActiveProfileStorageLeaseCurrent\(lease\)/);
  assert.match(gate, /canAcceptLateSuccess: \(\) => lease !== null && isActiveProfileStorageLeaseCurrent\(lease\)/);
  assert.match(gate, /now: \(\) => performance\.now\(\)/);
  assert.match(gate, /subscribeBundledVerification\([\s\S]*?attachWorkPlan\(plan\)[\s\S]*?acceptVerifiedUnit\(proof\)[\s\S]*?await contentPackageRuntimeOwner\.verifyBundledPackages\(\)/);
  assert.match(gate, /epoch !== timerEpoch \|\| !isCurrent\(\)/);
  assert.match(gate, /publishOutcome\(attempt\.expireIfDue\(\)\)/);
  assert.match(gate, /attempt\.view\(\)\.deadline - performance\.now\(\)/);
  assert.match(gate, /unsubscribeVerification\(\);\s*publishOutcome\(outcome, nextState\)/);
  assert.match(gate, /attempt\.cancel\(\);\s*unsubscribeVerification\(\)/);
  assert.doesNotMatch(gate, /attempt\.timeout\(|Date\.now\(|setInterval/);
});

test("generic LoadingState no longer carries the startup animation variant", () => {
  const loadingState = source("src/components/LoadingState.tsx");

  assert.match(loadingState, /type LoadingStateProps = Readonly<\{[\s\S]*?description\?: string;[\s\S]*?title: string;/);
  assert.doesNotMatch(loadingState, /variant=|StatusBar|Animated|AccessibilityInfo|startup/);
  assert.match(loadingState, /showLogo\?: boolean/);
  assert.match(loadingState, /<PatternlyMark decorative/);
  assert.match(loadingState, /<SkeletonShape motion=\{motion\} style=\{styles\.statusBand\}/);
  assert.match(loadingState, /useSkeletonGlassMotion\(\)/);
  assert.match(loadingState, /accessibilityRole="progressbar"[\s\S]*accessibilityState=\{\{ busy: true \}\}/);
});
