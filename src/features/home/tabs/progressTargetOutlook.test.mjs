// UI-11: Progress "Target outlook" reads as one number with a bar and chapter rows, without jargon.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { renderProgressPlanSection } from './progressPlanSectionTestHarness.mjs';

const LOCALES = ['en', 'pl', 'de', 'es', 'fr', 'it', 'et'];
const TRACK = 'coding-interview-dsa-problem-solving';
const NODES = ['complexity_and_constraints', 'arrays_and_strings', 'hash_maps_and_sets', 'two_pointers', 'sliding_window', 'stacks_and_queues', 'binary_search'];

function chapter(nodeId, overrides = {}) {
  return { nodeId, mentalUnitCount: 1, status: 'in_progress', reason: 'minimum_attempts_unmet', qualifyingAttemptCount: 0, requiredAttemptCount: 20,
    remainingAttemptCount: 20, coverageDeficit: 0, minimumAdditionalAttemptCount: 20, coverage: [], qualityRequirementUnmet: null,
    rollingWindowSize: 20, qualityThreshold: 0.8, quality: null, ...overrides };
}

function ready(overrides = {}) {
  const chapters = NODES.map((nodeId, index) => index === 0
    ? chapter(nodeId, { status: 'completed', reason: null, qualifyingAttemptCount: 20, remainingAttemptCount: 0, minimumAdditionalAttemptCount: 0, quality: 0.9, qualityRequirementUnmet: false })
    : index === 1 ? chapter(nodeId, { qualifyingAttemptCount: 12, remainingAttemptCount: 8, minimumAdditionalAttemptCount: 8 }) : chapter(nodeId));
  return {
    kind: 'ready', trackId: TRACK,
    guidance: { state: 'unavailable', reason: 'insufficient_elapsed_evidence', tone: 'neutral', stateLabel: 'No forecast yet', message: 'Keep practising to build a useful forecast.', primaryLabel: 'Continue plan', secondaryLabel: null,
      facts: [
        { key: 'requiredPace', label: 'Required pace', value: 'Not enough history' },
        { key: 'actualPace', label: 'Actual pace', value: 'Not enough history' },
        { key: 'forecast', label: 'Forecast', value: 'Not enough history' },
        { key: 'target', label: 'Target', value: 'March 1, 2027' },
      ] },
    completion: { kind: 'in_progress', completedChapterCount: 1, requiredChapterCount: NODES.length, qualifyingAttemptCount: 32, requiredAttemptCount: 20 * NODES.length,
      remainingAttemptCount: 20 * NODES.length - 32, coverageDeficit: 0, minimumAdditionalAttemptCount: 20 * NODES.length - 32, chapters },
    chapterAccess: NODES.map((nodeId, index) => ({ nodeId, access: index >= 5 ? 'locked' : 'free' })),
    day: { status: 'scheduled' }, activeSession: null,
    session: { areaLabel: 'Track', sessionLength: 10 },
    primaryAction: { kind: 'continue_plan', destination: 'Practice' }, secondaryAction: null,
    ...overrides,
  };
}

test('one number, one bar and plain answers count replace the completion-rule jargon in all locales', () => {
  for (const locale of LOCALES) {
    const rendered = renderProgressPlanSection(ready(), { locale });
    const t = (key, options) => rendered.i18n.t(key, { ns: 'learningPlan', ...options });
    assert.ok(rendered.text.includes(t('{{completed}} of {{required}} chapters complete', { completed: 1, required: NODES.length })), locale);
    assert.ok(rendered.text.includes(t('planOutlook.answers', { answered: 32, required: 20 * NODES.length })), locale);
    const bars = rendered.nodes.filter((node) => node.type === 'ProgressBar' && node.props.size === 'thick');
    assert.equal(bars.length, 1, `${locale}: one headline progress bar`);
    assert.equal(bars[0].props.progress, 32 / (20 * NODES.length));
    assert.equal(bars[0].props.tone, 'primary');
    assert.equal(bars[0].props.trackVisible, true, `${locale}: the empty part of the headline bar is visible`);
    // UI-11 (review 11.12): every shown chapter row has its own thin bar; Premium chapters are greyed.
    const rowBars = rendered.nodes.filter((node) => node.type === 'ProgressBar' && node.props.size === 'thin');
    assert.ok(rowBars.length > 0, `${locale}: chapter rows have bars`);
    assert.ok(rowBars.every((bar) => bar.props.tone === 'primary' || bar.props.tone === 'muted'), locale);
    for (const jargon of [/qualifying/iu, /Completion rule/u, /Chapter attempts remaining/u, /Chapter progress/u, /minimum number of attempts/u]) {
      assert.doesNotMatch(rendered.text, jargon, `${locale}: ${jargon}`);
    }
  }
});

