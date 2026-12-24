import { isActiveReviewQueueEntry } from "../../domain/learning/reviewQueueEntry";
import { applyReviewExamHorizonToMutations } from "../../domain/learning/reviewExamHorizon";
import type { ReviewMutationCommand } from "../../domain/learning/reviewMutation";
import { learningUnitIdentity } from "../../domain/learning/mentalUnitEvidence";
import { canonicalQuestionReviewEvidence, sameCurrentReviewUnit } from "../canonical/canonicalFamilyMechanics";
import { CASE_TRACK_ID, sessionCaseStates } from "../../domain/learning/caseEvidence";
import { indexCaseRecipes } from "../../content/canonical/caseRecipe";
import {
  abandonTrainingSession,
  advanceTrainingSession,
  moveTrainingSessionToIndex,
  createTrainingSession,
  createTrainingSessionDraft,
  type AcceptedSimulationFinalization,
  type ResolvedContentRef,
  type TrackId,
  type TrainingSession,
  type TrainingSessionDraft,
  StaleDraftRevisionError,
} from "../../domain";
import { TRACK_DENSITY_DESCRIPTORS } from "../../domain/tracks/trackAdmission";
import {
  TrainingApplicationFailure,
  ExactContentArtifactUnavailableError,
  type ExactArtifactIdentity,
  type ApplicationFailureCode,
  type PreparedSession,
  type PracticeFinalization,
  type TrainingFamilyRuntime,
  type TrainingLifecyclePorts,
  type DraftStorageLeaseHandle,
  type PendingMutationProjection,
  type DraftWriteReceipt,
  type PracticeResponseCheckpoint,
  type TrainingMutationGuard,
  type PracticeProfileLeaseHandle,
} from "./contracts";
import { MutationCommitFailure, type MutationCommandProof } from "../mutationBoundary";
import type { DurableOperationError, DurableOperationState, PracticeDurableOperationState, SimulationDurableOperationState } from "./durableOperationState";
import { OperationProjectionStore } from "./operationProjectionStore";
import { requiresPremiumForSessionContinuation, requiresPremiumProductMode } from "./premiumProductModePolicy";
import { CanonicalWriteOutcomeError } from "../../storage/errors";
import { canonicalSerialize } from "../../domain/identity/canonicalSerialization";
import { sha256Utf8 } from "../../infrastructure/identity/sha256";
import { resolvedContentRefKey } from "../../domain/learning/resolvedContentRef";
import { isApproachChallengeTrainingAttempt } from "../../tracks/coding-interview/domain/algorithmModes";

export type SimulationCommandAuthorization = Readonly<{ sessionId: string }>;
type SessionOperationOwner = Readonly<{ sessionId: string; assertCurrent?: () => void }>;
const simulationCommandAuthorizations = new WeakSet<object>();
const scopedSimulationCommandAuthorizations = new WeakSet<object>();

export class TrainingLifecycleUseCases {
  private readonly operationStates: OperationProjectionStore;
  private readonly finalizations = new Map<string, Promise<void>>();
  private readonly uncertainAcceptedFinalizations = new Set<string>();
  private readonly uncertainAcceptedCommands = new Map<string, AcceptedSimulationFinalization>();
  private readonly practiceCompletions = new Map<string, Promise<PracticeFinalization>>();
  private readonly sessionMutationLanes = new Map<string, Promise<unknown>>();
  private readonly uncertainDraftSaves = new Map<string, DraftWriteReceipt>();
  private readonly retryableDraftSaves = new Map<string, Readonly<{ draft: TrainingSessionDraft; expectedPreviousRevision: number; lease: DraftStorageLeaseHandle | null }>>();
  private readonly uncertainMutationCommands = new Map<string, MutationCommandProof>();
  private readonly retryableMutationCommands = new Map<string, MutationCommandProof>();
  private simulationDraftSaveBoundary: ((session: TrainingSession, authorization: SimulationCommandAuthorization, commit: () => Promise<void>) => Promise<boolean>) | null = null;

  constructor(private readonly ports: TrainingLifecyclePorts, operationStore = new OperationProjectionStore()) { this.operationStates = operationStore; }
  installSimulationDraftSaveBoundary(boundary: (session: TrainingSession, authorization: SimulationCommandAuthorization, commit: () => Promise<void>) => Promise<boolean>): void {
    if (this.simulationDraftSaveBoundary) throw new Error("Simulation draft-save boundary is already installed.");
    this.simulationDraftSaveBoundary = boundary;
  }
  getOperationProjection(sessionId: string) { return this.operationStates.getOperationProjection(sessionId); }
  subscribeOperationProjection(sessionId: string, listener: (value: DurableOperationState) => void) { return this.operationStates.subscribeOperationProjection(sessionId, listener); }
  async getPendingMutationProjection(sessionId: string): Promise<PendingMutationProjection | null> { return this.pendingFor(sessionId); }
  async getExpectedSessionPendingMutation(expectedSessionId: string): Promise<PendingMutationProjection | null> {
    const pending = await this.run("persistence_failure", () => this.ports.repositories.getPendingMutation?.() ?? Promise.resolve(null));
    if (pending && pending.sessionId !== expectedSessionId) throw new TrainingApplicationFailure("resume_unavailable", `Pending mutation belongs to ${pending.sessionId}, not ${expectedSessionId}.`);
    return pending;
  }
  currentTime(): string { return this.ports.clock.now(); }

  /** Rebuilds the observable state from canonical records before any recovery retry. */
  async reconstructOperationProjection(session: TrainingSession): Promise<DurableOperationState> {
    const pending = await this.pendingFor(session.id);
    const simulationSession = session.configurationSnapshot.submission === "manualOrForegroundTimeout";
    if (simulationSession && this.uncertainAcceptedFinalizations.has(session.id)) {
      const retained = simulation("finalization_journal_failed", operationError("simulation_finalization", "unknown", "reconcile"));
      this.operationStates.reconstruct({ sessionId: session.id, state: retained });
      return retained;
    }
    const currentOccurrence = session.itemOrder[session.currentItemIndex];
    let hasMaterializedCurrentPracticeAttempt = false;
    if (!pending && !simulationSession && currentOccurrence) {
      const attempts = (await this.ports.repositories.getAttempts()).filter(attempt => attempt.sessionId === session.id && attempt.occurrenceId === currentOccurrence.occurrenceId);
      if (attempts.length > 1 || attempts.some(attempt => attempt.trackId !== session.trackId || attempt.modeId !== session.modeId || resolvedContentRefKey(attempt.item) !== resolvedContentRefKey(currentOccurrence.item))) throw new TrainingApplicationFailure("verification_failure", "The saved response does not uniquely belong to the current exact occurrence.");
      hasMaterializedCurrentPracticeAttempt = attempts.length === 1;
    }
    const durableDraft = await this.ports.repositories.getDraftStateProof?.();
    if (durableDraft?.state && "kind" in durableDraft.state && durableDraft.state.kind === "accepted_simulation_finalization" && durableDraft.state.acceptance.sessionId === session.id) {
      this.operationStates.reconstruct({ sessionId: session.id, state: simulation("frozen") });
      return simulation("frozen");
    }
    const state: DurableOperationState = pending
      ? simulationSession ? simulationPendingFor(pending.status) : pending.operation === "submit_training_outcome" ? practicePendingFor(pending.status) : pending.operation === "complete_training_session" ? practiceCompletionPendingFor(pending.status) : practice("recovery_required", operationError("practice_resume", pending.status, "recover"))
      : simulationSession ? simulation("editable") : hasMaterializedCurrentPracticeAttempt ? practice("feedback") : practice("unanswered");
    return this.operationStates.reconstruct({ sessionId: session.id, state });
  }

  /** The only recovery retry replays the exact existing immutable journal plan. */
  async recoverActiveTrainingOperation(authorization?: SimulationCommandAuthorization, expected?: SessionOperationOwner): Promise<void> {
    expected?.assertCurrent?.();
    const active = await this.requireActive();
    if (expected) this.assertSessionOperationOwner(active, expected);
    if (authorization) this.consumeSimulationAuthorization(authorization, active);
    else await this.authorizePremiumSessionContinuation(active.modeId);
    await this.resolveRuntimeForSession(active);
    return this.serializeSessionMutation(active.id, async () => {
      if (expected) this.assertSessionOperationOwner(await this.requireActive(), expected);
      if (this.retryableMutationCommands.has(active.id)) throw new TrainingApplicationFailure("resume_unavailable", "Retry the same frozen command before recovery can continue.");
      const proof = this.uncertainMutationCommands.get(active.id);
      const priorOperation = this.operationStates.get(active.id);
      if (!proof && !this.uncertainAcceptedCommands.has(active.id) && priorOperation && "error" in priorOperation && priorOperation.error.durableState === "unknown") {
        throw new TrainingApplicationFailure("resume_unavailable", "The attempted command has no current canonical evidence to reconcile.");
      }
      if (proof) {
        const reconciled = await this.ports.repositories.reconcilePendingMutationWrite?.(proof) ?? "unknown";
        if (reconciled !== "verified") throw new TrainingApplicationFailure("resume_unavailable", "The exact pending command could not be confirmed; no recovery was applied.");
      }
      await this.getExpectedSessionPendingMutation(active.id);
      await this.reconstructOperationProjection(active);
      if (expected) this.assertSessionOperationOwner(await this.requireActive(), expected);
      await this.ports.mutations.recover();
      expected?.assertCurrent?.();
      const accepted = this.uncertainAcceptedCommands.get(active.id) ?? await this.readAcceptedFinalizationForSession(active.id) ?? null;
      if (accepted) {
        await this.finalizeSimulationSnapshot(active, accepted.acceptance.trigger);
        return;
      }
      const verified = await this.ports.repositories.getActiveSession();
      if (!verified) {
        this.operationStates.clear(active.id);
        this.uncertainMutationCommands.delete(active.id);
        return;
      }
      this.uncertainMutationCommands.delete(active.id);
      if (verified.id !== active.id) throw new TrainingApplicationFailure("active_session_conflict", "Recovery no longer belongs to the original active session.");
      // A second recovery may have no pending journal. Re-read canonical evidence
      // instead of overwriting an already durable answer with an unanswered UI.
      await this.reconstructOperationProjection(verified);
    }, true);
  }

  async reconcileUncertainMutation(sessionId: string): Promise<"verified" | "conflict" | "unknown"> {
    return this.serializeSessionMutation(sessionId, async () => {
      const proof = this.uncertainMutationCommands.get(sessionId);
      if (!proof || !this.ports.repositories.reconcilePendingMutationWrite) return "unknown";
      const result = await this.ports.repositories.reconcilePendingMutationWrite(proof);
      if (result === "verified") {
        const pending = await this.pendingFor(sessionId);
        if (pending) this.operationStates.publish(sessionId, pending.operation === "submit_training_outcome" ? practicePendingFor(pending.status) : simulationPendingFor(pending.status));
      } else if (result === "conflict") {
        const current = this.operationStates.get(sessionId);
        if (current?.kind === "abandonment_recovery_required") {
          const action = "none";
          const state = current.family === "simulation"
            ? simulation("abandonment_recovery_required", operationError("simulation_abandon", "unknown", action))
            : practice("abandonment_recovery_required", operationError("practice_abandon", "unknown", action));
          this.operationStates.set(sessionId, state);
        }
      }
      return result;
    }, true);
  }

  async recoverExpectedSessionAbandonment(expectedSessionId: string): Promise<TrainingSession> {
    if (!expectedSessionId.trim()) throw new TrainingApplicationFailure("invalid_response", "Expected abandonment recovery requires a session identity.");
    const proof = this.uncertainMutationCommands.get(expectedSessionId);
    if (proof) {
      let reconciled: "verified" | "conflict" | "unknown" = "unknown";
      try { reconciled = await this.ports.repositories.reconcilePendingMutationWrite?.(proof) ?? "unknown"; }
      catch { reconciled = "unknown"; }
      if (reconciled !== "verified") {
        const active = await this.ports.repositories.getActiveSession();
        if (active?.id === expectedSessionId) {
          const isSimulation = active.configurationSnapshot.submission === "manualOrForegroundTimeout";
          const action = reconciled === "unknown" ? "reconcile" : "none";
          const operation = isSimulation ? "simulation_abandon" : "practice_abandon";
          const state = isSimulation ? simulation("abandonment_recovery_required", operationError(operation, "unknown", action)) : practice("abandonment_recovery_required", operationError(operation, "unknown", action));
          this.operationStates.set(expectedSessionId, state);
        }
        throw new TrainingApplicationFailure("verification_failure", "The exact abandonment journal could not be confirmed; no recovery was applied.");
      }
    }
    const pending = await this.run("persistence_failure", () => this.ports.repositories.getPendingMutation?.() ?? Promise.resolve(null));
    if (pending) {
      if (pending.sessionId !== expectedSessionId || pending.operation !== "abandon_training_session") {
        throw new TrainingApplicationFailure("resume_unavailable", `Pending mutation does not own abandonment for ${expectedSessionId}.`);
      }
      await this.run("persistence_failure", () => this.ports.mutations.recover());
    }
    const [active, session] = await Promise.all([
      this.run("verification_failure", () => this.ports.repositories.getActiveSession()),
      this.run("verification_failure", () => this.ports.repositories.getSession(expectedSessionId)),
    ]);
    if (active?.id === expectedSessionId || !session || session.id !== expectedSessionId || session.status !== "abandoned") {
      throw new TrainingApplicationFailure("verification_failure", `Session ${expectedSessionId} is not a verified non-resumable abandonment.`);
    }
    this.operationStates.clear(expectedSessionId);
    this.uncertainMutationCommands.delete(expectedSessionId);
    return session;
  }

