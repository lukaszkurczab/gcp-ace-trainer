import type { IconName } from "../../components";
import {
  CODING_INTERVIEW_TRACK_ID,
  getTrackDisplay,
  getTrackRegistration,
  type TrackDisplay,
  type TrackId,
  type TrackRegistration,
  UnknownTrackFamilyError,
  UnsupportedTrackError,
} from "../../domain";
import type { TrainingAttempt } from "../../domain";
import {
  ALGORITHM_MODE_IDS,
  ALGORITHM_ROADMAP,
  getAlgorithmMode,
  type AlgorithmRoadmapNodeKind,
} from "../../tracks/coding-interview";
import type { CertificationModeId } from "../../tracks/certification";
import { getDesignModeTitle } from "../../tracks/design-interview";
import type { CanonicalPracticeModeId } from "../../application/practice/practiceModeContract";
import { contentPackageRuntimeOwner } from "../../application/contentPackageRuntimeOwner";
import { getProductSimulationModeConfig, ProductModeUnavailableError } from "../../content/canonical/productModeConfig";
import { getTrackRoadmapCatalog } from "./trackRoadmapCatalog";

function codingPackageContent() {
  const resolution = contentPackageRuntimeOwner.getPreparedDiscovery(CODING_INTERVIEW_TRACK_ID);
  return { items: resolution.track.questions };
}

function currentAttemptsForCanonicalTrack(
  attempts: readonly TrainingAttempt[],
  trackId: TrackId,
): readonly TrainingAttempt[] {
  const track = contentPackageRuntimeOwner.getPreparedDiscovery(trackId).track;
  return attempts.filter((attempt) =>
    attempt.trackId === trackId &&
    attempt.item.trackId === trackId &&
    attempt.item.contentVersion === track.contentVersion &&
    attempt.item.artifactSha256 === track.artifactSha256,
  );
}

function canonicalOutcomeFacts(attempts: readonly TrainingAttempt[]) {
  const current = currentAttemptsForCanonicalTrack(attempts, CODING_INTERVIEW_TRACK_ID);
  const ids = new Set(current.map((attempt) => attempt.item.questionId));
  return {
    correctCount: current.filter((attempt) => attempt.result.kind === "correct").length,
    incorrectCount: current.filter((attempt) => attempt.result.kind === "incorrect").length,
    partialCount: current.filter((attempt) => attempt.result.kind === "partial").length,
    itemsCompleted: ids.size,
    nodeProgress: [] as readonly { coreSkillAtomCount: number; itemCount: number; nodeId: string; sampledCoreSkillAtomCount: number; uniquePracticedItemCount: number }[],
  };
}

export type PracticeTopic = {
  detail: PracticeTopicDetail;
  id: string;
  title: PracticeTopicTitle;
};

export type PracticeTopicDetail =
  | TopicRoadmapDetail
  | Readonly<{ key: string; kind: "key" }>
  | Readonly<{
      key: string;
      kind: "track-context";
      trackTitle: string;
    }>;

export type PracticeTopicTitle =
  | Readonly<{ kind: "authored"; value: string }>
  | Readonly<{ key: string; kind: "translation-key" }>;

export type PracticeModeModel = {
  detail?: string;
  enabled: boolean;
  icon: IconName;
  mode: CanonicalPracticeModeId | CertificationModeId;
  title: string;
  tone: "danger" | "info" | "muted" | "primary" | "success" | "warning";
  unavailableReason?: string;
};

export type TopicRoadmapNodeModel = {
  detail: TopicRoadmapDetail;
  id: string;
  label: string;
  /** Real prerequisites from the roadmap data; they only recommend an order (D4). */
  prerequisiteNodeIds: readonly string[];
  progress: number;
  /** Roadmap block the topic belongs to; absent when the track has no blocks. */
  section?: AlgorithmRoadmapNodeKind;
  /** `premium` is the paywall and nothing else: dependencies never lock a topic (D4). */
  status: "completed" | "current" | "available" | "premium";
  title: string;
  tone: "info" | "muted" | "primary" | "success" | "warning";
};

export type TopicRoadmapDetail =
  | Readonly<{
      /** Absent when the topic name already says everything. */
      description?: string;
      kind: "authored";
    }>
  | Readonly<{
      description: string;
      itemCount: number;
      kind: "algorithm-progress";
      practicedItemCount: number;
      skillCount: number;
      skillsTriedCount: number;
    }>;

type PracticeFlowTrack =
  | Readonly<{ display: TrackDisplay; kind: "coding_interview" }>
  | Readonly<{ display: TrackDisplay; kind: "certification" }>
  | Readonly<{ display: TrackDisplay; kind: "design_interview" }>;

