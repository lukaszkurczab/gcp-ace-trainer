import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { subject, controlledHooks, nodes, settle, deferred } from './soloUi22TestHarness.mjs';
const require = createRequire(import.meta.url);
const { createRouteLifetime } = require('./routeLifetime.ts');
const { ROUTES } = require('../../constants/routes.ts');
const { getTrackDisplay } = require('../../domain/index.ts');
const { getSettingsAccountPresentation } = require('./tabs/settingsAccountPresentation.ts');
const { isHomeSnapshotOwnerCurrent } = require('./homeSnapshotOwner.ts');
const { LearningProjectionUnavailableError, isLocalLearningProjectionFailure, requireHomePlanReadIntegrity } = require("../../application/learningProjectionFailure.ts");
const { runtimeSelectors } = require('../../testing/runtimeSelectors.ts');
const { isPremiumAccessOutdated } = require('../../application/premiumAccessRevision.ts');

function shell(overrides = {}) {
  const hooks = controlledHooks();
  let focused = true;
  const shellStorageScope = {};
  const shellTrackId = overrides.shellTrackId ?? 'aws-certified-solutions-architect-associate';
  const bindings = {
    ...Object.fromEntries(['View', 'Screen', 'EmptyState', 'ErrorState', 'AppShellHeader', 'AppBottomNavigation', 'HomeLoadingSkeleton', 'ProgressLoadingSkeleton', 'SettingsLoadingSkeleton', 'HomeTab', 'ProgressTab', 'SettingsTab', 'ShellTabErrorBoundary', 'UsageCountsInvitation'].map(name => [name, name])),
    useRouteLifetime: () => hooks.bindings.useMemo(() => createRouteLifetime(), []),
    ...hooks.bindings, useRef: current => hooks.bindings.useMemo(() => ({ current }), []),
    useFocusEffect: callback => hooks.bindings.useEffect(() => focused ? callback() : undefined, [callback, focused]),
    usePatternlyAccount: () => ({ state: { kind: 'guest' }, readCurrentPremiumAccess: () => 'denied' }),
    // Premium access changes outside React; tests drive the revision themselves.
    isPremiumAccessOutdated, readPremiumAccessRevision: () => 0, usePremiumAccessRevision: () => 0,
    useHomeResumeUnavailable: () => null, useThemedStyles: () => ({}), createStyles: () => ({}),
    useTranslation: () => ({ t: key => key }), markStartup: () => {},
    // T0.2 SLA markers: off outside the perf trace, as in production.
    useLayoutEffect: hooks.bindings.useEffect, SLA_TRACE: false,
    // T1.3 sync indicator: no background sync in these shell tests.
    useAccountSyncActivity: () => false,
    // T2.3: no Today snapshot in these shell tests (projections always computed).
    hasStartupFirstUsableFrame: () => true, notifyStartupFirstUsableFrame: () => {},
    readTodaySnapshotKey: () => null, readTodaySnapshot: () => null, writeTodaySnapshot: () => {}, todaySnapshotActor: () => "guest",
    // T2.5: the native first-screen record has no sink in these shell tests.
    useAppPreferences: () => ({ locale: 'en', appearance: 'system' }), writeFirstScreenToday: () => 'unavailable',
    // T2.0 cooperative slices and timers (the extracted subject has no module scope).
    createCooperativeSlice: () => async () => {}, setTimeout, clearTimeout,
    getSettingsAccountPresentation, getTrackDisplay, isHomeSnapshotOwnerCurrent, runtimeSelectors, ROUTES,
    CODING_INTERVIEW_TRACK_ID: 'coding-interview-dsa-problem-solving',
    getActiveTrackId: async () => shellTrackId,
    readActiveTrackId: () => shellTrackId,
    readLearningPlanStorageScope: () => shellStorageScope,
    captureProfileReadFence: () => () => {}, captureHomeShellReadFence: () => () => {},
    // T27: O(1) fence for a reused Today snapshot, its retryable error, and the deferred recompute.
    captureHomeShellEpochFence: () => () => {}, HomeShellSourcesChangedError: class HomeShellSourcesChangedError extends Error {},
    whenStartupBackgroundWorkAllowed: () => ({ promise: Promise.resolve(), cancel() {} }),
    // T27: Home gets a history summary projected with the shell read (inputs kept for assertions).
    projectHomeHistorySummary: input => ({ trackId: input.trackId, attempts: input.trainingAttempts, reviews: input.reviewQueueItems, activeSessionId: input.activeSessionId, now: input.now }),
    projectHomePractice: () => ({ kind: "none" }),
    projectProgressEvidence: () => ({ capturedAt: "2026-10-15T10:00:00Z" }), isLocalLearningProjectionFailure, requireHomePlanReadIntegrity,
    getApplicationCurrentTime: () => '2026-10-15T10:00:00Z',
    getAttempts: async () => [], getPracticeHistory: async () => [], loadActiveTrainingSession: async () => null,
    getReviewQueueItems: async () => ({ ok: true, value: [] }),
    getTrainingAttempts: async () => ({ ok: true, value: [] }), loadActivitySessionRecords: async () => [],
    homePlanSnapshotReader: { read: async () => null }, loadGoal: async () => null, loadGoalOnboardingDismissed: () => true,
    loadOtherGoalsToday: async () => [], selectActiveTrack: async () => {},
    describeOperationalFailure: (_error, fallback) => fallback,
    ...overrides,
  };
  const screen = subject('src/features/home/HomeScreen.tsx', 'HomeScreen', bindings);
  const render = initialTab => hooks.render(screen, { route: { params: { initialTab } }, navigation: { navigate() {}, setParams() {} } });
  return { render, setFocused: value => { focused = value; }, unmount: () => hooks.unmount() };
}

