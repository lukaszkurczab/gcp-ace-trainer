import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ProfileReadFenceChangedError, renderSessionResultOverview, runActualResultScreen } from "./resultScorePresentationTestHarness.mjs";

test("actual Certification Practice result presents derived overall points and exact-N outcome diagnostics", async () => {
  const rendered = await runActualResultScreen();
  assert.match(rendered.text, /11\s+\/\s+22/);
  assert.doesNotMatch(rendered.text, /15\s+\/\s+22/);
  assert.match(rendered.text, /Points 11 \/ 22/);
  assert.match(rendered.text, /7 of 10 correct/);
  assert.match(rendered.text, /3 questions to review/);
  assert.match(rendered.text, /Correct 7/);
  assert.match(rendered.text, /Partly correct 0/);
  assert.match(rendered.text, /Incorrect 3/);
  assert.match(rendered.text, /Partly correct/);
  assert.match(rendered.text, /Session complete/);
});

test("an unavailable exact practice projection explicitly blocks an unverified result", async () => {
  const rendered = await runActualResultScreen({ projectionFails: true });
  const unavailable = rendered.byType("ErrorState")[0];
  assert.ok(unavailable);
  assert.equal(unavailable.props.title, "Session summary unavailable");
  assert.doesNotMatch(rendered.text, /Session complete|Weighted points/);
});

test("a profile-read fence failure is not swallowed as an optional diagnostic projection", async () => {
  const rendered = await runActualResultScreen({ projectionError: new ProfileReadFenceChangedError() });
  const unavailable = rendered.byType("ErrorState")[0];
  assert.ok(unavailable);
  assert.equal(unavailable.props.title, "Session summary unavailable");
  assert.doesNotMatch(rendered.text, /Diagnostic sample/);
});

test("generic history without compatible verified points does not render its raw weighted aggregate", async () => {
  const rendered = await runActualResultScreen({ genericMode: true });
  assert.match(rendered.text, /1 of 2 correct/);
  assert.match(rendered.text, /Partly correct/);
  assert.doesNotMatch(rendered.text, /Weighted points/);
});

test("actual GCP diagnostic result renders observed unit evidence and opens the pinned Focus target", async () => {
  const target = "GCPACE-N01-B02";
  const rendered = await runActualResultScreen({
    diagnosticReport: {
      answeredCount: 40, correctCount: 34, incorrectCount: 4, partialCount: 2, unansweredCount: 0, totalCount: 40,
      sampledMentalUnitIds: [target, "GCPACE-N01-B03"], unsampledMentalUnitCount: 5, exposureHistory: "available",
      units: [
        { nodeId: "organization_projects_policies_services_quotas_and_assets", mentalUnitId: target, unitNumber: 2, unansweredCount: 0, contentDomainIds: ["gcp-ace-standard-domain-1"], correctCount: 8, partialCount: 1, incorrectCount: 1, questionCount: 10, repeatExposureCount: 2, firstRecordedExposureCount: 8, exposureHistoryKnown: true, firstOrdinal: 1 },
        { nodeId: "organization_projects_policies_services_quotas_and_assets", mentalUnitId: "GCPACE-N01-B03", unitNumber: 3, unansweredCount: 0, contentDomainIds: ["gcp-ace-standard-domain-1"], correctCount: 10, partialCount: 0, incorrectCount: 0, questionCount: 10, repeatExposureCount: 0, firstRecordedExposureCount: 10, exposureHistoryKnown: true, firstOrdinal: 11 },
      ],
      recommendation: { kind: "observed_gap", nodeId: "organization_projects_policies_services_quotas_and_assets", mentalUnitId: target, unitNumber: 2, incorrectCount: 1, partialCount: 1, sampledQuestionCount: 10, eligibleQuestionCount: 18 },
    },
  });
  assert.match(rendered.text, /Diagnostic sample/);
  assert.match(rendered.text, /34 correct, 2 partly correct, 4 incorrect/);
  assert.match(rendered.text, /Feedback was available after each answer/);
  assert.match(rendered.text, /This report covers only the learning units sampled by this diagnostic/);
  assert.doesNotMatch(rendered.text, /These are examples from one learning unit/);
  assert.match(rendered.text, /Learning unit 2/);
  assert.match(rendered.text, /Next practice: .*learning unit 2/);
  assert.doesNotMatch(rendered.text, /gcp-ace-n01-b02-\d+/i);
  const recommendationButton = rendered.byType("Button").find((node) => node.props.testID === "diagnostic-recommendation");
  assert.ok(recommendationButton);
  recommendationButton.props.onPress();
  assert.deepEqual(JSON.parse(JSON.stringify(rendered.navigationCalls.at(-1))), ["practice-setup", {
    expectedArtifactSha256: rendered.artifactSha256, expectedContentVersion: rendered.contentVersion, mentalUnitId: target, mode: "certification-focus-practice",
    source: "practiceHub", topicId: "organization_projects_policies_services_quotas_and_assets", trackId: "google-cloud-associate-cloud-engineer",
  }]);
});