  async recoverExpectedSessionCompletion(expectedSessionId: string): Promise<PracticeFinalization> {
    if (!expectedSessionId.trim()) throw new TrainingApplicationFailure("invalid_response", "Expected completion recovery requires a session identity.");
    const pending = await this.run("persistence_failure", () => this.ports.repositories.getPendingMutation?.() ?? Promise.resolve(null));
    let expectedResultId: string | undefined;
    if (pending) {
      if (pending.sessionId !== expectedSessionId || pending.operation !== "complete_training_session" || !pending.practiceCompletion) {
        throw new TrainingApplicationFailure("resume_unavailable", `Pending mutation does not own completion for ${expectedSessionId}.`);
      }
      expectedResultId = pending.practiceCompletion.resultId;
      this.operationStates.publish(expectedSessionId, practice("completing"));
      try { await this.ports.mutations.recover(); }
      catch (error) {
        this.operationStates.publish(expectedSessionId, practiceCompletionPendingFor(pending.status));
        throw error instanceof TrainingApplicationFailure ? error : new TrainingApplicationFailure("persistence_failure", "The exact completion journal could not be recovered.", error);
      }
    }
    const verified = await this.verifyExpectedSessionCompletion(expectedSessionId, expectedResultId);
    this.operationStates.publish(expectedSessionId, practice("completed"));
    return verified;
  }

  async getPracticeOperationState(session: TrainingSession, hasCommittedAttempt: boolean): Promise<PracticeDurableOperationState> {
    const pending = await this.pendingFor(session.id);
    if (pending?.operation === "submit_training_outcome") return practicePendingFor(pending.status);
    if (pending?.operation === "complete_training_session") return practiceCompletionPendingFor(pending.status);
    if (pending) return practice("recovery_required", operationError("practice_resume", pending.status, "recover"));
    const current = this.operationStates.get(session.id);
    if (current && isPracticeOperation(current)) return current;
    return hasCommittedAttempt ? practice("feedback") : practice("unanswered");
  }

  async getSimulationOperationState(session: TrainingSession): Promise<SimulationDurableOperationState> {
    const pending = await this.pendingFor(session.id);
    if (pending?.operation === "finalize_training_session") return simulationPendingFor(pending.status);
    if (this.uncertainAcceptedFinalizations.has(session.id)) {
      const retained = this.operationStates.get(session.id);
      return retained && isSimulationOperation(retained)
        ? retained
        : simulation("finalization_journal_failed", operationError("simulation_finalization", "unknown", "reconcile"));
    }
    const durableDraft = await this.ports.repositories.getDraftStateProof?.();
    if (durableDraft && "kind" in durableDraft.state && durableDraft.state.kind === "accepted_simulation_finalization" && durableDraft.state.acceptance.sessionId === session.id) {
      const current = this.operationStates.get(session.id);
      if (current && isSimulationOperation(current) && (current.kind === "frozen" || ("error" in current && current.error.operation === "simulation_finalization"))) return current;
      this.operationStates.reconstruct({ sessionId: session.id, state: simulation("frozen") });
      return simulation("frozen");
    }
    const current = this.operationStates.get(session.id);
    if (current && isSimulationOperation(current)) return current;
    return simulation("editable");
  }

  /** A save-and-continue retry may advance only; its draft response is already durable. */
  markSimulationSaveAndContinueAdvanceRecovery(sessionId: string, error: unknown): void {
    const durableState = error instanceof MutationCommitFailure ? error.durableState : "not_durable";
    this.operationStates.set(sessionId, simulation("save_and_continue_advance_recovery", operationError("simulation_save_and_continue", durableState, "recover")));
  }

  /** Dismissing an unpersisted save failure re-enables only the existing local response; it never writes or reconstructs data. */
  async resumeEditableSimulationAfterSaveFailure(): Promise<void> {
    const active = await this.requireActive();
    if (active.configurationSnapshot.submission !== "manualOrForegroundTimeout") {
      throw new TrainingApplicationFailure("invalid_response", "Only an Interview Simulation can resume editing after a failed save.");
    }
    await this.authorizePremiumSessionContinuation(active.modeId);
    await this.resolveRuntimeForSession(active);
    const operation = await this.getSimulationOperationState(active);
    if (operation.kind !== "save_failed" || operation.error.allowedAction !== "retry_same_command") {
      throw new TrainingApplicationFailure("invalid_response", "Simulation editing may resume only after an unpersisted save failure.");
    }
    this.retryableDraftSaves.delete(active.id);
    this.operationStates.publish(active.id, simulation("editable"));
  }

  /** A stale revision is a known conflict. The caller must explicitly confirm a new command after reviewing latest storage. */
  async resumeEditableSimulationAfterStaleConflict(): Promise<void> {
    const active = await this.requireActive();
    if (active.configurationSnapshot.submission !== "manualOrForegroundTimeout") throw new TrainingApplicationFailure("invalid_response", "Only an Interview Simulation can resolve a stale draft conflict.");
    await this.authorizePremiumSessionContinuation(active.modeId);
    await this.resolveRuntimeForSession(active);
    const operation = await this.getSimulationOperationState(active);
    if (operation.kind !== "stale_revision") throw new TrainingApplicationFailure("invalid_response", "There is no stale simulation draft conflict to resolve.");
    this.retryableDraftSaves.delete(active.id);
    this.operationStates.publish(active.id, simulation("editable"));
  }

  async startSession(input: Readonly<{ trackId: TrackId; modeId: string; source?: string; request: unknown }>): Promise<PreparedSession> {
    const existing = await this.run("persistence_failure", () => this.ports.repositories.getActiveSession());
    if (existing) throw new TrainingApplicationFailure("active_session_conflict", `Active session ${existing.id} must be resumed or abandoned first.`);
    if (requiresPremiumProductMode(input.modeId)) await this.authorizePremiumSession();
    const sessionId = await this.run("persistence_failure", () => this.ports.sessionIds.create({ trackId: input.trackId, modeId: input.modeId }));
    if (typeof sessionId !== "string" || !sessionId.trim()) throw new TrainingApplicationFailure("persistence_failure", "Training session identity generation returned an invalid identity.");
    const request = input.request && typeof input.request === "object" && !Array.isArray(input.request)
      ? { ...input.request, sessionId }
      : { sessionId };
    if ((request as Record<string, unknown>).caseId !== undefined && (request as Record<string, unknown>).preset !== "single_case") throw new TrainingApplicationFailure("invalid_response", "A case identity requires the single-case preset.");
    const [attempts, reviews, sessions] = await Promise.all([this.ports.repositories.getAttempts(), this.ports.repositories.getReviews(), input.trackId === "claude-certified-architect-professional-certification" && ["certification-focus-practice", "certification-weak-area-review", "certification-quick-review"].includes(input.modeId) ? this.ports.repositories.getHistory() : Promise.resolve([])]);
    const reviewSource = (request as Record<string, unknown>).reviewSource;
    const dueReview = isCanonicalDueReviewMode(input.modeId) && (reviewSource === "due_queue" || reviewSource === undefined);
    const reviewPreparation = isCanonicalDueReviewMode(input.modeId) && (dueReview || reviewSource === "manual_request");
    // Due needs are attributed to durable learning units. Resolve new content from
    // discovery, while retaining the selected queue entry as the source snapshot.
    const current = reviewPreparation ? await this.run("missing_content", () => this.ports.packages.resolveForDiscovery(input.trackId, this.trackRegistration(input.trackId).familyId)) : undefined;
    if (current && (current.track.trackId !== input.trackId || current.runtime.familyId !== this.trackRegistration(input.trackId).familyId)) throw new TrainingApplicationFailure("unknown_family", "Current review content does not own the requested track family.");
    const now = this.ports.clock.now();
    const eligibleReviews = current ? reviews.filter(entry => entry.trackId === input.trackId && entry.sourceItem.trackId === input.trackId && isActiveReviewQueueEntry(entry) && current.track.questions.some(question => {
      const evidence = canonicalQuestionReviewEvidence(current.track, question);
      return sameCurrentReviewUnit(entry, evidence, current.track);
    })) : reviews;
    const oldestDue = dueReview ? reviews.filter(entry => entry.trackId === input.trackId && entry.sourceItem.trackId === input.trackId && isActiveReviewQueueEntry(entry) && entry.dueAt && Number.isFinite(Date.parse(entry.dueAt)) && Date.parse(entry.dueAt) <= Date.parse(now)).sort((left, right) => Date.parse(left.dueAt!) - Date.parse(right.dueAt!) || left.id.localeCompare(right.id))[0] : undefined;
    // Only a queue with nothing to review stops the start: one unit retired from the bank must not block the other due
    // reviews. Its own entry stays saved.
    if (current && oldestDue && !eligibleReviews.some(entry => entry.dueAt !== undefined && Date.parse(entry.dueAt) <= Date.parse(now))) {
      const unavailable = learningUnitIdentity(oldestDue);
      throw new TrainingApplicationFailure("missing_content", unavailable
        ? "The oldest due learning unit has no current question. Its review remains saved and unavailable."
        : "The oldest due review has no reliable learning-unit attribution. Its review remains saved and unavailable.");
    }
    const resolution = current ?? await this.resolveRuntimeForPreparation(input.trackId, input.modeId, requestedNodeId(request), typeof (request as Record<string, unknown>).caseId === "string" ? (request as Record<string, unknown>).caseId as string : undefined);
    if (resolution.track.trackId !== input.trackId || resolution.runtime.familyId !== this.trackRegistration(input.trackId).familyId) throw new TrainingApplicationFailure("unknown_family", "Resolved due content does not own the requested track family.");
    const runtime = resolution.runtime;
    const prepared = await this.run("unknown_mode", () => runtime.prepare({ ...input, request, sessions, attempts: this.forResolvedContent(attempts, resolution.track), reviews: current ? eligibleReviews : this.forResolvedContent(eligibleReviews, resolution.track), now }));
    if (prepared.session.id !== sessionId) throw new TrainingApplicationFailure("persistence_failure", "Family runtime changed the lifecycle-owned session identity.");
    if (prepared.session.trackId !== input.trackId || prepared.firstOccurrence.trackId !== input.trackId) throw new TrainingApplicationFailure("persistence_failure", "Family runtime prepared a session outside the requested track.");
    await this.assertSessionPackage(prepared.session, resolution.track);
    if (this.requiresNodePremiumAdmission(prepared.session, resolution.track)) await this.authorizePremiumSession();
    await this.run("persistence_failure", () => this.ports.mutations.start(prepared));
    const verified = await this.run("verification_failure", () => this.ports.repositories.getActiveSession());
    if (!verified || verified.id !== prepared.session.id || verified.status !== "active") throw new TrainingApplicationFailure("verification_failure", "The active session was not verified before its first occurrence could be exposed.");
    return { ...prepared, session: verified };
  }

  capturePracticeProfileLease(): PracticeProfileLeaseHandle {
    const lease = this.ports.repositories.capturePracticeProfileLease?.();
    if (!lease) throw new TrainingApplicationFailure("active_session_conflict", "The practice profile lease is unavailable.");
    this.assertPracticeProfileLeaseCurrent(lease);
    return lease;
  }

  assertPracticeProfileLeaseCurrent(lease: PracticeProfileLeaseHandle): void {
    if (!this.ports.repositories.isPracticeProfileLeaseCurrent?.(lease)) throw new TrainingApplicationFailure("active_session_conflict", "The response no longer belongs to the original profile.");
  }

  async submitPracticeResponse(response: unknown, checkpoint?: PracticeResponseCheckpoint): Promise<void> {
    checkpoint?.assertCurrent();
    const initial = await this.requireActive();
    if (checkpoint) this.assertPracticeCheckpoint(initial, checkpoint);
    return this.serializeSessionMutation(initial.id, () => this.submitPracticeResponseInLane(response, checkpoint));
  }

  /** Adapter validation used to happen after T→S. Retain that durable time on rejection. */
  async rejectPracticeResponseAtCheckpoint(checkpoint: PracticeResponseCheckpoint, cause: unknown): Promise<void> {
    checkpoint.assertCurrent();
    const initial = await this.requireActive();
    this.assertPracticeCheckpoint(initial, checkpoint);
    return this.serializeSessionMutation(initial.id, () => this.submitPracticeResponseInLane(undefined, checkpoint, new TrainingApplicationFailure("invalid_response", "The exact practice response is invalid.", cause)));
  }

