import { createClaudeCoverageFixtureCompletion } from "../../testing/claudeCoverageFixture";
import { learningPlanProposalFixtureTrackId } from "./learningPlanProposalFixtureCommand";
import { generateLearningPlanProposal, type GoalSnapshot } from "../../domain";
import { requireGoalPolicy } from "../../domain/tracks/trackGoalPolicies";
import type { LearningPlanEditorStartResult } from "../../application/learningPlan/LearningPlanEditorCoordinator";
import type { LearningPlanAcceptRuntimeResult } from "../../application/learningPlan/learningPlanMutationRuntime";
import type { LearningPlanProposalResult } from "../../application/learningPlan/LearningPlanProposalCoordinator";
import type { LearningPlanReminderResult } from "../../application/notificationPreferences";
import type { LearningPlanProposalFixtureCase } from "./learningPlanProposalFixtureCommand";
import type { LearningPlanProposalFixtureAction, LearningPlanProposalScreenRuntime } from "./learningPlanProposalRuntime";

const PROPOSAL_ID = "ui11-fixture-proposal";
const ARTIFACT_SHA256 = "a".repeat(64);
const DELAY_MS = 3_000;

export function createLearningPlanProposalFixtureRuntime(scenario: LearningPlanProposalFixtureCase, onExit?: () => void): LearningPlanProposalScreenRuntime {
  const fixtureTrackId = learningPlanProposalFixtureTrackId(scenario);
  const counts: Record<LearningPlanProposalFixtureAction, number> = {
    accept: 0, create: 0, "edit-proposal": 0, "edit-existing": 0, "retry-reminders": 0,
  };
  const increment = (action: LearningPlanProposalFixtureAction) => { counts[action] += 1; };
  const outcome = createOutcome(scenario);
  const result = scenario === "stale"
    ? Object.freeze({ kind: "stale" as const })
    : scenario === "unavailable"
      ? Object.freeze({ kind: "package_unavailable" as const })
      : Object.freeze({ kind: outcome.kind, proposal: Object.freeze({
        proposalId: PROPOSAL_ID, trackId: fixtureTrackId, outcome,
        nextSessionTimeEstimate: Object.freeze({ kind: "unavailable" as const, reason: "missing_scope_estimate" as const, scopeRefs: Object.freeze([]) }),
        nextSessionCalendar: Object.freeze({ kind: "unavailable" as const, reason: "no_legal_session_estimate" as const }),
        fullGoalCalendar: Object.freeze({ kind: "unavailable" as const, reason: "no_legal_session_estimate" as const }),
        fullGoalScopeAvailability: Object.freeze({ kind: "completion_contract_unavailable" as const, requiredChapterCount: null, costedChapterCount: null, minimumRemainingResponses: null, unavailableScopeRefs: Object.freeze([]), unavailableChapterIds: Object.freeze([]) }),
        fullGoalWorkload: Object.freeze({ kind: "completion_unknown" as const, chapters: Object.freeze([]), dueReviews: Object.freeze([]), sessionDemands: Object.freeze([]), activeContinuation: null, nextPractice: null, requiredResponses: null, dueReviewResponses: 0, newResponses: null, knownMinMinutes: 0, knownTypicalMinutes: 0, knownMaxMinutes: null, unknownChapterIds: Object.freeze([]), uncostedDueReviewIds: Object.freeze([]), qualityUncertainChapterIds: Object.freeze([]), distribution: "median_scope_typical_with_conservative_extremes" as const, provenance: "unavailable" as const, observationCount: 0 }),
        fullGoalTimeCapacity: Object.freeze({ kind: "unavailable" as const, availableMinutes: null, workMinMinutes: null, workTypicalMinutes: null, workMaxMinutes: null, unknownCapacityDates: Object.freeze([]), unscheduledReviewObligationIds: Object.freeze([]), unknownReviewObligationIds: Object.freeze([]) }),
        practiceSessionOptions: Object.freeze([]),
      }) });

  const runtime: LearningPlanProposalScreenRuntime = {
    ...(onExit ? { exitFixture: onExit } : {}),
    discardProposal() {},
    discardEditor() {},
    async resolve(proposalId, trackId) {
      if (scenario === "delayed-loading") await delay(DELAY_MS);
      if (proposalId !== PROPOSAL_ID || trackId !== fixtureTrackId) return Object.freeze({ kind: "stale" as const });
      return result;
    },
    async create() {
      increment("create");
      return result;
    },
    async startProposalEdit(proposalId, trackId): Promise<LearningPlanEditorStartResult> {
      increment("edit-proposal");
      if (proposalId !== PROPOSAL_ID || trackId !== fixtureTrackId) return { kind: "stale", reason: "proposal" };
      if (scenario === "edit-storage") await delay(DELAY_MS);
      if (scenario === "edit-stale") return { kind: "stale", reason: "proposal" };
      return { kind: "storage_error" };
    },
    async startExistingEdit(): Promise<LearningPlanEditorStartResult> {
      increment("edit-existing");
      return { kind: "storage_error" };
    },
    async accept(proposalId, trackId): Promise<LearningPlanAcceptRuntimeResult> {
      increment("accept");
      if (proposalId !== PROPOSAL_ID || trackId !== fixtureTrackId) return { kind: "stale", reason: "proposal" };
      if (scenario === "ready3-no-target") await delay(DELAY_MS);
      if (scenario === "accept-validation") return { kind: "validation_error", code: "invalid_schedule" };
      if (scenario === "accept-stale") return { kind: "stale", reason: "proposal" };
      return { kind: "storage_error" };
    },
    async retryReminders(): Promise<LearningPlanReminderResult> {
      increment("retry-reminders");
      return { kind: "scheduler_failure", status: "pending" };
    },
    getFixtureInvocationCounts: () => Object.freeze({ ...counts }),
  };
  return Object.freeze(runtime);
}

