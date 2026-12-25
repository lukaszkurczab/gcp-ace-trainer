import { CODING_INTERVIEW_TRACK_ID, getTrackRegistration, type ResolvedContentRef, type TrackId, type TrainingSession } from "../../domain";
import {
  ALGORITHM_MODE_IDS,
  ALGORITHM_ROADMAP,
  getAlgorithmMode,
  isAlgorithmModeId,
  type AlgorithmModeId,
} from "../../tracks/coding-interview";
import type { AlgorithmSelectionScope } from "../../application/coding-interview/codingInterviewPreparationRequest";
import { CERTIFICATION_PRACTICE_MODE_IDS, isCertificationPracticeModeId, type CertificationDomain, type CertificationPracticeModeId } from "../../tracks/certification";
import { sessionTopicNodeId } from "../../application/canonical/canonicalFamilyMechanics";
import type { TrainingCatalog } from "../../application/trainingLifecycle/contracts";
import { contentPackageRuntimeOwner } from "../../application/contentPackageRuntimeOwner";
import { resolveRequiredUnitFocusMode, type ProductModeConfig } from "../../content/canonical";
import { isDesignInterviewModeId } from "../../tracks/design-interview";
import type { PremiumNodeOffer } from "../../content/application/premiumNodeOffers";
import { ROUTES } from "../../constants/routes";
import type { CanonicalPracticeModeId } from "../../application/practice/practiceModeContract";

export type PracticeSessionSource =
  | "home"
  | "practiceHub"
  | "practiceSetup"
  | "modeShortcut";

export type CertificationPracticeSessionMode = CertificationPracticeModeId;

export type PracticeSessionLength = number;

export type PracticeFeedbackMode = "afterEachAnswer" | "atSessionEnd";

export type PracticeReviewSource = "due_queue" | "manual_request" | "session_misses";

export function buildCodingInterviewSimulationResumeRoute(session: TrainingSession): Readonly<{
  name: typeof ROUTES.ALGORITHMS_INTERVIEW_SIMULATION;
  params: Readonly<{ profileId: string }>;
}> {
  const profileId = session.configurationSnapshot.simulationProfileId;
  if (session.status !== "active" || session.modeId !== "coding-interview-simulation"
    || session.configurationSnapshot.kind !== "algorithmsInterviewSimulation"
    || typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("Coding Interview Simulation resume requires its durable active simulation profile.");
  }
  return { name: ROUTES.ALGORITHMS_INTERVIEW_SIMULATION, params: { profileId } };
}

export type PracticeSessionRouteParams = {
  preset?: "single_case";
  caseId?: string;
  algorithmScope?: AlgorithmSelectionScope;
  competencyId?: string;
  feedbackMode: PracticeFeedbackMode;
  mode: CanonicalPracticeModeId;
  mentalUnitId?: string;
  nodeId?: string;
  reviewBehaviorEnabled: boolean;
  reviewItemRefs?: readonly ResolvedContentRef[];
  reviewSource?: PracticeReviewSource;
  sessionLength: PracticeSessionLength;
  source: PracticeSessionSource;
  topicId: string;
  trackId: TrackId;
  expectedContentVersion?: string;
  expectedArtifactSha256?: string;
  expectedSessionId?: string;
};

export type PracticeSessionConfigInput = Partial<Omit<PracticeSessionRouteParams, "expectedSessionId">> & {
  topicId: string;
  trackId: TrackId;
};

export const DEFAULT_PRACTICE_SESSION_LENGTH: PracticeSessionLength = 20;
export const DEFAULT_FEEDBACK_MODE: PracticeFeedbackMode = "afterEachAnswer";

export function resolvePracticeSessionLength(
  selectedLength: number | null | undefined,
  mode: Readonly<{ requestedLengths: readonly number[]; defaultRequestedLength: number }>,
): number {
  return typeof selectedLength === "number" && mode.requestedLengths.includes(selectedLength)
    ? selectedLength
    : mode.defaultRequestedLength;
}


const cloudDomainTopicIds: readonly CertificationDomain[] = [
  "setup_environment",
  "planning_implementation",
  "operations",
  "access_security",
];
const certificationPracticeModes: readonly CertificationPracticeSessionMode[] = CERTIFICATION_PRACTICE_MODE_IDS;