  private async submitPracticeResponseInLane(response: unknown, checkpoint?: PracticeResponseCheckpoint, rejection?: TrainingApplicationFailure): Promise<void> {
    const storedSession = await this.requireActive();
    if (checkpoint) this.assertPracticeCheckpoint(storedSession, checkpoint);
    const session = checkpoint ? createTrainingSession({ ...storedSession, activeForegroundMs: Math.max(storedSession.activeForegroundMs, checkpoint.cumulativeT) }) : storedSession;
    const prior = await this.getPracticeOperationState(session, false);
    if (checkpoint) {
      this.assertPracticeCheckpoint(await this.requireActive(), checkpoint);
      if (prior.kind !== "unanswered" && !(prior.kind === "submit_journal_failed" && prior.error.allowedAction === "submit_again")) throw new TrainingApplicationFailure("invalid_response", "The current occurrence already has an accepted or unresolved response.");
    }
    if (prior.kind === "submit_journal_failed" && prior.error.allowedAction !== "submit_again") {
      throw new TrainingApplicationFailure("submit_journal_failed", prior.error.allowedAction === "retry_same_command"
        ? "Retry the saved response command before submitting or editing this answer."
        : "The previous response save has an uncertain result. Check it before submitting again.");
    }
    if (prior.kind === "commit_pending" || prior.kind === "commit_materialization_failed" || prior.kind === "commit_verification_failed") {
      throw new TrainingApplicationFailure("commit_verification_failed", "A durable practice command must recover before another response can be submitted.");
    }
    const approachChallenge = isApproachChallengeTrainingAttempt(session.trackId, session.modeId);
    // Take the reusable evidence snapshot after asynchronous exact-pin resolution.
    const approachRuntime = approachChallenge ? await this.resolveRuntimeForSession(session) : null;
    let attemptsForSubmission: Awaited<ReturnType<TrainingLifecyclePorts["repositories"]["getAttempts"]>> | undefined;
    if (approachChallenge) {
      const occurrence = session.itemOrder[session.currentItemIndex];
      attemptsForSubmission = await this.ports.repositories.getAttempts();
      const existing = occurrence ? attemptsForSubmission.find((attempt) => attempt.sessionId === session.id && attempt.occurrenceId === occurrence.occurrenceId) : undefined;
      if (existing) {
        if (canonicalSerialize(existing.response) !== canonicalSerialize(response)) throw new TrainingApplicationFailure("invalid_response", "An accepted Approach Challenge stage is immutable; resume the exact next stage.");
        this.operationStates.set(session.id, practice("feedback"));
        return;
      }
    }
    if (session.trackId === CASE_TRACK_ID && sessionCaseStates(session).length > 0) {
      const occurrence = session.itemOrder[session.currentItemIndex];
      const attempts = await this.ports.repositories.getAttempts();
      if (occurrence && attempts.some(attempt => attempt.sessionId === session.id && attempt.occurrenceId === occurrence.occurrenceId)) {
        // Immutable first response: a repeated tap must not recompute case evidence or create a journal.
        if (prior.kind !== "feedback") this.operationStates.set(session.id, practice("feedback"));
        return;
      }
    }
    this.operationStates.set(session.id, practice("submitting_before_journal"));
    if (rejection && checkpoint) {
      await this.persistRejectedPracticeCheckpoint(checkpoint);
      this.operationStates.set(session.id, practice("unanswered"));
      throw rejection;
    }
    const runtime = approachRuntime ?? await this.resolveRuntimeForSession(session);
    let outcome;
    try {
      const [attempts, reviews] = await Promise.all([attemptsForSubmission ?? this.ports.repositories.getAttempts(), this.ports.repositories.getReviews()]);
      const reviewBaseline = this.reviewBaselineForSession(reviews, session);
      const scored = await this.run("invalid_response", () => runtime.submitPractice({ session, response, attempts: this.forResolvedContent(attempts, session), reviews: this.reviewsForSession(reviewBaseline, session), now: this.ports.clock.now() }));
      // Qualification remains exact-pin/source scoped; concurrency also covers
      // retained versions of the same learning unit from this pre-scoring read.
      outcome = Object.freeze({ ...scored, reviewMutations: await this.withReviewExamHorizon(scored.reviewMutations, session.trackId), reviewBaseline });
    } catch (error) {
      if (checkpoint && error instanceof TrainingApplicationFailure && error.code === "invalid_response") await this.persistRejectedPracticeCheckpoint(checkpoint);
      this.operationStates.set(session.id, error instanceof TrainingApplicationFailure && error.code === "invalid_response" ? practice("unanswered") : practiceRecovery("submit_journal_failed"));
      throw error;
    }
    if (outcome.session.id !== session.id) throw new TrainingApplicationFailure("persistence_failure", "Practice outcome changed its active session identity.");
    if (checkpoint && outcome.session.activeForegroundMs !== session.activeForegroundMs) throw new TrainingApplicationFailure("persistence_failure", "Practice outcome changed its checkpointed foreground time.");
    try {
      const reviewConflict = await this.ports.mutations.submitPractice(outcome, checkpoint ? this.practiceCheckpointGuard(storedSession, checkpoint) : undefined);
      checkpoint?.assertCurrent();
      this.operationStates.set(session.id, practice("feedback", undefined, reviewConflict || outcome.reviewSnapshotConflict === true));
    } catch (error) {
      const state = practiceStateForMutationFailure(error);
      this.operationStates.set(session.id, state);
      throw applicationFailureForPracticeMutation(error);
    }
  }

  /**
   * Owner decision 04.12.2026: new review gaps fit before the active goal's target date. The goal
   * read is best-effort guidance; when it fails the standard BIZQ-04 gaps are kept.
   */
  private async withReviewExamHorizon(mutations: readonly ReviewMutationCommand[], trackId: TrackId): Promise<readonly ReviewMutationCommand[]> {
    if (!this.ports.reviewExamDate || !mutations.some((mutation) => mutation.kind === "upsert")) return mutations;
    let examDate: string | null = null;
    try { examDate = await this.ports.reviewExamDate(trackId); } catch { examDate = null; }
    return applyReviewExamHorizonToMutations(mutations, examDate);
  }

  /** Retries only the journal record frozen before a typed prewrite transport failure. */
  async retryPracticeSubmission(): Promise<void> {
    const active = await this.requireActive();
    const proof = this.retryableMutationCommands.get(active.id);
    const retryCommand = proof?.retryCommand;
    if (!proof || proof.operation !== "submit_training_outcome" || !retryCommand) {
      throw new TrainingApplicationFailure("invalid_response", "There is no exact frozen command safe to retry.");
    }
    return this.serializeSessionMutation(active.id, async () => {
      const current = await this.requireActive();
      if (current.id !== active.id || current.status !== "active") throw new TrainingApplicationFailure("active_session_conflict", "The frozen response no longer belongs to the active session.");
      try {
        await this.ports.mutations.retryMutationCommand(retryCommand, "submit_training_outcome");
        this.retryableMutationCommands.delete(active.id);
        this.uncertainMutationCommands.delete(active.id);
        this.operationStates.publish(active.id, practice("feedback"));
      } catch (error) {
        const failure = mutationCommitFailureFrom(error);
        if (failure && failure.phase !== "journal_write") {
          this.retryableMutationCommands.delete(active.id);
          this.operationStates.publish(active.id, practiceStateForMutationFailure(error));
        } else if (failure?.commandProof?.attempt) {
          this.retryableMutationCommands.delete(active.id);
          this.operationStates.publish(active.id, practiceStateForMutationFailure(error));
        } else if (failure?.commandProof?.retryCommand) {
          this.retryableMutationCommands.set(active.id, failure.commandProof);
          this.operationStates.publish(active.id, practiceStateForMutationFailure(error));
        } else {
          // A fresh preflight found corruption, a different journal, or a
          // changed lease. Keep the user's frozen response but do not offer a
          // new submission or another blind retry.
          this.operationStates.publish(active.id, practice("submit_journal_failed", operationError("practice_submit", "not_durable", "none")));
        }
        throw applicationFailureForPracticeMutation(error);
      }
    }, true);
  }

  /** Retries only the exact frozen abandonment journal after a typed pre-write transport failure. */
  async retryExpectedSessionAbandonment(expectedSessionId: string): Promise<TrainingSession> {
    const active = await this.requireActive();
    if (active.id !== expectedSessionId || active.status !== "active") throw new TrainingApplicationFailure("active_session_conflict", "The frozen abandonment no longer belongs to the active session.");
    const proof = this.retryableMutationCommands.get(active.id);
    if (proof?.operation !== "abandon_training_session" || !proof.retryCommand) throw new TrainingApplicationFailure("resume_unavailable", "There is no exact abandonment command safe to retry.");
    return this.serializeSessionMutation(active.id, async () => {
      const current = await this.requireActive();
      if (current.id !== active.id || current.status !== "active") throw new TrainingApplicationFailure("active_session_conflict", "The frozen abandonment no longer belongs to the active session.");
      const isSimulation = current.configurationSnapshot.submission === "manualOrForegroundTimeout";
      this.operationStates.set(active.id, isSimulation ? simulation("abandoning") : practice("abandoning"));
      try {
        await this.ports.mutations.retryMutationCommand(proof.retryCommand!, "abandon_training_session");
        this.retryableMutationCommands.delete(active.id);
        this.uncertainMutationCommands.delete(active.id);
        return await this.recoverExpectedSessionAbandonment(active.id);
      } catch (error) {
        const failure = mutationCommitFailureFrom(error);
        if (!failure?.commandProof?.retryCommand) this.retryableMutationCommands.delete(active.id);
        this.publishAbandonmentFailure(current, isSimulation, error);
        if (!failure?.commandProof?.attempt && (failure === null || failure.durableState === "not_durable")) {
          try { await this.reconstructOperationProjection(current); } catch { /* Keep the explicit blocked failure if canonical state is unavailable. */ }
        }
        throw error;
      }
    }, true);
  }

  async recordCaseExposure(kind: "hint" | "solution"): Promise<TrainingSession> {
    const initial = await this.requireActive();
    return this.serializeSessionMutation(initial.id, async () => {
      const session = await this.requireActive();
      await this.assertNoAcceptedSimulationFinalization(session.id);
      await this.resolveRuntimeForSession(session);
      const resolution = await this.ports.packages.resolveExactArtifact(session);
      const questionId = session.itemOrder[session.currentItemIndex]?.item.questionId;
      const recipe = indexCaseRecipes(resolution.track.questions).find(candidate => candidate.steps.some(step => step.questionId === questionId));
      const step = recipe?.steps.find(candidate => candidate.questionId === questionId);
      const state = sessionCaseStates(session).find(candidate => candidate.caseId === recipe?.caseId && candidate.caseVersion === recipe.version);
      if (!recipe || !step || !state) throw new TrainingApplicationFailure("invalid_response", "Case exposure does not match its exact step.");
      if (kind === "solution" && session.configurationSnapshot.feedbackMode === "atSessionEnd") throw new TrainingApplicationFailure("invalid_response", "Deferred explanations become exposed only with verified completion.");
      const attempts = await this.ports.repositories.getAttempts();
      const answered = attempts.some(a => a.sessionId === session.id && a.occurrenceId === session.itemOrder[session.currentItemIndex]!.occurrenceId);
      if ((kind === "hint" && answered) || (kind === "solution" && !answered)) throw new TrainingApplicationFailure("invalid_response", "Case reveal stage is invalid.");
      const field = kind === "hint" ? "hintShownStepIds" : "solutionExposedStepIds";
      if (state[field].includes(step.stepId)) return session;
      const updated = { ...state, [field]: [...state[field], step.stepId] };
      const next = createTrainingSession({ ...session, ...(session.caseState ? { caseState: updated } : { caseStates: session.caseStates!.map(candidate => candidate.caseId === state.caseId ? updated : candidate) }) });
      await this.run("persistence_failure", () => this.ports.mutations.advance(next));
      const verified = await this.ports.repositories.getActiveSession();
      if (!verified || verified.id !== next.id || !sessionCaseStates(verified).some(candidate => candidate.caseId === state.caseId && candidate.caseVersion === state.caseVersion && candidate[field].includes(step.stepId))) throw new TrainingApplicationFailure("verification_failure", "Case exposure could not be verified; reveal remains unavailable.");
      return verified;
    });
  }

  async advancePracticeSession(): Promise<TrainingSession> {
    const initial = await this.requireActive();
    return this.serializeSessionMutation(initial.id, () => this.advancePracticeSessionInLane());
  }

