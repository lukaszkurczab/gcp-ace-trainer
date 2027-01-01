import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const presentation = readFileSync("src/content/application/startupPreparationSurfaces.tsx", "utf8");
const source = readFileSync("src/content/application/ContentPreparationGate.tsx", "utf8");
const preparationGate = readFileSync("src/application/account/ProfileStoragePreparationGate.tsx", "utf8");
const surface = readFileSync("src/content/application/EncryptedStorageRecoverySurface.tsx", "utf8");
const exactMissingActorFence = readFileSync("src/application/exactMissingActorFence.ts", "utf8");
const accountProvider = readFileSync("src/application/account/AccountSessionProvider.tsx", "utf8");
const homeScreen = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
const homeTab = readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8");
const simulationScreen = readFileSync("src/features/simulation/DesignInterviewSimulationScreens.tsx", "utf8");

test("production content preparation strictly verifies the installed package inventory before resuming", () => {
  const prepareContent = source.slice(source.indexOf("return bootstrapApplication("), source.indexOf("async () => {\n          setPhase(\"resuming-session\")"));
  const assertVerificationSequence = (candidate: string) => {
    // The named observer may precede verification; its statement must end before the awaited call.
    assert.match(candidate, /try \{\s*(?:unsubscribeVerification = contentPackageRuntimeOwner\.subscribeBundledVerification\(\{(?:(?!\}\);)[\s\S])*\}\);\s*)?await contentPackageRuntimeOwner\.verifyBundledPackages\(\);\s*\}\s*finally \{ endBundledTrace\(\); \}\s*const endInstalledTrace = beginStartupSpan\("installed_inventory"\);\s*try \{ await contentPackageRuntimeOwner\.verifyInstalledPackages\(\); \}\s*finally \{ endInstalledTrace\(\); \}/);
    assert.doesNotMatch(candidate, /\bcatch\b/);
    assert.doesNotMatch(candidate, /\bresumeActiveSession\b/);
  };
  assertVerificationSequence(prepareContent);

  const bundled = "await contentPackageRuntimeOwner.verifyBundledPackages();";
  const installed = "await contentPackageRuntimeOwner.verifyInstalledPackages();";
  for (const [name, broken] of [
    ["bundled verification is not awaited", prepareContent.replace(bundled, bundled.replace("await ", ""))],
    ["installed verification is not awaited", prepareContent.replace(installed, installed.replace("await ", ""))],
    ["bundled verification is removed", prepareContent.replace(bundled, "")],
    ["installed verification runs first", prepareContent.replace(bundled, "SWAP_VERIFICATION").replace(installed, bundled).replace("SWAP_VERIFICATION", installed)],
    ["verification failure is swallowed", prepareContent.replace(bundled, "await contentPackageRuntimeOwner.verifyBundledPackages().catch(() => undefined);")],
    ["outer preparation failure is swallowed", prepareContent.replace("return (async () => {", "return (async () => {\ntry {").replace("})();", "} catch {}\n})();")],
    ["preparation resumes the active session", prepareContent.replace("return (async () => {", "return (async () => {\nawait lifecycle.resumeActiveSession();")],
  ] as const) {
    assert.notEqual(broken, prepareContent, name);
    assert.throws(() => assertVerificationSequence(broken), assert.AssertionError, name);
  }
});

test("F01 blocking operational reasons use the safe translated learner projection", () => {
  assert.match(source, /description=\{t\(startupFailureCopy\(state.reason\)\)\}/u);
});

