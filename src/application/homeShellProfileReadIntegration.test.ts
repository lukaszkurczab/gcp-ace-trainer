import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import ts from "typescript";
import { composeTrainingLifecycleUseCases } from "./bootstrap/trainingLifecycleComposition";
import { projectHomePractice } from "./homePracticeProjection";
import { projectProgressEvidence } from "./learningPlan/progressReadProjection";
import { isLocalLearningProjectionFailure, requireHomePlanReadIntegrity } from "./learningProjectionFailure";
import { loadOtherGoalsToday } from "./goalsOverview";
import * as reads from "./learningReadModels";
import { loadActivitySessionRecords } from "./activityReadModels";
import { captureProfileReadFence } from "./profileReadFence";
import { captureHomeShellEpochFence, captureHomeShellReadFence, HomeShellSourcesChangedError } from "./homeShellReadFence";
import { projectHomeHistorySummary } from "../features/home/tabs/homeHistorySummary";
import { homePlanSnapshotReader } from "./homePlanSnapshotReader";
import { describeOperationalFailure } from "./operationalDiagnostics";
import { contentPackageRuntimeOwner } from "./contentPackageRuntimeOwner";
import { createTrainingAttempt, CODING_INTERVIEW_TRACK_ID, type TrainingAttempt } from "../domain";
import { addTrainingAttempt, saveActiveTrackId } from "../storage/repositories";
import * as storageApi from "../infrastructure/storage/mmkvClient";
import { openProfileStorageRouter } from "../infrastructure/storage/profileStorageRouter";
import { productionTrackAdmissionContext } from "./tracks/trackAdmissionContext";
import { readActiveTrackId, readLearningPlanStorageScope } from "./learningReadModels";
import { createCooperativeSlice } from "../infrastructure/scheduling/cooperativeSlice";