test('Home shell retains global read error and Retry recovery', async () => {
  let reads = 0;
  const ui = shell({ getReviewQueueItems: async () => { if (++reads === 1) throw Error('corrupt_read'); return { ok: true, value: [] }; } });
  ui.render('home'); await settle();
  const failure = nodes(ui.render('home')).find(node => node.type === 'ErrorState');
  assert.equal(failure.props.title, 'Patternly is unavailable');
  assert.equal(failure.props.actionLabel, 'Try again');
  failure.props.onActionPress();
  ui.render('home'); await settle();
  assert.ok(nodes(ui.render('home')).some(node => node.type === 'HomeTab'));
  assert.equal(reads, 2);
});

test('Home shell retains local Coding Interview dashboard failure', async () => {
  const ui = shell({ shellTrackId: 'coding-interview-dsa-problem-solving', loadCodingInterviewDashboard: async () => { throw new LearningProjectionUnavailableError('coding_dashboard'); } });
  ui.render('home'); await settle();
  const home = nodes(ui.render('home')).find(node => node.type === 'HomeTab');
  assert.equal(home.props.dashboardError, 'Coding Interview recommendation is unavailable.');
  assert.equal(home.props.algorithmsDashboard, null);
});

test('Home shell keeps Home, Progress and Settings reachable after read', async () => {
  for (const [tab, component] of [['home', 'HomeTab'], ['progress', 'ProgressTab'], ['settings', 'SettingsTab']]) {
    const ui = shell();
    ui.render(tab); await settle();
    assert.ok(nodes(ui.render(tab)).some(node => node.type === component));
  }
});

// ARCH-05/prompt24: distinguish positively classified optional projection failures
// from unverified profile/evidence reads in the actual shell and Progress component.
test('local Progress projection failure retains Settings, shows Retry and recovers', async () => {
  let projections = 0;
  const ui = shell({ projectProgressEvidence: () => {
    if (++projections === 1) throw new LearningProjectionUnavailableError('progress');
    return { capturedAt: '2026-10-15T10:00:00Z' };
  } });
  ui.render('progress'); await settle();
  const progress = nodes(ui.render('progress')).find(node => node.type === 'ProgressTab');
  assert.equal(progress.props.evidence, null);
  assert.equal(progress.props.evidenceError, 'Progress is unavailable');
  const actualProgress = subject('src/features/home/tabs/ProgressTab.tsx', 'ProgressTab', {
    EmptyState: 'EmptyState', ErrorState: 'ErrorState', useState: value => [value, () => {}],
    useThemedStyles: () => ({}), createStyles: () => ({}),
    useAppPreferences: () => ({ colors: {}, locale: 'en' }), useTranslation: () => ({ t: key => key }),
    useWindowDimensions: () => ({ fontScale: 1 }),
  });
  const unavailable = actualProgress(progress.props);
  assert.equal(unavailable.props.actionLabel, 'Try again');
  ui.render('settings'); await settle();
  assert.ok(nodes(ui.render('settings')).some(node => node.type === 'SettingsTab'));
  unavailable.props.onActionPress();
  ui.render('progress'); await settle();
  const recovered = nodes(ui.render('progress')).find(node => node.type === 'ProgressTab');
  assert.ok(recovered.props.evidence);
  assert.equal(recovered.props.evidenceError, null);
  assert.equal(projections, 2);
});

