import { markStartup } from "../../infrastructure/diagnostics/startupTrace";
import { getTrainingLifecycleUseCases } from "../trainingLifecycle";
import { ExactContentArtifactUnavailableError, TrainingApplicationFailure, type ExactArtifactIdentity } from "../trainingLifecycle/contracts";
import type { TrainingSession } from "../../domain";
import { recoverPendingMutation } from "../learningMutations";
import { canPersistTrainingSessionDraft } from "../../domain";
import {
  ApplicationBootstrapStage,
  BootstrapInvariantError,
  describeOperationalFailure,
  observeBootstrapFailure,
  type BootstrapRecoveryStepObserver,
  type BootstrapDiagnosticObserver,
} from "../operationalDiagnostics";
import { encryptedStorageFailureCode, type EncryptedStorageFailureCode } from "../../infrastructure/storage/encryptedStorageBootstrap";
import { cleanupOrphanedAccountDataExports } from "../account/accountDataExportService";
import { cleanupOrphanedGuestLocalDataExports } from "../guest/guestLocalDataExportService";
import {
  CanonicalRepositoryBootstrapStep,
  type CanonicalRepositoryBootstrapDependencies,
  StorageMetadataError,
  getActiveTrainingSession,
  getActiveTrainingSessionDraft,
  getTrainingSessions,
  getUnavailableActiveRecords,
  abandonUnavailableActiveSession,
  finishCanonicalRepositories,
  inspectCanonicalRepositories,
  getActiveMutationJournal,
  assertTrainingEvidenceIntegrity,
  assertTrainingEvidenceJournalPreflight,
  assertLearningStateResetReplayState,
  assertContentIdentityRecordIntegrity,
} from "../../storage/repositories";
import { productionLearningDataAdmissionContext, productionTrackAdmissionContext } from "../tracks/trackAdmissionContext";
import { recoverInterruptedAccountMaterialization } from "../../storage/repositories/accountDataRepository";
import { CanonicalEvidenceIntegrityError } from "../../storage/errors";

/**
 * Evidence left inconsistent by an interrupted account apply is recovered from
 * the account copy (the families are cleared and a re-pull is marked) instead
 * of blocking every later start. Any other inconsistency still fails.
 */
async function assertTrainingEvidenceIntegrityOrRecover(): Promise<"verified" | "recovered"> {
  try {
    assertTrainingEvidenceIntegrity(productionTrackAdmissionContext);
    return "verified";
  } catch (error) {
    if (!(error instanceof CanonicalEvidenceIntegrityError)) throw error;
    if (await recoverInterruptedAccountMaterialization(productionLearningDataAdmissionContext) !== "recovered") throw error;
    markStartup("repository:interrupted_materialization_recovered");
    assertTrainingEvidenceIntegrity(productionTrackAdmissionContext);
    return "recovered";
  }
}

export type ApplicationBootstrapState =
  | Readonly<{ kind: "ready"; activeSessionId: string | null }>
  | Readonly<{ kind: "home_ready_resume_unavailable"; activeSessionId: string; reason: "premium_entitlement_denied" | "premium_entitlement_unavailable" }>
  | Readonly<{ kind: "content_identity_unavailable"; sessionIds: readonly string[]; exactMissingIdentity?: ExactArtifactIdentity }>
  | Readonly<{ kind: "blocking"; reason: string; storageFailureCode?: EncryptedStorageFailureCode }>;
export type ActiveSessionResumeOutcome = Readonly<{ kind: "premium_resume_unavailable"; reason: "premium_entitlement_denied" | "premium_entitlement_unavailable" }>;
export type ApplicationBootstrapDependencies = Readonly<{
  repositories?: CanonicalRepositoryBootstrapDependencies;
  diagnosticObserver?: BootstrapDiagnosticObserver;
  recoveryStepObserver?: BootstrapRecoveryStepObserver;
  /**
   * T2.3: true when the lifecycle preparation (account completion included)
   * wrote no learning data, e.g. a local-first or guest start. The evidence
   * integrity proven while opening storage then still holds, and the repeated
   * full check after recovery is skipped. Asked only when no journal was
   * pending and nothing was recovered.
   */
  lifecyclePreparationWroteNoLearningData?: () => boolean;
}>;

