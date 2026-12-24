import { projectLearningEvidence } from "./learningPlan/learningEvidenceProjection";
import { readLearningPlanInputSnapshot, type LearningPlanInputSnapshot, type CompleteLearningPlanInputSnapshot } from "../storage/repositories/learningPlanInputSnapshot";
import { calculatePaceForecast } from "../domain/learning/paceForecast";
import {
  isIsoDate,
  normalizeGoalRecord,
  normalizeLearningPlan,
  type GoalDay,
  type GoalSnapshot,
  type LearningPlan,
  type LearningPlanSnapshot,
  type PackageCompletionState,
  type ReviewQueueEntry,
  type TrainingAttempt,
  type TrainingSession,
  type TrackId,
  isRegisteredTrackId,
} from "../domain";
import type { ResolvedContentRef } from "../domain/learning/resolvedContentRef";
import type { PaceForecast, ImmutableCompletedFacts } from "../domain/learning/paceForecast";
import { canonicalSerialize } from "../domain/identity/canonicalSerialization";
import { contentPackageRuntimeOwner, type ResolvedPackageRuntime } from "./contentPackageRuntimeOwner";
import { ExactContentArtifactUnavailableError } from "./trainingLifecycle/contracts";
import { getTrackRegistration } from "../domain/tracks/trackRegistry";
import { requireGoalPolicy } from "../domain/tracks/trackGoalPolicies";
import {
  projectTargetDateGuidance,
  requirePremiumForRemainingCoverage,
  type TargetDateGuidance,
} from "./learningPlan/targetDateGuidance";
import { recommendLearningPlanMode } from "./learningPlan/learningPlanModeRecommendation";
import { choosePlanSession, EXAM_SIMULATION_MODE_ID, MIXED_PRACTICE_MODE_ID } from "./learningPlan/planSessionSelection";
import { practicedUnitKeys, standaloneMixedPracticeScope } from "./certification/mixedPracticeSelection";
import { getProductSimulationModeConfig } from "../content/canonical/productModeConfig";
import { projectGoalTargetDate } from "../domain/goals/goalTargetDateSemantics";
import { ActiveSessionPlanningError } from "./learningPlan/learningPlanModeRecommendation";
import { getTrainingSessionProgress } from "./trainingSessions/sessionDurability";
import { productionTrackAdmissionContext } from "./tracks/trackAdmissionContext";

/** Explicit Home failure categories. The Home surface must not invent a fallback. */
export type HomePlanUnavailableReason =
  | "invalid_request"
  | "concurrent_change"
  | "storage_error"
  | "corrupt_record"
  | "identity_mismatch"
  | "package_error"
  | "package_unavailable"
  | "active_session_conflict"
  | "active_session_unavailable"
  | "calculation_error"
  | "unsupported_action";

export type HomePlanDayStatus = "scheduled" | "completed" | "skipped" | "rest";

export type HomePlanDay = Readonly<{
  date: string;
  day: GoalDay;
  status: HomePlanDayStatus;
  /** Set on every "skipped" day: a session ended early after at least one answer. Sessions ended without answers leave the day as planned. */
  endedEarly?: boolean;
  slot: LearningPlan["slots"][number] | null;
  /** True when today is scheduled, the slot start time has passed in the plan timezone and nothing was finished yet; the session stays possible until midnight. */
  slotTimePassed: boolean;
  terminalSessionId: string | null;
}>;

/** The complete identity used by Home activity matching and retry-safe reads. */
export type HomePlanIdentity = Readonly<{
  trackId: TrackId;
  goalRevision: number;
  planId: string;
  planRevision: number;
  planStorageRevision: number;
  contentVersion: string;
  artifactSha256: string;
  planningPolicyIdentity?: import("../domain/learning/learningPlan").LearningPlanPolicyIdentity;
  timezone: string;
}>;

export type HomePlanReady = Readonly<{
  kind: "ready";
  trackId: TrackId;
  identity: HomePlanIdentity;
  goal: GoalSnapshot;
  plan: LearningPlan;
  planSnapshot: LearningPlanSnapshot;
  today: string;
  day: HomePlanDay;
  /** Dates (plan timezone) of the last seven days with a finished session of this track, in or outside the plan. */
  practicedDates: readonly string[];
  activeSession: TrainingSession | null;
  dueReviewCount: number;
  dueReviewIds: readonly string[];
  completion: PackageCompletionState;
  chapterAccess: readonly Readonly<{ nodeId: string; access: "free" | "available" | "locked" | "unavailable" }>[];
  session: Readonly<{
    modeId: string;
    /** Why the plan proposes this session when it differs from ordinary practice (owner decision 04.12.2026). */
    purpose?: "exam_rehearsal" | "interleaved";
    /** Whole days until the goal's target date for an exam rehearsal. */
    daysToTarget?: number;
    /** Present only when the canonical next mode selects a concrete node. */
    topicId?: string;
    /** Present when the next required-completion practice is focused on a unit. */
    mentalUnitId?: string;
    sessionLength: number;
    areaLabel: string;
    reviewSource?: "due_queue";
  }>;
  paceForecast: PaceForecast;
  guidance: TargetDateGuidance;
}>;

