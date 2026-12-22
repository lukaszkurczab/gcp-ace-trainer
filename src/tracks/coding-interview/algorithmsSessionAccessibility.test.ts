import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import i18n from "../../i18n";

import {
  complexityValueAccessibilityLabel,
  orderingMoveAccessibilityLabel,
} from "../../features/coding-interview/session/sessionAccessibility";

const translate = (key: string, values?: Record<string, string | number>) => i18n.t(key, { ...values, lng: "en" });

const source = (path: string) => readFileSync(path, "utf8");

const jsxOpenings = (text: string, tagName: string): readonly string[] => {
  const file = ts.createSourceFile("screen.tsx", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const openings: string[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(file) === tagName) {
      openings.push(node.getText(file));
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return openings;
};

test("session control labels identify the dimension, ordering position, and command", () => {
  assert.equal(orderingMoveAccessibilityLabel("Partition around the pivot", 2, 5, "up", translate), "Move Partition around the pivot, position 3 of 5, up");
  assert.equal(orderingMoveAccessibilityLabel("Merge the runs", 4, 5, "down", translate), "Move Merge the runs, position 5 of 5, down");
  assert.equal(complexityValueAccessibilityLabel("Worst case time", "O(n log n)"), "Worst case time: O(n log n)");
  assert.equal(orderingMoveAccessibilityLabel("Podziel tablicę", 0, 3, "down", (key, values) => i18n.t(key, { ...values, lng: "pl" })), "Przesuń Podziel tablicę, pozycja 1 z 3, w dół");
});

test("coding review pending keeps SessionShell navigation while using neutral response anatomy", () => {
  const review = source("src/features/practice/AlgorithmsPracticeReviewScreen.tsx");

  assert.match(review, /export function AlgorithmsPracticeReviewLoadingSkeleton\(\)/);
  assert.match(review, /<SessionShell headerAction=\{headerAction\} modeLabel=\{t\("Answer review"\)\}><AlgorithmsPracticeReviewLoadingSkeleton \/><\/SessionShell>/);
  assert.match(review, /accessibilityRole="progressbar"[\s\S]*?accessibilityState=\{\{ busy: true \}\}/);
  assert.match(review, /algorithms-practice-review-loading-question/);
  assert.match(review, /algorithms-practice-review-loading-response/);
  assert.match(review, /algorithms-practice-review-loading-feedback/);
});

test("interactive Algorithms session controls use real 48-point minimum geometry without hit-area substitutes", () => {
  const answerOption = source("src/components/AnswerOption.tsx");
  const button = source("src/components/Button.tsx");
  const practiceControls = source("src/features/practice/PracticeResponseControls.tsx");
  const feedback = source("src/features/practice/PracticeFeedbackBlock.tsx");
  const detailsDisclosure = source("src/components/DetailsDisclosure.tsx");
  const simulation = source("src/features/simulation/SimulationSessionSurface.tsx");
  const surfaces = `${answerOption}\n${practiceControls}\n${feedback}`;

  assert.match(answerOption, /option: \{[^}]*borderWidth:\s*1\.5[^}]*minHeight:\s*54[^}]*padding:/);
  assert.match(answerOption, /letterBadge:\s*\{[^}]*minHeight:\s*24[^}]*minWidth:\s*24/);
  assert.match(answerOption, /letterText:\s*\{[^}]*fontSize:\s*12[^}]*lineHeight:\s*16/);
  assert.match(answerOption, /<Text(?:\s+key=\{[^>]*\})?\s+maxFontSizeMultiplier=\{2\}/);
  assert.match(button, /base:\s*\{[\s\S]*?minHeight:\s*48[\s\S]*?minWidth:\s*48/);
  assert.match(answerOption, /<Text(?:\s+key=\{[^>]*\})?\s+maxFontSizeMultiplier=\{2\}\s+style=\{\[styles\.letterText, resultTone, resultFill \? styles\.onFill : null\]\}>\{letter\}<\/Text>/);
  assert.match(practiceControls, /moveButton:\s*\{[^}]*minHeight:\s*48[^}]*minWidth:\s*48/);
  // UI-22: dimension values reuse the AnswerOption card (minHeight 54, asserted above) instead of a chip style.
  assert.match(practiceControls, /OptionComponent=\{AnswerOption\}/);
  assert.match(feedback, /<DetailsDisclosure expanded=\{detailsOpen\}/);
  assert.match(feedback, /<Text key=\{`reason-label:\$\{fontScale\}`\} maxFontSizeMultiplier=\{2\} style=\{styles\.reasonLabel\}/);
  assert.match(feedback, /maxFontSizeMultiplier=\{2\} style=\{styles\.reason\}/);
  assert.match(detailsDisclosure, /toggle:\s*\{[^}]*minHeight:\s*48/);
  assert.match(detailsDisclosure, /label:\s*\{[^}]*color:\s*palette\.textSecondary/);
  assert.match(feedback, /feedbackCard:\s*\{[^}]*backgroundColor:\s*palette\.surface[^}]*borderColor:\s*palette\.border[^}]*borderRadius:\s*radius\.xl[^}]*borderWidth:\s*1[^}]*gap:\s*spacing\.md[^}]*padding:\s*spacing\.lg/);
  assert.match(feedback, /detailsDivider:\s*\{[^}]*backgroundColor:\s*palette\.border[^}]*height:\s*StyleSheet\.hairlineWidth/);
  assert.match(feedback, /details:\s*\{[^}]*gap:\s*spacing\.md[^}]*paddingTop:\s*spacing\.xs/);
  assert.match(feedback, /detailsOpen \?/);
  assert.match(feedback, /styles\.detailsSection/);
  assert.doesNotMatch(feedback, /detailsSection:\s*\{[^}]*\bheight\s*:/);
  assert.match(simulation, /layout=\{projection\.confirmation \? "simulationConfirmation" : savedResponse \? "simulationSaved" : "simulation"\}/);
  assert.match(simulation, /variant=\{savedResponse \? "simulationSaved" : "simulation"\}/);
  assert.doesNotMatch(surfaces, /hitSlop/);
  assert.doesNotMatch(surfaces, /(?:moveButton|valueOption|detailsToggle|position):\s*\{[^}]*(?:height|width):\s*(?:32|36|40)\b/);
});