test('profile, storage, integrity and unknown dashboard failures block Settings', async () => {
  const { ProfileReadFenceChangedError } = require('../../application/profileReadFence.ts');
  const { CanonicalEvidenceIntegrityError, StorageReadError } = require('../../storage/errors.ts');
  const { TrainingApplicationFailure } = require('../../application/trainingLifecycle/contracts.ts');
  for (const error of [new ProfileReadFenceChangedError(), new CanonicalEvidenceIntegrityError(), new LearningProjectionUnavailableError('coding_dashboard', new CanonicalEvidenceIntegrityError()), new LearningProjectionUnavailableError('coding_dashboard', new ProfileReadFenceChangedError()), new StorageReadError('test-fixture'), new TrainingApplicationFailure('persistence_failure', 'fixture', new CanonicalEvidenceIntegrityError()), Error('unknown projection failure')]) {
    const ui = shell({ shellTrackId: 'coding-interview-dsa-problem-solving', loadCodingInterviewDashboard: async () => { throw error; } });
    ui.render('settings'); await settle();
    const tree = nodes(ui.render('settings'));
    assert.ok(tree.some(node => node.type === 'ErrorState' && node.props.title === 'Patternly is unavailable'), error.name);
    assert.ok(!tree.some(node => node.type === 'SettingsTab' || node.type === 'AppBottomNavigation'), error.name);
  }
});

test('global snapshot failure values block the shell, local plan unavailability retains Settings', async () => {
  for (const reason of ['storage_error', 'corrupt_record', 'identity_mismatch', 'concurrent_change', 'unsupported_action']) {
    const ui = shell({ homePlanSnapshotReader: { read: async () => ({ kind: 'unavailable', trackId: 'aws-certified-solutions-architect-associate', reason }) } });
    ui.render('settings'); await settle();
    const tree = nodes(ui.render('settings'));
    assert.equal(tree.some(node => node.type === 'SettingsTab'), reason === 'unsupported_action', reason);
  }
});

test('a local projection failure cannot hide a final stale profile/source fence', async () => {
  for (const fence of ['captureProfileReadFence', 'captureHomeShellReadFence']) {
    const ui = shell({ [fence]: () => () => { throw Error('stale fixture'); }, projectProgressEvidence: () => { throw new LearningProjectionUnavailableError('progress'); } });
    ui.render('settings'); await settle();
    assert.ok(nodes(ui.render('settings')).some(node => node.type === 'ErrorState' && node.props.title === 'Patternly is unavailable'));
  }
});

test('Home shell supplies the same captured durable arrays and clock to Home and Progress projections', async () => {
  const attempts = [], reviews = [], captured = [];
  const ui = shell({
    shellTrackId: 'coding-interview-dsa-problem-solving',
    getTrainingAttempts: async () => ({ ok: true, value: attempts }),
    getReviewQueueItems: async () => ({ ok: true, value: reviews }),
    homePlanSnapshotReader: { read: async input => { captured.push({ now: input.now }); return null; } },
    loadCodingInterviewDashboard: async input => { captured.push(input); return null; },
    projectHomePractice: input => { captured.push(input); return { kind: 'none' }; },
    projectProgressEvidence: input => { captured.push({ attempts: input.trainingAttempts, reviews: input.reviewQueueItems, now: input.now }); return { capturedAt: input.now }; },
  });
  ui.render('home'); await settle();
  assert.ok(nodes(ui.render('home')).some(node => node.type === 'HomeTab'));
  assert.equal(captured.length, 4);
  for (const read of captured) assert.equal(read.now, '2026-10-15T10:00:00Z');
  for (const read of captured.slice(1)) { assert.equal(read.attempts, attempts); assert.equal(read.reviews, reviews); }
});


function idleScheduler() {
  let next = 0;
  const tasks = new Map();
  return {
    bindings: {
      requestIdleCallback(callback) { tasks.set(++next, callback); return next; },
      cancelIdleCallback(id) { tasks.delete(id); },
    },
    get size() { return tasks.size; },
    run() { for (const [id, callback] of tasks) { tasks.delete(id); callback(); } },
  };
}