export type HomePlanSnapshot =
  | HomePlanReady
  | Readonly<{
    kind: "none";
    trackId: TrackId;
    goal: GoalSnapshot | null;
    guidance: TargetDateGuidance;
  }>
  | Readonly<{ kind: "unavailable"; trackId: TrackId; reason: HomePlanUnavailableReason }>;

export type HomePlanReadInput = Readonly<{
  trackId: TrackId;
  /** Home is the only consumer that supplies the wall clock. Tests should inject it. */
  now?: string | number | Date;
  /** Optional explicit local day for deterministic composition tests. */
  today?: string;
  premiumAccess?: "allowed" | "denied" | "unavailable";
}>;

export type HomePlanSnapshotReaderDependencies = Readonly<{
  readInputs(trackId: TrackId, policy: ReturnType<typeof requireGoalPolicy>): CompleteLearningPlanInputSnapshot;
  resolveExactArtifact(identity: Pick<ResolvedContentRef, "trackId" | "contentVersion" | "artifactSha256">): Promise<ResolvedPackageRuntime>;
  /** Identity of the bank this app currently ships for the track (used when a plan's pinned bank is gone). */
  resolveCurrentArtifact?(trackId: TrackId): Promise<Readonly<{ contentVersion: string; artifactSha256: string }>>;
}>;

type HomeReadGeneration = Readonly<{
  storageScope: object;
  goal: GoalSnapshot | null;
  plan: LearningPlanSnapshot | null;
  activeSession: TrainingSession | null;
  sessions: readonly TrainingSession[];
  attempts: readonly TrainingAttempt<unknown>[];
  reviews: readonly ReviewQueueEntry[];
}>;

const defaultDependencies: HomePlanSnapshotReaderDependencies = {
  readInputs: (trackId) => readLearningPlanInputSnapshot(trackId, requireGoalPolicy(trackId), productionTrackAdmissionContext),
  resolveExactArtifact: (identity) => contentPackageRuntimeOwner.resolveExactArtifact(identity),
  resolveCurrentArtifact: async (trackId) => {
    const resolved = await contentPackageRuntimeOwner.resolveForDiscovery(trackId, getTrackRegistration(trackId).familyId);
    return { contentVersion: resolved.track.contentVersion, artifactSha256: resolved.track.artifactSha256 };
  },
};

const EMPTY_GUIDANCE_ARTIFACT_SHA256 = "0".repeat(64);

const EMPTY_COMPLETED_FACTS: ImmutableCompletedFacts = Object.freeze({
  sessions: Object.freeze([]),
  attempts: Object.freeze([]),
});

/**
 * Reads all Home learning facts twice and only publishes the generation if the
 * two canonical snapshots agree. This keeps a concurrent MMKV mutation from
 * producing a mixed goal/plan/activity projection.
 */
export class HomePlanSnapshotReader {
  constructor(private readonly dependencies: HomePlanSnapshotReaderDependencies = defaultDependencies) {}

  async read(input: HomePlanReadInput): Promise<HomePlanSnapshot> {
    if (!isTrackId(input.trackId)) return unavailable(input.trackId, "invalid_request");
    const instant = normalizeNow(input.now);
    if (instant === null) return unavailable(input.trackId, "invalid_request");

    let first: HomeReadGeneration;
    let second: HomeReadGeneration;
    try {
      first = await this.readGeneration(input.trackId);
      second = await this.readGeneration(input.trackId);
    } catch {
      return unavailable(input.trackId, "storage_error");
    }
    if (!generationsEqual(first, second)) return unavailable(input.trackId, "concurrent_change");

    return this.project(input.trackId, first, instant, input.today, input.premiumAccess ?? "unavailable");
  }

  private async readGeneration(trackId: TrackId): Promise<HomeReadGeneration> {
    const policy = requireGoalPolicy(trackId);
    const inputs = this.dependencies.readInputs(trackId, policy);
    return Object.freeze({
      storageScope: inputs.storageScope, goal: inputs.goal, plan: inputs.plan,
      activeSession: inputs.activeSession,
      sessions: inputs.sessions,
      attempts: inputs.attempts, reviews: inputs.reviews,
    });
  }