export function resolvePracticeFlowRegistration(
  registration: TrackRegistration,
): PracticeFlowTrack["kind"] {
  switch (registration.familyId) {
    case "coding_interview":
      switch (registration.id) {
        case CODING_INTERVIEW_TRACK_ID:
          return "coding_interview";
        default:
          throw new UnsupportedTrackError(
            registration.id,
            "Algorithms practice presentation",
          );
      }
    case "certification":
      try {
        contentPackageRuntimeOwner.getPreparedDiscovery(registration.id);
        return "certification";
      } catch {
        throw new UnsupportedTrackError(
          registration.id,
          "Certification practice presentation",
        );
      }
    case "design_interview":
      try {
        contentPackageRuntimeOwner.getPreparedDiscovery(registration.id);
        return "design_interview";
      } catch {
        throw new UnsupportedTrackError(
          registration.id,
          "Design Interview practice presentation",
        );
      }
    default:
      throw new UnknownTrackFamilyError(registration.familyId);
  }
}

function resolvePracticeFlowTrack(trackId: TrackId): PracticeFlowTrack {
  const registration = getTrackRegistration(trackId);
  const kind = resolvePracticeFlowRegistration(registration);

  return {
    display: getTrackDisplay(registration.id),
    kind,
  };
}

export function getCurrentPracticeTopic(
  activeTrack: TrackDisplay,
  trainingAttempts: readonly TrainingAttempt[] = [],
): PracticeTopic {
  const track = resolvePracticeFlowTrack(activeTrack.id);

  switch (track.kind) {
    case "coding_interview": {
      const freeNodeId = getCanonicalFreePracticeNodeId(activeTrack.id);
      const freeNode = ALGORITHM_ROADMAP.nodes.find((node) => node.id === freeNodeId);
      if (!freeNode) throw new Error("Coding Interview Free package node is absent from the roadmap.");

      return {
        detail: {
          key: "Practice solving algorithmic problems.",
          kind: "key",
        },
        id: freeNode.id,
        title: {
          kind: "authored",
          value: freeNode.label,
        },
      };
    }
    case "certification": {
      const freeNodeId = getCanonicalFreePracticeNodeId(activeTrack.id);
      const knownTopic = getTrackRoadmapCatalog(activeTrack.id).find((topic) => topic.id === freeNodeId);
      return {
        detail: {
          key: "Practice this topic in",
          kind: "track-context",
          trackTitle: track.display.shortTitle,
        },
        id: freeNodeId,
        title: { kind: "authored", value: knownTopic?.title ?? "Domain metadata unavailable" },
      };
    }
    case "design_interview": {
      const freeNodeId = getCanonicalFreePracticeNodeId(activeTrack.id);
      return {
        detail: {
          key: "Practice designing solutions in",
          kind: "track-context",
          trackTitle: track.display.shortTitle,
        },
        id: freeNodeId,
        title: { kind: "authored", value: getTrackRoadmapCatalog(activeTrack.id).find((topic) => topic.id === freeNodeId)?.title ?? "Domain metadata unavailable" },
      };
    }
  }
}

export function getCanonicalFreePracticeNodeId(trackId: TrackId): string {
  const mode = contentPackageRuntimeOwner
    .getPreparedDiscovery(trackId)
    .track.modes.find((candidate) => candidate.selection.kind === "node");
  if (mode?.selection.kind !== "node") {
    throw new Error(`Track ${trackId} Free package node is unavailable.`);
  }
  return mode.selection.nodeId;
}

export function resolvePracticeTopic(input: {
  activeTrackId: TrackId;
  routeTopicId?: string;
  trainingAttempts: readonly TrainingAttempt[];
}): PracticeTopic {
  if (input.routeTopicId) {
    const roadmapTopic = buildTopicRoadmapNodes(input).find(
      (candidate) => candidate.id === input.routeTopicId,
    );

    if (roadmapTopic) {
      return {
        detail: roadmapTopic.detail.kind === "authored" && !roadmapTopic.detail.description
          ? getCurrentPracticeTopic(getTrackDisplay(input.activeTrackId), input.trainingAttempts).detail
          : roadmapTopic.detail,
        id: roadmapTopic.id,
        title: {
          kind: "authored",
          value: roadmapTopic.title,
        },
      };
    }
  }

  return getCurrentPracticeTopic(
    getTrackDisplay(input.activeTrackId),
    input.trainingAttempts,
  );
}