const authenticated = (status = 'offlinePending') => ({ kind: 'authenticated', user: { email: null, providers: [] }, accountData: { status, lastSuccessfulSyncAt: '2026-10-15T08:00:00Z', lastFailureCode: null, pendingMutationCount: 1, blockingConflictCode: null } });

test('Home publishes the selected track before a slow pending sync can occupy the shared account lane', async () => {
  const idle = idleScheduler(), network = deferred();
  let accountLane = Promise.resolve(), syncCalls = 0, trackReads = 0;
  const account = {
    state: authenticated(), readCurrentPremiumAccess: () => 'allowed',
    retryPendingAccountSync() {
      syncCalls++;
      accountLane = accountLane.then(() => network.promise);
      return accountLane;
    },
  };
  const ui = shell({ ...idle.bindings, usePatternlyAccount: () => account,
    getActiveTrackId: () => accountLane.then(() => { trackReads++; return 'aws-certified-solutions-architect-associate'; }),
  });
  ui.render('home');
  assert.equal(syncCalls, 0);
  assert.equal(idle.size, 0, 'no sync is scheduled from the previous/unloaded shell');
  await settle();
  const tree = nodes(ui.render('home'));
  assert.equal(trackReads, 1);
  assert.ok(tree.some(node => node.type === 'HomeTab'));
  assert.equal(syncCalls, 0, 'React shell publication precedes the background retry');
  assert.equal(idle.size, 1);
  idle.run();
  assert.equal(syncCalls, 1);
  assert.ok(nodes(ui.render('home')).some(node => node.type === 'HomeTab'), 'Home stays visible while network remains unresolved');
  network.resolve();
  await settle();
  ui.unmount();
});

test('leaving Home or removing its route cancels the pending sync callback', async () => {
  for (const leave of ['tab', 'blur', 'unmount']) {
    const idle = idleScheduler();
    let syncCalls = 0;
    const account = { state: authenticated(), readCurrentPremiumAccess: () => 'allowed', retryPendingAccountSync: async () => { syncCalls++; } };
    const ui = shell({ ...idle.bindings, usePatternlyAccount: () => account });
    ui.render('home'); await settle(); ui.render('home');
    assert.equal(idle.size, 1);
    if (leave === 'tab') {
      nodes(ui.render('home')).find(node => node.type === 'AppBottomNavigation').props.onHomeTabChange('settings');
      ui.render('settings');
    } else if (leave === 'blur') { ui.setFocused(false); ui.render('home'); }
    else ui.unmount();
    assert.equal(idle.size, 0);
    idle.run();
    assert.equal(syncCalls, 0);
    if (leave !== 'unmount') ui.unmount();
  }
});

test('an idle Home retry rechecks the current actor and resume-required status', async () => {
  for (const state of [{ kind: 'guest' }, authenticated('resumeRequired')]) {
    const idle = idleScheduler();
    let syncCalls = 0;
    const account = { state: authenticated(), readCurrentPremiumAccess: () => 'allowed', retryPendingAccountSync: async () => { syncCalls++; } };
    const ui = shell({ ...idle.bindings, usePatternlyAccount: () => account });
    ui.render('home'); await settle(); ui.render('home');
    assert.equal(idle.size, 1);
    account.state = state;
    ui.render('home');
    idle.run();
    assert.equal(syncCalls, 0);
    ui.unmount();
  }
});

test('resume-required recovery still finishes before reading and publishing Home', async () => {
  const idle = idleScheduler(), recovery = deferred(), calls = [];
  const account = { state: authenticated('resumeRequired'),
    readCurrentPremiumAccess: () => 'unavailable',
    retryAccountSync: () => { calls.push('recover'); return recovery.promise; },
    retryPendingAccountSync: async () => { calls.push('pending'); },
  };
  const ui = shell({ ...idle.bindings, usePatternlyAccount: () => account,
    getActiveTrackId: async () => { calls.push('track'); return 'aws-certified-solutions-architect-associate'; },
  });
  ui.render('home'); await settle();
  assert.deepEqual(calls, ['recover']);
  assert.ok(!nodes(ui.render('home')).some(node => node.type === 'HomeTab'));
  recovery.resolve(); await settle();
  assert.ok(nodes(ui.render('home')).some(node => node.type === 'HomeTab'));
  assert.deepEqual(calls, ['recover', 'track']);
  assert.equal(idle.size, 0);
  ui.unmount();
});