  /**
   * The plan's pinned bank is no longer shipped. History and progress do not depend on that bank
   * (bank history contract, 21.10.2026): offer the updated-plan review against the current bank
   * instead of a retryable package error. Any doubt keeps the original package error.
   */
  private async projectContentUpdate(trackId: TrackId, generation: HomeReadGeneration, goal: GoalSnapshot, plan: LearningPlanSnapshot["plan"], instant: string): Promise<HomePlanSnapshot | null> {
    if (!this.dependencies.resolveCurrentArtifact) return null;
    let current: Readonly<{ contentVersion: string; artifactSha256: string }>;
    try { current = await this.dependencies.resolveCurrentArtifact(trackId); } catch { return null; }
    if (current.artifactSha256 === plan.artifactSha256) return null;
    try {
      const finalGeneration = await this.readGeneration(trackId);
      if (!generationsEqual(generation, finalGeneration)) return unavailable(trackId, "concurrent_change");
    } catch {
      return unavailable(trackId, "storage_error");
    }
    let guidance: TargetDateGuidance;
    try {
      guidance = projectTargetDateGuidance({
        currentGoal: goal,
        acceptedPlan: plan,
        currentVerifiedArtifactSha256: current.artifactSha256,
        c3Result: "unknown",
        today: localDateForInstant(instant, plan.timezone),
        completedFacts: EMPTY_COMPLETED_FACTS,
        paceForecast: Object.freeze({ kind: "unavailable", reason: "no_target" }),
      });
    } catch {
      return null;
    }
    if (guidance.home.primary.kind !== "review_updated_plan") return null;
    return Object.freeze({ kind: "none", trackId, goal, guidance });
  }