/** Names the topic for the engine only when it differs from the Free topic the mode is bound to. */
function otherTopicNode(track: TrainingCatalog, mode: ProductModeConfig, topicId: string): Readonly<{ nodeId?: string }> {
  return mode.selection.kind === "node" && topicId !== mode.selection.nodeId && track.getQuestionsForNode(topicId).length > 0 ? { nodeId: topicId } : {};
}

export function buildPracticeSessionConfig(
  input: PracticeSessionConfigInput,
): PracticeSessionRouteParams {
  if ((input.mentalUnitId !== undefined && input.mode !== "certification-focus-practice") ||
    ((input.expectedContentVersion !== undefined || input.expectedArtifactSha256 !== undefined) && (input.mode !== "certification-focus-practice" || input.mentalUnitId === undefined))) {
    throw new Error("A scoped mental unit is available only for pinned Certification Focus Practice.");
  }
  if (input.trackId === CODING_INTERVIEW_TRACK_ID) {
    const packageProfile = contentPackageRuntimeOwner.getPreparedDiscovery(input.trackId).track;
    const primaryMode = packageProfile.modes[0];
    if (!primaryMode) throw new Error("Canonical track has no exposed mode.");
    const mode = input.mode ?? primaryMode.modeId as AlgorithmModeId;
    if (!isAlgorithmModeId(mode)) {
      throw new Error(`Unknown Algorithms mode id: ${mode}`);
    }

    const profile = getAlgorithmMode(mode).profile;
    const packageMode = packageProfile.getMode(mode);
    const sessionLength = input.sessionLength ?? packageMode.defaultRequestedLength as PracticeSessionLength;
    if (!packageMode.requestedLengths.includes(sessionLength)) {
      throw new Error(`Algorithms mode ${mode} does not support session length ${sessionLength}.`);
    }
    if (mode === ALGORITHM_MODE_IDS.customPractice && input.feedbackMode === undefined) {
      throw new Error("Algorithms Custom Practice requires an explicit feedback mode.");
    }
    const feedbackMode = input.feedbackMode ?? profile.feedbackMode;
    if (!profile.supportedFeedbackModes.includes(feedbackMode)) {
      throw new Error(`Algorithms mode ${mode} does not support feedback mode ${feedbackMode}.`);
    }
    if (input.reviewBehaviorEnabled !== undefined && input.reviewBehaviorEnabled !== profile.reinsertEnabled) {
      throw new Error(`Algorithms mode ${mode} owns reinsert setting ${profile.reinsertEnabled}.`);
    }
    if ((input.reviewSource || input.reviewItemRefs) && mode !== ALGORITHM_MODE_IDS.weakAreaReview) {
      throw new Error(`Algorithms review source requires mode ${ALGORITHM_MODE_IDS.weakAreaReview}.`);
    }
    if (mode === ALGORITHM_MODE_IDS.weakAreaReview && !input.reviewSource) {
      throw new Error("Algorithms Weak Area Review requires due_queue, manual_request, or session_misses source.");
    }
    if (input.reviewItemRefs && input.reviewSource !== "session_misses") {
      throw new Error("Algorithms review item refs require session_misses source.");
    }
    const topicId = ALGORITHM_ROADMAP.nodes.find((node) => node.id === input.topicId)?.id;
    if (!topicId) throw new Error(`Unknown Algorithms topic: ${input.topicId}`);

    return {
      feedbackMode,
      algorithmScope: input.algorithmScope,
      mode,
      reviewBehaviorEnabled: profile.reinsertEnabled,
      reviewItemRefs: input.reviewItemRefs,
      reviewSource: input.reviewSource,
      sessionLength,
      source: input.source ?? "practiceHub",
      topicId,
      ...otherTopicNode(packageProfile, packageMode, topicId),
      trackId: input.trackId,
    };
  }

  const packageProfile = contentPackageRuntimeOwner.getPreparedDiscovery(input.trackId).track;
  const primaryMode = packageProfile.modes[0];
  if (!primaryMode) throw new Error("Canonical track has no exposed mode.");
  const mode = input.mode ?? primaryMode.modeId as CertificationPracticeSessionMode;
  if (isDesignInterviewModeId(mode)) {
    const packageMode = packageProfile.getMode(mode);
    const sessionLength = input.sessionLength ?? packageMode.defaultRequestedLength;
    if (!packageMode.requestedLengths.includes(sessionLength)) throw new Error(`Design Interview mode ${mode} length is unavailable in this package.`);
    const nodeId = packageMode.selection.kind === "node" ? packageMode.selection.nodeId : "";
    return { feedbackMode: "afterEachAnswer", mode, reviewBehaviorEnabled: false, sessionLength, source: input.source ?? "practiceHub", topicId: mode === "design-interview-weak-area-review" ? "" : input.topicId || nodeId, ...otherTopicNode(packageProfile, packageMode, input.topicId), trackId: input.trackId };
  }
  if (!certificationPracticeModes.some((candidate) => candidate === mode)) {
    throw new Error(`Unknown Certification practice mode id: ${mode}`);
  }

  const packageMode = packageProfile.getMode(mode);
  if (mode === "certification-diagnostic-baseline") {
    if (input.sessionLength !== undefined || input.feedbackMode !== undefined || input.reviewBehaviorEnabled !== undefined || input.reviewItemRefs !== undefined || input.reviewSource !== undefined || input.algorithmScope !== undefined || input.mentalUnitId !== undefined || input.expectedContentVersion !== undefined || input.expectedArtifactSha256 !== undefined) throw new Error("Certification Diagnostic Baseline does not render or accept optional setup controls.");
    return { feedbackMode: "afterEachAnswer", mode, reviewBehaviorEnabled: false, sessionLength: 40, source: input.source ?? "practiceHub", topicId: input.topicId, trackId: input.trackId };
  }
  if (mode === "certification-focus-practice") {
    if (!isCloudTopicId(input.topicId) && !packageProfile.questions.some((question) => question.nodeId === input.topicId)) throw new Error("Certification Focus Practice requires an explicitly selected installed topic.");
    if (input.reviewBehaviorEnabled !== undefined || input.reviewItemRefs !== undefined || input.reviewSource !== undefined || input.algorithmScope !== undefined || input.competencyId !== undefined) throw new Error("Certification Focus Practice does not render or accept undeclared setup controls.");
    if (input.mentalUnitId !== undefined) {
      const focusMode = packageProfile.getMode(mode);
      if (focusMode.selection.kind !== "node" || !input.mentalUnitId.trim()) throw new Error("Certification Focus Practice target mental unit is unavailable for this topic.");
      const isV3 = packageProfile.completionRule?.ruleVersion === 3;
      const scopedMode = isV3
        ? resolveRequiredUnitFocusMode(focusMode, packageProfile.completionRule, input.topicId, input.mentalUnitId)
        : focusMode;
      const targetPool = (isV3 ? packageProfile.questions : packageProfile.getPool(mode))
        .filter((question) => question.nodeId === input.topicId && question.mentalUnitId === input.mentalUnitId);
      if (!targetPool.length || (isV3 && targetPool.length < scopedMode.minimumActualLength) || (!isV3 && !targetPool.length)) throw new Error("Certification Focus Practice target mental unit is unavailable for this topic.");
      if ((input.expectedContentVersion === undefined) !== (input.expectedArtifactSha256 === undefined)) throw new Error("Certification Focus Practice target requires a complete content pin.");
      if (input.expectedContentVersion !== undefined && (input.expectedContentVersion !== packageProfile.contentVersion || input.expectedArtifactSha256 !== packageProfile.artifactSha256)) throw new Error("Certification Focus Practice target uses a different content package.");
    } else if (input.expectedContentVersion !== undefined || input.expectedArtifactSha256 !== undefined) throw new Error("Certification Focus Practice content pins require a mental unit target.");
    const feedbackMode = resolveCertificationFeedbackMode(packageMode, input.feedbackMode);
    const sessionLength = input.sessionLength ?? packageMode.defaultRequestedLength as PracticeSessionLength;
    if (!sessionLength || !packageMode.requestedLengths.includes(sessionLength)) throw new Error("Certification Focus Practice length is unavailable in this package.");
    return { feedbackMode, mode, ...(input.mentalUnitId === undefined ? otherTopicNode(packageProfile, packageMode, input.topicId) : { mentalUnitId: input.mentalUnitId }), reviewBehaviorEnabled: false, sessionLength, source: input.source ?? "practiceHub", topicId: input.topicId, trackId: input.trackId, ...(input.expectedContentVersion === undefined ? {} : { expectedContentVersion: input.expectedContentVersion }), ...(input.expectedArtifactSha256 === undefined ? {} : { expectedArtifactSha256: input.expectedArtifactSha256 }) };
  }
  if (mode === "certification-scenario-practice") {
    if (!input.competencyId?.trim()) throw new Error("Certification Scenario Practice requires an explicitly selected competency.");
    if (input.feedbackMode !== undefined || input.reviewBehaviorEnabled !== undefined || input.reviewItemRefs !== undefined || input.reviewSource !== undefined || input.algorithmScope !== undefined) throw new Error("Certification Scenario Practice does not render or accept undeclared setup controls.");
    const sessionLength = input.sessionLength ?? packageMode.defaultRequestedLength as PracticeSessionLength;
    if (!sessionLength || !packageMode.requestedLengths.includes(sessionLength)) throw new Error("Certification Scenario Practice length is unavailable in this package.");
    return { competencyId: input.competencyId, feedbackMode: "afterEachAnswer", mode, reviewBehaviorEnabled: false, sessionLength, source: input.source ?? "practiceHub", topicId: input.topicId, trackId: input.trackId };
  }
  if (mode === "certification-weak-area-review") {
    if (input.feedbackMode !== undefined || input.reviewBehaviorEnabled !== undefined || input.reviewItemRefs !== undefined || (input.reviewSource !== undefined && input.reviewSource !== "due_queue" && input.reviewSource !== "manual_request") || input.algorithmScope !== undefined || input.competencyId !== undefined || input.topicId) throw new Error("Certification Weak Area Review does not render or accept undeclared setup controls.");
    const sessionLength = input.sessionLength ?? packageMode.defaultRequestedLength as PracticeSessionLength;
    if (!sessionLength || !packageMode.requestedLengths.includes(sessionLength)) throw new Error("Certification Weak Area Review length is unavailable in this package.");
    return { feedbackMode: "afterEachAnswer", mode, reviewBehaviorEnabled: false, reviewSource: input.reviewSource, sessionLength, source: input.source ?? "practiceHub", topicId: "", trackId: input.trackId };
  }
  if (mode === "certification-mixed-practice") {
    if (input.feedbackMode !== undefined || input.reviewBehaviorEnabled !== undefined || input.reviewItemRefs !== undefined || input.reviewSource !== undefined || input.algorithmScope !== undefined || input.competencyId !== undefined || input.topicId) throw new Error("Certification Mixed Practice does not render or accept undeclared setup controls.");
    const sessionLength = input.sessionLength ?? packageMode.defaultRequestedLength as PracticeSessionLength;
    if (!sessionLength || !packageMode.requestedLengths.includes(sessionLength)) throw new Error("Certification Mixed Practice length is unavailable in this package.");
    return { feedbackMode: "afterEachAnswer", mode, reviewBehaviorEnabled: false, sessionLength, source: input.source ?? "practiceHub", topicId: "", trackId: input.trackId };
  }
  if (mode === "certification-quick-review") {
    if (input.sessionLength !== undefined || input.feedbackMode !== undefined || input.reviewBehaviorEnabled !== undefined || input.reviewItemRefs !== undefined || (input.reviewSource !== undefined && input.reviewSource !== "due_queue" && input.reviewSource !== "manual_request") || input.algorithmScope !== undefined || input.competencyId !== undefined || input.topicId) throw new Error("Certification Quick Review does not render or accept optional setup controls.");
    return { feedbackMode: "afterEachAnswer", mode, reviewBehaviorEnabled: false, reviewSource: input.reviewSource, sessionLength: packageMode.defaultRequestedLength, source: input.source ?? "practiceHub", topicId: "", trackId: input.trackId };
  }
  throw new Error(`Certification mode ${mode} has no canonical setup configuration.`);
}