export function buildPracticeModes(activeTrack: TrackDisplay, hasReviewEvidence = false): PracticeModeModel[] {
  const track = resolvePracticeFlowTrack(activeTrack.id);
  const profile = contentPackageRuntimeOwner.getPreparedDiscovery(activeTrack.id).track;
  const availability = (modeId: string) => {
    const mode = profile.getMode(modeId);
    return mode.availability === "immediate" || hasReviewEvidence;
  };

  switch (track.kind) {
    case "coding_interview":
      {
        let interviewSimulation: PracticeModeModel | null = null;
        try {
          const track = contentPackageRuntimeOwner.getPreparedDiscovery(activeTrack.id).track;
          getProductSimulationModeConfig(activeTrack.id, track.simulationProfiles);
          interviewSimulation = {
            enabled: true,
            icon: "clipboard",
            mode: ALGORITHM_MODE_IDS.interviewSimulation,
            title: "Coding Mock Interview",
            tone: "info",
          };
        } catch (error) {
          if (!(error instanceof ProductModeUnavailableError)) throw error;
        }
      return [
        { detail: "Learn how to solve problems in this topic.", enabled: availability(ALGORITHM_MODE_IDS.learnApproach), icon: "practice", mode: ALGORITHM_MODE_IDS.learnApproach, title: getAlgorithmMode(ALGORITHM_MODE_IDS.learnApproach).title, tone: "primary" },
        { enabled: availability(ALGORITHM_MODE_IDS.guidedPractice), icon: "practice", mode: ALGORITHM_MODE_IDS.guidedPractice, title: getAlgorithmMode(ALGORITHM_MODE_IDS.guidedPractice).title, tone: "success" },
        { enabled: availability(ALGORITHM_MODE_IDS.customPractice), icon: "clipboard", mode: ALGORITHM_MODE_IDS.customPractice, title: getAlgorithmMode(ALGORITHM_MODE_IDS.customPractice).title, tone: "info" },
        ...(interviewSimulation ? [interviewSimulation] : []),
        { enabled: availability(ALGORITHM_MODE_IDS.weakAreaReview), unavailableReason: hasReviewEvidence ? undefined : "There are no questions to review right now.", icon: "rotate-ccw", mode: ALGORITHM_MODE_IDS.weakAreaReview, title: "Weak Area Review", tone: "danger" },
      ];
      }
    case "certification":
      {
        const diagnosticMode = profile.modes.find((mode) => mode.modeId === "certification-diagnostic-baseline");
        let examSimulationMode: PracticeModeModel | null = null;
        if (profile.simulationProfiles) {
          try {
            getProductSimulationModeConfig(activeTrack.id, profile.simulationProfiles);
            examSimulationMode = {
              enabled: true,
              icon: "clipboard",
              mode: "certification-exam-simulation",
              title: "Certification Exam Simulation",
              tone: "info",
            };
          } catch (error) {
            if (!(error instanceof ProductModeUnavailableError)) throw error;
          }
        }
        return [
          { detail: "Practice questions from this topic.", enabled: availability("certification-focus-practice"), icon: "practice", mode: "certification-focus-practice", title: "Focus Practice", tone: "primary" },
          ...(diagnosticMode ? [{ enabled: availability(diagnosticMode.modeId), icon: "clipboard" as const, mode: diagnosticMode.modeId as CertificationModeId, title: "Knowledge Check", tone: "info" as const }] : []),
          ...(examSimulationMode ? [examSimulationMode] : []),
          { enabled: availability("certification-weak-area-review"), unavailableReason: hasReviewEvidence ? undefined : "There are no questions to review right now.", icon: "rotate-ccw", mode: "certification-weak-area-review", title: "Weak Area Review", tone: "danger" },
          { enabled: availability("certification-quick-review"), unavailableReason: hasReviewEvidence ? undefined : "There are no questions to review right now.", icon: "rotate-ccw", mode: "certification-quick-review", title: "Quick Review", tone: "danger" },
        ];
      }
    case "design_interview":
      {
      let simulationMode: PracticeModeModel | null = null;
      try {
        const simulation = getProductSimulationModeConfig(activeTrack.id, profile.simulationProfiles);
        simulationMode = { enabled: true, icon: "clipboard", mode: simulation.config.modeId, title: "Design Interview Simulation", tone: "info" };
      } catch (error) { if (!(error instanceof ProductModeUnavailableError)) throw error; }
      return [
        { detail: "Learn a step-by-step approach to designing a solution.", enabled: availability("design-interview-learn-framework"), icon: "practice", mode: "design-interview-learn-framework", title: getDesignModeTitle("design-interview-learn-framework"), tone: "primary" },
        { enabled: availability("design-interview-tradeoff-practice"), icon: "clipboard", mode: "design-interview-tradeoff-practice", title: getDesignModeTitle("design-interview-tradeoff-practice"), tone: "success" },
        ...(simulationMode ? [simulationMode] : []),
        { enabled: hasReviewEvidence && availability("design-interview-weak-area-review"), unavailableReason: hasReviewEvidence ? undefined : "There are no questions to review right now.", icon: "rotate-ccw", mode: "design-interview-weak-area-review", title: getDesignModeTitle("design-interview-weak-area-review"), tone: "danger" },
      ];
      }
  }
}