  private async project(trackId: TrackId, generation: HomeReadGeneration, instant: string, requestedToday?: string, premiumAccess: "allowed" | "denied" | "unavailable" = "unavailable"): Promise<HomePlanSnapshot> {
    if (generation.plan === null) {
      let goal: GoalSnapshot | null = null;
      if (generation.goal !== null) {
        try {
          goal = normalizeGoalSnapshot(generation.goal, trackId);
        } catch {
          return unavailable(trackId, "corrupt_record");
        }
      }
      const guidance = projectTargetDateGuidance({
        currentGoal: goal,
        acceptedPlan: null,
        currentVerifiedArtifactSha256: EMPTY_GUIDANCE_ARTIFACT_SHA256,
        c3Result: "unknown",
        today: instant.slice(0, 10),
        completedFacts: EMPTY_COMPLETED_FACTS,
        paceForecast: Object.freeze({ kind: "unavailable", reason: "no_target" }),
      });
      return Object.freeze({ kind: "none", trackId, goal, guidance });
    }
    if (generation.goal === null) return unavailable(trackId, "identity_mismatch");

    let goal: GoalSnapshot;
    let planSnapshot: LearningPlanSnapshot;
    try {
      goal = normalizeGoalSnapshot(generation.goal, trackId);
      planSnapshot = normalizePlanSnapshot(generation.plan, trackId);
    } catch {
      return unavailable(trackId, "corrupt_record");
    }

    const plan = planSnapshot.plan;
    let resolved: ResolvedPackageRuntime;
    try {
      resolved = await this.dependencies.resolveExactArtifact({ trackId: plan.trackId, contentVersion: plan.contentVersion, artifactSha256: plan.artifactSha256 });
    } catch (error) {
      if (error instanceof ExactContentArtifactUnavailableError) {
        const updated = await this.projectContentUpdate(trackId, generation, goal, plan, instant);
        if (updated) return updated;
      }
      return unavailable(trackId, isPackageUnavailable(error) ? "package_unavailable" : "package_error");
    }
    // The awaited package read is inside the snapshot boundary, including the opaque A→B→A lease.
    try {
      const finalGeneration = await this.readGeneration(trackId);
      if (!generationsEqual(generation, finalGeneration)) return unavailable(trackId, "concurrent_change");
    } catch {
      return unavailable(trackId, "storage_error");
    }
    if (!isResolvedPackageForPlan(resolved, plan)) return unavailable(trackId, "identity_mismatch");

    const legacyPrimary = resolved.track.modes[0];
    if (plan.schemaVersion === 1 && !legacyPrimary) return unavailable(trackId, "unsupported_action");
    let practiceMode: ReturnType<ResolvedPackageRuntime["track"]["getMode"]>;
    try { practiceMode = resolved.track.getMode(plan.schemaVersion === 2 ? plan.executionPolicy.practice.modeId : legacyPrimary!.modeId); }
    catch { return unavailable(trackId, "unsupported_action"); }
    if (plan.slots.some((slot) => !practiceMode.requestedLengths.includes(slot.sessionLength))) return unavailable(trackId, "unsupported_action");

    const identity = freezeIdentity(planSnapshot, plan);
    const sessions = deduplicateById(generation.sessions, "session");
    const attempts = deduplicateById(generation.attempts, "attempt");
    const reviews = deduplicateById(generation.reviews, "review");
    if (sessions === null || attempts === null || reviews === null) return unavailable(trackId, "corrupt_record");

    const matchingSessions = sessions.filter((session) => matchesSessionIdentity(session, identity));
    const selectedActive = selectActiveSession(generation.activeSession, identity, matchingSessions);
    if (selectedActive === "corrupt") return unavailable(trackId, "corrupt_record");
    if (selectedActive === "other_track") return unavailable(trackId, "active_session_conflict");
    // 12.12.2026: a session the plan does not schedule (another content package, or a mode outside the plan's
    // planning binding, e.g. a paused Approach Challenge) is foreign to the plan. The plan is projected without
    // it, and Today keeps offering to resume it, instead of the whole plan becoming unavailable.
    const foreignActiveId = selectedActive === "identity_mismatch" ? generation.activeSession?.id ?? null
      : selectedActive !== null && plan.schemaVersion === 2 && !isPlanSchedulableSession(selectedActive, resolved.track.modes) ? selectedActive.id
        : null;
    const activeSession: TrainingSession | null = selectedActive === "identity_mismatch" || foreignActiveId !== null ? null : selectedActive;
    const planningSessions = foreignActiveId === null ? sessions : sessions.filter((session) => session.id !== foreignActiveId);

    let today: string;
    try {
      today = requestedToday ?? localDateForInstant(instant, plan.timezone);
    } catch {
      return unavailable(trackId, "invalid_request");
    }
    if (!isIsoDate(today)) return unavailable(trackId, "invalid_request");

    let dueReviews: readonly ReviewQueueEntry[] = [];
    let paceForecast: PaceForecast;
    let c3Result: "unknown" | "in_progress" | "completed";
    let completion: PackageCompletionState;
    let completedFacts: ImmutableCompletedFacts;
    let nextMode: ReturnType<ResolvedPackageRuntime["track"]["getMode"]>;
    let nextSessionLength = 0;
    let recommendationPhase: "diagnosis" | "practice" | "review" = "practice";
    if (plan.schemaVersion === 2 && activeSession) {
      try {
        await resolved.runtime.validateResume({ session: activeSession, draft: null });
        const activeAttempts = attempts.filter((attempt) => attempt.sessionId === activeSession.id);
        if (activeAttempts.some((attempt) => attempt.committedAt === undefined)) throw new Error("Active session contains an uncommitted attempt.");
        getTrainingSessionProgress(activeSession, activeAttempts);
      } catch { return unavailable(trackId, "active_session_unavailable"); }
    }
    try {
      const evidence = projectLearningEvidence({ profile: resolved.track, attempts, reviews, now: instant });
      completedFacts = evidence.completedFacts;
      completion = evidence.completion;
      c3Result = completion.kind;
      dueReviews = evidence.dueReviews;
      if (plan.schemaVersion === 2) {
        const recommendation = recommendLearningPlanMode({
          binding: resolved.runtime.getPlanningModeBinding(),
          trackId,
          modes: resolved.track.modes,
          sessions: planningSessions,
          activeSession,
          dueReviewCount: dueReviews.length,
        });
        if (JSON.stringify(recommendation.executionPolicy) !== JSON.stringify(plan.executionPolicy)) return unavailable(trackId, "identity_mismatch");
        nextMode = resolved.track.getMode(recommendation.mode.modeId);
        nextSessionLength = recommendation.requestedLength;
        recommendationPhase = recommendation.phase;
      } else {
        nextMode = resolved.track.getMode(legacyPrimary!.modeId);
        nextSessionLength = nextMode.defaultRequestedLength;
      }
      paceForecast = calculatePaceForecast({
        acceptedPlan: plan, c3Result, remainingAttemptCount: completion.kind === "completed" ? 0 : completion.kind === "in_progress" ? completion.remainingAttemptCount : 0,
        ...(completion.kind !== "unknown" ? {
          minimumAdditionalAttemptCount: completion.kind === "completed" ? 0 : completion.minimumAdditionalAttemptCount,
          qualityRequirementUnmet: completion.kind === "completed" ? false : completion.chapters.some((chapter) => chapter.qualityRequirementUnmet === true) ? true
            : completion.chapters.some((chapter) => chapter.qualityRequirementUnmet === null) ? null : false,
        } : {}),
        today, timezone: plan.timezone, completedFacts,
      });
    } catch (error) {
      return unavailable(trackId, error instanceof ActiveSessionPlanningError ? "active_session_unavailable" : "calculation_error");
    }

    let guidance: TargetDateGuidance;
    try {
      guidance = projectTargetDateGuidance({
        currentGoal: goal,
        acceptedPlan: plan,
        currentVerifiedArtifactSha256: plan.artifactSha256,
        c3Result,
        today,
        completedFacts,
        paceForecast,
      });
    } catch {
      return unavailable(trackId, "calculation_error");
    }
    if (!isSupportedHomeAction(guidance.home.primary)) return unavailable(trackId, "unsupported_action");

    const freeMode = resolved.track.modes.find((mode) => mode.selection.kind === "node");
    const freeNodeId = freeMode?.selection.kind === "node" ? freeMode.selection.nodeId : undefined;
    const chapterAccess = completion.kind === "unknown" ? Object.freeze([]) : Object.freeze(completion.chapters.map((chapter) => Object.freeze({
      nodeId: chapter.nodeId,
      access: chapter.nodeId === freeNodeId ? "free" as const : premiumAccess === "allowed" ? "available" as const : premiumAccess === "denied" ? "locked" as const : "unavailable" as const,
    })));
    const coverageAction = selectRequiredCoverageAction(completion, chapterAccess, activeSession !== null);
    const nextCoverageTarget = coverageAction.target;
    if (coverageAction.kind === "premium_access_required") {
      guidance = requirePremiumForRemainingCoverage(guidance);
    }
    const goalTarget = goal.record.status === "active" ? projectGoalTargetDate(goal.record) : null;
    let exam: ReturnType<typeof getProductSimulationModeConfig> | null = null;
    try { exam = getProductSimulationModeConfig(trackId, resolved.track.simulationProfiles); } catch { exam = null; }
    const examFamilyConfig = exam?.config.modeId === EXAM_SIMULATION_MODE_ID ? exam.profile.familyConfig : null;
    const examLength = examFamilyConfig && "questionCount" in examFamilyConfig ? examFamilyConfig.questionCount.maximum : null;
    const choice = choosePlanSession({
      recommendationPhase: plan.schemaVersion === 2 ? recommendationPhase : nextMode.selection.kind === "evidence_conditioned" ? "review" : "practice",
      continuesActiveSession: activeSession !== null,
      hasCoverageTarget: nextCoverageTarget !== undefined && nextCoverageTarget !== null,
      premiumAccess,
      hasExamSimulation: examLength !== null,
      targetDate: goalTarget?.availability === "present" ? goalTarget.targetDate ?? null : null,
      today,
      trackId,
      sessions,
      mixedPracticeUnitCount: countMixedPracticeUnits(resolved.track, attempts, trackId),
      paceAtRisk: paceForecast.kind === "available" && paceForecast.status === "at_risk",
    });
    const focusMode = choice.kind === "coverage" ? resolved.track.getMode("certification-focus-practice") : null;

    let day: HomePlanDay;
    try { day = buildHomeDay(plan, today, matchingSessions, instant, attempts); }
    catch { return unavailable(trackId, "calculation_error"); }
    if (plan.schemaVersion === 1 && day.slot && nextMode.requestedLengths.includes(day.slot.sessionLength)) nextSessionLength = day.slot.sessionLength;
    // Tight target (11.12.2026): an accelerated plan asks for more questions per study day than the recurring
    // length; a fresh practice session takes that pace so Today keeps the plan reachable.
    const paceLength = plan.schemaVersion === 2 ? acceleratedPaceLength(plan) : null;
    if (paceLength !== null && activeSession === null && recommendationPhase === "practice" && nextMode.requestedLengths.includes(paceLength)) nextSessionLength = paceLength;
    const focusLength = focusMode === null ? null : paceLength !== null && activeSession === null && focusMode.requestedLengths.includes(paceLength) ? paceLength : focusMode.defaultRequestedLength;
    try {
      if (!learningInputsEqual(generation, this.dependencies.readInputs(trackId, requireGoalPolicy(trackId)))) return unavailable(trackId, "concurrent_change");
    } catch { return unavailable(trackId, "storage_error"); }
    return Object.freeze({
      kind: "ready",
      trackId,
      identity,
      goal,
      plan,
      planSnapshot,
      today,
      day,
      practicedDates: recentPracticeDates(sessions, trackId, plan.timezone, today),
      activeSession: activeSession ?? null,
      dueReviewCount: dueReviews.length,
      dueReviewIds: Object.freeze(dueReviews.map((entry) => entry.id)),
      completion,
      chapterAccess,
      session: choice.kind === "exam_rehearsal" && examLength !== null ? Object.freeze({
        modeId: EXAM_SIMULATION_MODE_ID,
        purpose: "exam_rehearsal" as const,
        daysToTarget: choice.daysToTarget,
        sessionLength: examLength,
        areaLabel: humanizeScope("track"),
      }) : choice.kind === "interleaved" ? Object.freeze({
        modeId: MIXED_PRACTICE_MODE_ID,
        purpose: "interleaved" as const,
        sessionLength: resolved.track.getMode(MIXED_PRACTICE_MODE_ID).defaultRequestedLength,
        areaLabel: humanizeScope("track"),
      }) : Object.freeze({
        modeId: focusMode?.modeId ?? nextMode.modeId,
        ...(focusMode && nextCoverageTarget ? { topicId: nextCoverageTarget.nodeId, mentalUnitId: nextCoverageTarget.mentalUnitId } : nextMode.selection.kind === "node" ? { topicId: nextMode.selection.nodeId } : {}),
        sessionLength: focusLength ?? nextSessionLength,
        areaLabel: humanizeScope(focusMode && nextCoverageTarget ? nextCoverageTarget.nodeId : nextMode.selection.kind === "node" ? nextMode.selection.nodeId : "track"),
        ...(nextMode.selection.kind === "evidence_conditioned" && nextMode.selection.evidenceSources.includes("due_queue") ? { reviewSource: "due_queue" as const } : {}),
      }),
      paceForecast,
      guidance,
    });
  }
}