export function buildPremiumNodePracticeSessionConfig(
  offer: PremiumNodeOffer,
  input: Readonly<{ feedbackMode?: PracticeFeedbackMode; sessionLength?: PracticeSessionLength }> = {},
): PracticeSessionRouteParams {
  if (offer.familyId !== "certification" || offer.mode.modeId !== "certification-focus-practice" || offer.mode.selection.kind !== "node" || offer.mode.selection.nodeId !== offer.nodeId || !offer.mode.requestedLengths.includes(offer.mode.defaultRequestedLength)) {
    throw new Error("Premium node offer does not own a supported app-defined practice mode.");
  }
  const sessionLength = input.sessionLength ?? offer.mode.defaultRequestedLength as PracticeSessionLength;
  if (!offer.mode.requestedLengths.includes(sessionLength)) throw new Error("Premium node offer does not support the selected session length.");
  const feedbackMode = resolveCertificationFeedbackMode(offer.mode, input.feedbackMode);
  return Object.freeze({
    feedbackMode,
    mode: "certification-focus-practice",
    nodeId: offer.nodeId,
    reviewBehaviorEnabled: false,
    sessionLength,
    source: "practiceSetup",
    topicId: offer.nodeId,
    trackId: offer.trackId,
  });
}

/** Reconstructs only an exact active ordinary Certification route from its durable immutable snapshot. */
export function buildCertificationPracticeResumeRoute(session: TrainingSession): PracticeSessionRouteParams {
  if (session.status !== "active") throw new Error("Only an active Certification Practice session can be resumed.");
  if (!isCertificationPracticeModeId(session.modeId)) throw new Error("Certification Practice resume requires an ordinary Certification session.");
  if (!session.id.trim()) throw new Error("Certification Practice resume requires an exact session identity.");
  if (getTrackRegistration(session.trackId).familyId !== "certification") throw new Error("Certification Practice resume requires a Certification package.");
  const packageProfile = contentPackageRuntimeOwner.getPreparedDiscovery(session.trackId).track;
  const packageMode = packageProfile.getMode(session.modeId);
  if (session.caseState && session.configurationSnapshot.preset === "single_case") {
    return exactCertificationResumeRoute({ preset: "single_case", caseId: session.caseState.caseId, mode: "certification-focus-practice", feedbackMode: "afterEachAnswer", reviewBehaviorEnabled: false, sessionLength: session.actualLength, source: "home", topicId: packageProfile.getQuestion(session.itemOrder[0]!.item.questionId)?.nodeId ?? "", trackId: session.trackId }, session.id);
  }
  const feedbackMode = assertOrdinaryCertificationConfiguration(session, packageMode);

  if (session.configurationSnapshot.kind !== "practice") {
    throw new Error("Certification Practice resume requires its canonical immutable practice configuration.");
  }

  if (session.modeId === "certification-diagnostic-baseline") {
    if (packageMode.selection.kind !== "exact_ordered_questions" || session.requestedLength !== 40 || session.actualLength !== 40) {
      throw new Error("Certification Diagnostic Baseline resume requires its immutable 40-item configuration.");
    }
    return exactCertificationResumeRoute({ feedbackMode, mode: session.modeId, reviewBehaviorEnabled: false, sessionLength: 40, source: "home", topicId: "", trackId: session.trackId }, session.id);
  }

  const exact = (params: PracticeSessionRouteParams): PracticeSessionRouteParams => exactCertificationResumeRoute(params, session.id);

  if (session.modeId === "certification-focus-practice") {
    if (packageMode.selection.kind !== "node" || !packageMode.selection.nodeId.trim()) {
      throw new Error("Certification Focus Practice resume requires its immutable topic and length.");
    }
    const mentalUnitId = session.configurationSnapshot.mentalUnitId;
    const unitRule = packageProfile.completionRule?.ruleVersion === 3 ? packageProfile.completionRule : undefined;
    const claudeScoped = session.trackId === "claude-certified-architect-professional-certification" && mentalUnitId !== undefined && unitRule !== undefined;
    const focusNodeId = claudeScoped
      ? unitRule?.chapters.find(chapter => chapter.units.some(unit => unit.mentalUnitId === mentalUnitId))?.nodeId
      : mentalUnitId === undefined ? sessionTopicNodeId(packageProfile, packageMode, session) : packageMode.selection.nodeId;
    if (!focusNodeId) throw new Error("Certification Focus Practice resume requires its retained mental unit.");
    if (claudeScoped) {
      if (typeof mentalUnitId !== "string" || !mentalUnitId.trim()) throw new Error("Certification Focus Practice resume requires its exact mental unit.");
      resolveRequiredUnitFocusMode(packageMode, packageProfile.completionRule, focusNodeId, mentalUnitId);
      const isCurrentPin = (session.contentVersion === packageProfile.contentVersion && session.artifactSha256 === packageProfile.artifactSha256)
        || (session.contentVersion === packageProfile.trainingIdentity?.contentVersion && session.artifactSha256 === packageProfile.trainingIdentity.artifactSha256);
      // Historical membership belongs to the exact pinned runtime, never today's discovery pool.
      if (isCurrentPin && session.itemOrder.some(occurrence => !packageProfile.questions.some(question => question.questionId === occurrence.item.questionId && question.nodeId === focusNodeId && question.mentalUnitId === mentalUnitId))) {
        throw new Error("Certification Focus Practice resume requires its exact mental unit and prepared questions.");
      }
    } else if (mentalUnitId !== undefined && (typeof mentalUnitId !== "string" || !mentalUnitId.trim() || !packageProfile.getPool(session.modeId).some((question) => question.nodeId === focusNodeId && question.mentalUnitId === mentalUnitId) || session.itemOrder.some((occurrence) => !packageProfile.getPool(session.modeId).some((question) => question.questionId === occurrence.item.questionId && question.mentalUnitId === mentalUnitId)))) {
      throw new Error("Certification Focus Practice resume requires its exact mental unit and prepared questions.");
    }
    return exact({ feedbackMode, mode: session.modeId, ...(typeof mentalUnitId === "string" ? { mentalUnitId } : {}), reviewBehaviorEnabled: false, sessionLength: session.requestedLength, source: "home", topicId: focusNodeId, trackId: session.trackId, ...(typeof mentalUnitId === "string" ? { expectedContentVersion: session.contentVersion, expectedArtifactSha256: session.artifactSha256 } : {}) });
  }

  if (session.modeId === "certification-scenario-practice") {
    throw new Error("Certification Scenario Practice is not exposed by the canonical package runtime.");
  }

  if (session.modeId === "certification-weak-area-review") {
    if (packageMode.selection.kind !== "evidence_conditioned") {
      throw new Error("Certification Weak Area Review resume requires its immutable length.");
    }
    return exact({ feedbackMode, mode: session.modeId, reviewBehaviorEnabled: false, sessionLength: session.requestedLength, source: "home", topicId: "", trackId: session.trackId });
  }

  if (session.modeId === "certification-mixed-practice") {
    throw new Error("Certification Mixed Practice is not exposed by the canonical package runtime.");
  }

  if (packageMode.selection.kind !== "evidence_conditioned" || session.requestedLength !== packageMode.defaultRequestedLength) {
    throw new Error("Certification Quick Review resume requires its immutable package configuration.");
  }
  return exact({ feedbackMode, mode: session.modeId, reviewBehaviorEnabled: false, sessionLength: session.requestedLength, source: "home", topicId: "", trackId: session.trackId });
}