  private async advancePracticeSessionInLane(): Promise<TrainingSession> {
    const session = await this.requireActive();
    await this.assertNoAcceptedSimulationFinalization(session.id);
    const current = session.itemOrder[session.currentItemIndex];
    const attempts = await this.ports.repositories.getAttempts();
    const accepted = current ? attempts.filter((attempt) => attempt.sessionId === session.id && attempt.modeId === session.modeId && attempt.occurrenceId === current.occurrenceId) : [];
    if (isApproachChallengeTrainingAttempt(session.trackId, session.modeId)) {
      const operation = await this.getPracticeOperationState(session, accepted.length === 1);
      if (operation.kind !== "feedback" && operation.kind !== "unanswered") throw new TrainingApplicationFailure("commit_verification_failed", "Approach Challenge cannot advance while its exact stage journal is unresolved.");
      if (accepted.length !== 1) throw new TrainingApplicationFailure("invalid_response", "Approach Challenge cannot reveal or advance before the current stage is durably accepted.");
    } else if (accepted.length !== 1) {
      throw new TrainingApplicationFailure("invalid_response", "The current practice occurrence must be durably answered before advancing.");
    }
    await this.resolveRuntimeForSession(session);
    this.operationStates.set(session.id, practice("advancing"));
    const next = this.runSync("persistence_failure", () => advanceTrainingSession(session));
    try {
      await this.ports.mutations.advance(next);
      const verified = await this.ports.repositories.getActiveSession();
      if (!verified || verified.id !== next.id || verified.currentItemIndex !== next.currentItemIndex) throw new TrainingApplicationFailure("verification_failure", "The next practice occurrence was not durably verified.");
      this.operationStates.set(session.id, practice("unanswered"));
      return verified;
    } catch (error) {
      this.operationStates.set(session.id, practice("advance_failed", operationError("practice_advance", "journal_durable", "retry_same_command")));
      throw error instanceof TrainingApplicationFailure ? error : new TrainingApplicationFailure("advance_failed", "The committed answer remains immutable, but the next occurrence could not be opened.", error);
    }
  }

  /** Simulation navigation changes only the durable active occurrence, never its immutable item plan. */
  async moveSimulationSessionTo(index: number, authorization?: SimulationCommandAuthorization): Promise<TrainingSession> {
    const initial = await this.requireActive();
    return this.serializeSessionMutation(initial.id, async () => {
    const session = await this.requireActive();
    this.assertDraftSaveResolved(session.id);
    await this.assertNoAcceptedSimulationFinalization(session.id);
    if (session.configurationSnapshot.navigation !== "free" || session.configurationSnapshot.submission !== "manualOrForegroundTimeout") {
      throw new TrainingApplicationFailure("invalid_response", "Only a free-navigation simulation can change its active occurrence.");
    }
    if (authorization) this.consumeSimulationAuthorization(authorization, session);
    else await this.authorizePremiumSessionContinuation(session.modeId);
    await this.resolveRuntimeForSession(session);
    const next = this.runSync("invalid_response", () => moveTrainingSessionToIndex(session, index));
    this.operationStates.set(session.id, simulation("navigating"));
    try {
      await this.run("persistence_failure", () => this.ports.mutations.advance(next));
      const verified = await this.run("verification_failure", () => this.ports.repositories.getActiveSession());
      if (!verified || verified.id !== next.id || verified.currentItemIndex !== next.currentItemIndex) throw new TrainingApplicationFailure("verification_failure", "The simulation navigator position was not durably verified.");
      this.operationStates.set(session.id, simulation("editable"));
      return verified;
    } catch (error) {
      this.operationStates.set(session.id, simulation("navigation_failed", operationError("simulation_navigation", error instanceof MutationCommitFailure ? error.durableState : "not_durable", error instanceof MutationCommitFailure && error.durableState !== "not_durable" ? "recover" : "retry_same_command")));
      throw error;
    }
    });
  }

  async checkpointForegroundTime(activeForegroundMs: number): Promise<TrainingSession> {
    const initial = await this.requireActive();
    return this.serializeSessionMutation(initial.id, () => this.checkpointForegroundTimeInLane(activeForegroundMs));
  }

  private async checkpointForegroundTimeInLane(activeForegroundMs: number, checkpoint?: PracticeResponseCheckpoint): Promise<TrainingSession> {
    const session = await this.requireActive();
    if (checkpoint) {
      this.assertPracticeCheckpoint(session, checkpoint);
      activeForegroundMs = Math.max(activeForegroundMs, session.activeForegroundMs);
    }
    await this.assertNoAcceptedSimulationFinalization(session.id);
    if ((session.configurationSnapshot.timer !== "countdownForeground" && session.configurationSnapshot.timer !== "elapsedForeground") || !Number.isSafeInteger(activeForegroundMs) || activeForegroundMs < session.activeForegroundMs) {
      throw new TrainingApplicationFailure("invalid_response", "Session foreground timer checkpoint is invalid.");
    }
    const getPending = this.ports.repositories.getPendingMutation;
    if (activeForegroundMs === session.activeForegroundMs && getPending) {
      const pending = await this.run("persistence_failure", () => getPending.call(this.ports.repositories));
      if (!pending) {
        const current = await this.requireActive();
        if (checkpoint) this.assertPracticeCheckpoint(current, checkpoint);
        if (current.id !== session.id || current.activeForegroundMs !== activeForegroundMs) throw new TrainingApplicationFailure("verification_failure", "The active session changed during its unchanged timer checkpoint.");
        return current;
      }
    }
    const next = createTrainingSession({ ...session, activeForegroundMs });
    await this.run("persistence_failure", () => this.ports.mutations.advance(next, checkpoint ? this.practiceCheckpointGuard(session, checkpoint) : undefined));
    const verified = await this.run("verification_failure", () => this.ports.repositories.getActiveSession());
    checkpoint?.assertCurrent();
    if (!verified || verified.id !== next.id || verified.activeForegroundMs !== activeForegroundMs) {
      throw new TrainingApplicationFailure("verification_failure", "Session foreground time was not durably verified.");
    }
    return verified;
  }

  private async persistRejectedPracticeCheckpoint(checkpoint: PracticeResponseCheckpoint): Promise<void> {
    try { await this.checkpointForegroundTimeInLane(checkpoint.cumulativeT, checkpoint); }
    catch (error) {
      const failure = mutationCommitFailureFrom(error);
      this.operationStates.set(checkpoint.sessionId, practice("recovery_required", operationError("practice_resume", failure?.durableState ?? "not_durable", failure?.durableState === "unknown" ? "reconcile" : "recover")));
      throw error;
    }
  }

  private assertPracticeCheckpoint(session: TrainingSession, checkpoint: PracticeResponseCheckpoint): void {
    checkpoint.assertCurrent();
    this.assertPracticeProfileLeaseCurrent(checkpoint.originalProfileLease);
    const occurrence = session.itemOrder[session.currentItemIndex];
    if (session.status !== "active" || session.id !== checkpoint.sessionId || session.modeId !== checkpoint.modeId || session.configurationSnapshot.timer !== "elapsedForeground" || !occurrence || occurrence.occurrenceId !== checkpoint.occurrenceId || resolvedContentRefKey(occurrence.item) !== resolvedContentRefKey(checkpoint.item) || !Number.isSafeInteger(checkpoint.cumulativeT) || checkpoint.cumulativeT < 0 || !Number.isSafeInteger(checkpoint.checkpointRevision) || checkpoint.checkpointRevision < 1) throw new TrainingApplicationFailure("active_session_conflict", "The response checkpoint no longer belongs to its original profile and occurrence.");
  }

  private practiceCheckpointGuard(before: TrainingSession, checkpoint: PracticeResponseCheckpoint): TrainingMutationGuard {
    return Object.freeze({ expectedLease: checkpoint.originalProfileLease, preflight: async () => {
      checkpoint.assertCurrent();
      const current = await this.requireActive();
      this.assertPracticeCheckpoint(current, checkpoint);
      if (!sameSessionSnapshot(current, before)) throw new TrainingApplicationFailure("active_session_conflict", "The session changed before the checkpointed response could be saved.");
    } });
  }

  async completeActivePracticeSession(expectedSessionId: string): Promise<PracticeFinalization> {
    if (!expectedSessionId.trim()) throw new TrainingApplicationFailure("invalid_response", "Practice completion requires the expected session identity.");
    const inFlight = this.practiceCompletions.get(expectedSessionId);
    if (inFlight) return inFlight;
    const completion = this.serializeSessionMutation(expectedSessionId, () => this.completeActivePracticeSessionInLane(expectedSessionId));
    this.practiceCompletions.set(expectedSessionId, completion);
    try { return await completion; }
    finally { if (this.practiceCompletions.get(expectedSessionId) === completion) this.practiceCompletions.delete(expectedSessionId); }
  }

  private async completeActivePracticeSessionInLane(expectedSessionId: string): Promise<PracticeFinalization> {
    const active = await this.run("persistence_failure", () => this.ports.repositories.getActiveSession());
    if (!active) return this.recoverExpectedSessionCompletion(expectedSessionId);
    if (active.id !== expectedSessionId) throw new TrainingApplicationFailure("active_session_conflict", `Active session ${active.id} does not match completion ${expectedSessionId}.`);
    await this.assertNoAcceptedSimulationFinalization(active.id);
    const session = await this.requireActive();
    if (session.configurationSnapshot.submission !== "perItem" || session.currentItemIndex !== session.actualLength - 1) {
      throw new TrainingApplicationFailure("invalid_response", "Only a durably submitted final practice occurrence can complete this session.");
    }
    if (isApproachChallengeTrainingAttempt(session.trackId, session.modeId)) {
      const attempts = await this.ports.repositories.getAttempts();
      const current = session.itemOrder[session.currentItemIndex];
      const accepted = current ? attempts.some((attempt) => attempt.sessionId === session.id && attempt.modeId === session.modeId && attempt.occurrenceId === current.occurrenceId) : false;
      const operation = await this.getPracticeOperationState(session, accepted);
      if (!accepted || (operation.kind !== "feedback" && operation.kind !== "unanswered")) throw new TrainingApplicationFailure("commit_verification_failed", "Approach Challenge cannot finalize while its exact final-stage journal is unresolved.");
    }
    this.operationStates.publish(session.id, practice("completing"));
    try {
      const attempts = await this.run("persistence_failure", () => this.ports.repositories.getAttempts());
      const runtime = await this.resolveRuntimeForSession(session);
      const finalized = await this.run("persistence_failure", () => runtime.finalizePractice({ session, attempts: this.forResolvedContent(attempts, session), now: this.ports.clock.now() }));
      if (finalized.session.id !== session.id || finalized.result.sessionId !== session.id) throw new TrainingApplicationFailure("verification_failure", "Practice completion changed the expected session identity.");
      await this.ports.mutations.completeWithResult(finalized);
      this.operationStates.publish(session.id, practice("completed"));
      return finalized;
    } catch (error) {
      const durableState = error instanceof MutationCommitFailure ? error.durableState : "not_durable";
      const operation = practice("completion_failed", operationError("practice_complete", durableState, durableState === "not_durable" ? "retry_same_command" : "recover"));
      this.operationStates.publish(session.id, operation);
      throw error instanceof TrainingApplicationFailure ? error : new TrainingApplicationFailure("persistence_failure", "Practice completion did not reach a verified canonical result.", error);
    }
  }

  async saveSimulationDraft(input: Readonly<{ draft: TrainingSessionDraft; expectedPreviousRevision: number; authorization?: SimulationCommandAuthorization }>): Promise<void> {
    const lease = this.ports.repositories.captureDraftStorageLease();
    return this.saveSimulationDraftWithLease(input, lease);
  }