export const homePlanSnapshotReader = new HomePlanSnapshotReader();

/** The study-day pace of an accelerated plan (longer than its recurring practice length), else null. */
export function acceleratedPaceLength(plan: Extract<LearningPlan, { schemaVersion: 2 }>): number | null {
  const pace = Math.max(...plan.slots.map((slot) => slot.sessionLength));
  return pace > plan.executionPolicy.practice.requestedLength ? pace : null;
}

/** Practiced units in the Mixed Practice pool (Free node scope, as the session runtime uses by default). */
function countMixedPracticeUnits(track: ResolvedPackageRuntime["track"], attempts: readonly TrainingAttempt<unknown>[], trackId: string): number {
  try {
    const mode = track.getMode(MIXED_PRACTICE_MODE_ID);
    if (mode.selection.kind !== "practiced_units") return 0;
    return practicedUnitKeys(standaloneMixedPracticeScope(track.getPool(MIXED_PRACTICE_MODE_ID), track.questions), attempts, trackId).size;
  } catch {
    return 0;
  }
}

export function selectRequiredCoverageAction(
  completion: PackageCompletionState,
  chapterAccess: readonly Readonly<{ nodeId: string; access: "free" | "available" | "locked" | "unavailable" }>[],
  hasActiveSession: boolean,
): Readonly<{ kind: "no_required_target" | "premium_access_required"; target?: never }> |
  Readonly<{ kind: "practice_required_unit"; target: Readonly<{ nodeId: string; mentalUnitId: string }> }> {
  if (completion.kind !== "in_progress" || hasActiveSession) return Object.freeze({ kind: "no_required_target" });
  const accessByNode = new Map(chapterAccess.map(({ nodeId, access }) => [nodeId, access]));
  for (const chapter of completion.chapters) {
    const needsRequiredPractice = chapter.coverageDeficit > 0 || chapter.qualityRequirementUnmet === true ||
      (chapter.coverage.length > 0 && chapter.remainingAttemptCount > 0);
    if (!needsRequiredPractice) continue;
    const access = accessByNode.get(chapter.nodeId);
    if (access !== "free" && access !== "available") continue;
    const unit = chapter.coverage.find((entry) => entry.deficit > 0) ?? chapter.coverage[0];
    if (unit) return Object.freeze({ kind: "practice_required_unit", target: Object.freeze({ nodeId: chapter.nodeId, mentalUnitId: unit.mentalUnitId }) });
  }
  return completion.chapters.some((chapter) => (chapter.coverageDeficit > 0 || chapter.qualityRequirementUnmet === true ||
    (chapter.coverage.length > 0 && chapter.remainingAttemptCount > 0)) &&
    (accessByNode.get(chapter.nodeId) === "locked" || accessByNode.get(chapter.nodeId) === "unavailable"))
    ? Object.freeze({ kind: "premium_access_required" })
    : Object.freeze({ kind: "no_required_target" });
}