function exactCertificationResumeRoute(params: PracticeSessionRouteParams, sessionId: string): PracticeSessionRouteParams {
  return Object.freeze({ ...params, expectedSessionId: sessionId });
}

/** Reconstructs only an exact active Design Interview route from its durable immutable snapshot. */
export function buildDesignInterviewPracticeResumeRoute(session: TrainingSession): PracticeSessionRouteParams {
  if (session.status !== "active") throw new Error("Only an active Design Interview session can be resumed.");
  if (!isDesignInterviewModeId(session.modeId)) throw new Error("Design Interview resume requires an ordinary Design Interview session.");
  if (!session.id.trim()) throw new Error("Design Interview resume requires an exact session identity.");
  const packageProfile = contentPackageRuntimeOwner.getPreparedDiscovery(session.trackId).track;
  if (getTrackRegistration(session.trackId).familyId !== "design_interview") throw new Error("Design Interview resume requires a Design Interview package.");
  const packageMode = packageProfile.getMode(session.modeId);
  if (!packageMode.requestedLengths.includes(session.requestedLength) || !Number.isInteger(session.actualLength) || session.actualLength < 1 || session.actualLength > session.requestedLength) {
    throw new Error("Design Interview resume requires its immutable supported session length.");
  }
  if ("navigation" in session.configurationSnapshot || session.configurationSnapshot.submission !== "perItem" || session.configurationSnapshot.feedbackMode !== "afterEachAnswer" || session.configurationSnapshot.answerChanges !== "none" || session.configurationSnapshot.timer !== "elapsedForeground") {
    throw new Error("Design Interview resume requires its canonical immutable interaction configuration.");
  }
  return Object.freeze({
    ...buildPracticeSessionConfig({
      mode: session.modeId,
      sessionLength: session.requestedLength,
      source: "home",
      topicId: session.modeId === "design-interview-weak-area-review" ? "" : sessionTopicNodeId(packageProfile, packageMode, session) ?? "",
      trackId: session.trackId,
    }),
    expectedSessionId: session.id,
  });
}