// UI-69: the account waits for recovery because a session was active when it last synced. After that
// session ends, a slow recovery must not keep it on the Today that is already on screen.
test('a mounted Home drops an ended session before a slow resume-required recovery', async () => {
  const recovery = deferred();
  let session = { id: 'session-1', status: 'active', trackId: 'aws-certified-solutions-architect-associate', modeId: 'certification-focus-practice' };
  let recoveries = 0;
  const account = { state: authenticated('synced'), readCurrentPremiumAccess: () => 'allowed',
    retryAccountSync: () => { recoveries++; return recovery.promise; },
    retryPendingAccountSync: async () => {},
  };
  const ui = shell({ ...idleScheduler().bindings, usePatternlyAccount: () => account, loadActiveTrainingSession: async () => session });
  const home = () => nodes(ui.render('home')).find(node => node.type === 'HomeTab');
  ui.render('home'); await settle();
  assert.equal(home().props.activeSession.id, 'session-1');

  ui.setFocused(false); ui.render('home');
  session = null;
  account.state = authenticated('resumeRequired');
  ui.setFocused(true); ui.render('home'); await settle();

  assert.equal(home().props.activeSession, null);
  assert.equal(recoveries, 1, 'recovery still runs, after the local read');
  recovery.resolve(); await settle();
  ui.unmount();
});

test('refocusing Home does not start sync from its previous committed projection', async () => {
  const idle = idleScheduler(), nextTrack = deferred();
  let reads = 0, syncCalls = 0;
  const trackId = 'aws-certified-solutions-architect-associate';
  const account = { state: authenticated(), readCurrentPremiumAccess: () => 'allowed', retryPendingAccountSync: async () => { syncCalls++; } };
  const ui = shell({ ...idle.bindings, usePatternlyAccount: () => account,
    getActiveTrackId: () => ++reads === 1 ? Promise.resolve(trackId) : nextTrack.promise,
  });
  ui.render('home'); await settle(); ui.render('home');
  assert.equal(idle.size, 1);
  ui.setFocused(false); ui.render('home');
  assert.equal(idle.size, 0);
  ui.setFocused(true); ui.render('home'); await settle();
  assert.equal(reads, 2);
  assert.equal(idle.size, 0, 'old data cannot put sync ahead of the new track read');
  idle.run(); assert.equal(syncCalls, 0);
  nextTrack.resolve(trackId); await settle(); ui.render('home');
  assert.equal(idle.size, 1);
  idle.run(); assert.equal(syncCalls, 1);
  ui.unmount();
});


test('successful background materialization refreshes Home; failures and unchanged timestamps do not reload it', async () => {
  const idle = idleScheduler();
  let trackId = 'aws-certified-solutions-architect-associate', reads = 0, retryCalls = 0, networkCalls = 0;
  let attempts = [];
  const account = {
    state: authenticated('synced'), readCurrentPremiumAccess: () => 'allowed',
    retryPendingAccountSync: async () => { retryCalls++; if (networkCalls === 0) networkCalls++; },
  };
  const ui = shell({ ...idle.bindings, usePatternlyAccount: () => account,
    getActiveTrackId: async () => { reads++; return trackId; },
    readActiveTrackId: () => trackId,
    getTrainingAttempts: async () => ({ ok: true, value: attempts }),
  });
  ui.render('home'); await settle(); ui.render('home'); idle.run();
  assert.equal(reads, 1, 'initial sync timestamp causes no duplicate local read');
  assert.equal(retryCalls, 1);
  const previousSyncAt = account.state.accountData.lastSuccessfulSyncAt;
  account.state = authenticated('offlinePending');
  ui.render('home'); await settle(); ui.render('home');
  assert.equal(reads, 1, 'a failed sync/account status change cannot trigger a retry loop');
  trackId = 'google-cloud-associate-cloud-engineer';
  attempts = [{ id: 'remote-answer', trackId }];
  account.state = authenticated('synced');
  account.state.accountData.lastSuccessfulSyncAt = '2026-10-15T09:00:00Z';
  assert.notEqual(account.state.accountData.lastSuccessfulSyncAt, previousSyncAt);
  ui.render('home'); ui.render('home'); await settle();
  const home = nodes(ui.render('home')).find(node => node.type === 'HomeTab');
  assert.ok(home, 'Home must recover from the old track owner after remote materialization');
  assert.equal(home.props.activeTrack.id, trackId);
  assert.equal(home.props.history.attempts, attempts);
  assert.equal(reads, 2);
  idle.run(); await settle(); ui.render('home');
  assert.equal(networkCalls, 1, 'the settled follow-up pending check does not start another network sync');
  assert.equal(reads, 2, 'a no-op retry cannot cause another reload');
  ui.unmount();
});

