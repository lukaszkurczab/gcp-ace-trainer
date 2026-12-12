import assert from "node:assert/strict";
import { requireGoalPolicy } from "../../domain/tracks/trackGoalPolicies";
import test from "node:test";

import {
  createDefaultGoal,
  createLearningPlanSlotId,
  createTrainingSession,
  normalizeLearningPlan,
  type GoalSnapshot,
  type LearningPlan,
  type TrackId,
} from "../../domain";
import { projectTargetDateGuidance } from "../../application/learningPlan";
import type { HomePlanReady, HomePlanSnapshot } from "../../application/homePlanSnapshotReader";
import type { PackageCompletionState } from "../../domain";
import { buildProgressPlanPresentationModel } from "./progressPlanPresentationModel";

const TRACK_ID = "coding-interview-dsa-problem-solving" as TrackId;
const ARTIFACT_SHA256 = "a".repeat(64);
const sampleChapter = { nodeId: "chapter", mentalUnitCount: 1, qualifyingAttemptCount: 8, requiredAttemptCount: 20, remainingAttemptCount: 12, coverageDeficit: 0, minimumAdditionalAttemptCount: 12, coverage: [], qualityRequirementUnmet: null, rollingWindowSize: 20 as const, qualityThreshold: 0.8 as const, quality: null, status: "in_progress" as const, reason: "minimum_attempts_unmet" as const };

function plan(): LearningPlan {
  return normalizeLearningPlan({
    schemaVersion: 1,
    planId: "plan:progress-presentation",
    trackId: TRACK_ID,
    goalRevision: 1,
    status: "accepted",
    timezone: "Europe/Warsaw",
    contentVersion: "content-v1",
    artifactSha256: ARTIFACT_SHA256,
    acceptedTarget: { meaning: "event", targetDate: null },
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    planRevision: 1,
    commandId: "command:progress-presentation",
    slots: [{ slotId: createLearningPlanSlotId("progress:slot:mon"), day: "mon", localTime: "18:00", sessionLength: 10 }],
  });
}

function goal(status: "active" | "paused" = "active"): GoalSnapshot {
  return { record: { ...createDefaultGoal(requireGoalPolicy(TRACK_ID)), status }, revision: 1 };
}

function guidanceFor(currentGoal: GoalSnapshot | null, acceptedPlan: LearningPlan | null, c3Result: "in_progress" | "completed" = "in_progress") {
  return projectTargetDateGuidance({
    currentGoal,
    acceptedPlan,
    currentVerifiedArtifactSha256: ARTIFACT_SHA256,
    c3Result,
    today: "2026-09-09",
    completedFacts: { sessions: [], attempts: [] },
    paceForecast: { kind: "unavailable", reason: "no_target" },
  });
}

function completionInProgress(qualifyingAttemptCount = 8, reason: "minimum_attempts_unmet" | "quality_unmet" = "minimum_attempts_unmet"): PackageCompletionState {
  const remainingAttemptCount = Math.max(0, 20 - qualifyingAttemptCount);
  const quality = reason === "quality_unmet" ? 0.75 : null;
  const chapter = { ...sampleChapter, qualifyingAttemptCount, remainingAttemptCount, minimumAdditionalAttemptCount: remainingAttemptCount, quality, qualityRequirementUnmet: quality === null ? null : quality < 0.8, reason };
  return { kind: "in_progress", chapters: [chapter], completedChapterCount: 0, requiredChapterCount: 1, qualifyingAttemptCount, requiredAttemptCount: 20, coverageDeficit: 0, minimumAdditionalAttemptCount: remainingAttemptCount, remainingAttemptCount };
}

function completionCompleted(): PackageCompletionState {
  const chapter = { ...sampleChapter, qualifyingAttemptCount: 20, remainingAttemptCount: 0, coverageDeficit: 0, minimumAdditionalAttemptCount: 0, qualityRequirementUnmet: false, quality: 1, status: "completed" as const, reason: null };
  return { kind: "completed", chapters: [chapter], completedChapterCount: 1, requiredChapterCount: 1, qualifyingAttemptCount: 20, requiredAttemptCount: 20, coverageDeficit: 0, minimumAdditionalAttemptCount: 0, remainingAttemptCount: 0 };
}