export function buildDesignInterviewSimulationResumeRoute(session: TrainingSession): Readonly<{ name: typeof ROUTES.DESIGN_INTERVIEW_SIMULATION; params: Readonly<{ trackId: TrackId; profileId: string; expectedSessionId: string }> }> {
  if (session.status !== "active" || session.modeId !== "design-interview-simulation" || session.configurationSnapshot.kind !== "designInterviewSimulation" || getTrackRegistration(session.trackId).familyId !== "design_interview") throw new Error("Design Interview Simulation resume requires its exact active profile-bound session.");
  const profileId = session.configurationSnapshot.simulationProfileId;
  if (typeof profileId !== "string" || !profileId.trim() || session.configurationSnapshot.simulationProfileVersion !== "1") throw new Error("Design Interview Simulation resume requires its durable profile identity.");
  return { name: ROUTES.DESIGN_INTERVIEW_SIMULATION, params: { trackId: session.trackId, profileId, expectedSessionId: session.id } };
}

function assertOrdinaryCertificationConfiguration(
  session: TrainingSession,
  packageMode: ProductModeConfig,
): PracticeFeedbackMode {
  const configuration = session.configurationSnapshot;
  const feedbackMode = configuration.feedbackMode;
  const supportedFeedbackModes = packageMode.feedbackTiming.kind === "learner_selectable"
    ? ["afterEachAnswer", "atSessionEnd"] as const
    : ["afterEachAnswer"] as const;
  if ("navigation" in configuration || configuration.submission !== "perItem" || !supportedFeedbackModes.some((mode) => mode === feedbackMode) || configuration.answerChanges !== "none" || configuration.timer !== "elapsedForeground" || configuration.reinsertEnabled !== (packageMode.reinsertPolicy === "conditional_after_incorrect")) {
    throw new Error("Certification Practice resume requires its canonical immutable interaction configuration.");
  }
  if (!packageMode.requestedLengths.includes(session.requestedLength) || !Number.isInteger(session.requestedLength) || session.actualLength < 1 || session.actualLength > session.requestedLength) {
    throw new Error("Certification Practice resume requires a valid immutable session length.");
  }
  return feedbackMode as PracticeFeedbackMode;
}