test('chapters are rows with a counter, not sentences glued with " · ", and Premium is a badge', () => {
  const rendered = renderProgressPlanSection(ready(), { showAllChapters: true });
  const list = rendered.byTestId('patternly:progress-plan:chapter-list');
  const rows = list.props.children;
  assert.equal(rows.length, NODES.length);
  for (const row of rows) assert.doesNotMatch(rendered.textOf(row), / · /u);
  // F0 (11.12): rows follow the roadmap path order, so they are found by chapter, not by position.
  const rowOf = (nodeId) => rows.find((row) => row.key === nodeId);
  assert.ok(rendered.textOf(rowOf(NODES[1])).includes('12/20'));
  assert.ok(rendered.nodes.some((node) => node.type === 'Icon' && node.props.name === 'check'), 'completed chapter shows a check');
  const badges = rendered.nodes.filter((node) => node.type === 'Badge');
  assert.equal(badges.length, 2);
  assert.ok(badges.every((badge) => badge.props.label === 'Premium'));
  assert.doesNotMatch(rendered.textOf(list), /Premium access required/u, 'the lock reason is not repeated as visible text');
  assert.match(rowOf(NODES[5]).props.accessibilityLabel, /Premium access required/u);
});

test('the chapter list starts collapsed to the nearest unfinished chapters with one toggle', () => {
  const rendered = renderProgressPlanSection(ready());
  const rows = rendered.byTestId('patternly:progress-plan:chapter-list').props.children;
  assert.equal(rows.length, 5);
  assert.ok(!rows.some((row) => row.key === NODES[0]), 'a finished chapter does not take a collapsed slot');
  const toggle = rendered.nodes.find((node) => node.type === 'Button' && rendered.textOf(node).includes('7'));
  assert.ok(toggle, 'toggle names the full chapter count');
  assert.equal(rendered.textOf(toggle), rendered.i18n.t('planOutlook.showAllChapters', { ns: 'learningPlan', count: NODES.length }));
});

test('without a forecast only the target row stays and the neutral card has no status rail', () => {
  const rendered = renderProgressPlanSection(ready());
  for (const fact of ['required-pace', 'actual-pace', 'forecast']) assert.equal(rendered.byTestId(`patternly:target-date-guidance:fact:${fact}`), undefined, fact);
  assert.ok(rendered.byTestId('patternly:target-date-guidance:fact:target'));
  assert.equal(rendered.text.includes('Not enough history'), false);
  assert.ok(rendered.byTestId('patternly:target-date-guidance:state:progress:unavailable'));

  const onTrack = renderProgressPlanSection(ready({ guidance: { ...ready().guidance, state: 'on_track', reason: 'on_track', tone: 'positive', stateLabel: 'On track' } }));
  for (const fact of ['required-pace', 'actual-pace', 'forecast', 'target']) assert.ok(onTrack.byTestId(`patternly:target-date-guidance:fact:${fact}`), fact);
});

test('the "no forecast" state label is the same short phrase in every locale and the Today day row is gone (D3)', () => {
  for (const locale of LOCALES) {
    const plan = JSON.parse(readFileSync(new URL(`../../../locales/${locale}/learningPlan.json`, import.meta.url), 'utf8'));
    const label = plan['targetDateGuidance.state.unavailable'];
    assert.ok(label && label.length <= 28, `${locale}: ${label}`);
    assert.doesNotMatch(label, /unavailable|niedostępn|nicht verfügbar|indisponible|no disponible|non disponibile|pole saadaval/iu, locale);
  }
  const source = readFileSync(new URL('./ProgressTab.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /Today's plan|runtimeSelectors\.progressPlan\.day\(/u);
  assert.doesNotMatch(source, /palette\.info\b|tone="info"[^\n]*planStatusRail/u);
});