// T2.3: Today projections reused for an unchanged learning store (stale-while-revalidate).
function snapshotData(overrides = {}) {
  return {
    activityRecords: [], algorithmsDashboard: null, algorithmsDashboardError: null,
    homePractice: { kind: 'snapshot' }, capturedAt: '2026-10-15T09:00:00Z',
    progressEvidence: { capturedAt: '2026-10-15T09:00:00Z' }, progressEvidenceError: null,
    goal: null, goalOnboardingDismissed: true, homePlan: null, otherGoalsToday: [],
    activeSession: null, homeHistory: { trackId: 'aws-certified-solutions-architect-associate', now: '2026-10-15T09:00:00Z' }, ...overrides,
  };
}

test('a matching Today snapshot is shown without recomputing projections; a fresh one is not revalidated', async () => {
  let projections = 0, writes = 0;
  const key = { revision: 'r1', owner: { profileKey: 'p', trackId: 'aws-certified-solutions-architect-associate' }, storage: {} };
  const ui = shell({
    readTodaySnapshotKey: () => key,
    readTodaySnapshot: input => (input.revision === 'r1' ? { snapshot: { data: snapshotData() }, source: 'persisted', fresh: true } : null),
    writeTodaySnapshot: () => { writes++; },
    projectHomePractice: () => { projections++; return { kind: 'computed' }; },
    homePlanSnapshotReader: { read: async () => { projections++; return null; } },
  });
  ui.render('home'); await settle(); await settle();
  const home = nodes(ui.render('home')).find(node => node.type === 'HomeTab');
  assert.ok(home);
  assert.deepEqual(home.props.homePractice, { kind: 'snapshot' });
  assert.equal(home.props.history.now, '2026-10-15T09:00:00Z', 'the snapshot keeps its own capture time');
  assert.equal(projections, 0);
  assert.equal(writes, 0);
});

test('a stale Today snapshot is shown, then recomputed and replaced (stale-while-revalidate)', async () => {
  let projections = 0;
  const written = [];
  const key = { revision: 'r1', owner: { profileKey: 'p', trackId: 'aws-certified-solutions-architect-associate' }, storage: {} };
  const ui = shell({
    readTodaySnapshotKey: () => key,
    readTodaySnapshot: () => ({ snapshot: { data: snapshotData() }, source: 'persisted', fresh: false }),
    writeTodaySnapshot: input => { written.push(input); },
    projectHomePractice: () => { projections++; return { kind: 'computed' }; },
  });
  ui.render('home'); await settle();
  assert.deepEqual(nodes(ui.render('home')).find(node => node.type === 'HomeTab').props.homePractice, { kind: 'snapshot' });
  for (let i = 0; i < 4; i++) { ui.render('home'); await new Promise(resolve => setTimeout(resolve, 5)); await settle(); }
  const home = nodes(ui.render('home')).find(node => node.type === 'HomeTab');
  assert.deepEqual(home.props.homePractice, { kind: 'computed' }, 'the recomputed projection replaces the snapshot');
  assert.equal(home.props.history.now, '2026-10-15T10:00:00Z');
  assert.equal(projections, 1);
  assert.equal(written.length, 1);
  assert.equal(written[0].revision, 'r1');
  assert.deepEqual(written[0].data.homePractice, { kind: 'computed' });
});

test('Home-after-FUF: a stale snapshot is recomputed only once start background work is allowed (after the startup sync)', async () => {
  let projections = 0;
  const gate = deferred();
  let cancelled = 0;
  const key = { revision: 'r1', owner: { profileKey: 'p', trackId: 'aws-certified-solutions-architect-associate' }, storage: {} };
  const ui = shell({
    readTodaySnapshotKey: () => key,
    readTodaySnapshot: () => ({ snapshot: { data: snapshotData() }, source: 'persisted', fresh: false }),
    projectHomePractice: () => { projections++; return { kind: 'computed' }; },
    whenStartupBackgroundWorkAllowed: () => ({ promise: gate.promise, cancel: () => { cancelled++; } }),
  });
  ui.render('home'); await settle();
  for (let i = 0; i < 4; i++) { ui.render('home'); await new Promise(resolve => setTimeout(resolve, 5)); await settle(); }
  assert.deepEqual(nodes(ui.render('home')).find(node => node.type === 'HomeTab').props.homePractice, { kind: 'snapshot' }, 'the snapshot stays on screen while the sync runs');
  assert.equal(projections, 0, 'no recompute before the gate opens');
  gate.resolve();
  for (let i = 0; i < 4; i++) { ui.render('home'); await new Promise(resolve => setTimeout(resolve, 5)); await settle(); }
  assert.deepEqual(nodes(ui.render('home')).find(node => node.type === 'HomeTab').props.homePractice, { kind: 'computed' });
  assert.equal(projections, 1);
  ui.unmount();
  assert.ok(cancelled >= 1, 'leaving Home cancels a pending wait');
});