function resolveCertificationFeedbackMode(
  packageMode: ProductModeConfig,
  requested: PracticeFeedbackMode | undefined,
): PracticeFeedbackMode {
  if (packageMode.feedbackTiming.kind === "fixed") {
    if (requested !== undefined) throw new Error("Certification Focus Practice does not render or accept undeclared setup controls.");
    return "afterEachAnswer";
  }
  const resolved = requested ?? "afterEachAnswer";
  const supported = packageMode.feedbackTiming.options.map((option) => option === "after_session_completion" ? "atSessionEnd" : "afterEachAnswer");
  if (!supported.includes(resolved)) throw new Error(`Certification Focus Practice does not support feedback mode ${resolved}.`);
  return resolved;
}

export function getGeneralPracticeReviewSource(
  mode: CanonicalPracticeModeId,
): PracticeReviewSource | undefined {
  return mode === ALGORITHM_MODE_IDS.weakAreaReview ? "due_queue" : undefined;
}

export function isCloudTopicId(topicId: string): topicId is CertificationDomain {
  return cloudDomainTopicIds.some((domain) => domain === topicId);
}

export function buildCertificationPracticeTarget(topicId?: string, exactNodeId?: string): Readonly<{ domain?: CertificationDomain; nodeId?: string }> {
  if (exactNodeId) return Object.freeze({ nodeId: exactNodeId });
  if (!topicId) return Object.freeze({});
  return Object.freeze({ domain: topicId });
}

export function getCertificationTopicIdForRoute(topicId: string): string {
  if (!topicId.trim()) throw new Error("Certification route requires a non-empty topic identity.");
  return topicId;
}