// The actual nested Home load command cannot be imported in Node with React Native.
// Compile its AST span unchanged; bind real application reads and capture only UI setters.
// This establishes source-pipeline publication, not React rendering or native SDK fidelity.
function commandSource() {
  const baseline = process.env.BIZQ_HOME_COMMAND_SHA;
  if (baseline) assert.match(baseline, /^[a-f0-9]{40}$/);
  const source = baseline
    ? execFileSync("git", ["show", `${baseline}:src/features/home/HomeScreen.tsx`], { encoding: "utf8" })
    : readFileSync("src/features/home/HomeScreen.tsx", "utf8");
  const ast = ts.createSourceFile("HomeScreen.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let command: ts.FunctionDeclaration | undefined;
  function visit(node: ts.Node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === "loadShellData") command = node;
    ts.forEachChild(node, visit);
  }
  visit(ast); assert.ok(command);
  return ts.transpileModule(command.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
}

async function runHome(
  changeAfterGoal: () => Promise<void> = async () => {},
  changeAfterDashboard: () => Promise<void> = async () => {},
  rereadsSoFar = 0,
) {
  const outcome: { published: { homeHistory: { attemptIds: readonly string[] } } | null; readError: string | null; rereads: number } = { published: null, readError: null, rereads: 0 };
  const context = {
    isActive: true, shellReadReady: { current: false }, accountRef: { current: { state: { kind: "guest" }, readCurrentPremiumAccess: () => "denied" } },
    getActiveTrackId: reads.loadLocalActiveTrackId, getAttempts: reads.loadExamSummaries, getPracticeHistory: reads.loadPracticeHistory,
    loadActiveTrainingSession: reads.loadActiveTrainingSession,
    getReviewQueueItems: reads.loadReviewQueueItems, getTrainingAttempts: reads.loadTrainingAttempts,
    loadActivitySessionRecords, homePlanSnapshotReader, captureProfileReadFence, captureHomeShellReadFence, projectProgressEvidence, projectHomePractice, isLocalLearningProjectionFailure, requireHomePlanReadIntegrity,
    readActiveTrackId, readLearningPlanStorageScope,
    loadGoal: async (trackId: string) => { const result = await reads.loadGoal(trackId); await changeAfterGoal(); return result; },
    loadGoalOnboardingDismissed: reads.loadGoalOnboardingDismissed, loadOtherGoalsToday,
    loadCodingInterviewDashboard: async (input: Parameters<typeof reads.loadCodingInterviewDashboard>[0]) => {
      try { return await reads.loadCodingInterviewDashboard(input); }
      finally { await changeAfterDashboard(); }
    },
    getApplicationCurrentTime: () => "2026-10-09T12:00:00.000Z",
    createCooperativeSlice, setTimeout,
    // Component-scope bindings added by T2.0/T2.3/T2.5B. The persisted Today snapshot is
    // an optimisation keyed by a storage revision; with no key the command always computes,
    // which is the source-fence path this test covers. Snapshot reuse has its own tests.
    SLA_TRACE: false, markStartup: () => {}, slaTodayPending: { current: false }, slaShellReadFresh: { current: false },
    readTodaySnapshotKey: () => null, todaySnapshotActor: () => "guest", readTodaySnapshot: () => null, writeTodaySnapshot: () => {},
    readPremiumAccessRevision: () => 0, shownPremiumAccessRef: { current: null },
    forceShellComputeRef: { current: false }, firstScreenSourceRef: { current: null }, setShellReload: () => { outcome.rereads += 1; }, sourceRereadsRef: { current: rereadsSoFar },
    // T27: the reused-snapshot fence and the deferred recompute (not reached without a snapshot key).
    captureHomeShellEpochFence, HomeShellSourcesChangedError, whenStartupBackgroundWorkAllowed: () => ({ promise: Promise.resolve(), cancel() {} }),
    // T27: Home publishes a history summary; the ids show which persisted answers it was read from.
    projectHomeHistorySummary: (input: Parameters<typeof projectHomeHistorySummary>[0]) => ({ ...projectHomeHistorySummary(input), attemptIds: input.trainingAttempts.map((attempt) => attempt.id) }),
    describeOperationalFailure, CODING_INTERVIEW_TRACK_ID,
    setActiveTrackId: () => {}, setData: (value: typeof outcome.published) => { outcome.published = value; },
    setHasLoadedActiveTrack: () => {}, setLoadedOwner: () => {}, setShellReadError: (value: string) => { outcome.readError = value; },
  };
  await vm.runInNewContext(`${commandSource()}; loadShellData();`, context);
  return outcome;
}

test("actual Home command rejects profile changes after Activity reads and before publication, including A/B/A", async t => {
  const base = new storageApi.MemoryKeyValueStorage(); const values = new Map<string, string>(); let sequence = 70;
  const control = { get: async (key: string) => values.get(key) ?? null, set: async (key: string, value: string) => { values.set(key, value); }, remove: async (key: string) => { values.delete(key); } };
  const identity = { create: async () => ({ installationId: "00000000-0000-4000-8000-000000000001", localDatasetId: `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}` }) };
  storageApi.setProfileStoragePreparationFactoryForTests(async () => ({ base, router: await openProfileStorageRouter(base, control, { identity }) }));
  async function select(account: string) {
    storageApi.closeActiveProfileStorage(); await storageApi.prepareProfileStorage();
    const { profile } = await storageApi.selectPreparedAccountProfile(account);
    storageApi.activatePreparedProfile(profile.id, profile.kind);
    await saveActiveTrackId(CODING_INTERVIEW_TRACK_ID);
  }
  try {
    await select("home-read-fixture-a"); await contentPackageRuntimeOwner.verifyBundledPackages();
    composeTrainingLifecycleUseCases({ wallClock: { now: () => "2026-10-09T12:00:00.000Z" } });
    const track = contentPackageRuntimeOwner.getPreparedDiscovery(CODING_INTERVIEW_TRACK_ID).track;
    const item = { trackId: CODING_INTERVIEW_TRACK_ID, questionId: track.questions[0]!.questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 };
    await addTrainingAttempt(createTrainingAttempt({ id: "a-answer", sessionId: "a-answer", trackId: CODING_INTERVIEW_TRACK_ID, modeId: track.modes[0]!.modeId, occurrenceId: "a-answer", item,
      response: { answer: "fixture" }, result: { kind: "correct", earnedPoints: 1, maxPoints: 1 }, reviewEvidence: { sourceItem: item, taxonomyOrSkillRefs: [] }, answeredAt: "2026-10-01T10:00:00.000Z", committedAt: "2026-10-01T10:00:00.000Z" }), productionTrackAdmissionContext);
    await t.test("persisted durable facts feed the application/family projection", async () => {
      const projection = projectProgressEvidence({ activeTrackId: CODING_INTERVIEW_TRACK_ID, trainingAttempts: (await reads.loadTrainingAttempts()).value, reviewQueueItems: (await reads.loadReviewQueueItems()).value, now: "2026-10-09T12:00:00.000Z" });
      assert.equal(projection.algorithmsProgress?.diagnostics.outcomeSummary[0]?.value, 1);
      assert.equal(projection.identity.artifactSha256, track.artifactSha256);
      const snapshot = await homePlanSnapshotReader.read({ trackId: CODING_INTERVIEW_TRACK_ID, now: "2026-10-09T12:00:00.000Z", premiumAccess: "denied" });
      requireHomePlanReadIntegrity(snapshot);
    });
    await t.test("same profile publishes actual persisted answers", async () => {
      const unchanged = await runHome(async () => {});
      assert.equal(unchanged.readError, null);
      assert.equal(unchanged.published?.homeHistory.attemptIds[0], "a-answer");
    });
    await t.test("same-profile attempt committed after parallel reads rejects stale HomeShell publication", async () => {
      const freshItem = { ...item, questionId: track.questions[1]!.questionId };
      const changed = await runHome(async () => {
        await addTrainingAttempt(createTrainingAttempt({
          id: "b-answer", sessionId: "b-answer", trackId: CODING_INTERVIEW_TRACK_ID,
          modeId: track.modes[0]!.modeId, occurrenceId: "b-answer", item: freshItem,
          response: { answer: "fixture" }, result: { kind: "correct", earnedPoints: 1, maxPoints: 1 },
          reviewEvidence: { sourceItem: freshItem, taxonomyOrSkillRefs: [] },
          answeredAt: "2026-10-02T10:01:00.000Z", committedAt: "2026-10-02T10:01:00.000Z",
        }), productionTrackAdmissionContext);
      });
      const stored = await reads.loadTrainingAttempts();
      assert.deepEqual(stored.value.map((attempt) => attempt.id).sort(), ["a-answer", "b-answer"]);
      assert.equal(changed.published, null, "Home must not publish pre-write evidence as current same-profile data");
      assert.equal(changed.readError, null, "a write during the read is not a load failure");
      assert.equal(changed.rereads, 1);
      const retry = await runHome();
      assert.equal(retry.readError, null);
      assert.deepEqual([...(retry.published?.homeHistory.attemptIds ?? [])].sort(), ["a-answer", "b-answer"]);
    });
    await t.test("same-profile attempt committed after the final dashboard await rejects publication", async () => {
      const sessionItem = { ...item, questionId: track.questions[2]!.questionId };
      const changed = await runHome(async () => {}, async () => {
        await addTrainingAttempt(createTrainingAttempt({
          id: "c-answer", sessionId: "c-answer", trackId: CODING_INTERVIEW_TRACK_ID,
          modeId: track.modes[0]!.modeId, occurrenceId: "c-answer", item: sessionItem,
          response: { answer: "fixture" }, result: { kind: "correct", earnedPoints: 1, maxPoints: 1 },
          reviewEvidence: { sourceItem: sessionItem, taxonomyOrSkillRefs: [] },
          answeredAt: "2026-10-02T10:02:00.000Z", committedAt: "2026-10-02T10:02:00.000Z",
        }), productionTrackAdmissionContext);
      });
      const stored = await reads.loadTrainingAttempts();
      assert.deepEqual(stored.value.map((attempt) => attempt.id).sort(), ["a-answer", "b-answer", "c-answer"]);
      assert.equal(changed.published, null, "the final synchronous source check must cover changes after the last awaited read");
      assert.equal(changed.readError, null);
      assert.equal(changed.rereads, 1);
      const retry = await runHome();
      assert.equal(retry.readError, null);
      assert.deepEqual([...(retry.published?.homeHistory.attemptIds ?? [])].sort(), ["a-answer", "b-answer", "c-answer"]);
    });
    await t.test("sources that keep changing end in the retryable error, not in an endless re-read", async () => {
      const freshItem = { ...item, questionId: track.questions[3]!.questionId };
      const changed = await runHome(async () => {
        await addTrainingAttempt(createTrainingAttempt({
          id: "d-answer", sessionId: "d-answer", trackId: CODING_INTERVIEW_TRACK_ID,
          modeId: track.modes[0]!.modeId, occurrenceId: "d-answer", item: freshItem,
          response: { answer: "fixture" }, result: { kind: "correct", earnedPoints: 1, maxPoints: 1 },
          reviewEvidence: { sourceItem: freshItem, taxonomyOrSkillRefs: [] },
          answeredAt: "2026-10-02T10:03:00.000Z", committedAt: "2026-10-02T10:03:00.000Z",
        }), productionTrackAdmissionContext);
      }, undefined, 3);
      assert.equal(changed.published, null);
      assert.ok(changed.readError);
      assert.equal(changed.rereads, 0);
    });
    await t.test("A→B after Activity read rejects publication", async () => {
      const switched = await runHome(() => select("home-read-fixture-b"));
      assert.equal(switched.published, null, "Home must not publish account A answers after switching to B");
      assert.ok(switched.readError);
    });
    await t.test("A→B→A after Activity read rejects publication", async () => {
      await select("home-read-fixture-a");
      const roundTrip = await runHome(async () => { await select("home-read-fixture-b"); await select("home-read-fixture-a"); });
      assert.equal(roundTrip.published, null, "the returned account A still has a different published storage lease");
      assert.ok(roundTrip.readError);
    });
    await t.test("active transition at entry prevents reads and publication", async () => {
      await select("home-read-fixture-a");
      storageApi.beginProfileTransition();
      let reachedGoal = false;
      const pending = await runHome(async () => { reachedGoal = true; });
      assert.equal(reachedGoal, false);
      assert.equal(pending.published, null);
      assert.ok(pending.readError);
      // Isolate the next probe; only app reload normally ends this transition.
      storageApi.installKeyValueStorageForTests(new storageApi.MemoryKeyValueStorage());
    });
    await t.test("transition starts during the last read and prevents publication", async () => {
      await select("home-read-fixture-a");
      const pending = await runHome(async () => { storageApi.beginProfileTransition(); });
      assert.equal(pending.published, null);
      assert.ok(pending.readError);
    });
  } finally {
    storageApi.closeActiveProfileStorage();
    storageApi.setProfileStoragePreparationFactoryForTests(null);
    storageApi.installKeyValueStorageForTests(new storageApi.MemoryKeyValueStorage());
  }
});