  private async saveSimulationDraftWithLease(
    input: Readonly<{ draft: TrainingSessionDraft; expectedPreviousRevision: number; authorization?: SimulationCommandAuthorization }>,
    lease: DraftStorageLeaseHandle | null,
  ): Promise<void> {
    const initial = await this.requireActive();
    if (initial.id !== input.draft.sessionId) throw new TrainingApplicationFailure("no_active_session", "The simulation draft does not belong to the active session.");
    if (this.uncertainDraftSaves.has(initial.id)) throw new TrainingApplicationFailure("persistence_failure", "The previous draft save has an uncertain result. Check it before saving again.");
    const authorization = input.authorization ?? await this.authorizeActiveSimulationCommand(initial.id);
    this.assertSimulationAuthorization(authorization, initial);
    const commit = () => this.serializeSessionMutation(initial.id, async () => {
      const session = await this.requireActive();
      if (session.id !== initial.id) throw new TrainingApplicationFailure("active_session_conflict", "The active simulation changed before its draft could be saved.");
      await this.assertNoAcceptedSimulationFinalization(session.id);
      this.assertDraftSaveResolved(session.id);
      this.operationStates.set(session.id, simulation("saving"));
      this.consumeSimulationAuthorization(authorization, session);
      const runtime = await this.resolveRuntimeForSession(session);
      try {
        await this.run("invalid_response", () => runtime.validateDraftCommand({ session, ...input }));
        await this.ports.repositories.saveDraft({ ...input, lease });
        this.uncertainDraftSaves.delete(session.id);
        this.retryableDraftSaves.delete(session.id);
        this.operationStates.set(session.id, simulation("editable"));
      } catch (error) {
        const stale = error instanceof StaleDraftRevisionError;
        const receipt = error instanceof CanonicalWriteOutcomeError && (error.outcome.kind === "unknown" || error.outcome.kind === "conflict") && error.attempt !== undefined
          ? this.ports.repositories.captureDraftWriteReceipt?.(error.attempt) ?? null
          : null;
        const uncertain = receipt !== null;
        const unresolved = error instanceof CanonicalWriteOutcomeError && (error.outcome.kind === "unknown" || error.outcome.kind === "conflict");
        const retryable = error instanceof CanonicalWriteOutcomeError && error.outcome.kind === "provenNotApplied";
        if (receipt) this.uncertainDraftSaves.set(session.id, receipt);
        if (retryable) this.retryableDraftSaves.set(session.id, Object.freeze({ draft: createTrainingSessionDraft(input.draft), expectedPreviousRevision: input.expectedPreviousRevision, lease }));
        else this.retryableDraftSaves.delete(session.id);
        this.operationStates.set(session.id, stale
          ? simulation("stale_revision", operationError("simulation_save", "not_durable", "none"))
          : simulation("save_failed", operationError("simulation_save", unresolved ? "unknown" : "not_durable", uncertain ? "reconcile" : retryable ? "retry_same_command" : "none")));
        throw error instanceof TrainingApplicationFailure ? error : new TrainingApplicationFailure(stale ? "stale_revision" : "persistence_failure", stale ? "The simulation draft revision is stale." : uncertain ? "The draft save result is uncertain. Check the saved response before trying again." : unresolved ? "The draft save could not be safely reconciled. Editing remains blocked." : "Simulation draft save failed before it changed the durable draft.", error);
      }
    });
    const expired = this.simulationDraftSaveBoundary
      ? await this.simulationDraftSaveBoundary(initial, authorization, commit)
      : (await commit(), false);
    if (expired) {
      this.operationStates.set(initial.id, simulation("completed"));
      throw new TrainingApplicationFailure("invalid_response", "The Interview Simulation countdown expired before the response could be saved.");
    }
  }

  /** Retries only the exact immutable draft command proven not applied before setString. */
  async retrySimulationDraftSave(): Promise<void> {
    const active = await this.requireActive();
    const command = this.retryableDraftSaves.get(active.id);
    if (!command) throw new TrainingApplicationFailure("invalid_response", "There is no exact simulation draft command safe to retry.");
    await this.saveSimulationDraftWithLease(command, command.lease);
  }

  async reconcileSimulationDraftSave(sessionId: string): Promise<"verified" | "conflict" | "unknown"> {
    const receipt = this.uncertainDraftSaves.get(sessionId);
    if (!receipt) return this.reconcileUncertainMutation(sessionId);
    if (!this.ports.repositories.reconcileDraftWrite) return "unknown";
    const result = await this.ports.repositories.reconcileDraftWrite(receipt);
    if (result === "verified") {
      this.uncertainDraftSaves.delete(sessionId);
      this.operationStates.publish(sessionId, simulation("editable"));
    } else {
      this.operationStates.publish(sessionId, simulation("save_failed", operationError("simulation_save", "unknown", "reconcile")));
    }
    return result;
  }

  async authorizeActiveSimulationCommand(sessionId: string): Promise<SimulationCommandAuthorization> {
    const session = await this.requireActive();
    if (session.id !== sessionId || session.configurationSnapshot.submission !== "manualOrForegroundTimeout") {
      throw new TrainingApplicationFailure("resume_unavailable", "Simulation authorization requires the exact active simulation session.");
    }
    await this.authorizePremiumSessionContinuation(session.modeId);
    const authorization = Object.freeze({ sessionId });
    simulationCommandAuthorizations.add(authorization);
    return authorization;
  }

  async withAuthorizedSimulationCommand<T>(sessionId: string, operation: (authorization: SimulationCommandAuthorization) => Promise<T>): Promise<T> {
    const session = await this.requireActive();
    if (session.id !== sessionId || session.configurationSnapshot.submission !== "manualOrForegroundTimeout") {
      throw new TrainingApplicationFailure("resume_unavailable", "Simulation authorization requires the exact active simulation session.");
    }
    await this.authorizePremiumSessionContinuation(session.modeId);
    const authorization = Object.freeze({ sessionId });
    scopedSimulationCommandAuthorizations.add(authorization);
    try { return await operation(authorization); }
    finally { scopedSimulationCommandAuthorizations.delete(authorization); }
  }

  async finalizeSimulation(authorization?: SimulationCommandAuthorization, cause: "manual" | "expiry" = "manual"): Promise<void> {
    const session = await this.requireActive();
    if (authorization) this.consumeSimulationAuthorization(authorization, session);
    else await this.authorizePremiumSessionContinuation(session.modeId);
    await this.finalizeSimulationFor(session, cause === "expiry" ? "countdown-expiry" : "manual");
  }

  /**
   * Absolute-deadline simulations own expiry in the lifecycle, so foreground
   * rendering, relaunch, and a manual Finish tap all converge on one durable
   * finalization command.
   */
  async finalizeExpiredSimulationIfDue(): Promise<string | null> {
    const session = await this.run("persistence_failure", () => this.ports.repositories.getActiveSession());
    if (!session || session.configurationSnapshot.timer !== "absoluteDeadline") return null;
    const deadline = session.configurationSnapshot.timerDeadlineAt;
    if (typeof deadline !== "string" || Number.isNaN(Date.parse(deadline))) {
      throw new TrainingApplicationFailure("resume_unavailable", "An absolute-deadline simulation has no valid immutable deadline.");
    }
    if (Date.parse(this.ports.clock.now()) < Date.parse(deadline)) return null;
    await this.authorizePremiumSessionContinuation(session.modeId);
    await this.finalizeSimulationFor(session, "absolute-deadline");
    return session.id;
  }

  private async finalizeSimulationFor(session: TrainingSession, trigger: AcceptedSimulationFinalization["acceptance"]["trigger"]): Promise<void> {
    const inFlight = this.finalizations.get(session.id);
    if (inFlight) return inFlight;
    const operation = this.serializeSessionMutation(session.id, async () => {
      this.assertDraftSaveResolved(session.id);
      await this.finalizeSimulationSnapshot(session, trigger);
    });
    this.finalizations.set(session.id, operation);
    try { await operation; }
    finally { this.finalizations.delete(session.id); }
  }

  private async finalizeSimulationSnapshot(session: TrainingSession, requestedTrigger: AcceptedSimulationFinalization["acceptance"]["trigger"]): Promise<void> {
    const lease = this.ports.repositories.captureDraftStorageLease();
    let sameCallRuntime: TrainingFamilyRuntime | undefined;
    let accepted = this.uncertainAcceptedCommands.get(session.id) ?? await this.readAcceptedFinalizationForSession(session.id) ?? null;
    if (!accepted) {
      const source = await this.captureSimulationFinalizationInputs(session, requestedTrigger);
      accepted = source.accepted;
      sameCallRuntime = source.runtime;
      const result = await this.ports.repositories.acceptFinalization?.(accepted, source.draftProof, lease, source.reviewRefs);
      if (result === "unknown") {
        const reconciled = await this.ports.repositories.reconcileAcceptedFinalization?.(accepted) ?? "unknown";
        if (reconciled === "not_applied") {
          this.uncertainAcceptedCommands.delete(session.id);
          this.uncertainAcceptedFinalizations.delete(session.id);
          this.operationStates.set(session.id, simulation("editable"));
          throw new TrainingApplicationFailure("persistence_failure", "Finalization acceptance was proven not applied; the saved response remains editable.");
        }
        if (reconciled !== "verified") {
          this.uncertainAcceptedFinalizations.add(session.id);
          this.uncertainAcceptedCommands.set(session.id, accepted);
          this.operationStates.set(session.id, simulation("finalization_journal_failed", operationError("simulation_finalization", "unknown", "reconcile")));
          throw new TrainingApplicationFailure("persistence_failure", "Finalization acceptance is uncertain; editing remains blocked until it is reconciled.");
        }
      } else if (result !== "verified") {
        if (result === "not_applied") {
          this.operationStates.set(session.id, simulation("editable"));
          throw new TrainingApplicationFailure("persistence_failure", "Finalization was not accepted; the saved response remains editable.");
        }
        this.uncertainAcceptedFinalizations.add(session.id);
        this.uncertainAcceptedCommands.set(session.id, accepted);
        this.operationStates.set(session.id, simulation("finalization_journal_failed", operationError("simulation_finalization", "unknown", "reconcile")));
        throw new TrainingApplicationFailure("persistence_failure", "Finalization acceptance could not be verified; the saved response was preserved.");
      }
      this.uncertainAcceptedFinalizations.delete(session.id);
      this.uncertainAcceptedCommands.delete(session.id);
      this.operationStates.set(session.id, simulation("frozen"));
    } else {
      if (this.uncertainAcceptedCommands.has(session.id)) {
        const reconciled = await this.ports.repositories.reconcileAcceptedFinalization?.(accepted) ?? "unknown";
        if (reconciled === "not_applied") {
          this.uncertainAcceptedCommands.delete(session.id);
          this.uncertainAcceptedFinalizations.delete(session.id);
          this.operationStates.set(session.id, simulation("editable"));
          throw new TrainingApplicationFailure("persistence_failure", "Finalization acceptance was proven not applied; the saved response remains editable.");
        }
        if (reconciled !== "verified") throw new TrainingApplicationFailure("persistence_failure", "Finalization acceptance remains uncertain; the original command and profile lease are retained.");
        this.uncertainAcceptedCommands.delete(session.id);
        this.uncertainAcceptedFinalizations.delete(session.id);
      }
      this.operationStates.set(session.id, simulation("frozen"));
    }
    const source = await this.verifyAcceptedFinalizationInputs(session, accepted, sameCallRuntime, lease);
    if (!this.ports.repositories.isDraftStorageLeaseCurrent || !this.ports.repositories.isDraftStorageLeaseCurrent(lease)) {
      throw new TrainingApplicationFailure("verification_failure", "The original profile lease changed after finalization acceptance.");
    }
    const finalizedOutcome = await this.run("persistence_failure", () => source.runtime.finalizeSimulation({
      session: source.session,
      draft: accepted.responseDraft,
      attempts: this.forResolvedContent(source.attempts, source.session),
      reviews: source.reviews,
      now: accepted!.acceptance.capturedAt,
    }));
    const outcome = Object.freeze({ ...finalizedOutcome, reviewMutations: await this.withReviewExamHorizon(finalizedOutcome.reviewMutations, source.session.trackId) });
    if (outcome.session.id !== session.id) throw new TrainingApplicationFailure("persistence_failure", "Simulation finalization changed session identity.");
    if (!this.ports.repositories.isDraftStorageLeaseCurrent || !this.ports.repositories.isDraftStorageLeaseCurrent(lease)) {
      throw new TrainingApplicationFailure("verification_failure", "The original profile lease changed before finalization could be committed.");
    }
    try {
      this.operationStates.set(session.id, simulation("finalization_journal_pending", operationError("simulation_finalization", "not_durable", "retry_same_command")));
      const reviewConflict = await this.ports.mutations.finalize(Object.freeze({ ...outcome, reviewBaseline: source.reviewBaseline }), accepted, lease);
      await this.requireVerifiedSummary(session.id);
      this.operationStates.set(session.id, simulation("completed", undefined, reviewConflict));
    } catch (error) {
      const state = simulationStateForMutationFailure(error);
      this.operationStates.set(session.id, state);
      throw applicationFailureForSimulationMutation(error);
    }
  }