test("diagnostic and focused-unit copy is translated with matching placeholders in all seven locales", () => {
  const locales = ["en", "pl", "de", "es", "et", "fr", "it"];
  const keys = [
    "This report covers only the learning units sampled by this diagnostic. It does not establish transfer to unseen questions.",
    "Learning unit {{number}}",
    "This session is limited to learning unit {{number}} in this chapter.",
    "This recommended learning unit is unavailable in the current content package.",
    "This recommended practice scope is no longer available for the current content package.",
    "This recommended practice scope does not have enough available questions.",
    "{{correct}} correct, {{partial}} partly correct, {{incorrect}} incorrect, and {{unanswered}} unanswered from {{sampled}} sampled questions.",
    "Next practice: {{topic}} — learning unit {{number}}. This diagnostic sampled {{sampled}} of {{eligible}} Focus questions for this unit, with {{partial}} partly correct and {{incorrect}} incorrect answers.",
  ];
  const dictionaries = Object.fromEntries(locales.map((locale) => [locale, JSON.parse(readFileSync(new URL(`../../locales/${locale}/common.json`, import.meta.url), "utf8"))]));
  const tokens = (value) => [...value.matchAll(/{{(\w+)}}/g)].map((match) => match[1]).sort();
  for (const key of keys) {
    assert.ok(dictionaries.en[key], `English common copy missing ${key}`);
    for (const locale of locales.slice(1)) {
      assert.ok(dictionaries[locale][key], `${locale} common copy missing ${key}`);
      assert.notEqual(dictionaries[locale][key], dictionaries.en[key], `${locale} copy must be translated for ${key}`);
      assert.deepEqual(tokens(dictionaries[locale][key]), tokens(dictionaries.en[key]), `${locale} placeholder contract for ${key}`);
    }
  }
});

test("actual case continuation ignores concurrent and delayed duplicate presses before state commit", async () => {
  let release;
  let calls = 0;
  const waiting = new Promise(resolve => { release = resolve; });
  const screen = await runActualResultScreen({ caseMode: true, continuationGate: async () => { calls += 1; await waiting; } });
  const button = screen.byType("Button").find(node => node.props.children === "Another case");
  assert.ok(button);
  button.props.onPress();
  button.props.onPress(); // Same handler before a React state commit.
  assert.equal(calls, 1);
  assert.equal(screen.rerender().byType("Button").find(node => node.props.children === "Another case").props.loading, true);
  release();
  for (let index = 0; index < 20 && !screen.navigationCalls.length; index++) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(screen.navigationCalls.length, 1);
  assert.equal(screen.navigationCalls[0][0], "practice-session");
  assert.equal(screen.navigationCalls[0][1].preset, "single_case");
  button.props.onPress(); // A queued callback after replace cannot navigate again.
  assert.equal(calls, 1);
  assert.equal(screen.navigationCalls.length, 1);
});