export async function readHomePlanSnapshot(input: HomePlanReadInput, dependencies?: HomePlanSnapshotReaderDependencies): Promise<HomePlanSnapshot> {
  return new HomePlanSnapshotReader(dependencies).read(input);
}

function normalizeGoalSnapshot(value: GoalSnapshot, trackId: TrackId): GoalSnapshot {
  if (!Number.isSafeInteger(value.revision) || value.revision < 1 || value.record.trackId !== trackId) throw new Error("Goal identity is invalid.");
  return Object.freeze({ record: normalizeGoalRecord(value.record, requireGoalPolicy(trackId)), revision: value.revision });
}

function normalizePlanSnapshot(value: LearningPlanSnapshot, trackId: TrackId): LearningPlanSnapshot {
  if (!Number.isSafeInteger(value.revision) || value.revision < 1 || value.plan.trackId !== trackId) throw new Error("Plan identity is invalid.");
  const plan = normalizeLearningPlan(value.plan);
  return Object.freeze({ plan, revision: value.revision });
}

function freezeIdentity(snapshot: LearningPlanSnapshot, plan: LearningPlan): HomePlanIdentity {
  return Object.freeze({
    trackId: plan.trackId,
    goalRevision: plan.goalRevision,
    planId: plan.planId,
    planRevision: plan.planRevision,
    planStorageRevision: snapshot.revision,
    contentVersion: plan.contentVersion,
    artifactSha256: plan.artifactSha256,
    ...(plan.schemaVersion === 2 ? { planningPolicyIdentity: plan.planningPolicyIdentity } : {}),
    timezone: plan.timezone,
  });
}