test('without a snapshot key (kill-switch, no native digest) the shell computes as before and writes nothing', async () => {
  let projections = 0, writes = 0;
  const ui = shell({
    readTodaySnapshotKey: () => null,
    readTodaySnapshot: () => { throw new Error('not read without a key'); },
    writeTodaySnapshot: () => { writes++; },
    projectHomePractice: () => { projections++; return { kind: 'computed' }; },
  });
  ui.render('home'); await settle(); await settle();
  assert.deepEqual(nodes(ui.render('home')).find(node => node.type === 'HomeTab').props.homePractice, { kind: 'computed' });
  assert.equal(projections, 1);
  assert.equal(writes, 0);
});

test('T27: a reused snapshot uses the O(1) fence, never the full source fence', async () => {
  let fullFences = 0, epochFences = 0;
  const key = { revision: 'r1', owner: { profileKey: 'p', trackId: 'aws-certified-solutions-architect-associate' }, storage: {}, firstScreenEpoch: 7 };
  const ui = shell({
    readTodaySnapshotKey: () => key,
    readTodaySnapshot: () => ({ snapshot: { data: snapshotData() }, source: 'persisted', fresh: true }),
    captureHomeShellReadFence: () => { fullFences++; return () => {}; },
    captureHomeShellEpochFence: epoch => { assert.equal(epoch, 7); epochFences++; return () => {}; },
  });
  ui.render('home'); await settle(); await settle();
  assert.ok(nodes(ui.render('home')).some(node => node.type === 'HomeTab'));
  assert.equal(epochFences, 1);
  assert.equal(fullFences, 0);
});

test('T27: a Today input write during a reused-snapshot read re-reads with the full fence instead of failing', async () => {
  class SourcesChanged extends Error {}
  let fullFences = 0, snapshotReads = 0;
  const key = { revision: 'r1', owner: { profileKey: 'p', trackId: 'aws-certified-solutions-architect-associate' }, storage: {}, firstScreenEpoch: 1 };
  const ui = shell({
    HomeShellSourcesChangedError: SourcesChanged,
    readTodaySnapshotKey: () => key,
    // The first read reuses the snapshot; after the write the token changed, so nothing matches.
    readTodaySnapshot: () => (++snapshotReads === 1 ? { snapshot: { data: snapshotData() }, source: 'persisted', fresh: true } : null),
    captureHomeShellEpochFence: () => () => { throw new SourcesChanged(); },
    captureHomeShellReadFence: () => { fullFences++; return () => {}; },
    projectHomePractice: () => ({ kind: 'computed' }),
  });
  for (let i = 0; i < 3; i++) { ui.render('home'); await settle(); }
  const rendered = nodes(ui.render('home'));
  assert.ok(!rendered.some(node => node.type === 'EmptyState' || node.type === 'ErrorState'), 'no error screen');
  const home = rendered.find(node => node.type === 'HomeTab');
  assert.deepEqual(home.props.homePractice, { kind: 'computed' });
  assert.equal(snapshotReads, 2);
  assert.equal(fullFences, 1);
});

test('T27: a reused snapshot commits Home without reading attempts, reviews or the active session', async () => {
  let historyReads = 0;
  const key = { revision: 'r1', owner: { profileKey: 'p', trackId: 'aws-certified-solutions-architect-associate' }, storage: {}, firstScreenEpoch: 3 };
  const active = { id: 'session-1', status: 'active', trackId: 'aws-certified-solutions-architect-associate', modeId: 'mode' };
  const ui = shell({
    readTodaySnapshotKey: () => key,
    readTodaySnapshot: () => ({ snapshot: { data: snapshotData({ activeSession: active }) }, source: 'persisted', fresh: true }),
    getTrainingAttempts: async () => { historyReads++; return { ok: true, value: [] }; },
    getReviewQueueItems: async () => { historyReads++; return { ok: true, value: [] }; },
    loadActiveTrainingSession: async () => { historyReads++; return null; },
  });
  ui.render('home'); await settle(); await settle();
  const home = nodes(ui.render('home')).find(node => node.type === 'HomeTab');
  assert.ok(home);
  assert.equal(home.props.activeSession, active, 'the active session comes from the snapshot');
  assert.equal(home.props.history.now, '2026-10-15T09:00:00Z');
  assert.equal(historyReads, 0);
});