test("actual case continuation releases a failed attempt for retry and cancels navigation after leaving", async () => {
  let calls = 0;
  let focused = true;
  const screen = await runActualResultScreen({ caseMode: true, isFocused: () => focused, continuationGate: async () => { if (++calls === 1) throw new Error("controlled discovery failure"); } });
  const button = screen.byType("Button").find(node => node.props.children === "Another case");
  button.props.onPress();
  await new Promise(resolve => setTimeout(resolve, 0));
  const failed = screen.rerender();
  assert.equal(failed.byType("Button").find(node => node.props.children === "Another case").props.loading, false);
  assert.match(failed.text, /The next case is unavailable/);
  focused = false;
  button.props.onPress();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(calls, 2);
  assert.equal(screen.navigationCalls.length, 0);
  assert.equal(screen.rerender().byType("Button").find(node => node.props.children === "Another case").props.loading, false);
});

test("actual practice result shows what its answers bring back for review and when", async () => {
  const reviewEntries = (attempts, session) => attempts.map((attempt, index) => ({
    id: `review-${index}`, trackId: session.trackId, sourceAttemptId: attempt.id, sourceSessionId: session.id, sourceItem: attempt.item, taxonomyOrSkillRefs: [],
    reasons: attempt.result.kind === "correct" ? ["scheduled_retrieval"] : ["incorrect"], createdAt: attempt.answeredAt,
    dueAt: attempt.result.kind === "correct" ? "2026-10-21T12:00:00.000Z" : "2026-10-15T12:00:00.000Z",
    consecutiveAfterDueSuccesses: 0, persistent: true, policyVersion: "bizq04-v1", stage: attempt.result.kind === "correct" ? "retention7" : "repair24", status: "active",
  }));
  const rendered = await runActualResultScreen({ reviewEntries });
  const card = rendered.byType("Card").find((node) => node.props.testID === "review-schedule");
  assert.ok(card, "Expected the review schedule card");
  assert.match(rendered.text, /result\.reviewSchedule\.title/);
  assert.match(rendered.text, /result\.reviewSchedule\.repair · result\.reviewSchedule\.firstFrom/);
  assert.match(rendered.text, /result\.reviewSchedule\.retention · result\.reviewSchedule\.firstFrom/);
  assert.match(rendered.text, /result\.reviewSchedule\.note/);
  assert.match(rendered.text, /Session complete/, "the verified result stays in place");
});

test("actual practice result hides the review schedule when nothing is scheduled", async () => {
  const rendered = await runActualResultScreen();
  assert.equal(rendered.byType("Card").some((node) => node.props.testID === "review-schedule"), false);
  assert.doesNotMatch(rendered.text, /result\.reviewSchedule/);
});

test("review schedule copy keeps plural forms and placeholders in all seven locales", () => {
  for (const locale of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const messages = JSON.parse(readFileSync(new URL(`../../locales/${locale}/common.json`, import.meta.url), "utf8"));
    for (const group of ["repair", "retention"]) for (const form of ["one", "few", "many", "other"]) {
      assert.match(messages[`result.reviewSchedule.${group}_${form}`], /\{\{count\}\}/, `${locale} ${group}_${form}`);
    }
    assert.match(messages["result.reviewSchedule.firstFrom"], /\{\{date\}\}/, locale);
    for (const key of ["title", "availableNow", "note"]) assert.ok(messages[`result.reviewSchedule.${key}`]?.trim(), `${locale} ${key}`);
  }
});