function isResolvedPackageForPlan(resolved: ResolvedPackageRuntime, plan: LearningPlan): boolean {
  return resolved.track.trackId === plan.trackId &&
    resolved.track.contentVersion === plan.contentVersion &&
    resolved.track.artifactSha256 === plan.artifactSha256 &&
    (plan.schemaVersion === 1 || JSON.stringify(resolved.planningPolicyIdentity) === JSON.stringify(plan.planningPolicyIdentity));
}

function isSupportedHomeAction(action: TargetDateGuidance["home"]["primary"]): boolean {
  return action.destination === "GoalCadence" ||
    action.destination === "LearningPlanProposal" ||
    action.destination === "LearningPlanEditor" ||
    action.destination === "Progress" ||
    action.destination === "Practice" ||
    action.destination === "PremiumPurchase";
}

/** The plan schedules only immediate or evidence-conditioned modes with a foreground elapsed timer (see recommendLearningPlanMode). */
export function isPlanSchedulableSession(session: TrainingSession, modes: readonly Readonly<{ modeId: string; availability: string; timer: Readonly<{ kind: string }> }>[]): boolean {
  const mode = modes.find((candidate) => candidate.modeId === session.modeId);
  return mode !== undefined && (mode.availability === "immediate" || mode.availability === "evidence_conditioned") && mode.timer.kind === "elapsed_foreground";
}

function selectActiveSession(
  active: TrainingSession | null,
  identity: HomePlanIdentity,
  sessions: readonly TrainingSession[],
): TrainingSession | null | "corrupt" | "other_track" | "identity_mismatch" {
  if (active === null || active.status !== "active") return null;
  if (active.trackId !== identity.trackId) return "other_track";
  if (!matchesSessionIdentity(active, identity)) return "identity_mismatch";
  if (!sessions.some((session) => session.id === active.id)) return "corrupt";
  const stored = sessions.find((session) => session.id === active.id)!;
  try { if (canonicalSerialize(stored) !== canonicalSerialize(active)) return "corrupt"; }
  catch { return "corrupt"; }
  return active;
}

function matchesSessionIdentity(session: TrainingSession, identity: HomePlanIdentity): boolean {
  return session.trackId === identity.trackId && session.contentVersion === identity.contentVersion && session.artifactSha256 === identity.artifactSha256 && matchesOptionalIdentity(session, identity);
}

function matchesOptionalIdentity(value: unknown, identity: HomePlanIdentity): boolean {
  if (!isRecord(value)) return false;
  const candidate = value as Record<string, unknown>;
  const snapshot = isRecord(candidate.configurationSnapshot) ? candidate.configurationSnapshot : null;
  return optionalEqual(candidate, snapshot, "trackId", identity.trackId) &&
    optionalEqual(candidate, snapshot, "goalRevision", identity.goalRevision) &&
    optionalEqual(candidate, snapshot, "planId", identity.planId) &&
    optionalEqual(candidate, snapshot, "planRevision", identity.planRevision) &&
    optionalEqual(candidate, snapshot, "planStorageRevision", identity.planStorageRevision) &&
    optionalEqual(candidate, snapshot, "contentVersion", identity.contentVersion) &&
    optionalEqual(candidate, snapshot, "artifactSha256", identity.artifactSha256) &&
    optionalEqual(candidate, snapshot, "timezone", identity.timezone);
}

function optionalEqual(value: Record<string, unknown>, nested: Record<string, unknown> | null, key: string, expected: unknown): boolean {
  const direct = value[key];
  const nestedValue = nested?.[key];
  return (direct === undefined || direct === expected) && (nestedValue === undefined || nestedValue === expected);
}