test("simulation accessibility respects motion, focus, and touch-target constraints", () => {
  const navigator = source("src/features/simulation/navigator/SimulationQuestionNavigator.tsx");

  assert.match(navigator, /AccessibilityInfo\.isReduceMotionEnabled\(\)/);
  assert.match(navigator, /AccessibilityInfo\.addEventListener\("reduceMotionChanged", setReduceMotion\)/);
  assert.match(navigator, /<Modal animationType=\{reduceMotion \? "none" : "slide"\}/);
  assert.match(navigator, /<View accessibilityViewIsModal style=\{\[styles\.sheet, \{ paddingBottom: Math\.max\(spacing\.md, insets\.bottom\) \}\]\}>/);
  assert.match(navigator, /<View accessible accessibilityLiveRegion="polite" accessibilityRole="alert" style=\{styles\.feedbackMessage\}>/);
  assert.doesNotMatch(navigator, /<View accessibilityLiveRegion="polite" accessibilityRole="alert" style=\{\[styles\.feedback[\s\S]*?<Button/);
});

test("canonical session surfaces expose deterministic state and do not group interactive descendants", () => {
  const button = source("src/components/Button.tsx");
  const shell = source("src/features/coding-interview/session/SessionShell.tsx");
  const practice = source("src/features/practice/PracticeResponseControls.tsx");
  const practiceSurface = source("src/features/practice/PracticeSessionSurface.tsx");
  const simulation = source("src/features/simulation/SimulationSessionSurface.tsx");

  assert.match(button, /accessibilityState=\{\{ \.\.\.accessibilityState, busy: loading, disabled: isDisabled \}\}/);
  assert.match(practice, /orderingMoveAccessibilityLabel\(elementLabel, index, total, direction, t\)/);
  assert.match(practice, /accessibilityLabel=\{correctness \? `\$\{option\.text\}\. \$\{t\(correctness\)\}` : option\.text\}/);
  assert.match(practice, /accessibilityState=\{\{ checked: selected, disabled: !editable \}\}/);
  assert.match(practice, /accessibilityValue=\{correctness \? \{ text: t\(correctness\) \} : undefined\}/);
  assert.match(simulation, /accessibilityLabel=\{option\.label\} accessibilityRole=\{role\} accessibilityState=\{\{ checked: option\.selected \}\}/);
  assert.match(simulation, /control\.selectionMode === "single" \? "radio" : "checkbox"/);
  assert.match(simulation, /accessibilityRole=\{role\} accessibilityState=\{\{ checked: option\.selected \}\}/);
  assert.match(practiceSurface, /const message = t\(notice\.message\);[\s\S]*accessible accessibilityLabel=\{message\} accessibilityLiveRegion="polite" accessibilityRole="alert"/);
  assert.match(practiceSurface, /name="alert-triangle"/);
  assert.match(practiceSurface, /noticeError:\s*\{[\s\S]*?backgroundColor:\s*palette\.elevatedSurface[\s\S]*?gap:\s*spacing\.md[\s\S]*?padding:\s*spacing\.lg/);
  assert.match(practiceSurface, /props\.phase === "completing" \? <CompletingNotice \/> : null/);
  assert.match(practiceSurface, /<LoadingState description=\{t\("Preparing your summary\."\)\} title=\{t\("Finishing this session…"\)\} \/>/);
  assert.match(practiceSurface, /export function PracticeSessionLoadingSkeleton\(\)[\s\S]*?accessibilityRole="progressbar"[\s\S]*?practiceSessionLoadingQuestion[\s\S]*?practiceSessionLoadingResponse/);
  assert.match(practiceSurface, /<SkeletonShape motion=\{motion\}/);
  assert.match(practiceSurface, /accessibilityElementsHidden[\s\S]*?importantForAccessibility="no-hide-descendants"[\s\S]*?pointerEvents="none"/);
  assert.doesNotMatch(practiceSurface, /asyncIcon|asyncStatusLabel|asyncState|asyncSpacer|rotate-ccw|t\("LOADING"\)/);
  assert.match(practiceSurface, /completingActions:\s*\{\s*minHeight:\s*48\s*\}/);
  assert.match(simulation, /const message = t\(notice\.message\);[\s\S]*accessible accessibilityLabel=\{message\} accessibilityLiveRegion="polite" accessibilityRole="alert"/);
  assert.match(shell, /accessibilityLabel=\{timer\?\.accessibilityLabel\} accessibilityRole=\{timer \? "timer" : undefined\}/);
  assert.match(shell, /accessibilityLabel=\{position\?\.accessibilityLabel\}/);
  assert.match(shell, /accessibilityLabel=\{verifiedProgress === null \? undefined : t\("Session progress"\)\}/);
  assert.match(shell, /accessibilityRole=\{verifiedProgress === null \? undefined : "progressbar"\}/);
  assert.doesNotMatch(practice, /<View[^>]*(?:accessible|accessibilityRole|accessibilityLabel)[^>]*style=\{styles\.stack\}/);
  assert.doesNotMatch(simulation, /<View[^>]*(?:accessible|accessibilityRole|accessibilityLabel)[^>]*style=\{styles\.controls\}/);
});

test("practice exit makes abandonment a single explicit decision in a modal", () => {
  const practiceSurface = source("src/features/practice/PracticeSessionSurface.tsx");

  assert.match(practiceSurface, /<Modal animationType="fade" onRequestClose=\{onDismiss\} transparent visible>/);
  assert.match(practiceSurface, /<Pressable accessibilityLabel=\{t\("Keep learning"\)\} accessibilityRole="button" onPress=\{onDismiss\} style=\{styles\.modalDismissArea\} \/>/);
  assert.match(practiceSurface, /import \{ Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions \} from "react-native";/);
  assert.match(practiceSurface, /<Pressable[\s\S]*?modalDismissArea[\s\S]*?<View accessibilityViewIsModal style=\{styles\.exitModalSheet\}>[\s\S]*?<ScrollView/);
  assert.match(practiceSurface, /styles\.modalBackdrop, \{ paddingTop: Math\.max\(insets\.top, spacing\.sm\) \}/);
  assert.match(practiceSurface, /<ScrollView[\s\S]*?alwaysBounceVertical=\{false\}[\s\S]*?bounces=\{false\}[\s\S]*?contentContainerStyle=\{\[styles\.exitModalScrollContent, \{ paddingBottom: Math\.max\(insets\.bottom, spacing\.lg\) \}\]\}[\s\S]*?keyboardShouldPersistTaps="handled"[\s\S]*?showsVerticalScrollIndicator=\{false\}[\s\S]*?style=\{styles\.exitModalScroll\}\s*>/);
  assert.match(practiceSurface, /exitModalSheet:\s*\{[\s\S]*?maxHeight:\s*"100%"[\s\S]*?width:\s*"100%"/);
  assert.match(practiceSurface, /exitModalScroll:\s*\{[\s\S]*?flexShrink:\s*1[\s\S]*?width:\s*"100%"/);
  assert.match(practiceSurface, /exitModalSheet:\s*\{[^}]*backgroundColor:\s*palette\.bottomSheet\.surface[^}]*borderTopLeftRadius:\s*radius\.sheet[^}]*borderTopRightRadius:\s*radius\.sheet/);
  assert.match(practiceSurface, /<Text maxFontSizeMultiplier=\{2\} style=\{styles\.exitTitle\}>\{t\("Pause or end this session\?"\)\}<\/Text>/);
  assert.match(practiceSurface, /<View style=\{styles\.exitSheetActions\}>[\s\S]*?Keep learning[\s\S]*?Pause and resume later[\s\S]*?<\/View>[\s\S]*?<View style=\{styles\.exitDestructiveAction\}>[\s\S]*?copy\.destructiveLabel[\s\S]*?<\/ScrollView>/);
  assert.doesNotMatch(practiceSurface, /exitSurface|exitModalStack/);
  assert.match(practiceSurface, /<Button onPress=\{onLeave\} testID=\{sessionId \? runtimeSelectors\.session\.leaveAndResume\(sessionId\) : undefined\} variant="secondary">\{t\("Pause and resume later"\)\}<\/Button>/);
  assert.match(practiceSurface, /<Button labelStyle=\{styles\.exitDestructiveLabel\} onPress=\{onAbandon\} testID=\{sessionId \? runtimeSelectors\.session\.abandon\(sessionId\) : undefined\} variant="ghost">\{t\(copy\.destructiveLabel\)\}<\/Button>/);
  assert.match(practiceSurface, /exitDestructiveLabel:\s*\{ color:\s*palette\.danger \}/);
  assert.match(practiceSurface, /variant=\{props\.retryVariant \?\? "secondary"\}/);
  assert.match(practiceSurface, /import \{ getPracticeSessionExitCopy \} from "\.\/practiceSessionExitCopy";/);
  assert.match(practiceSurface, /const copy = getPracticeSessionExitCopy\(trackId\);/);
  assert.doesNotMatch(practiceSurface, /abandon_confirmation|onRequestAbandon|AbandonSurface/);
  assert.doesNotMatch(practiceSurface, /KeyboardAvoidingView/);
});

test("standalone practice conflict and unavailable states respect both safe-area edges", () => {
  const screen = source("src/features/practice/PracticeSessionScreen.tsx");
  const standaloneScreens = jsxOpenings(screen, "Screen");

  assert.equal(standaloneScreens.length, 5);
  for (const attributes of standaloneScreens) {
    assert.match(attributes, /edges=\{\["top", "bottom"\]\}/);
  }
});

test("large text can grow session chrome and controls without fixed interactive heights", () => {
  const shell = source("src/features/coding-interview/session/SessionShell.tsx");
  const practice = source("src/features/practice/PracticeResponseControls.tsx");
  const simulation = source("src/features/simulation/SimulationSessionSurface.tsx");

  assert.match(shell, /topBar:\s*\{[\s\S]*?minHeight:\s*20/);
  assert.doesNotMatch(shell, /numberOfLines=\{?1\}?/);
  assert.doesNotMatch(shell, /topBar:\s*\{[^}]*\bheight:\s*56/);
  assert.match(practice, /orderRow:\s*\{[^}]*alignItems:\s*"flex-start"/);
  assert.match(practice, /orderRow:\s*\{[^}]*flexWrap:\s*"wrap"/);
  assert.match(simulation, /orderRow:\s*\{[^}]*alignItems:\s*"flex-start"/);
  assert.match(simulation, /orderRow:\s*\{[^}]*flexWrap:\s*"wrap"/);
});

test("bottom navigation preserves one-line visual labels while keeping every tab semantically named", () => {
  const bottomNavigation = source("src/components/BottomTabBar.tsx");
  assert.match(bottomNavigation, /accessibilityRole="tab"/);
  assert.match(bottomNavigation, /accessibilityLabel=\{item\.label\}/);
  assert.match(bottomNavigation, /numberOfLines=\{1\}/);
  assert.match(bottomNavigation, /adjustsFontSizeToFit/);
  assert.match(bottomNavigation, /maxFontSizeMultiplier=\{2\}/);
  assert.match(bottomNavigation, /height:\s*2/);
  assert.match(bottomNavigation, /width:\s*20/);
  assert.match(bottomNavigation, /tabButtonPressed/);
});

test("bottom navigation uses theme-appropriate separators without altering the light overlay", () => {
  const tokens = source("src/theme/tokens.ts");
  const bottomNavigation = source("src/components/BottomTabBar.tsx");
  assert.match(tokens, /light:[\s\S]*?navigation:\s*\{[\s\S]*?border:\s*"#F1F5F9"/);
  assert.match(tokens, /dark:[\s\S]*?navigation:\s*\{[\s\S]*?border:\s*"#1E293B"/);
  assert.match(bottomNavigation, /borderColor:\s*palette\.navigation\.border/);
});

test("Practice Hub keeps the quiet-layered recommendation readable at large text and removes the competing stats card", () => {
  const practiceHub = source("src/features/practice/PracticeHubScreen.tsx");

  assert.match(practiceHub, /<Card variant="layered" style=\{styles\.heroCard\}>/);
  assert.match(practiceHub, /heroHeadingLargeText:\s*\{[^}]*flexDirection:\s*"column"/);
  assert.doesNotMatch(practiceHub, /statsHeader|statsMetric/);
});

test("Practice Hub retains its mode layout and canonical ownership", () => {
  const practiceHub = source("src/features/practice/PracticeHubScreen.tsx");
  const listRow = source("src/components/ListRow.tsx");

  assert.match(practiceHub, /screenContent:\s*\{[\s\S]*?gap:\s*18/);
  assert.match(practiceHub, /pageIntro:\s*\{[\s\S]*?gap:\s*18/);
  assert.match(practiceHub, /heroCard:\s*\{[\s\S]*?borderColor:\s*colorWithOpacity\(palette\.primary, 0\.28\)[\s\S]*?gap:\s*spacing\.lg[\s\S]*?shadowOpacity:\s*0\.22[\s\S]*?shadowRadius:\s*40/);
  assert.match(practiceHub, /heroText:\s*\{[\s\S]*?gap:\s*6/);
  assert.match(practiceHub, /heroHeading:\s*\{[\s\S]*?minHeight:\s*24/);
  assert.match(practiceHub, /heroTitle:\s*\{[\s\S]*?fontSize:\s*20[\s\S]*?lineHeight:\s*24/);
  assert.match(practiceHub, /heroDetail:\s*\{[\s\S]*?fontSize:\s*13\.5[\s\S]*?lineHeight:\s*19/);
  assert.match(practiceHub, /heroActions:\s*\{[\s\S]*?gap:\s*spacing\.lg/);
  assert.match(practiceHub, /cardRail:\s*\{[\s\S]*?height:\s*44[\s\S]*?top:\s*19/);
  assert.match(practiceHub, /sectionHeader:\s*\{[\s\S]*?paddingTop:\s*6/);
  // UI-42: the section header is the shared SectionLabel (typography.sectionLabel: 13/16, 700, uppercase).
  assert.match(practiceHub, /<SectionLabel title=\{t\("More ways to practice"\)\} \/>/);
  assert.doesNotMatch(practiceHub, /<SectionHeader/);
  assert.doesNotMatch(practiceHub, /<Icon color=\{palette\.primary\} name="chevron-right" size=\{16\}/);
  assert.match(practiceHub, /modeList:\s*\{[\s\S]*?borderRadius:\s*18[\s\S]*?backgroundColor:\s*palette\.elevatedSurface/);
  assert.match(practiceHub, /<IconTile iconSize=\{24\} name=\{mode\.icon\} size=\{32\} tone=\{mode\.enabled \? \(isCodingInterviewTrack \? "settings" : mode\.tone\) : "muted"\} \/>/);
  assert.match(practiceHub, /<Icon color=\{palette\.textMuted\} name="chevron-right" size=\{20\} \/>/);
  assert.match(practiceHub, /<ListRow[\s\S]*?variant="grouped"/);
  assert.match(listRow, /groupedCopy:\s*\{[\s\S]*?gap:\s*spacing\.xxs/);
  assert.match(listRow, /groupedDetail:\s*\{[\s\S]*?typography\.listRowDetail/);
  const actionStyle = practiceHub.match(/settingsActionText:\s*\{([^}]+)\}/)?.[1];
  assert.ok(actionStyle, "settings action retains its named text role");
  assert.match(actionStyle, /color:\s*palette\.primary/);
  assert.match(actionStyle, /fontWeight:\s*"500"/);
  const fontSize = Number(actionStyle.match(/fontSize:\s*(\d+(?:\.\d+)?)/)?.[1]);
  const lineHeight = Number(actionStyle.match(/lineHeight:\s*(\d+(?:\.\d+)?)/)?.[1]);
  assert.ok(fontSize > 0 && lineHeight >= fontSize, "the action text has a positive size and room for its line");
  assert.doesNotMatch(actionStyle, /\bheight:/);
  const actionText = jsxOpenings(practiceHub, "Text").find((opening) => /style=\{styles\.settingsActionText\}/.test(opening));
  assert.ok(actionText);
  assert.match(actionText, /maxFontSizeMultiplier=\{2\}/);
  assert.doesNotMatch(actionText, /numberOfLines|adjustsFontSizeToFit/);
  const settingsAction = jsxOpenings(practiceHub, "Pressable").find((opening) => /styles\.settingsAction,/.test(opening));
  assert.ok(settingsAction);
  assert.match(settingsAction, /accessibilityRole="button"/);
  assert.match(practiceHub, /buildPracticeModes\(activeTrack, hasReviewEvidence\)/);
});

test("Practice Question Shell keeps the Figma prompt-to-answer rhythm", () => {
  const surface = source("src/features/practice/PracticeSessionSurface.tsx");

  assert.match(source("src/features/practice/PracticeQuestionCard.tsx"), /<QuestionBlock action=\{questionLabelAction\}/);
  assert.match(source("src/features/practice/QuestionBlock.tsx"), /<Card [\s\S]*accessibilityRole="header"[^\n]*t\("Question"\)/, "UI-65: one card per question, heading only for screen readers");
  assert.match(surface, /questionAndResponse:\s*\{\s*gap:\s*spacing\.md\s*\}/);
});

test("compact certification exam keeps flag, navigator and guarded footer actions accessible", () => {
  const exam = source("src/features/exam/ExamScreen.tsx");
  // 475b1e5b moved the flag from the navigation header into the question card label action.
  assert.match(exam, /const flagAction = headerProjection \? <FlagToggle disabled=\{headerFlagDisabled\} flagged=\{headerFlagged\} onPress=\{\(\) => void toggleFlag\(\)\}/);
  assert.match(exam, /<PracticeQuestionCard [^\n]*questionLabelAction=\{flagAction\}/);
  assert.match(exam, /const headerFlagDisabled = actionPending \|\| !headerProjection \|\| isExamResolutionRequired\(headerProjection\)/);
  const toggle = source("src/components/FlagToggle.tsx");
  assert.match(toggle, /accessibilityLabel=\{t\(flagged \? "Remove flag" : "Flag question"\)\}/);
  assert.match(toggle, /accessibilityRole="button"/);
  assert.match(toggle, /accessibilityState=\{\{ selected: flagged, disabled \}\}/);
  const shell = jsxOpenings(exam, "SessionShell").find((opening) => /layout="exam"/.test(opening));
  assert.ok(shell);
  assert.match(shell, /onPositionPress=\{\(\) => setNavigatorVisible\(true\)\}/);
  assert.match(shell, /positionDisabled=\{actionPending \|\| resolutionRequired\}/);
  assert.match(shell, /positionAccessibilityLabel=\{`\$\{t\("Question navigator"\)\}/);
  const footer = shell.slice(shell.indexOf("actionBar="), shell.indexOf('layout="exam"'));
  assert.match(exam, /const stepDisabled = \(actionPending && !writeInFlight\) \|\| resolutionRequired;/);
  assert.match(footer, /disabled=\{stepDisabled \|\| projection\.ordinal === 1\}[\s\S]*?stepTo\(projection\.ordinal - 2\)[\s\S]*?t\("Previous"\)/);
  assert.match(footer, /projection\.ordinal === projection\.total \? \([\s\S]*?disabled=\{actionPending \|\| resolutionRequired\}[\s\S]*?setFinishVisible\(true\)[\s\S]*?t\("Finish exam"\)[\s\S]*?\) : \([\s\S]*?disabled=\{stepDisabled\}[\s\S]*?stepTo\(projection\.ordinal\)[\s\S]*?t\("Next"\)/);
  assert.match(exam, /navigationActions:\s*\{\s*flexDirection:\s*"row"/);
  assert.match(exam, /visible=\{navigatorVisible && !resolutionRequired\}/);
  assert.match(exam, /visible=\{finishVisible && !resolutionRequired\}/);
  assert.doesNotMatch(exam, /examActions/);
});

test("practice runtime selectors are derived from the canonical session projection without entering speech labels", () => {
  const screen = source("src/features/practice/PracticeSessionScreen.tsx");
  const surface = source("src/features/practice/PracticeSessionSurface.tsx");
  const controls = source("src/features/practice/PracticeResponseControls.tsx");
  const feedback = source("src/features/practice/PracticeFeedbackBlock.tsx");

  assert.match(screen, /itemId: projection\.item\.questionId/);
  assert.match(screen, /actualLength: projection\.session\.actualLength/);
  assert.match(screen, /feedbackTiming: feedbackTiming\(projection\.session\.configurationSnapshot\.feedbackMode\)/);
  assert.match(screen, /ordinal: projection\.position\.current/);
  assert.match(screen, /roadmapNodeId: projection\.roadmapNodeId/);
  assert.doesNotMatch(screen, /itemId:\s*projection\.prompt/);

  assert.match(surface, /runtimeSelectors\.session\.root\(props\.runtimeIdentity\.sessionId\)/);
  assert.match(surface, /runtimeSelectors\.session\.counter\(props\.runtimeIdentity\.sessionId, props\.runtimeIdentity\.ordinal, props\.runtimeIdentity\.actualLength\)/);
  assert.match(surface, /runtimeSelectors\.session\.configuration\(props\.runtimeIdentity\.sessionId, props\.runtimeIdentity\.actualLength, props\.runtimeIdentity\.feedbackTiming\)/);
  assert.match(source("src/features/practice/PracticeQuestionCard.tsx"), /runtimeSelectors\.session\.question\(question\.itemId\)/);
  assert.match(surface, /runtimeSelectors\.session\.submit\(props\.runtimeIdentity\.itemId\)/);
  assert.match(surface, /runtimeSelectors\.session\.continue\(props\.runtimeIdentity\.itemId\)/);
  assert.match(surface, /runtimeSelectors\.session\.leaveAndResume\(sessionId\)/);
  assert.match(controls, /runtimeSelectors\.session\.option\(itemId, option\.id\)/);
  assert.match(controls, /runtimeSelectors\.session\.complexityValue\(itemId, dimension\.id, value\.id\)/);
  assert.match(feedback, /runtimeSelectors\.session\.result\(itemId, feedback\.result\)/);
  assert.match(feedback, /accessibilityLabel=\{`\$\{t\("Answer explanation\."\)\} \$\{feedback\.reason\}`\}/);
  assert.match(feedback, /reasonLabel:\s*\{[^}]*fontSize:\s*12[^}]*lineHeight:\s*16/);
  assert.match(feedback, /feedbackCard:\s*\{[^}]*borderRadius:\s*radius\.xl[^}]*borderWidth:\s*1/);
  assert.doesNotMatch(feedback, /reasonLabel:\s*\{[^}]*typography\.caption/);
  assert.doesNotMatch(`${surface}\n${controls}\n${feedback}`, /accessibilityLabel=\{[^}]*runtimeSelectors/);
});
