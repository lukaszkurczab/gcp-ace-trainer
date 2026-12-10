import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ProfileReadFenceChangedError, runActualResultScreen } from "./resultScorePresentationTestHarness.mjs";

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
  const unavailable = rendered.byType("EmptyState")[0];
  assert.ok(unavailable);
  assert.equal(unavailable.props.title, "Session summary unavailable");
  assert.doesNotMatch(rendered.text, /Session complete|Weighted points/);
});

test("a profile-read fence failure is not swallowed as an optional diagnostic projection", async () => {
  const rendered = await runActualResultScreen({ projectionError: new ProfileReadFenceChangedError() });
  const unavailable = rendered.byType("EmptyState")[0];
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