export { ApplicationBootstrapStage } from "../operationalDiagnostics";

/** Application command boundary for an unavailable active session. */
export async function abandonUnavailableActiveTrainingSession(sessionId: string): Promise<void> {
  await abandonUnavailableActiveSession(sessionId);
}

/**
 * The bootstrap sequence is deliberately linear.  Do not make recovery or
 * repository validation parallel with navigation or content resolution.
 */
export async function bootstrapApplication(
  prepareContentPackages: () => Promise<unknown>,
  resolveActiveSession: (sessionId: string) => Promise<void | ActiveSessionResumeOutcome>,
  prepareLifecycle?: (observeRecoveryStep?: BootstrapRecoveryStepObserver) => Promise<void>,
  dependencies: ApplicationBootstrapDependencies = {},
): Promise<ApplicationBootstrapState> {
  return bootstrapApplicationCore(prepareContentPackages, resolveActiveSession, prepareLifecycle, dependencies, "normal");
}

/** Private to the isolated native ACM fixture; shares integrity/recovery but never cleans shared export cache. */
export async function bootstrapACMNativeFixtureApplication(
  runUUID: string,
  prepareContentPackages: () => Promise<unknown>,
  resolveActiveSession: (sessionId: string) => Promise<void | ActiveSessionResumeOutcome>,
  prepareLifecycle: (observeRecoveryStep?: BootstrapRecoveryStepObserver) => Promise<void>,
  dependencies: ApplicationBootstrapDependencies = {},
): Promise<ApplicationBootstrapState> {
  if (typeof __DEV__ === "undefined" || !__DEV__ || process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE !== "smoke"
    || process.env.EXPO_PUBLIC_PATTERNLY_ACM_NATIVE_FIXTURE !== "1"
    || process.env.EXPO_PUBLIC_PATTERNLY_ACM_NATIVE_FIXTURE_RUN_UUID !== runUUID
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(runUUID)) {
    throw new Error("acm_fixture_bootstrap_runtime_invalid");
  }
  return bootstrapApplicationCore(prepareContentPackages, resolveActiveSession, prepareLifecycle, dependencies, "acm_native_fixture");
}