  private async captureSimulationFinalizationInputs(session: TrainingSession, trigger: AcceptedSimulationFinalization["acceptance"]["trigger"]): Promise<Readonly<{
    runtime: TrainingFamilyRuntime; draft: import("../../domain").TrainingSessionDraft;
    draftProof: Readonly<{ revision: number; digest: string }>;
    reviewRefs: readonly ResolvedContentRef[];
    accepted: AcceptedSimulationFinalization;
  }>> {
    if (!this.ports.repositories.getDraftStateProof || !this.ports.repositories.getSessionEnvelopeProof || !this.ports.repositories.getFinalizationReviews || !this.ports.repositories.acceptFinalization) {
      throw new TrainingApplicationFailure("persistence_failure", "Durable simulation finalization acceptance is unavailable.");
    }
    const [draftProof, sessionProof, attempts, runtime] = await Promise.all([
      this.ports.repositories.getDraftStateProof(),
      this.ports.repositories.getSessionEnvelopeProof(session.id),
      this.ports.repositories.getAttempts(),
      this.resolveRuntimeForSession(session),
    ]);
    if (!draftProof || "kind" in draftProof.state) throw new TrainingApplicationFailure("resume_unavailable", "The exact editable simulation draft is unavailable.");
    const draft = draftProof.state;
    if (!sessionProof || sessionProof.session.id !== session.id || sessionProof.session.status !== "active" ||
      canonicalSerialize(sessionProof.session) !== canonicalSerialize(session) ||
      draft.sessionId !== session.id || draft.trackId !== session.trackId) throw new TrainingApplicationFailure("active_session_conflict", "Finalization requires the exact active session and draft.");
    if (attempts.some((attempt) => attempt.sessionId === session.id)) throw new TrainingApplicationFailure("resume_unavailable", "A simulation with existing session attempts cannot be finalized again.");
    const refs = answeredContentRefs(session, draft);
    const reviewState = await this.ports.repositories.getFinalizationReviews(refs);
    const capturedAt = this.ports.clock.now();
    if (Date.parse(capturedAt) < Date.parse(draft.updatedAt)) throw new TrainingApplicationFailure("invalid_response", "Finalization time precedes the exact saved response.");
    const familyId = this.trackRegistration(session.trackId).familyId;
    const identity = {
      sessionId: session.id, trackId: session.trackId, familyId, trigger, capturedAt,
      semanticsVersion: "simulation-finalization-v1" as const,
      sessionRevision: sessionProof.revision, sessionDigest: sessionProof.digest,
      priorDraftEnvelopeRevision: draftProof.revision, priorDraftEnvelopeDigest: draftProof.digest,
      reviewProofs: reviewState.proofs,
    };
    const accepted: AcceptedSimulationFinalization = Object.freeze({
      kind: "accepted_simulation_finalization", version: 1, responseDraft: draft,
      acceptance: Object.freeze({ ...identity, commandId: sha256Utf8(canonicalSerialize(identity)) }),
    });
    await runtime.validateResume({ session, draft });
    if (this.ports.repositories.getPendingMutation && await this.ports.repositories.getPendingMutation()) {
      throw new TrainingApplicationFailure("resume_unavailable", "A pending canonical mutation must be recovered before finalization can be accepted.");
    }
    return Object.freeze({ runtime, draft, draftProof: Object.freeze({ revision: draftProof.revision, digest: draftProof.digest }), reviewRefs: refs, accepted });
  }

  private async readAcceptedFinalizationForSession(sessionId: string): Promise<AcceptedSimulationFinalization | null> {
    const proof = await this.ports.repositories.getDraftStateProof?.();
    if (!proof || !("kind" in proof.state) || proof.state.kind !== "accepted_simulation_finalization") return null;
    if (proof.state.acceptance.sessionId !== sessionId) throw new TrainingApplicationFailure("resume_unavailable", "An accepted finalization belongs to a different active session.");
    return proof.state;
  }

  private async verifyAcceptedFinalizationInputs(session: TrainingSession, accepted: AcceptedSimulationFinalization, sameCallRuntime?: TrainingFamilyRuntime, lease?: DraftStorageLeaseHandle | null): Promise<Readonly<{
    session: TrainingSession; runtime: TrainingFamilyRuntime; attempts: readonly import("../../domain").TrainingAttempt<unknown>[]; reviews: readonly import("../../domain").ReviewQueueEntry[]; reviewBaseline: readonly import("../../domain").ReviewQueueEntry[];
  }>> {
    const repositories = this.ports.repositories;
    if (!repositories.getDraftStateProof || !repositories.getSessionEnvelopeProof || !repositories.getFinalizationReviews || !repositories.verifyAcceptedFinalizationProof ||
      !repositories.isDraftStorageLeaseCurrent || !repositories.isDraftStorageLeaseCurrent(lease ?? null)) {
      throw new TrainingApplicationFailure("persistence_failure", "Accepted finalization inputs cannot be verified.");
    }
    const [draftProof, sessionProof, active, attempts] = await Promise.all([
      repositories.getDraftStateProof(), repositories.getSessionEnvelopeProof(session.id), repositories.getActiveSession(), repositories.getAttempts(),
    ]);
    const acceptance = accepted.acceptance;
    const identity = {
      sessionId: acceptance.sessionId, trackId: acceptance.trackId, familyId: acceptance.familyId,
      trigger: acceptance.trigger, capturedAt: acceptance.capturedAt, semanticsVersion: acceptance.semanticsVersion,
      sessionRevision: acceptance.sessionRevision, sessionDigest: acceptance.sessionDigest,
      priorDraftEnvelopeRevision: acceptance.priorDraftEnvelopeRevision, priorDraftEnvelopeDigest: acceptance.priorDraftEnvelopeDigest,
      reviewProofs: acceptance.reviewProofs,
    };
    const expectedCommandId = sha256Utf8(canonicalSerialize(identity));
    const familyId = this.trackRegistration(session.trackId).familyId;
    const triggerMatchesTimer = acceptance.trigger === "manual" ||
      (acceptance.trigger === "countdown-expiry" && session.configurationSnapshot.timer === "countdownForeground") ||
      (acceptance.trigger === "absolute-deadline" && session.configurationSnapshot.timer === "absoluteDeadline");
    const priorEnvelopeDigest = sha256Utf8(JSON.stringify({
      schemaIdentity: "patternly:canonical:v1", revision: acceptance.priorDraftEnvelopeRevision, payload: accepted.responseDraft,
    }));
    if (!draftProof || !repositories.verifyAcceptedFinalizationProof(accepted, draftProof) || !("kind" in draftProof.state) || draftProof.state.kind !== "accepted_simulation_finalization" || canonicalSerialize(draftProof.state) !== canonicalSerialize(accepted) ||
      draftProof.revision !== acceptance.priorDraftEnvelopeRevision + 1 || acceptance.priorDraftEnvelopeDigest !== priorEnvelopeDigest ||
      acceptance.commandId !== expectedCommandId || acceptance.semanticsVersion !== "simulation-finalization-v1" || acceptance.sessionId !== session.id ||
      acceptance.trackId !== session.trackId || acceptance.familyId !== familyId || !triggerMatchesTimer ||
      Date.parse(acceptance.capturedAt) < Date.parse(accepted.responseDraft.updatedAt) ||
      !sessionProof || sessionProof.revision !== acceptance.sessionRevision || sessionProof.digest !== acceptance.sessionDigest ||
      sessionProof.session.id !== session.id || canonicalSerialize(sessionProof.session) !== canonicalSerialize(session) ||
      !active || active.id !== session.id || active.status !== "active" || attempts.some((attempt) => attempt.sessionId === session.id)) {
      throw new TrainingApplicationFailure("verification_failure", "Accepted finalization inputs no longer match their exact durable baseline.");
    }
    const reviewState = await repositories.getFinalizationReviews(answeredContentRefs(session, accepted.responseDraft));
    if (canonicalSerialize(reviewState.proofs) !== canonicalSerialize(acceptance.reviewProofs)) {
      throw new TrainingApplicationFailure("verification_failure", "Review evidence changed after finalization acceptance; the accepted response remains preserved.");
    }
    const runtime = sameCallRuntime ?? await this.resolveRuntimeForSession(session);
    await runtime.validateResume({ session, draft: accepted.responseDraft });
    return Object.freeze({ session: sessionProof.session, runtime, attempts, reviews: reviewState.entries,
      reviewBaseline: this.reviewBaselineForSession(reviewState.reviewBaseline, session) });
  }

  private async assertNoAcceptedSimulationFinalization(sessionId: string): Promise<void> {
    const accepted = await this.readAcceptedFinalizationForSession(sessionId);
    if (accepted || this.uncertainAcceptedFinalizations.has(sessionId)) throw new TrainingApplicationFailure("persistence_failure", "The exact saved response has been accepted for finalization and cannot be changed.");
  }

  private assertDraftSaveResolved(sessionId: string): void {
    if (this.uncertainDraftSaves.has(sessionId)) throw new TrainingApplicationFailure("persistence_failure", "A draft save has an uncertain result and must be checked before this action.");
  }

  private hasUnresolvedSessionOperation(sessionId: string): boolean {
    const operation = this.operationStates.get(sessionId);
    const blockedWithoutRecovery = operation && "error" in operation && operation.error.allowedAction === "none" &&
      ((operation.family === "practice" && operation.kind === "submit_journal_failed") ||
        (operation.family === "simulation" && (operation.kind === "save_failed" || operation.kind === "finalization_journal_failed")));
    return this.uncertainDraftSaves.has(sessionId) || this.uncertainAcceptedFinalizations.has(sessionId) || this.uncertainMutationCommands.has(sessionId) || this.retryableMutationCommands.has(sessionId) ||
      Boolean(blockedWithoutRecovery || (operation && "error" in operation && operation.error.durableState === "unknown"));
  }

  async resumeActiveSession(authorization?: SimulationCommandAuthorization): Promise<TrainingSession> {
    let session: TrainingSession;
    try { session = await this.requireActive(); }
    catch (error) { throw error; }
    if (authorization) this.consumeSimulationAuthorization(authorization, session);
    else await this.authorizePremiumSessionContinuation(session.modeId);
    const runtime = await this.resolveRuntimeForSession(session);
    const draft = await this.run("persistence_failure", () => this.ports.repositories.getDraft(session.id));
    try { await this.run("resume_unavailable", () => runtime.validateResume({ session, draft })); }
    catch (error) {
      if (session.configurationSnapshot.submission === "manualOrForegroundTimeout") {
        const kind = !draft ? "missing_draft" : "corrupt_state";
        this.operationStates.set(session.id, simulation(kind, operationError("simulation_resume", "not_durable", "none")));
      }
      throw error;
    }
    return session;
  }

  async abandonActiveSession(expected?: SessionOperationOwner): Promise<TrainingSession> {
    expected?.assertCurrent?.();
    const initial = await this.requireActive();
    const owner = expected ?? { sessionId: initial.id };
    this.assertSessionOperationOwner(initial, owner);
    return this.serializeSessionMutation(initial.id, () => this.abandonActiveSessionInLane(owner));
  }

  /** Explicitly ends one active session only after its exact verified artifact is still absent. */
  async abandonUnavailableExactActiveSession(input: Readonly<{ sessionId: string; identity: ExactArtifactIdentity; isCurrent(): boolean | Promise<boolean> }>): Promise<TrainingSession> {
    if (!input.sessionId.trim() || !await input.isCurrent()) throw new TrainingApplicationFailure("resume_unavailable", "The unavailable-session confirmation no longer belongs to the current account and profile.");
    const initial = await this.requireActive();
    assertUnavailableSessionIdentity(initial, input.sessionId, input.identity);
    return this.serializeSessionMutation(initial.id, () => this.abandonUnavailableExactActiveSessionInLane(input));
  }

  private async abandonUnavailableExactActiveSessionInLane(input: Readonly<{ sessionId: string; identity: ExactArtifactIdentity; isCurrent(): boolean | Promise<boolean> }>): Promise<TrainingSession> {
    const active = await this.requireActive();
    await this.assertNoAcceptedSimulationFinalization(active.id);
    assertUnavailableSessionIdentity(active, input.sessionId, input.identity);
    if (!await input.isCurrent()) throw new TrainingApplicationFailure("resume_unavailable", "The unavailable-session confirmation no longer belongs to the current account and profile.");
    await this.authorizePremiumSessionContinuation(active.modeId);
    await this.assertNoPendingMutation();
    await this.assertExactArtifactStillUnavailable(active, input.identity);
    if (!await input.isCurrent()) throw new TrainingApplicationFailure("resume_unavailable", "The unavailable-session confirmation no longer belongs to the current account and profile.");
    const abandoned = this.runSync("persistence_failure", () => abandonTrainingSession(active, this.ports.clock.now()));
    const isSimulation = active.configurationSnapshot.submission === "manualOrForegroundTimeout";
    this.operationStates.set(active.id, isSimulation ? simulation("abandoning") : practice("abandoning"));
    try {
      await this.run("persistence_failure", () => this.ports.mutations.abandon(abandoned, async () => {
        const fresh = await this.requireActive();
        assertUnavailableSessionIdentity(fresh, input.sessionId, input.identity);
        if (!sameSessionSnapshot(fresh, active)) throw new TrainingApplicationFailure("active_session_conflict", "The frozen abandonment no longer matches the exact active session.");
        if (!await input.isCurrent()) throw new TrainingApplicationFailure("resume_unavailable", "The unavailable-session confirmation no longer belongs to the current account and profile.");
        await this.authorizePremiumSessionContinuation(fresh.modeId);
        await this.assertNoPendingMutation();
        await this.assertExactArtifactStillUnavailable(fresh, input.identity);
        const afterResolution = await this.requireActive();
        assertUnavailableSessionIdentity(afterResolution, input.sessionId, input.identity);
        if (!sameSessionSnapshot(afterResolution, active)) throw new TrainingApplicationFailure("active_session_conflict", "The frozen abandonment changed during eligibility checks.");
        await this.assertNoPendingMutation();
        if (!await input.isCurrent()) throw new TrainingApplicationFailure("resume_unavailable", "The unavailable-session confirmation no longer belongs to the current account and profile.");
      }));
      const verified = await this.run("verification_failure", () => this.ports.repositories.getActiveSession());
      if (verified) throw new TrainingApplicationFailure("verification_failure", "Abandoned session remains resumable.");
      const persisted = await this.run("verification_failure", () => this.ports.repositories.getSession(active.id));
      if (!persisted || persisted.status !== "abandoned" || !sameSessionContentIdentity(persisted, active)) {
        throw new TrainingApplicationFailure("verification_failure", "The exact unavailable session abandonment was not verified.");
      }
      this.operationStates.set(active.id, isSimulation ? simulation("abandoned") : practice("abandoned"));
      this.operationStates.clear(active.id);
      return persisted;
    } catch (error) {
      this.publishAbandonmentFailure(active, isSimulation, error);
      throw error;
    }
  }