function ready(completion: HomePlanReady["completion"] = completionInProgress()): HomePlanReady {
  const acceptedPlan = plan();
  const currentGoal = goal();
  return {
    kind: "ready",
    trackId: TRACK_ID,
    identity: {
      trackId: TRACK_ID,
      goalRevision: 1,
      planId: acceptedPlan.planId,
      planRevision: acceptedPlan.planRevision,
      planStorageRevision: 2,
      contentVersion: acceptedPlan.contentVersion,
      artifactSha256: acceptedPlan.artifactSha256,
      timezone: acceptedPlan.timezone,
    },
    goal: currentGoal,
    plan: acceptedPlan,
    planSnapshot: { plan: acceptedPlan, revision: 2 },
    today: "2026-09-09",
    day: { date: "2026-09-09", day: "wed", status: "rest", slot: null, slotTimePassed: false, terminalSessionId: null },
    practicedDates: [],
    activeSession: null,
    dueReviewCount: 0,
    dueReviewIds: [],
    completion,
    chapterAccess: [{ nodeId: "chapter", access: "unavailable" }],
    session: { modeId: "learn", topicId: "complexity_and_constraints", sessionLength: 10, areaLabel: "Complexity and constraints" },
    paceForecast: { kind: "unavailable", reason: "no_target" },
    guidance: guidanceFor(currentGoal, acceptedPlan, completion.kind === "completed" ? "completed" : "in_progress"),
  };
}

test("Progress model preserves canonical guidance and completion without a volume ratio", () => {
  const model = buildProgressPlanPresentationModel({ snapshot: ready(), activeTrackId: TRACK_ID, locale: "en" });
  assert.equal(model.kind, "ready");
  if (model.kind !== "ready") return;
  assert.ok(model.completion.kind === "in_progress");
  assert.equal(model.completion.qualifyingAttemptCount, 8);
  assert.equal(model.completion.requiredAttemptCount, 20);
  assert.deepEqual(model.completion, ready().completion);
  assert.equal("ratio" in model.completion, false);
  assert.equal(model.guidance.facts.length, 4);
  assert.equal(model.session.sessionLength, 10);
  assert.equal(model.primaryAction?.kind, "continue_plan");
  assert.equal(Object.isFrozen(model), true);
});

test("Progress model never creates a self-link for completed guidance", () => {
  const snapshot = ready(completionCompleted());
  const model = buildProgressPlanPresentationModel({ snapshot, activeTrackId: TRACK_ID, locale: "pl" });
  assert.equal(model.kind, "ready");
  if (model.kind !== "ready") return;
  assert.ok(model.completion.kind === "completed");
  assert.deepEqual(model.completion, snapshot.completion);
  assert.equal("ratio" in model.completion, false);
  assert.equal(model.completion.qualifyingAttemptCount, 20);
  assert.equal(model.primaryAction, null);
});