export function buildHomeDay(plan: LearningPlan, today: string, sessions: readonly TrainingSession[], instant: string, attempts: readonly Pick<TrainingAttempt<unknown>, "sessionId">[] = []): HomePlanDay {
  const day = dayForDate(today);
  const slot = plan.slots.find((candidate) => candidate.day === day) ?? null;
  const terminal = sessions
    .filter((session) => session.status !== "active" && session.completedAt !== undefined && localDateForInstant(session.completedAt, plan.timezone) === today)
    .sort((left, right) => (right.completedAt ?? "").localeCompare(left.completedAt ?? ""));
  const completed = terminal.find((session) => session.status === "completed");
  // Opening a session and leaving without an answer is not a learning decision: the day keeps its plan.
  const endedWithAnswers = terminal.find((session) => session.status === "abandoned" && attempts.some((attempt) => attempt.sessionId === session.id));
  const status: HomePlanDayStatus = completed ? "completed" : endedWithAnswers ? "skipped" : slot ? "scheduled" : "rest";
  const slotTimePassed = status === "scheduled" && slot !== null && localDateForInstant(instant, plan.timezone) === today && localTimeForInstant(instant, plan.timezone) >= slot.localTime;
  return Object.freeze({ date: today, day, status, ...(status === "skipped" ? { endedEarly: true } : {}), slot, slotTimePassed, terminalSessionId: completed?.id ?? endedWithAnswers?.id ?? null });
}

const RECENT_PRACTICE_DAYS = 7;

/** Independent of the plan revision: editing the plan mid-week must not erase the days already practised. */
export function recentPracticeDates(sessions: readonly TrainingSession[], trackId: string, timezone: string, today: string): readonly string[] {
  const first = new Date(`${today}T00:00:00.000Z`);
  first.setUTCDate(first.getUTCDate() - (RECENT_PRACTICE_DAYS - 1));
  const firstDate = first.toISOString().slice(0, 10);
  // One day of slack covers every timezone offset and skips the calendar conversion for the long history.
  const earliestMs = first.getTime() - 86_400_000;
  const dates = new Set<string>();
  for (const session of sessions) {
    if (session.trackId !== trackId || session.status !== "completed" || session.completedAt === undefined || !(Date.parse(session.completedAt) >= earliestMs)) continue;
    const date = localDateForInstant(session.completedAt, timezone);
    if (date >= firstDate && date <= today) dates.add(date);
  }
  return Object.freeze([...dates].sort());
}

function deduplicateById<T extends { id: string }>(values: readonly T[], source: string): readonly T[] | null {
  const byId = new Map<string, T>();
  for (const value of values) {
    if (!value || typeof value.id !== "string" || value.id.length === 0) return null;
    const previous = byId.get(value.id);
    if (previous !== undefined) {
      try {
        if (canonicalSerialize(previous) !== canonicalSerialize(value)) return null;
      } catch {
        return null;
      }
      continue;
    }
    byId.set(value.id, value);
  }
  return Object.freeze([...byId.values()]);
}

function learningInputsEqual(left: Pick<LearningPlanInputSnapshot, "storageScope" | "goal" | "plan" | "attempts" | "reviews" | "activeSession">, right: LearningPlanInputSnapshot): boolean {
  if (left.storageScope !== right.storageScope) return false;
  try {
    return canonicalSerialize({ goal: left.goal, plan: left.plan, attempts: left.attempts, reviews: left.reviews, activeSession: left.activeSession ?? null }) ===
      canonicalSerialize({ goal: right.goal, plan: right.plan, attempts: right.attempts, reviews: right.reviews, activeSession: right.activeSession ?? null });
  } catch { return false; }
}

function generationsEqual(left: HomeReadGeneration, right: HomeReadGeneration): boolean {
  if (left.storageScope !== right.storageScope) return false;
  const { storageScope: _leftScope, ...leftFacts } = left;
  const { storageScope: _rightScope, ...rightFacts } = right;
  try { return canonicalSerialize(leftFacts) === canonicalSerialize(rightFacts); } catch { return false; }
}

function normalizeNow(value: HomePlanReadInput["now"]): string | null {
  const candidate = value instanceof Date ? value : value === undefined ? new Date() : new Date(value);
  if (Number.isNaN(candidate.getTime())) return null;
  return candidate.toISOString();
}

export function localDateForInstant(value: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) throw new Error("Local date is unavailable.");
  return `${year}-${month}-${day}`;
}

function localTimeForInstant(value: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value));
  const hour = parts.find((part) => part.type === "hour")?.value;
  const minute = parts.find((part) => part.type === "minute")?.value;
  if (!hour || !minute) throw new Error("Local time is unavailable.");
  return `${hour}:${minute}`;
}

function dayForDate(value: string): GoalDay {
  const day = new Date(`${value}T00:00:00.000Z`).getUTCDay();
  return (["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const)[day]!;
}

function unavailable(trackId: TrackId, reason: HomePlanUnavailableReason): HomePlanSnapshot {
  return Object.freeze({ kind: "unavailable", trackId, reason });
}

function isTrackId(value: unknown): value is TrackId {
  return typeof value === "string" && isRegisteredTrackId(value);
}

function isPackageUnavailable(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string" && String((error as { code: string }).code).startsWith("package_"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function humanizeScope(value: string): string {
  const label = value.replaceAll("_", " ").replaceAll("-", " ").trim();
  if (!label) throw new Error("The plan area is unavailable.");
  return label.charAt(0).toUpperCase() + label.slice(1);
}