  private async assertExactArtifactStillUnavailable(session: TrainingSession, identity: ExactArtifactIdentity): Promise<void> {
    assertUnavailableSessionIdentity(session, session.id, identity);
    try {
      await this.resolveRuntimeForSession(session);
    } catch (error) {
      if (error instanceof TrainingApplicationFailure && error.code === "resume_unavailable" && error.cause instanceof ExactContentArtifactUnavailableError
        && sameExactArtifactIdentity(error.cause.identity, identity)) return;
      throw error;
    }
    throw new TrainingApplicationFailure("resume_unavailable", "The exact content is available again; retry session recovery before confirming abandonment.");
  }

  private async assertNoPendingMutation(): Promise<void> {
    const pending = await this.run("persistence_failure", () => this.ports.repositories.getPendingMutation?.() ?? Promise.resolve(null));
    if (pending) throw new TrainingApplicationFailure("resume_unavailable", "A pending canonical mutation must be recovered before ending this session.");
  }

  private async abandonActiveSessionInLane(owner: SessionOperationOwner): Promise<TrainingSession> {
    const active = await this.requireActive();
    this.assertSessionOperationOwner(active, owner);
    await this.assertNoAcceptedSimulationFinalization(active.id);
    const prior = this.operationStates.get(active.id);
    if (prior?.kind === "abandonment_failed_before_journal" && "error" in prior && prior.error.allowedAction === "none") {
      this.retryableMutationCommands.delete(active.id);
    }
    await this.authorizePremiumSessionContinuation(active.modeId);
    await this.resolveRuntimeForSession(active);
    this.assertSessionOperationOwner(active, owner);
    const abandoned = this.runSync("persistence_failure", () => abandonTrainingSession(active, this.ports.clock.now()));
    const isSimulation = active.configurationSnapshot.submission === "manualOrForegroundTimeout";
    this.operationStates.set(active.id, isSimulation ? simulation("abandoning") : practice("abandoning"));
    const preflight = async (): Promise<void> => {
      const fresh = await this.requireActive();
      this.assertSessionOperationOwner(fresh, owner);
      if (!sameSessionSnapshot(fresh, active)) throw new TrainingApplicationFailure("active_session_conflict", "The frozen abandonment no longer matches the exact active session.");
      await this.authorizePremiumSessionContinuation(fresh.modeId);
      await this.resolveRuntimeForSession(fresh);
      await this.assertNoPendingMutation();
      const afterResolution = await this.requireActive();
      this.assertSessionOperationOwner(afterResolution, owner);
      if (!sameSessionSnapshot(afterResolution, active)) throw new TrainingApplicationFailure("active_session_conflict", "The frozen abandonment changed during eligibility checks.");
    };
    try {
      await this.run("persistence_failure", () => this.ports.mutations.abandon(abandoned, preflight));
      const verified = await this.run("verification_failure", () => this.ports.repositories.getActiveSession());
      owner.assertCurrent?.();
      if (verified) throw new TrainingApplicationFailure("verification_failure", "Abandoned session remains resumable.");
      this.operationStates.set(active.id, isSimulation ? simulation("abandoned") : practice("abandoned"));
      this.operationStates.clear(active.id);
      return abandoned;
    } catch (error) {
      this.publishAbandonmentFailure(active, isSimulation, error);
      throw error;
    }
  }

  private assertSessionOperationOwner(session: TrainingSession, owner: SessionOperationOwner): void {
    owner.assertCurrent?.();
    if (session.id !== owner.sessionId) throw new TrainingApplicationFailure("active_session_conflict", "The confirmed session is no longer the active session.");
  }

  private publishAbandonmentFailure(active: TrainingSession, isSimulation: boolean, error: unknown): void {
    const failure = mutationCommitFailureFrom(error);
    const unresolvedAttempt = failure?.phase === "journal_write" && failure.durableState === "unknown" && failure.commandProof?.attempt !== undefined;
    const durableState = failure?.durableState ?? "not_durable";
    const operation = isSimulation ? "simulation_abandon" : "practice_abandon";
    const retryableExactCommand = failure?.phase === "journal_write" && durableState === "not_durable" && failure.commandProof?.retryCommand !== undefined;
    const state = unresolvedAttempt || durableState !== "not_durable" ? "abandonment_recovery_required" : "abandonment_failed_before_journal";
    const action = unresolvedAttempt ? "reconcile" : retryableExactCommand ? "retry_same_command" : durableState === "journal_durable" || durableState === "materialized" || durableState === "verified_pending_clear" ? "recover" : "none";
    const detail = operationError(operation, durableState, action);
    this.operationStates.set(active.id, isSimulation ? simulation(state, detail) : practice(state, detail));
  }

  async recoverPendingJournal(): Promise<void> {
    await this.run("persistence_failure", () => this.ports.mutations.recover());
    const active = await this.ports.repositories.getActiveSession();
    if (!active || active.configurationSnapshot.submission !== "manualOrForegroundTimeout") return;
    const accepted = await this.readAcceptedFinalizationForSession(active.id);
    if (accepted) await this.finalizeSimulationFor(active, accepted.acceptance.trigger);
  }
  async resetLearningState(): Promise<void> { await this.run("persistence_failure", () => this.ports.mutations.reset()); }

  /** Development auditability changes the injected clock only; it never writes storage. */
  advanceRuntimeAuditabilityClock(milliseconds: number): string {
    if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0) throw new TrainingApplicationFailure("invalid_response", "Runtime audit clock advance must be a positive safe integer.");
    const auditability = this.ports.runtimeAuditability;
    if (!auditability) throw new TrainingApplicationFailure("persistence_failure", "Runtime audit clock control is unavailable.");
    return auditability.advanceWallClockBy(milliseconds);
  }

  async loadSummary(sessionId: string) {
    const session = await this.run("summary_unavailable", () => this.ports.repositories.getSession(sessionId));
    if (!session || session.status !== "completed") throw new TrainingApplicationFailure("summary_unavailable", "A verified completed session is required for summary.");
    return this.requireVerifiedSummary(sessionId);
  }

  async loadSessionRecord(sessionId: string): Promise<TrainingSession> {
    const session = await this.run("summary_unavailable", () => this.ports.repositories.getSession(sessionId));
    if (!session) throw new TrainingApplicationFailure("summary_unavailable", "The requested session record is unavailable.");
    return session;
  }

  async queryDashboard(trackId: TrackId): Promise<unknown> { return this.query(trackId, "queryDashboard"); }
  async queryReview(trackId: TrackId): Promise<unknown> { return this.query(trackId, "queryReview"); }
  async queryHistory(): Promise<readonly TrainingSession[]> { return (await this.run("persistence_failure", () => this.ports.repositories.getHistory())).filter((session) => session.status === "completed"); }

  private async query(trackId: TrackId, method: "queryDashboard" | "queryReview"): Promise<unknown> {
    const registration = this.trackRegistration(trackId);
    const resolution = await this.run("missing_content", () => this.ports.packages.resolveForDiscovery(trackId, registration.familyId));
    const runtime = resolution.runtime;
    const [attempts, reviews] = await Promise.all([this.ports.repositories.getAttempts(), this.ports.repositories.getReviews()]);
    // Dashboards and due queues describe durable track learning state. Exact
    // source pins remain attached to each record for history and validation.
    const input = { trackId, attempts: attempts.filter((attempt) => attempt.trackId === trackId), reviews: reviews.filter((review) => review.trackId === trackId), now: this.ports.clock.now() };
    if (method === "queryDashboard") {
      const activeSession = await this.run("persistence_failure", () => this.ports.repositories.getActiveSession());
      return this.run("persistence_failure", () => runtime.queryDashboard({ ...input, activeSession: activeSession?.trackId === trackId && activeSession.status === "active" ? activeSession : null }));
    }
    return this.run("persistence_failure", () => runtime[method](input));
  }

  private async verifyExpectedSessionCompletion(expectedSessionId: string, expectedResultId?: string): Promise<PracticeFinalization> {
    const [active, session, result, pending] = await Promise.all([
      this.run("verification_failure", () => this.ports.repositories.getActiveSession()),
      this.run("verification_failure", () => this.ports.repositories.getSession(expectedSessionId)),
      this.run("verification_failure", () => this.ports.repositories.getResult(expectedSessionId)),
      this.run("verification_failure", () => this.ports.repositories.getPendingMutation?.() ?? Promise.resolve(null)),
    ]);
    if (pending || active?.id === expectedSessionId || !session || session.id !== expectedSessionId || session.status !== "completed" || !result || result.sessionId !== expectedSessionId || result.trackId !== session.trackId || (expectedResultId !== undefined && result.id !== expectedResultId)) {
      throw new TrainingApplicationFailure("verification_failure", `Session ${expectedSessionId} does not have one verified completion result and cleared active ownership.`);
    }
    return Object.freeze({ session, result });
  }

  private async requireVerifiedSummary(sessionId: string) {
    const result = await this.run("summary_unavailable", () => this.ports.repositories.getResult(sessionId));
    if (!result) throw new TrainingApplicationFailure("summary_unavailable", "Completed-session result has not been verified.");
    return result;
  }

  private async requireActive(): Promise<TrainingSession> {
    const session = await this.run("no_active_session", () => this.ports.repositories.getActiveSession());
    if (!session || session.status !== "active") throw new TrainingApplicationFailure("no_active_session", "No active session is available.");
    return session;
  }

  private async pendingFor(sessionId: string): Promise<PendingMutationProjection | null> {
    const pending = await this.ports.repositories.getPendingMutation?.();
    return pending?.sessionId === sessionId ? pending : null;
  }

  private trackRegistration(trackId: TrackId) {
    try {
      return this.ports.tracks.getTrackRegistration(trackId);
    } catch (error) {
      if (error instanceof TrainingApplicationFailure) throw error;
      throw new TrainingApplicationFailure("unknown_track", `Unknown track ${trackId}.`, error);
    }
  }

  private async resolveRuntimeForPreparation(trackId: TrackId, modeId: string, nodeId?: string, caseId?: string) {
    const registration = this.trackRegistration(trackId);
    const resolution = await this.run("missing_content", () => this.ports.packages.resolveForPreparation({ trackId, familyId: registration.familyId, modeId, ...(nodeId ? { nodeId } : {}), ...(caseId ? { caseId } : {}) }));
    if (resolution.runtime.familyId !== registration.familyId || resolution.track.trackId !== trackId) {
      throw new TrainingApplicationFailure("unknown_family", "Resolved content package runtime does not own the requested track family.");
    }
    return resolution;
  }

  private async resolveRuntimeForSession(session: TrainingSession): Promise<TrainingFamilyRuntime> {
    const registration = this.trackRegistration(session.trackId);
    const resolution = await this.run("resume_unavailable", () => this.ports.packages.resolveExactArtifact({ trackId: session.trackId, contentVersion: session.contentVersion, artifactSha256: session.artifactSha256, modeId: session.modeId }));
    if (resolution.runtime.familyId !== registration.familyId || resolution.track.trackId !== session.trackId) {
      throw new TrainingApplicationFailure("resume_unavailable", "Exact package pin resolved outside the session track family.");
    }
    await this.assertSessionPackage(session, resolution.track);
    // A device-owned Claude case keeps the node admission granted at durable start.
    // Fresh starts still authorize every prepared node; product-mode gates remain unchanged.
    return resolution.runtime;
  }

  private async assertSessionPackage(session: TrainingSession, track: Awaited<ReturnType<TrainingLifecyclePorts["packages"]["resolveExactArtifact"]>>["track"]): Promise<void> {
    if (session.trackId !== track.trackId || session.contentVersion !== track.contentVersion || session.artifactSha256 !== track.artifactSha256) throw new TrainingApplicationFailure("version_mismatch", "Session changed its exact canonical content artifact.");
  }

  private requiresNodePremiumAdmission(session: TrainingSession, track: Awaited<ReturnType<TrainingLifecyclePorts["packages"]["resolveExactArtifact"]>>["track"]): boolean {
    if (requiresPremiumProductMode(session.modeId)) return false;
    const descriptor = TRACK_DENSITY_DESCRIPTORS.find((candidate) => candidate.trackId === session.trackId);
    if (!descriptor || session.itemOrder.length === 0) throw new TrainingApplicationFailure("missing_content", "The prepared session has no canonical Free node scope.");
    for (const occurrence of session.itemOrder) {
      if (occurrence.item.trackId !== session.trackId) throw new TrainingApplicationFailure("missing_content", "The prepared session contains content from another track.");
      const question = track.getQuestion(occurrence.item.questionId);
      if (!question || question.trackId !== session.trackId) throw new TrainingApplicationFailure("missing_content", "A prepared session item is not present in its verified content artifact.");
      if (question.nodeId !== descriptor.freeNodeId) return true;
    }
    return false;
  }

  private async authorizePremiumSessionContinuation(modeId: string): Promise<void> {
    if (!requiresPremiumForSessionContinuation(modeId)) return;
    await this.authorizePremiumSession();
  }

  private consumeSimulationAuthorization(authorization: SimulationCommandAuthorization, session: TrainingSession): void {
    this.assertSimulationAuthorization(authorization, session);
    if (!scopedSimulationCommandAuthorizations.has(authorization)) simulationCommandAuthorizations.delete(authorization);
  }

  private assertSimulationAuthorization(authorization: SimulationCommandAuthorization, session: TrainingSession): void {
    if ((!simulationCommandAuthorizations.has(authorization) && !scopedSimulationCommandAuthorizations.has(authorization)) || authorization.sessionId !== session.id) throw new TrainingApplicationFailure("premium_entitlement_unavailable", "Simulation access authorization is missing, stale, or belongs to another session.");
  }

  private async authorizePremiumSession(): Promise<void> {
    const admission = this.ports.premiumSessionAdmission;
    if (!admission) throw new TrainingApplicationFailure("premium_entitlement_unavailable", "Premium access could not be confirmed for this session.");
    const decision = await this.run("premium_entitlement_unavailable", () => admission.authorize());
    if (decision === "denied") throw new TrainingApplicationFailure("premium_entitlement_denied", "This session requires confirmed Premium access.");
    if (decision !== "allowed") throw new TrainingApplicationFailure("premium_entitlement_unavailable", "Premium access could not be confirmed for this session.");
  }

  private forResolvedContent<T extends { item: ResolvedContentRef } | { sourceItem: ResolvedContentRef }>(records: readonly T[], identity: Pick<ResolvedContentRef, "trackId" | "contentVersion" | "artifactSha256">): readonly T[] {
    return records.filter((record) => {
      const ref = "item" in record ? record.item : record.sourceItem;
      return ref.trackId === identity.trackId && ref.contentVersion === identity.contentVersion && ref.artifactSha256 === identity.artifactSha256;
    });
  }

  private reviewsForSession(records: readonly import("../../domain").ReviewQueueEntry[], session: TrainingSession): readonly import("../../domain").ReviewQueueEntry[] {
    if (session.itemOrder.some((occurrence) => occurrence.reviewSourceSnapshot !== undefined)) {
      return this.reviewBaselineForSession(records, session);
    }
    return this.forResolvedContent(records, session);
  }

  private reviewBaselineForSession(records: readonly import("../../domain").ReviewQueueEntry[], session: TrainingSession): readonly import("../../domain").ReviewQueueEntry[] {
    return records.filter((entry) => entry.trackId === session.trackId && entry.sourceItem.trackId === session.trackId);
  }

  private serializeSessionMutation<T>(sessionId: string, operation: () => Promise<T>, allowUncertain = false): Promise<T> {
    const previous = this.sessionMutationLanes.get(sessionId) ?? Promise.resolve();
    const result = previous.catch(() => undefined).then(async () => {
      if (!allowUncertain && this.hasUnresolvedSessionOperation(sessionId)) {
        throw new TrainingApplicationFailure("persistence_failure", "A save result is uncertain. Check it before changing or finishing this session.");
      }
      try { return await operation(); }
      catch (error) {
        const mutationFailure = mutationCommitFailureFrom(error);
        if (mutationFailure?.phase === "journal_write" && mutationFailure.durableState === "unknown" && mutationFailure.commandProof?.attempt) this.uncertainMutationCommands.set(sessionId, mutationFailure.commandProof);
        if (mutationFailure?.phase === "journal_write" && mutationFailure.durableState === "not_durable" && mutationFailure.commandProof?.retryCommand) this.retryableMutationCommands.set(sessionId, mutationFailure.commandProof);
        throw error;
      }
    });
    this.sessionMutationLanes.set(sessionId, result);
    return result.finally(() => {
      if (this.sessionMutationLanes.get(sessionId) === result) this.sessionMutationLanes.delete(sessionId);
    });
  }

  private async run<T>(code: ApplicationFailureCode, operation: () => Promise<T>): Promise<T> { try { return await operation(); } catch (error) { if (error instanceof TrainingApplicationFailure) throw error; throw new TrainingApplicationFailure(code, "Canonical training operation failed.", error); } }
  private runSync<T>(code: ApplicationFailureCode, operation: () => T): T { try { return operation(); } catch (error) { if (error instanceof TrainingApplicationFailure) throw error; throw new TrainingApplicationFailure(code, "Canonical training operation failed.", error); } }
}