test("Progress model does not offer a new plan session while one is active", () => {
  const snapshot = ready();
  const activeSession = createTrainingSession({
    id: "session:active",
    trackId: TRACK_ID,
    modeId: "learn",
    configurationSnapshot: { kind: "practice" },
    requestedLength: 1,
    actualLength: 1,
    currentItemIndex: 0,
    itemOrder: [{ occurrenceId: "occurrence:active", item: { trackId: TRACK_ID, questionId: "item:active", contentVersion: "content-v1", artifactSha256: ARTIFACT_SHA256 } }],
    optionOrderByOccurrence: {},
    activeForegroundMs: 0,
    contentVersion: "content-v1",
    artifactSha256: ARTIFACT_SHA256,
    status: "active",
    startedAt: "2026-09-09T08:00:00.000Z",
  });
  const model = buildProgressPlanPresentationModel({
    snapshot: { ...snapshot, activeSession },
    activeTrackId: TRACK_ID,
    locale: "en",
  });
  assert.equal(model.kind, "ready");
  if (model.kind !== "ready") return;
  assert.equal(model.activeSession?.id, "session:active");
  assert.equal(model.primaryAction, null);

  const targetedPlan = normalizeLearningPlan({
    ...snapshot.plan,
    acceptedTarget: { meaning: "deadline", targetDate: "2026-12-01" },
  });
  const targetedGoal = {
    record: { ...snapshot.goal.record, goalType: "build_foundations", targetDate: "2026-12-01" },
    revision: snapshot.goal.revision,
  } satisfies GoalSnapshot;
  const targetedGuidance = projectTargetDateGuidance({
    currentGoal: targetedGoal,
    acceptedPlan: targetedPlan,
    currentVerifiedArtifactSha256: ARTIFACT_SHA256,
    c3Result: "in_progress",
    today: "2026-09-09",
    completedFacts: { sessions: [], attempts: [] },
    paceForecast: {
      kind: "available",
      source: {
        planId: targetedPlan.planId,
        planRevision: targetedPlan.planRevision,
        goalRevision: targetedPlan.goalRevision,
        target: targetedPlan.acceptedTarget,
        artifactSha256: targetedPlan.artifactSha256,
      },
      requiredQuestionsPerSession: 2,
      requiredQuestionsPerWeek: 4,
      actualQuestionsPerWeek: 4,
      projectedCompletionDate: "2026-11-20",
      targetDate: "2026-12-01",
      remainingRequiredAttempts: 4,
      remainingPlannedCapacity: 20,
      status: "on_track",
      trend: "stable",
    },
  });
  const targetedModel = buildProgressPlanPresentationModel({
    snapshot: {
      ...snapshot,
      goal: targetedGoal,
      plan: targetedPlan,
      planSnapshot: { ...snapshot.planSnapshot, plan: targetedPlan },
      activeSession,
      paceForecast: { kind: "unavailable", reason: "no_target" },
      guidance: targetedGuidance,
    },
    activeTrackId: TRACK_ID,
    locale: "en",
  });
  assert.equal(targetedModel.kind, "ready");
  if (targetedModel.kind !== "ready") return;
  assert.equal(targetedModel.guidance.state, "on_track");
  assert.equal(targetedModel.primaryAction, null);
});

test("Progress model keeps none guidance explicit for no goal, paused goal and no plan", () => {
  const noGoal = { kind: "none", trackId: TRACK_ID, goal: null, guidance: guidanceFor(null, null) } satisfies HomePlanSnapshot;
  const paused = { kind: "none", trackId: TRACK_ID, goal: goal("paused"), guidance: guidanceFor(goal("paused"), null) } satisfies HomePlanSnapshot;
  const noPlan = { kind: "none", trackId: TRACK_ID, goal: goal(), guidance: guidanceFor(goal(), null) } satisfies HomePlanSnapshot;

  const noGoalModel = buildProgressPlanPresentationModel({ snapshot: noGoal, activeTrackId: TRACK_ID, locale: "en" });
  const pausedModel = buildProgressPlanPresentationModel({ snapshot: paused, activeTrackId: TRACK_ID, locale: "en" });
  const noPlanModel = buildProgressPlanPresentationModel({ snapshot: noPlan, activeTrackId: TRACK_ID, locale: "en" });
  assert.equal(noGoalModel.kind, "none");
  assert.equal(pausedModel.kind, "none");
  assert.equal(noPlanModel.kind, "none");
  if (noGoalModel.kind === "none" && pausedModel.kind === "none" && noPlanModel.kind === "none") {
    assert.equal(noGoalModel.guidance.state, "no_goal");
    assert.equal(pausedModel.guidance.state, "goal_paused");
    assert.equal(noPlanModel.guidance.state, "no_plan");
    for (const model of [noGoalModel, pausedModel, noPlanModel]) {
      assert.equal("completion" in model, false, "No plan does not resolve package completion");
    }
    assert.equal(noGoalModel.primaryAction?.kind, "set_goal");
    assert.equal(noPlanModel.primaryAction?.kind, "create_plan");
  }
});