test("lost-key recovery uses the typed failure code and the canonical hold-to-remove operation", () => {
  assert.match(preparationGate, /storageFailureCode === "encrypted_storage_key_missing"/);
  assert.match(preparationGate, /removeUnavailableEncryptedStorage\(\)/);
  assert.match(preparationGate, /removalInFlight\.current/);
  assert.match(surface, /<HoldToConfirmButton/);
  assert.match(surface, /hint=\{t\("Hold for at least 3 seconds, then release\. Releasing early cancels\."\)\}/);
  assert.doesNotMatch(surface, /<Text[^>]*>[^<]*\{t\("Hold for at least 3 seconds/u);
  assert.match(surface, /variant="destructive"/);
  assert.match(surface, /PatternlyMark decorative size=\{36\}/);
  assert.match(surface, /accessibilityLabel=\{t\("Hold to remove unavailable data"\)\}/);
  assert.match(surface, />\s*\{t\("Hold to remove unavailable data"\)\}\s*<\/HoldToConfirmButton>/); // UI-78
  assert.match(surface, /accessibilityLabel=\{t\("Hold to retry removal"\)\}/);
  assert.doesNotMatch(source, /setConfirmUnavailableDataRemoval/);
  assert.doesNotMatch(source, /clearPatternlyLocalHistory/);
});

test("lost-key recovery keeps removal, success, error, and bootstrap transitions explicit", () => {
  const removal = preparationGate.slice(preparationGate.indexOf("const removeUnavailableData"), preparationGate.indexOf("const lostKey"));
  assert.match(removal, /setRecoveryStatus\("removing"\)/);
  assert.match(removal, /if \(!await presented\) \{\s*if \(mounted\.current && removalAttempt\.current === attempt\) setRecoveryStatus\("base"\)/);
  assert.match(removal, /if \(!mounted\.current \|\| removalAttempt\.current !== attempt\) return;\s*await removeUnavailableEncryptedStorage\(\);\s*if \(!mounted\.current \|\| removalAttempt\.current !== attempt\) return;/);
  assert.match(removal, /await removeUnavailableEncryptedStorage\(\)/);
  assert.match(removal, /setRecoveryStatus\("success"\)/);
  assert.match(removal, /setRecoveryStatus\("error"\)/);
  assert.doesNotMatch(removal, /retry\(\)/);
  assert.match(preparationGate, /onContinue=\{retry\}/);
  assert.match(preparationGate, /onRetryBootstrap=\{retryLostKeyPreparation\}/);
  assert.match(preparationGate, /canRetry=\{canStartManualRetry\(manualRetry\.current\)\}/);
  assert.match(preparationGate, /retryLimitReached=\{manualRetry\.current\.failedAttempts >= 5\}/);
  assert.match(preparationGate, /onReturn=\{\(\) => \{ setRecoveryStatus\("base"\); \}\}/);
  assert.doesNotMatch(source, /encrypted_storage_key_missing|EncryptedStorageRecoverySurface/u);
});

test("manual lost-key retries are process-local and automatic bootstrap does not spend the limit", () => {
  assert.match(preparationGate, /const manualRetry = useRef\(createManualRetryLimit\(\)\)/);
  assert.match(preparationGate, /settleManualRetry\(manualRetry\.current, false\)/);
  assert.match(preparationGate, /const retryLostKeyPreparation = \(\) => \{\s*if \(!reserveManualRetry\(manualRetry\.current\)\) return;/);
  assert.match(surface, /You’ve reached the retry limit/);
  assert.doesNotMatch(surface, /Hold for at least 3 seconds, then release[^<]*<\/Text>/u);
});

test("development URLs defer only during loading and terminal bootstrap consumes them as unavailable", () => {
  const urlEffect = source.slice(source.indexOf("useEffect(() => {\n    // Reset URLs"), source.indexOf("const retry = () =>"));
  assert.match(urlEffect, /if \(state\.kind === "loading"\) \{\s*pendingRuntimeAuditabilityUrl\.current = url;\s*return;\s*\}/u);
  assert.match(urlEffect, /if \(!lifecycleReady\.current\) \{\s*pendingRuntimeAuditabilityUrl\.current = null;\s*if \(url === DEVELOPMENT_RESET_LEARNING_STATE_URL\) setDevelopmentResetUnavailable\(true\);\s*return;\s*\}/u);
  assert.match(urlEffect, /if \(state\.kind !== "loading" && pendingRuntimeAuditabilityUrl\.current\) \{\s*const queuedUrl = pendingRuntimeAuditabilityUrl\.current;\s*pendingRuntimeAuditabilityUrl\.current = null;\s*if \(lifecycleReady\.current\) void apply\(queuedUrl\);\s*else if \(queuedUrl === DEVELOPMENT_RESET_LEARNING_STATE_URL\) setDevelopmentResetUnavailable\(true\);\s*\}/u);
  assert.match(urlEffect, /Linking\.addEventListener\("url", \(\{ url \}\) => \{ void apply\(url\); \}\)/u);
  assert.match(source, /setDevelopmentResetUnavailable\(true\)/u);
  assert.doesNotMatch(urlEffect, /must also be available after bootstrap has reported a blocking/u);
});

test("recovery surface centers recovery states and gives success its own concise layout", () => {
  assert.match(surface, /status === "removing"/);
  assert.match(surface, /Animated\.timing\(removingOpacity/);
  assert.match(surface, /const onPresentationComplete = onRemovingPresentedRef\.current;\s*animation\.start\(\(\{ finished \}\) => \{ onPresentationComplete\(finished\); \}\)/);
  assert.match(surface, /status === "success"/);
  // Each status is its own layout (UI-37): success, removing, error and base never share a block.
  assert.match(surface, /if \(success\) \{[\s\S]*?styles\.successContent[\s\S]*?\} else if \(removing\) \{[\s\S]*?styles\.removingContent[\s\S]*?\} else if \(failed\) \{[\s\S]*?styles\.failureContent[\s\S]*?\} else \{[\s\S]*?styles\.recoveryContent/);
  const successStart = surface.indexOf("if (success) {");
  const successBranch = surface.slice(successStart, surface.indexOf("} else if (removing) {", successStart));
  assert.match(successBranch, /encryptedStorageContinue/);
  assert.doesNotMatch(successBranch, /styles\.hero|encryptedStorageRetry|styles\.divider|Patternly can now open safely\./);
  assert.match(surface, /Removing unavailable data permanently deletes unsent sessions and Guest progress stored only on this device\./);
  assert.match(surface, /encryptedStorageRetry[\s\S]*?Removing unavailable data permanently deletes unsent sessions and Guest progress stored only on this device\./);
  assert.match(surface, /variant="destructive"/);
  assert.match(surface, /justifyContent: "center"/);
  assert.match(surface, /recoveryContent: \{ alignSelf: "stretch", flex: 1, gap: spacing\.xl, justifyContent: "center", minWidth: 0 \}/);
  assert.match(surface, /title: \{ \.\.\.typography\.heading, alignSelf: "stretch", color: palette\.textPrimary, minWidth: 0, textAlign: "center" \}/);
  assert.match(surface, /brandText: \{ \.\.\.typography\.heading, color: palette\.textPrimary, flexShrink: 1, minWidth: 0 \}/);
  assert.match(surface, /You can retry removal or return to the recovery options/);
  assert.match(surface, /\{canRetry \? <Button onPress=\{onRetryBootstrap\}/);
  assert.match(surface, /title=\{t\("We couldn’t remove the data"\)\}/);
  assert.match(surface, /<Text accessibilityRole="header" maxFontSizeMultiplier=\{2\} style=\{styles\.title\}>\{t\("Removing unavailable data"\)\}/);
  assert.match(surface, /status === "error"/);
  assert.match(surface, /accessibilityLiveRegion="assertive"/);
  assert.match(surface, /<ErrorState/);
  // The in-progress layout is a status: no brand, no retry, no hold button, no repeated base heading.
  const removingStart = surface.indexOf("} else if (removing) {");
  const removingBranch = surface.slice(removingStart, surface.indexOf("} else if (failed) {", removingStart));
  assert.match(removingBranch, /<ActivityIndicator/);
  assert.match(removingBranch, /Keep Patternly open while this finishes\./);
  assert.doesNotMatch(removingBranch, /HoldToConfirmButton|encryptedStorageRetry|PatternlyMark|Data on this device can’t be opened|<Button/);
  const failedStart = surface.indexOf("} else if (failed) {");
  const failedBranch = surface.slice(failedStart, surface.indexOf("} else {", failedStart));
  assert.match(failedBranch, /encryptedStorageHold[\s\S]*?encryptedStorageReturn/);
  assert.doesNotMatch(failedBranch, /encryptedStorageRetry|PatternlyMark|Data on this device can’t be opened/);
  assert.match(surface, /recoveryDeviceLocale\(Settings\.get\("AppleLanguages"\), Settings\.get\("AppleLocale"\)\)/);
  assert.match(surface, /i18n\.getFixedT\(locale, "common"\)/);
  assert.match(preparationGate, /recordDevelopmentStorageRemovalFailure\(error\)/);
  assert.doesNotMatch(surface, /Nothing else changed/);
  assert.doesNotMatch(source, /Unavailable local data could not be removed/);
  assert.match(surface, /accessibilityRole="header"/);
  assert.match(surface, /maxFontSizeMultiplier=\{2\}/);
  assert.doesNotMatch(surface, /EmptyState|SettingsBottomSheet|Modal/);
});

test("unavailable active content is a typed gate with explicit abandon and retry paths", () => {
  assert.match(source, /kind: "content_identity_unavailable"/);
  assert.match(source, /abandonUnavailableActiveTrainingSession\(sessionId\)/);
  assert.match(presentation, /runtimeSelectors\.content\.unavailableActive\(\)/);
  assert.match(presentation, /runtimeSelectors\.content\.unavailableActiveAbandon\(\)/);
  assert.match(presentation, /runtimeSelectors\.content\.unavailableActiveRetry\(\)/);
  assert.match(presentation, /Some questions in your unfinished session are no longer available/);
  assert.match(source, /setBootstrapRevision\(\(revision\) => revision \+ 1\)/);
  assert.doesNotMatch(source, /contentIdentityUnavailableRepository/);
});

test("exact-missing abandonment fences both local Guest and authenticated account ownership", () => {
  assert.match(source, /captureExactMissingActorAnchor\(\{[\s\S]*?profile: getActiveStorageProfileOrNull\(\)[\s\S]*?storage: getKeyValueStorage\(\)/u);
  assert.match(source, /captureExactMissingActorFenceAtConfirmation\(\{[\s\S]*?captureCurrentAuthenticatedActorFence: accountRef\.current\.captureCurrentAuthenticatedActorFence/u);
  assert.doesNotMatch(source, /inspectQ13ActorFence|exactMissingActorFence\.current/u);
  assert.match(accountProvider, /captureCurrentAuthenticatedActorFence,/u);
  assert.match(source, /readGuestInstallation: getGuestInstallation/u);
  assert.match(source, /hasGuestAccess,/u);
  assert.match(exactMissingActorFence, /profile\.kind === "guest"/u);
  assert.match(exactMissingActorFence, /currentInstallation|current\.localDatasetId/u);
  assert.match(exactMissingActorFence, /const actorAndScopeAreCurrent = \(\) => input\.currentActorKind\(\) === "guest"[\s\S]*?hasGuestAccess\(\)/u);
  assert.match(exactMissingActorFence, /const current = await readInstallation\(\);\s*return actorAndScopeAreCurrent\(\) && current\?/u);
  assert.match(exactMissingActorFence, /input\.currentActorKind\(\) === "authenticated"[\s\S]*?isCurrentAccountActor\(\)/u);
  assert.doesNotMatch(source, /validatePreparedGuestAccess/u);
});

test("Premium resume denials keep the verified app shell available without bootstrap diagnostics", () => {
  assert.match(source, /error instanceof TrainingApplicationFailure[\s\S]*?error\.code === "premium_entitlement_denied" \|\| error\.code === "premium_entitlement_unavailable"[\s\S]*?kind: "premium_resume_unavailable"/);
  assert.match(source, /captureHomeResumeActorFence\(\)/);
  assert.match(source, /resumeActorFence\?\.isCurrent\(\)/);
  assert.match(source, /state\.actorFence\.isCurrent\(\)/);
  assert.match(accountProvider, /captureHomeResumeActorFence = useCallback[\s\S]*?captureCurrentAuthenticatedActorFence\(\)[\s\S]*?isCurrentLocalOfflineActor\(current\)/);
  assert.match(source, /kind: "home_ready_resume_unavailable"/);
  assert.match(source, /clearAfterSuccessfulResume/);
  assert.match(source, /clearIfSessionChanged/);
  assert.doesNotMatch(source, /DevelopmentBootstrapDiagnostic|PatternlyBootstrap(Read|Resume)|resumeSubstage|console\.warn/);
});

test("the Premium resume notice stays bound to the exact active session and clears only after canonical resume", () => {
  assert.match(homeScreen, /unavailableResumeSession = homeResumeContext\?\.unavailable\?\.sessionId === data\.activeSession\?\.id \? data\.activeSession : null/);
  assert.match(homeScreen, /storedResumeUnavailableReason = homeResumeContext\?\.unavailable && homeResumeContext\.unavailable\.sessionId === homeActiveSession\?\.id[\s\S]*?homeResumeContext\.unavailable\.reason/);
  assert.match(homeScreen, /resumeUnavailableReason=\{resumeUnavailableReason\}/);
  assert.match(homeScreen, /const session = await resumeActiveTrainingSession\(\);[\s\S]*?homeResumeContext\?\.clearAfterSuccessfulResume\(session\.id\);[\s\S]*?navigation\.navigate/);
  const simulationRetry = homeScreen.slice(homeScreen.indexOf('if (action.modeId === "design-interview-simulation")'), homeScreen.indexOf("const admission = await account.authorizePremiumSessionStart()"));
  assert.match(simulationRetry, /homeResumeContext\?\.unavailable\?\.sessionId === action\.sessionId[\s\S]*?await resumeActiveTrainingSession\(\)[\s\S]*?buildDesignInterviewSimulationResumeRoute\(session\)/);
  assert.doesNotMatch(simulationRetry, /clearAfterSuccessfulResume/);
  assert.match(homeTab, /premiumResumeDenied = hasActiveSession && resumeUnavailableReason === "premium_entitlement_denied"/);
  assert.match(homeTab, /premiumResumeUnverified = hasActiveSession && resumeUnavailableReason === "premium_entitlement_unavailable"/);
  assert.match(homeTab, /decisionLabel = premiumResumeDenied[\s\S]*?hasActiveSession\s*\? "Resume session"/);
  assert.match(simulationScreen, /openDesignInterviewSimulation\([\s\S]*?\.then\(\(next\) => \{[\s\S]*?route\.params\.expectedSessionId === next\.session\.id[\s\S]*?clearAfterSuccessfulResume\(next\.session\.id\)/);
  assert.doesNotMatch(homeScreen, /clearAfterSuccessfulResume\([^\n]*\);\s*navigation\.navigate\(route\.name/);
});

test("legacy recovery URL cannot connect a preview to real storage callbacks", () => {
  assert.doesNotMatch(preparationGate, /parseStorageRecoveryAuditCommand|auditPresentation|Linking/);
  assert.match(preparationGate, /onRemove=\{\(\) => \{ void removeUnavailableData\(\); \}\}/);
  assert.match(preparationGate, /canRetry=\{canStartManualRetry\(manualRetry.current\)\}/);
});