export function buildTopicRoadmapNodes(input: {
  activeTrackId: TrackId;
  trainingAttempts: readonly TrainingAttempt[];
}): TopicRoadmapNodeModel[] {
  const track = resolvePracticeFlowTrack(input.activeTrackId);

  switch (track.kind) {
    case "certification": {
      const track = contentPackageRuntimeOwner.getPreparedDiscovery(input.activeTrackId).track;
      const mode = track.modes.find((candidate) => candidate.modeId === "certification-focus-practice");
      const freeNodeId = mode?.selection.kind === "node" ? mode.selection.nodeId : "";
      const attempts = currentAttemptsForCanonicalTrack(input.trainingAttempts, input.activeTrackId);
      return getTrackRoadmapCatalog(input.activeTrackId).map((node) => {
        const isFreeNode = node.id === freeNodeId;
        const practiced = attempts.filter((attempt) => track.getQuestion(attempt.item.questionId)?.nodeId === node.id).length;
        const status = isFreeNode ? "current" : "premium" as const;
        return {
          detail: { description: node.description, kind: "authored" as const },
          id: node.id,
          label: isFreeNode ? (practiced > 0 ? "Practiced" : "Current") : "Premium",
          prerequisiteNodeIds: [],
          progress: Math.min(1, practiced / 50),
          status,
          title: node.title,
          tone: getTopicTone(status),
        };
      });
    }
    case "design_interview": {
      const track = contentPackageRuntimeOwner.getPreparedDiscovery(input.activeTrackId).track;
      const mode = track.modes[0];
      const freeNodeId = mode?.selection.kind === "node" ? mode.selection.nodeId : "";
      const attempts = currentAttemptsForCanonicalTrack(input.trainingAttempts, input.activeTrackId);
      return getTrackRoadmapCatalog(input.activeTrackId).map((node) => {
        const isFreeNode = node.id === freeNodeId;
        const practiced = attempts.filter((attempt) => track.getQuestion(attempt.item.questionId)?.nodeId === node.id).length;
        const status = isFreeNode ? "current" : "premium" as const;
        return {
          detail: { description: node.description, kind: "authored" as const },
          id: node.id,
          label: isFreeNode ? (practiced > 0 ? "Practiced" : "Current") : "Premium",
          prerequisiteNodeIds: [],
          progress: Math.min(1, practiced / 50),
          status,
          title: node.title,
          tone: getTopicTone(status),
        };
      });
    }
    case "coding_interview": {
      const content = codingPackageContent();
      const progress = canonicalOutcomeFacts(input.trainingAttempts);

      const mode = contentPackageRuntimeOwner.getPreparedDiscovery(input.activeTrackId).track.modes[0];
      const freeNodeId = mode?.selection.kind === "node" ? mode.selection.nodeId : "";
      return getTrackRoadmapCatalog(input.activeTrackId).map((node) => {
        const itemCount = content.items.filter((question) => question.nodeId === node.id).length;
        const nodeProgress = progress.nodeProgress.find((item) => item.nodeId === node.id);
        const isFreeNode = node.id === freeNodeId;
        const status = isFreeNode ? "current" : "premium" as const;
        const roadmapNode = ALGORITHM_ROADMAP.nodes.find((candidate) => candidate.id === node.id);
        return {
          detail: {
            description: node.description ?? "",
            itemCount,
            kind: "algorithm-progress" as const,
            practicedItemCount: nodeProgress?.uniquePracticedItemCount ?? 0,
            skillCount: nodeProgress?.coreSkillAtomCount ?? roadmapNode?.skillAtomIds?.length ?? 0,
            skillsTriedCount: nodeProgress?.sampledCoreSkillAtomCount ?? 0,
          },
          id: node.id,
          label: isFreeNode ? "Recommended" : "Premium",
          prerequisiteNodeIds: roadmapNode?.prerequisiteNodeIds ?? [],
          progress: nodeProgress && nodeProgress.itemCount > 0 ? nodeProgress.uniquePracticedItemCount / nodeProgress.itemCount : 0,
          ...(roadmapNode ? { section: roadmapNode.kind } : {}),
          status,
          title: node.title,
          tone: getTopicTone(status),
        };
      });
    }
  }
}

function getTopicTone(status: TopicRoadmapNodeModel["status"]): TopicRoadmapNodeModel["tone"] {
  switch (status) {
    case "completed":
      return "success";
    case "current":
      return "primary";
    case "available":
      return "info";
    case "premium":
      return "muted";
  }
}