function createOutcome(scenario: LearningPlanProposalFixtureCase) {
  const trackId = learningPlanProposalFixtureTrackId(scenario);
  const modeId = scenario.startsWith("cc04-") ? "certification-focus-practice" : "coding-interview-guided-practice";
  const preferredDays = scenario === "ready1-target" ? ["mon"] as const
    : scenario === "ready7-target" ? ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const
      : ["mon", "wed", "sat"] as const;
  const qualityUnmet = scenario === "quality-unmet-target" || scenario === "quality-unmet-open-ended";
  const hasTarget = scenario === "ready1-target" || scenario === "ready7-target" || scenario === "quality-unmet-target";
  const goalSnapshot: GoalSnapshot = Object.freeze({
    record: Object.freeze({
      goalType: scenario === "ready7-target" ? "prepare_for_an_interview" : "build_foundations",
      preferredDays,
      status: "active",
      trackId,
      weeklySessionTarget: preferredDays.length,
      ...(hasTarget ? { targetDate: "2026-10-31" } : {}),
    }),
    revision: 1,
  });
  const capacity = scenario === "shortened"
    ? { kind: "shortened" as const, actualLength: 4, requestedLength: 10 }
    : scenario === "shortfall"
      ? { kind: "shortfall" as const, requestedLength: 10, eligibleItemCount: 2, missingItemCount: 8 }
      : { kind: "exact" as const, actualLength: 10 };
  return generateLearningPlanProposal({
    goalPolicy: requireGoalPolicy(trackId),
    goalRecord: goalSnapshot.record,
    expectedGoalRevision: goalSnapshot.revision,
    minutesPerStudyDay: 60,
    executionPolicy: { policyVersion: "patternly-learning-execution-v1", initialDiagnosis: null, practice: { modeId: modeId, requestedLength: 10 } },
    nextSession: { kind: "practice", modeId: modeId, requestedLength: 10 },
    diagnosisStatus: "not_available",
    artifactSha256: ARTIFACT_SHA256,
    contentVersion: "ui11-runtime-fixture-v1",
    planningPolicyIdentity: { contentVersion: "ui11-runtime-fixture-v1", artifactSha256: ARTIFACT_SHA256, policyVersion: "fixture-v1" },
    primaryModeId: modeId,
    requestedLength: 10,
    sessionCapacity: capacity,
    // Explicit presentation fixture only: actual production rules remain package-owned/absent.
    completionState: scenario.startsWith("cc04-") ? createClaudeCoverageFixtureCompletion(scenario === "cc04-completed") : qualityUnmet
      ? fixtureCompletion(20, 0.75)
      : hasTarget
      ? fixtureCompletion(0)
      : { kind: "unknown" as const },
    dueReviewCount: 0,
    primaryScopeLabel: "UI11 fixture scope",
    localToday: "2026-09-30",
    timezone: "Europe/Warsaw",
  });
}

function fixtureCompletion(qualifyingAttemptCount: number, quality: number | null = null) {
  const requiredAttemptCount = 20;
  const completed = qualifyingAttemptCount >= requiredAttemptCount && quality !== null && quality >= 0.8;
  const chapter = Object.freeze({ nodeId: "fixture-chapter", mentalUnitCount: 1, qualifyingAttemptCount, requiredAttemptCount, remainingAttemptCount: Math.max(0, requiredAttemptCount - qualifyingAttemptCount), coverageDeficit: 0, minimumAdditionalAttemptCount: Math.max(0, requiredAttemptCount - qualifyingAttemptCount), coverage: Object.freeze([]), qualityRequirementUnmet: quality === null ? null : quality < 0.8, rollingWindowSize: 20 as const, qualityThreshold: 0.8 as const, quality, status: completed ? "completed" as const : "in_progress" as const, reason: completed ? null : qualifyingAttemptCount >= requiredAttemptCount ? "quality_unmet" as const : "minimum_attempts_unmet" as const });
  const common = { chapters: Object.freeze([chapter]), completedChapterCount: completed ? 1 : 0, requiredChapterCount: 1, qualifyingAttemptCount, requiredAttemptCount, coverageDeficit: 0, minimumAdditionalAttemptCount: Math.max(0, requiredAttemptCount - qualifyingAttemptCount), remainingAttemptCount: Math.max(0, requiredAttemptCount - qualifyingAttemptCount) };
  return completed ? Object.freeze({ kind: "completed" as const, ...common, coverageDeficit: 0 as const, minimumAdditionalAttemptCount: 0 as const, remainingAttemptCount: 0 as const }) : Object.freeze({ kind: "in_progress" as const, ...common });
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
