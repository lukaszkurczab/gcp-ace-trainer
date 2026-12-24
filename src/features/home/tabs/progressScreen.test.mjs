// UI-72 (D17): the mounted Progress screen — one primary action, plain goal card, chapters and recent sessions.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { progressTranslator, renderProgress } from './progressScreenTestHarness.mjs';

const require = createRequire(import.meta.url);
const { contentPackageRuntimeOwner } = require('../../../application/contentPackageRuntimeOwner.ts');
const { projectProgressEvidence } = require('../../../application/learningPlan/progressReadProjection.ts');
const { projectTargetDateGuidance } = require('../../../application/learningPlan/index.ts');
const { createDefaultGoal, createTrainingAttempt, LAUNCH_TRACK_IDS } = require('../../../domain/index.ts');
const { requireGoalPolicy } = require('../../../domain/tracks/trackGoalPolicies.ts');
const { runtimeSelectors } = require('../../../testing/runtimeSelectors.ts');
const { getTrackRoadmapCatalog } = require('../../practice/trackRoadmapCatalog.ts');

const LOCALES = ['en', 'pl', 'de', 'es', 'fr', 'it', 'et'];
const TRACK = 'coding-interview-dsa-problem-solving';
const OTHER_TRACK = 'google-cloud-associate-cloud-engineer';
const NOW = '2026-10-15T12:00:00.000Z';
const ids = runtimeSelectors.progress;

await contentPackageRuntimeOwner.verifyBundledPackages();

function evidence(trackId, results = []) {
  const track = contentPackageRuntimeOwner.getPreparedDiscovery(trackId).track;
  const trainingAttempts = results.map((kind, index) => {
    const item = { trackId, questionId: track.questions[index].questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 };
    return createTrainingAttempt({ id: `a${index}`, sessionId: 's0', trackId, modeId: 'coding-interview-guided-practice', occurrenceId: `o${index}`, item, response: {},
      result: { kind, earnedPoints: kind === 'correct' ? 1 : 0, maxPoints: 1 }, reviewEvidence: { sourceItem: item, taxonomyOrSkillRefs: [] }, answeredAt: NOW, committedAt: NOW });
  });
  return projectProgressEvidence({ activeTrackId: trackId, activityRecords: [], trainingAttempts, reviewQueueItems: [], now: NOW });
}
function sessions(count, trackId = TRACK) {
  return Array.from({ length: count }, (_, index) => ({ attemptCount: 2, latestAttemptAt: null, result: null, scopeRefs: [],
    session: { id: `s${index}`, trackId, modeId: 'coding-interview-guided-practice', status: 'completed', startedAt: '2026-10-14T09:00:00.000Z', completedAt: '2026-10-14T10:00:00.000Z', actualLength: 2, activeForegroundMs: 1000, configurationSnapshot: {} } }));
}
function noPlan(trackId, goal) {
  const guidance = projectTargetDateGuidance({ currentGoal: goal, acceptedPlan: null, currentVerifiedArtifactSha256: 'a'.repeat(64), c3Result: 'in_progress', today: '2026-10-17',
    completedFacts: { sessions: [], attempts: [] }, paceForecast: { kind: 'unavailable', reason: 'no_target' } });
  return { kind: 'none', trackId, goal, guidance };
}