async function bootstrapApplicationCore(
  prepareContentPackages: () => Promise<unknown>,
  resolveActiveSession: (sessionId: string) => Promise<void | ActiveSessionResumeOutcome>,
  prepareLifecycle: ((observeRecoveryStep?: BootstrapRecoveryStepObserver) => Promise<void>) | undefined,
  dependencies: ApplicationBootstrapDependencies,
  cleanupPolicy: "normal" | "acm_native_fixture",
): Promise<ApplicationBootstrapState> {
  let stage = ApplicationBootstrapStage.OpeningStorage;
  let currentRepositoryStep: CanonicalRepositoryBootstrapStep | undefined;
  let resumingSession: TrainingSession | null = null;
  const reportRecoveryStep: BootstrapRecoveryStepObserver = (step) => {
    try { dependencies.recoveryStepObserver?.(step); } catch { /* Diagnostics are best-effort. */ }
  };
  try {
    const repositoryDependencies = dependencies.repositories;
    const instrumentedRepositoryDependencies: CanonicalRepositoryBootstrapDependencies = {
      ...repositoryDependencies,
      onStep: (step) => {
        markStartup(`repository:${step}`);
        currentRepositoryStep = step;
        try { repositoryDependencies?.onStep?.(step); } catch { /* diagnostic observers are best-effort */ }
      },
    };
    await inspectCanonicalRepositories(instrumentedRepositoryDependencies);
    markStartup("bootstrap:metadata_read");
    const pendingJournal = await getActiveMutationJournal(productionLearningDataAdmissionContext);
    markStartup("bootstrap:journal_read");
    if (pendingJournal?.operation === "reset_learning_state") {
      const reset = pendingJournal.writes[0];
      if (reset?.kind !== "clear_learning_state") throw new Error("A reset journal has no exact physical target plan.");
      assertLearningStateResetReplayState(reset.targetPlan);
    } else if (pendingJournal) assertTrainingEvidenceJournalPreflight(pendingJournal, productionTrackAdmissionContext);
    let openingIntegrity: "verified" | "recovered" | null = null;
    if (!pendingJournal) {
      openingIntegrity = await assertTrainingEvidenceIntegrityOrRecover();
      markStartup("bootstrap:evidence_integrity");
      assertContentIdentityRecordIntegrity();
      markStartup("bootstrap:content_identity_integrity");
    }
    // On a fresh profile, create metadata/identity only after proving the
    // physical evidence namespace is genuinely empty and consistent.
    if (!pendingJournal) await finishCanonicalRepositories(instrumentedRepositoryDependencies);
    // Profile storage is selected while opening repositories. Clean only after
    // read-only integrity preflight so a launch never hides retained evidence.
    if (cleanupPolicy === "normal") {
      try { cleanupOrphanedAccountDataExports(); } catch { /* cache cleanup is retried on the next launch */ }
      try { cleanupOrphanedGuestLocalDataExports(); } catch { /* cache cleanup is retried on the next launch */ }
    }
    currentRepositoryStep = undefined;
    stage = ApplicationBootstrapStage.RecoveringLearningState;
    if (prepareLifecycle) {
      await prepareLifecycle(reportRecoveryStep);
      const lifecycle = getTrainingLifecycleUseCases();
      reportRecoveryStep("pending_journal_recovery");
      await lifecycle.recoverPendingJournal();
      reportRecoveryStep(null);
      reportRecoveryStep("active_session_read");
    const activeAfterRecovery = await getActiveTrainingSession(productionTrackAdmissionContext);
      reportRecoveryStep(null);
      if (activeAfterRecovery) {
        reportRecoveryStep("operation_projection_reconstruction");
        await lifecycle.reconstructOperationProjection(activeAfterRecovery);
        reportRecoveryStep(null);
      }
    } else {
      // Test-only/headless bootstrap has no lifecycle composition to install.
      await recoverPendingMutation();
    }
    const integrityStillProven = openingIntegrity === "verified" && prepareLifecycle !== undefined
      && readPreparationWroteNoLearningData(dependencies) && (await getActiveMutationJournal(productionLearningDataAdmissionContext)) === null;
    markStartup(integrityStillProven ? "evidence_integrity:skipped" : "evidence_integrity:repeated");
    if (!integrityStillProven) {
      assertTrainingEvidenceIntegrity(productionTrackAdmissionContext);
      assertContentIdentityRecordIntegrity();
    }
    if (pendingJournal) await finishCanonicalRepositories(instrumentedRepositoryDependencies);
    const unavailableActive = (await getUnavailableActiveRecords()).value;
    if (unavailableActive.length > 0) {
      return {
        kind: "content_identity_unavailable",
        sessionIds: Object.freeze(unavailableActive.map((record) => record.sessionId)),
      };
    }
    stage = ApplicationBootstrapStage.VerifyingContent;
    await prepareContentPackages();
    // A Cloud Exam may pass its absolute deadline while the process is not
    // running. Resolve that terminal state before deciding whether there is a
    // resumable active session.
    stage = ApplicationBootstrapStage.ValidatingActiveSession;
    if (prepareLifecycle) await getTrainingLifecycleUseCases().finalizeExpiredSimulationIfDue();
    const activeSession = await getActiveTrainingSession(productionTrackAdmissionContext);
    resumingSession = activeSession;
    const sessions = (await getTrainingSessions(productionTrackAdmissionContext)).value;
    const activeRecords = sessions.filter((session) => session.status === "active");
    if (!activeSession && activeRecords.length > 0) {
      throw new BootstrapInvariantError("active_session_records_without_reference", "An active training session exists without an active-session reference.");
    }
    if (activeSession && (activeRecords.length !== 1 || activeRecords[0]?.id !== activeSession.id)) {
      throw new BootstrapInvariantError("active_session_reference_inconsistent", "The active-session reference is inconsistent with canonical session records.");
    }
    if (!activeSession) return { kind: "ready", activeSessionId: null };
    const draft = await getActiveTrainingSessionDraft(productionTrackAdmissionContext);
    if (canPersistTrainingSessionDraft(activeSession) && !draft) {
      throw new BootstrapInvariantError("active_session_draft_missing", "The active session requires a missing canonical draft.");
    }
    if (draft && (draft.sessionId !== activeSession.id || draft.trackId !== activeSession.trackId)) {
      throw new BootstrapInvariantError("active_session_draft_mismatch", "The canonical draft does not match the active session.");
    }
    stage = ApplicationBootstrapStage.ResumingSession;
    const resumeOutcome = await resolveActiveSession(activeSession.id);
    if (resumeOutcome?.kind === "premium_resume_unavailable") {
      const [latestActiveSession, latestSessions, latestDraft] = await Promise.all([
        getActiveTrainingSession(productionTrackAdmissionContext),
        getTrainingSessions(productionTrackAdmissionContext),
        getActiveTrainingSessionDraft(productionTrackAdmissionContext),
      ]);
      const latestActiveRecords = latestSessions.value.filter((session) => session.status === "active");
      if (!sameJsonSnapshot(activeSession, latestActiveSession)
        || latestActiveRecords.length !== 1 || latestActiveRecords[0]?.id !== activeSession.id
        || !sameJsonSnapshot(draft, latestDraft)) {
        throw new BootstrapInvariantError("active_session_changed_during_resume", "The active session changed while its Premium access was being checked.");
      }
      return { kind: "home_ready_resume_unavailable", activeSessionId: activeSession.id, reason: resumeOutcome.reason };
    }
    return { kind: "ready", activeSessionId: activeSession.id };
  } catch (error) {
    if (stage === ApplicationBootstrapStage.ResumingSession && resumingSession && error instanceof TrainingApplicationFailure
      && error.code === "resume_unavailable" && error.cause instanceof ExactContentArtifactUnavailableError
      && sameExactIdentity(error.cause.identity, resumingSession)) {
      observeBootstrapFailure(dependencies.diagnosticObserver, stage, error, currentRepositoryStep);
      return {
        kind: "content_identity_unavailable",
        sessionIds: Object.freeze([resumingSession.id]),
        exactMissingIdentity: Object.freeze({
          trackId: resumingSession.trackId,
          contentVersion: resumingSession.contentVersion,
          artifactSha256: resumingSession.artifactSha256,
        }),
      };
    }
    const storageFailureCode = encryptedStorageFailureCode(error);
    const result: ApplicationBootstrapState = error instanceof StorageMetadataError
      ? { kind: "blocking", reason: error.code }
      : {
      kind: "blocking",
      reason: describeOperationalFailure(error, "Application bootstrap failed.", { includeDiagnosticCode: true }),
      ...(storageFailureCode ? { storageFailureCode } : {}),
    };
    observeBootstrapFailure(
      dependencies.diagnosticObserver,
      stage,
      error,
      currentRepositoryStep,
    );
    return result;
  } finally {
    // A timed-out presentation keeps its step while this promise is pending. Once
    // bootstrap settles, even a non-throwing unavailable result ends that attempt.
    reportRecoveryStep(null);
  }
}

function readPreparationWroteNoLearningData(dependencies: ApplicationBootstrapDependencies): boolean {
  try { return dependencies.lifecyclePreparationWroteNoLearningData?.() === true; }
  catch { return false; }
}

function sameExactIdentity(identity: ExactArtifactIdentity, session: TrainingSession): boolean {
  return identity.trackId === session.trackId && identity.contentVersion === session.contentVersion && identity.artifactSha256 === session.artifactSha256;
}

function sameJsonSnapshot(left: unknown, right: unknown): boolean {
  try { return JSON.stringify(left) === JSON.stringify(right); }
  catch { return false; }
}