function premiumShell(initial) {
  const premium = { access: initial, revision: 0 }, planReads = [], keys = [];
  const account = { state: { kind: 'guest' }, readCurrentPremiumAccess: () => premium.access };
  const ui = shell({
    usePatternlyAccount: () => account,
    readPremiumAccessRevision: () => premium.revision, usePremiumAccessRevision: () => premium.revision,
    readTodaySnapshotKey: (_trackId, access) => { keys.push(access); return null; },
    homePlanSnapshotReader: { read: async input => { planReads.push(input.premiumAccess); return null; } },
  });
  const refresh = async tab => { ui.render(tab); await settle(); ui.render(tab); await settle(); return nodes(ui.render(tab)); };
  return { premium, planReads, keys, account, ui, refresh };
}

test('Premium turned on in Settings reaches Progress without a new focus, and off again', async () => {
  const f = premiumShell('unavailable');
  await f.refresh('settings');
  assert.deepEqual(f.planReads, ['unavailable']);
  f.premium.access = 'allowed'; f.premium.revision++;
  const tree = await f.refresh('progress');
  assert.ok(tree.some(node => node.type === 'ProgressTab'));
  assert.deepEqual(f.planReads, ['unavailable', 'allowed']);
  f.premium.access = 'unavailable'; f.premium.revision++;
  await f.refresh('progress');
  assert.deepEqual(f.planReads, ['unavailable', 'allowed', 'unavailable']);
  await f.refresh('progress');
  assert.equal(f.planReads.length, 3, 'a settled access is not read again');
  f.ui.unmount();
});

test('an identity proof in flight neither hides known Premium access nor sticks once it ends', async () => {
  const known = premiumShell('allowed');
  await known.refresh('progress');
  known.premium.access = 'unavailable'; known.account.state = { kind: 'guest' };
  await known.refresh('progress');
  assert.deepEqual(known.planReads, ['allowed']);
  known.ui.unmount();

  const proving = premiumShell('unavailable');
  await proving.refresh('progress');
  proving.premium.access = 'allowed'; proving.premium.revision++;
  await proving.refresh('progress');
  assert.deepEqual(proving.planReads, ['unavailable', 'allowed']);
  proving.ui.unmount();
});

test('the Today snapshot key and the plan use one Premium access read', async () => {
  const f = premiumShell('unavailable');
  let reads = 0;
  f.account.readCurrentPremiumAccess = () => (++reads === 1 ? 'unavailable' : 'allowed');
  await f.refresh('progress');
  await f.refresh('progress');
  assert.deepEqual(f.keys, f.planReads, 'a projection is never stored under another access');
  assert.equal(f.planReads.at(-1), 'allowed');
  f.ui.unmount();
});

test('Today offers the way back to an open session the plan does not schedule, and to the due reviews', async () => {
  const trackId = 'coding-interview-dsa-problem-solving';
  const paused = { id: 'acm', status: 'active', trackId, modeId: 'coding-interview-approach-challenge' };
  const readyPlan = activeSession => ({ kind: 'ready', activeSession, dueReviewCount: 58, session: {} });
  const home = async (homePlan, activeSession = paused) => {
    const ui = shell({
      shellTrackId: trackId, loadCodingInterviewDashboard: async () => null,
      loadActiveTrainingSession: async () => activeSession, homePlanSnapshotReader: { read: async () => homePlan },
    });
    ui.render('home'); await settle();
    return { props: nodes(ui.render('home')).find(node => node.type === 'HomeTab').props };
  };
  const foreign = await home(readyPlan(null));
  assert.equal(foreign.props.activeSession, null, 'the plan card stays first');
  assert.equal(foreign.props.pausedSession?.id, 'acm');
  assert.equal((await home(readyPlan(paused))).props.pausedSession, null, "the plan's own session is the decision card");
  assert.equal((await home(readyPlan(null), { ...paused, trackId: 'another-track' })).props.pausedSession, null);
});