test('a learner without answers sees one primary action, the path and no empty charts on every track', () => {
  for (const trackId of LAUNCH_TRACK_IDS) {
    const ui = renderProgress({ trackId, evidence: evidence(trackId) });
    const primary = ui.nodes('Button').filter(node => node.props.variant === undefined);
    assert.deepEqual(primary.map(node => node.props.testID), [ids.focusAction()], trackId);
    assert.ok(ui.byTestId(runtimeSelectors.progressPlan.chapterList()), trackId);
    assert.equal(ui.nodes('Svg').length, 0, `${trackId}: no trend before there is enough data`);
    assert.equal(ui.byTestId(ids.activity()), undefined, `${trackId}: no link to an empty activity list`);
    assert.doesNotMatch(ui.text(), /\{\{|progressOverview\.|planOutlook\.|Domain metadata unavailable/u, trackId);
    ui.unmount();
  }
});

test('the focus card practises its chapter and explains the choice; a chapter row opens the chapter', () => {
  const ui = renderProgress({ trackId: TRACK, evidence: evidence(TRACK, ['correct', 'incorrect']) });
  ui.press(ids.focusAction());
  const [[name, nodeId]] = ui.calls;
  assert.equal(name, 'onPracticeChapter');
  assert.ok(getTrackRoadmapCatalog(TRACK).some(node => node.id === nodeId));
  ui.press(ids.focusReason());
  assert.match(ui.dialogs[0][1], /^Recommended because/u);
  ui.press(ids.node(nodeId));
  assert.deepEqual(ui.calls[1], ['onOpenChapter', nodeId]);
  ui.unmount();
});

test('the chapter list starts with five neighbours of the current chapter and opens fully', () => {
  const ui = renderProgress({ trackId: TRACK, evidence: evidence(TRACK) });
  const total = evidence(TRACK).overview.chapters.length;
  const rows = () => ui.byTestId(runtimeSelectors.progressPlan.chapterList()).findAll(node => node.type === 'Pressable');
  assert.equal(rows().length, 5);
  const toggle = ui.nodes('Button').find(node => ui.textOf(node).includes(String(total)));
  assert.ok(toggle, 'the button names how many chapters there are');
  ui.press(toggle);
  assert.equal(rows().length, total);
  ui.unmount();
});

test('the goal card has one row: set up what is missing, otherwise open the goal (all locales)', () => {
  const goal = { record: createDefaultGoal(requireGoalPolicy(TRACK)), revision: 1 };
  for (const locale of LOCALES) for (const [current, kind] of [[null, 'set_goal'], [goal, 'create_plan']]) {
    const homePlan = noPlan(TRACK, current);
    const ui = renderProgress({ trackId: TRACK, evidence: evidence(TRACK), homePlan, locale, fontScale: 2 });
    ui.press(ids.goal());
    assert.equal(ui.calls[0][0], 'onHomePlanAction', locale);
    assert.equal(ui.calls[0][1].kind, kind, locale);
    assert.equal(ui.byTestId('patternly:progress-plan:edit-schedule'), undefined, 'the schedule has no second entry');
    assert.doesNotMatch(ui.text(), /\{\{|progressOverview\.|planOutlook\./u, locale);
    ui.unmount();
  }
});

test('an unavailable plan says so and offers a retry, without hiding the results', () => {
  const ui = renderProgress({ trackId: TRACK, evidence: evidence(TRACK) });
  assert.equal(ui.nodes('InfoBlock')[0].props.accessibilityAlert, true);
  ui.press(runtimeSelectors.targetDateGuidance.primary('progress'));
  assert.deepEqual(ui.calls, [['onRetryHomePlan']]);
  assert.ok(ui.byTestId(runtimeSelectors.progressPlan.chapterList()));
  ui.unmount();
});

test('recent activity lists five sessions with results; other tracks only leave the link to all activity', () => {
  const own = renderProgress({ trackId: TRACK, evidence: evidence(TRACK, ['correct', 'incorrect']), activityRecords: sessions(7) });
  const section = own.byTestId(ids.activitySection());
  assert.equal(section.findAll(node => node.type === 'ListRow').length, 5);
  assert.match(own.textOf(section), /1 of 2 correct/u);
  own.press(runtimeSelectors.activity.row('s0'));
  own.press(ids.activity());
  assert.deepEqual(own.calls.map(([name]) => name), ['onOpenActivityItem', 'onOpenActivity']);
  own.unmount();
  const other = renderProgress({ trackId: TRACK, evidence: evidence(TRACK), activityRecords: sessions(1, OTHER_TRACK) });
  assert.equal(other.byTestId(ids.activitySection()), undefined);
  other.press(ids.activity());
  assert.deepEqual(other.calls, [['onOpenActivity']]);
  other.unmount();
});

test('the "no forecast" label is the same short phrase in every locale (D3)', () => {
  for (const locale of LOCALES) {
    const label = progressTranslator(locale, 'learningPlan')('targetDateGuidance.state.unavailable');
    assert.ok(label && label.length <= 28, `${locale}: ${label}`);
    assert.doesNotMatch(label, /unavailable|niedostępn|nicht verfügbar|indisponible|no disponible|non disponibile|pole saadaval/iu, locale);
  }
});