test("Progress preserves a genuinely unknown rule in a verified ready snapshot", () => {
  const snapshot = ready({ kind: "unknown" });
  const model = buildProgressPlanPresentationModel({ snapshot, activeTrackId: TRACK_ID, locale: "en" });
  assert.equal(model.kind, "ready");
  if (model.kind !== "ready") return;
  assert.deepEqual(model.completion, { kind: "unknown" });
  assert.equal(model.guidance.facts.length, 4);
});

test("Progress model fails closed for a foreign active track or unavailable snapshot", () => {
  const foreign = buildProgressPlanPresentationModel({ snapshot: ready(), activeTrackId: "cloud-fundamentals" as TrackId, locale: "en" });
  assert.deepEqual(foreign, { kind: "unavailable", trackId: "cloud-fundamentals", reason: "identity_mismatch" });
  const staleIdentity = ready();
  const mismatched = { ...staleIdentity, identity: { ...staleIdentity.identity, planRevision: staleIdentity.identity.planRevision + 1 } } satisfies HomePlanReady;
  assert.deepEqual(buildProgressPlanPresentationModel({ snapshot: mismatched, activeTrackId: TRACK_ID, locale: "en" }), { kind: "unavailable", trackId: TRACK_ID, reason: "identity_mismatch" });
  const unavailable = buildProgressPlanPresentationModel({ snapshot: { kind: "unavailable", trackId: TRACK_ID, reason: "concurrent_change" }, activeTrackId: TRACK_ID, locale: "en" });
  assert.deepEqual(unavailable, { kind: "unavailable", trackId: TRACK_ID, reason: "concurrent_change" });
});

test("Progress rejects invalid count, minimum, window and quality rather than presenting false completion", () => {
  const invalid = [
    { ...completionInProgress(), qualifyingAttemptCount: -1 },
    { ...completionInProgress(), requiredChapterCount: 0 },
    { ...completionInProgress(), remainingAttemptCount: 0 },
    { ...completionInProgress(), chapters: [{ ...sampleChapter, rollingWindowSize: 10 }] },
    { ...completionCompleted(), qualifyingAttemptCount: Number.NaN },
    { ...completionCompleted(), completedChapterCount: 0 },
    { ...completionCompleted(), chapters: [{ ...sampleChapter, qualifyingAttemptCount: 20, remainingAttemptCount: 0, minimumAdditionalAttemptCount: 0, qualityRequirementUnmet: false, quality: Number.NaN, status: "completed" as const, reason: null }] },
    { ...completionCompleted(), chapters: [{ ...sampleChapter, qualifyingAttemptCount: 20, remainingAttemptCount: 0, minimumAdditionalAttemptCount: 0, qualityRequirementUnmet: false, quality: 1.1, status: "completed" as const, reason: null }] },
  ] as const;
  for (const completion of invalid) assert.deepEqual(buildProgressPlanPresentationModel({ snapshot: ready(completion as unknown as PackageCompletionState), activeTrackId: TRACK_ID, locale: "en" }), { kind: "unavailable", trackId: TRACK_ID, reason: "calculation_error" });
});

test("Progress preserves earned-rule provenance and refuses malformed provenance", () => {
  const base=completionCompleted();
  if(base.kind === "unknown") throw Error("fixture");
  const source={contentVersion:"old-v2",artifactSha256:"b".repeat(64),ruleVersion:2 as const,completedAt:"2026-01-01T00:00:00.000Z",attemptId:"earning-attempt"};
  const completion={...base,chapters:[{...base.chapters[0]!,completionSource:source}]};
  const model=buildProgressPlanPresentationModel({snapshot:ready(completion),activeTrackId:TRACK_ID,locale:"en"});
  assert.equal(model.kind,"ready");
  if(model.kind === "ready") assert.deepEqual(model.completion,completion);
  const invalid={...completion,chapters:[{...completion.chapters[0]!,completionSource:{...source,ruleVersion:3 as const}}]};
  const rejected=buildProgressPlanPresentationModel({snapshot:ready(invalid),activeTrackId:TRACK_ID,locale:"en"});
  assert.equal(rejected.kind,"unavailable","v3 provenance requires a full unit coverage snapshot");
});