test("actual multi-topic practice result ranks topics to revisit and opens Focus practice for one", async () => {
  const rendered = await runActualResultScreen({ splitTopics: true });
  const card = rendered.byType("Card").find((node) => node.props.testID === "weak-topics");
  assert.ok(card, "Expected the topics-to-revisit card");
  assert.match(rendered.text, /result\.weakTopics\.title/);
  assert.match(rendered.text, /result\.weakTopics\.count/);
  assert.match(rendered.text, /result\.weakTopics\.note/);
  const practice = rendered.byType("Button").filter((node) => String(node.props.testID).startsWith("weak-topic-practice:"));
  assert.ok(practice.length >= 1 && practice.length <= 2, "one action per listed topic");
  practice[0].props.onPress();
  const [route, params] = rendered.navigationCalls.at(-1);
  assert.equal(route, "practice-setup");
  assert.equal(params.mode, "certification-focus-practice");
  assert.match(params.topicId, /^topic_(even|odd)$/);
  assert.equal(params.trackId, rendered.trackId);
  assert.match(rendered.text, /Session complete/, "the verified result stays in place");
});

test("a single-topic practice result shows no topics to revisit", async () => {
  const rendered = await runActualResultScreen();
  assert.equal(rendered.byType("Card").some((node) => node.props.testID === "weak-topics"), false);
});

test("topics-to-revisit copy is present with matching placeholders in all seven locales", () => {
  for (const locale of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const messages = JSON.parse(readFileSync(new URL(`../../locales/${locale}/common.json`, import.meta.url), "utf8"));
    assert.match(messages["result.weakTopics.count"], /\{\{missed\}\}[\s\S]*\{\{total\}\}/, locale);
    for (const key of ["title", "practice", "note"]) assert.ok(messages[`result.weakTopics.${key}`]?.trim(), `${locale} ${key}`);
  }
});

const reviewProps = (overrides = {}) => ({
  answeredCount: 10, completion: "completed", totalOccurrences: 10, unansweredCount: 0,
  review: { onPress: () => undefined, testID: "review" }, backTestID: "back",
  score: { correctCount: 7, partialCount: 1, incorrectCount: 2 },
  ...overrides,
});
const actions = (rendered) => rendered.byType("Button").map((button) => ({ label: String(button.props.children), testID: button.props.testID, variant: button.props.variant }));

test("UI-23 D8: practice leads with the count to review and the review action", () => {
  const rendered = renderSessionResultOverview(reviewProps());
  assert.match(rendered.text, /Session complete 3 questions to review/);
  assert.deepEqual(actions(rendered), [
    { label: "Review mistakes (3)", testID: "review", variant: "primary" },
    { label: "Back to practice", testID: "back", variant: "secondary" },
  ]);
  assert.match(rendered.text, /Correct 7 Partly correct 1 Incorrect 2/);
  assert.doesNotMatch(rendered.text, /Unanswered|Answered|Outcome distribution|Weighted points|Correct answers|Review explanations/);
  assert.match(rendered.text, /Active time 08:12/);
  const title = rendered.nodes.find((node) => node.type === "Text" && node.props.accessibilityRole === "header");
  assert.equal(title.props.children, "3 questions to review");
});

test("UI-23 D8: one question to review uses the singular form, Polish plural forms resolve", () => {
  assert.match(renderSessionResultOverview(reviewProps({ score: { correctCount: 9, partialCount: 0, incorrectCount: 1 } })).text, /1 question to review/);
  assert.match(renderSessionResultOverview(reviewProps({ score: { correctCount: 5, partialCount: 0, incorrectCount: 5 } }), { locale: "pl" }).text, /5 pytań do powtórki/);
  assert.match(renderSessionResultOverview(reviewProps({ score: { correctCount: 7, partialCount: 1, incorrectCount: 2 } }), { locale: "pl" }).text, /3 pytania do powtórki/);
});

test("RESULT-REVIEW-COUNT: the headline counts distinct questions when a missed question was asked again", () => {
  const score = { correctCount: 1, partialCount: 0, incorrectCount: 9 };
  assert.match(renderSessionResultOverview(reviewProps({ score, toReviewQuestionCount: 6 })).text, /6 questions to review/);
  assert.match(renderSessionResultOverview(reviewProps({ score })).text, /9 questions to review/);
});