function isCanonicalDueReviewMode(modeId: string): boolean {
  return modeId === "certification-weak-area-review" || modeId === "certification-quick-review" ||
    modeId === "coding-interview-weak-area-review" || modeId === "design-interview-weak-area-review";
}

function requestedNodeId(request: unknown): string | undefined {
  if (!request || typeof request !== "object" || Array.isArray(request)) return undefined;
  const nodeId = (request as Readonly<Record<string, unknown>>).nodeId;
  return typeof nodeId === "string" && nodeId.trim() ? nodeId : undefined;
}

function mutationCommitFailureFrom(error: unknown): MutationCommitFailure | null {
  if (error instanceof MutationCommitFailure) return error;
  if (error instanceof TrainingApplicationFailure && error.cause instanceof MutationCommitFailure) return error.cause;
  return null;
}

function isPracticeOperation(value: DurableOperationState): value is PracticeDurableOperationState { return value.family === "practice"; }
function isSimulationOperation(value: DurableOperationState): value is SimulationDurableOperationState { return value.family === "simulation"; }

function sameExactArtifactIdentity(left: ExactArtifactIdentity, right: ExactArtifactIdentity): boolean {
  return left.trackId === right.trackId && left.contentVersion === right.contentVersion && left.artifactSha256 === right.artifactSha256;
}

function assertUnavailableSessionIdentity(session: TrainingSession, sessionId: string, identity: ExactArtifactIdentity): void {
  if (session.id !== sessionId || session.status !== "active" || !sameExactArtifactIdentity(session, identity)) {
    throw new TrainingApplicationFailure("version_mismatch", "The active session no longer matches the exact unavailable content confirmation.");
  }
}

function sameSessionContentIdentity(left: TrainingSession, right: TrainingSession): boolean {
  return left.id === right.id && left.trackId === right.trackId && left.contentVersion === right.contentVersion && left.artifactSha256 === right.artifactSha256;
}

function sameSessionSnapshot(left: TrainingSession, right: TrainingSession): boolean {
  return left.status === "active" && right.status === "active" && JSON.stringify(left) === JSON.stringify(right);
}

function practice<K extends PracticeDurableOperationState["kind"]>(kind: K, error?: DurableOperationError, reviewConflict = false): Extract<PracticeDurableOperationState, { kind: K }> {
  return Object.freeze({ family: "practice", kind, ...(error ? { error } : {}), ...(reviewConflict ? { reviewConflict: true as const } : {}) }) as Extract<PracticeDurableOperationState, { kind: K }>;
}
function simulation<K extends SimulationDurableOperationState["kind"]>(kind: K, error?: DurableOperationError, reviewConflict = false): Extract<SimulationDurableOperationState, { kind: K }> {
  return Object.freeze({ family: "simulation", kind, ...(error ? { error } : {}), ...(reviewConflict ? { reviewConflict: true as const } : {}) }) as Extract<SimulationDurableOperationState, { kind: K }>;
}

function operationError(operation: DurableOperationError["operation"], durableState: DurableOperationError["durableState"], allowedAction: DurableOperationError["allowedAction"]): DurableOperationError {
  return Object.freeze({ operation, durableState, retrySafety: allowedAction === "none" ? "retry_forbidden" : durableState === "not_durable" ? "safe_retry" : allowedAction === "recover" ? "recovery_only" : "retry_forbidden", allowedAction, prohibitedFallback: "The application will not recreate a response, draft, outcome, or result from UI state." });
}

function practiceRecovery(kind: "submit_journal_failed" | "commit_pending" | "commit_materialization_failed" | "commit_verification_failed"): Extract<PracticeDurableOperationState, { kind: typeof kind }> {
  const durableState = kind === "submit_journal_failed" ? "not_durable" : kind === "commit_materialization_failed" ? "journal_durable" : "materialized";
  return practice(kind, operationError("practice_submit", durableState, kind === "submit_journal_failed" ? "submit_again" : "recover"));
}

function practicePendingFor(status: "journal_durable" | "materialized" | "verified_pending_clear"): PracticeDurableOperationState {
  if (status === "journal_durable") return practiceRecovery("commit_materialization_failed");
  if (status === "materialized") return practiceRecovery("commit_verification_failed");
  return practice("verified_pending_clear", operationError("practice_submit", "verified_pending_clear", "recover"));
}

function practiceCompletionPendingFor(status: "journal_durable" | "materialized" | "verified_pending_clear"): Extract<PracticeDurableOperationState, { kind: "completion_failed" }> {
  return practice("completion_failed", operationError("practice_complete", status, "recover"));
}

function simulationRecovery(kind: "finalization_journal_pending" | "finalization_journal_failed" | "materialization_failed" | "verification_failed"): Extract<SimulationDurableOperationState, { kind: typeof kind }> {
  const durableState = kind === "finalization_journal_failed" ? "not_durable" : kind === "materialization_failed" ? "journal_durable" : "materialized";
  return simulation(kind, operationError("simulation_finalization", durableState, kind === "finalization_journal_failed" ? "retry_same_command" : "recover"));
}

function simulationPendingFor(status: "journal_durable" | "materialized" | "verified_pending_clear"): SimulationDurableOperationState {
  if (status === "journal_durable") return simulation("materializing");
  if (status === "materialized") return simulation("verifying");
  return simulation("verified_pending_clear", operationError("simulation_finalization", "verified_pending_clear", "recover"));
}

function answeredContentRefs(session: TrainingSession, draft: TrainingSessionDraft): readonly ResolvedContentRef[] {
  const refs = new Map<string, ResolvedContentRef>();
  for (const occurrence of session.itemOrder) {
    if (!Object.prototype.hasOwnProperty.call(draft.responsesByOccurrenceId, occurrence.occurrenceId)) continue;
    refs.set(resolvedContentRefKey(occurrence.item), occurrence.item);
  }
  return Object.freeze([...refs.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([, ref]) => ref));
}

function practiceStateForMutationFailure(error: unknown): PracticeDurableOperationState {
  const failure = mutationCommitFailureFrom(error);
  if (!failure) return practiceRecovery("submit_journal_failed");
  if (failure.phase === "journal_write") {
    if (failure.commandProof?.retryCommand) return practice("submit_journal_failed", operationError("practice_submit", "not_durable", "retry_same_command"));
    return failure.durableState === "unknown" && failure.commandProof?.attempt !== undefined
      ? practice("submit_journal_failed", operationError("practice_submit", "unknown", "reconcile"))
      : practice("submit_journal_failed", operationError("practice_submit", failure.durableState, "none"));
  }
  if (failure.phase === "materialization") return practiceRecovery("commit_materialization_failed");
  return practiceRecovery("commit_verification_failed");
}

function simulationStateForMutationFailure(error: unknown): SimulationDurableOperationState {
  const failure = mutationCommitFailureFrom(error);
  if (!failure) return simulationRecovery("finalization_journal_failed");
  // The accepted draft is already durable here, so a proven-absent journal can always be rebuilt from it.
  if (failure.phase === "journal_write") return failure.durableState === "unknown" && failure.commandProof?.attempt !== undefined
    ? simulation("finalization_journal_failed", operationError("simulation_finalization", "unknown", "reconcile"))
    : simulationRecovery("finalization_journal_failed");
  if (failure.phase === "materialization") return simulationRecovery("materialization_failed");
  return simulationRecovery("verification_failed");
}

function applicationFailureForPracticeMutation(error: unknown): TrainingApplicationFailure {
  if (error instanceof MutationCommitFailure) {
    const code = error.phase === "journal_write" ? "submit_journal_failed" : error.phase === "materialization" ? "commit_materialization_failed" : "commit_verification_failed";
    return new TrainingApplicationFailure(code, "Practice command did not reach a verified canonical outcome.", error);
  }
  return new TrainingApplicationFailure("submit_journal_failed", "Practice response was not durably submitted.", error);
}

function applicationFailureForSimulationMutation(error: unknown): TrainingApplicationFailure {
  if (error instanceof MutationCommitFailure) {
    const code = error.phase === "journal_write" ? "finalization_journal_failed" : error.phase === "materialization" ? "finalization_materialization_failed" : "finalization_verification_failed";
    return new TrainingApplicationFailure(code, "Simulation finalization did not reach a verified canonical outcome.", error);
  }
  return new TrainingApplicationFailure("finalization_journal_failed", "Simulation finalization did not create a durable journal.", error);
}