test("UI-23 D8: a full score gets a short acknowledgement and leads back to practice", () => {
  const rendered = renderSessionResultOverview(reviewProps({ score: { correctCount: 10, partialCount: 0, incorrectCount: 0 } }));
  assert.match(rendered.text, /Session complete All correct/);
  assert.deepEqual(actions(rendered).map(({ label, variant }) => [label, variant]), [["Back to practice", "primary"], ["Review answers", "secondary"]]);
  assert.doesNotMatch(rendered.text, /Review mistakes|to review/);
});

test("UI-23: the review action only navigates and names the list it opens", () => {
  const opened = [];
  const review = { onPress: (filter) => opened.push(filter), testID: "review" };
  const press = (rendered) => rendered.byType("Button").find((button) => button.props.testID === "review").props.onPress();
  const mistakes = renderSessionResultOverview(reviewProps({ review }));
  press(mistakes);
  press(renderSessionResultOverview(reviewProps({ review, score: { correctCount: 10, partialCount: 0, incorrectCount: 0 } })));
  press(renderSessionResultOverview(reviewProps({ review, variant: "assessment" })));
  assert.deepEqual(opened, ["toRevisit", "all", "all"], "Review mistakes opens To revisit; Review answers opens All");
  // Pressing never changes the result: no toggled label and no inline answer list.
  const afterPress = renderSessionResultOverview(reviewProps({ review }));
  assert.deepEqual(actions(afterPress).map(({ label }) => label), ["Review mistakes (3)", "Back to practice"]);
  assert.doesNotMatch(afterPress.text, /Hide answer review|Answer review/);
  const source = readFileSync(new URL("../../components/SessionResultOverview.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /expanded|content\?: ReactNode|Hide answer review|reviewContent/);
});

test("UI-23: practice never promises questions to review without a way to review them", () => {
  const withoutReview = renderSessionResultOverview(reviewProps({ review: undefined, completion: "endedEarly", score: { correctCount: 3, partialCount: 0, incorrectCount: 1 }, answeredCount: 4, unansweredCount: 6 }));
  assert.doesNotMatch(withoutReview.text, /to review|Review mistakes/);
  assert.match(withoutReview.text, /Session ended early 30% correct/);
  assert.deepEqual(actions(withoutReview).map(({ label }) => label), ["Back to practice"]);
  const withReview = renderSessionResultOverview(reviewProps({ completion: "endedEarly", score: { correctCount: 3, partialCount: 0, incorrectCount: 1 }, answeredCount: 4, unansweredCount: 6 }));
  assert.match(withReview.text, /1 question to review/);
  assert.deepEqual(actions(withReview).map(({ label }) => label), ["Review mistakes (1)", "Back to practice"]);
});

test("UI-23 D8: an exam simulation keeps its score as the headline", () => {
  const rendered = renderSessionResultOverview(reviewProps({ variant: "assessment", score: { correctCount: 32, partialCount: 0, incorrectCount: 18 }, totalOccurrences: 50, answeredCount: 50 }));
  assert.match(rendered.text, /Session complete 64% correct/);
  assert.doesNotMatch(rendered.text, /to review|All correct/);
  assert.deepEqual(actions(rendered).map(({ label, variant }) => [label, variant]), [["Review answers", "primary"], ["Back to practice", "secondary"]]);
  const unanswered = renderSessionResultOverview(reviewProps({ variant: "assessment", score: { correctCount: 30, partialCount: 0, incorrectCount: 0 }, answeredCount: 30, totalOccurrences: 50, unansweredCount: 20 }));
  assert.match(unanswered.text, /60% correct/);
  assert.match(unanswered.text, /Unanswered 20/);
  assert.equal(actions(unanswered)[0].label, "Back to practice", "no answered mistakes: review is secondary");
});

test("UI-23: a session ended early states it and still counts what to review", () => {
  const withMistakes = renderSessionResultOverview(reviewProps({ completion: "endedEarly", answeredCount: 4, unansweredCount: 6, score: { correctCount: 2, partialCount: 0, incorrectCount: 2 } }));
  assert.match(withMistakes.text, /Session ended early 2 questions to review/);
  assert.match(withMistakes.text, /Unanswered 6/);
  assert.equal(actions(withMistakes)[0].label, "Review mistakes (2)");
  const clean = renderSessionResultOverview(reviewProps({ completion: "endedEarly", answeredCount: 4, unansweredCount: 6, score: { correctCount: 4, partialCount: 0, incorrectCount: 0 } }));
  const title = clean.nodes.find((node) => node.type === "Text" && node.props.accessibilityRole === "header");
  assert.equal(title.props.children, "Session ended early", "no 'All correct' for a partial run");
  assert.equal(actions(clean)[0].label, "Back to practice");
});

test("UI-23: a session without answers shows only the unanswered share", () => {
  const rendered = renderSessionResultOverview(reviewProps({ answeredCount: 0, unansweredCount: 20, totalOccurrences: 20, completion: "endedEarly", score: null, review: undefined }));
  assert.match(rendered.text, /^Guided Practice Session ended without answers No answers were submitted\. Unanswered 20/);
  assert.doesNotMatch(rendered.text, /correct/i);
  assert.deepEqual(actions(rendered).map(({ label, variant }) => [label, variant]), [["Back to practice", "primary"]]);
});

test("UI-23: points appear only when partial credit makes them differ from the correct count", () => {
  assert.match(renderSessionResultOverview(reviewProps({ points: { earned: 7.5, max: 10 } })).text, /Points 7\.5 \/ 10/);
  assert.doesNotMatch(renderSessionResultOverview(reviewProps({ points: { earned: 7, max: 10 } })).text, /Points/);
});

test("UI-23 D8: the first completed session gets a one-time welcome line", async () => {
  assert.match(renderSessionResultOverview(reviewProps({ firstSession: true })).text, /First session done\./);
  assert.doesNotMatch(renderSessionResultOverview(reviewProps()).text, /First session done/);
  assert.match((await runActualResultScreen({ firstSession: true })).text, /result\.firstSession|First session done/);
  assert.doesNotMatch((await runActualResultScreen()).text, /result\.firstSession|First session done/);
});

test("UI-23 result copy is translated with matching placeholders and plural forms in all seven locales", () => {
  const dictionaries = Object.fromEntries(["en", "pl", "de", "fr", "es", "it", "et"].map((locale) => [locale, JSON.parse(readFileSync(new URL(`../../locales/${locale}/common.json`, import.meta.url), "utf8"))]));
  const tokens = (value) => [...value.matchAll(/{{(\w+)}}/g)].map((match) => match[1]).sort();
  const keys = ["result.headline.allCorrect", "result.headline.score", "result.scoreOf", "result.reviewMistakes", "result.firstSession", ...["one", "few", "many", "other"].map((form) => `result.headline.toReview_${form}`)];
  for (const [locale, messages] of Object.entries(dictionaries)) {
    for (const key of keys) {
      assert.ok(messages[key]?.trim(), `${locale} ${key}`);
      assert.deepEqual(tokens(messages[key]), tokens(dictionaries.en[key]), `${locale} placeholders for ${key}`);
      if (locale !== "en" && key !== "result.headline.score") assert.notEqual(messages[key], dictionaries.en[key], `${locale} ${key} is translated`);
    }
    for (const removed of ["Correct answers", "Outcome distribution", "Weighted points", "Review explanations to see what to revisit."]) assert.equal(messages[removed], undefined, `${locale} drops unused ${removed}`);
  }
});
