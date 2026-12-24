import type { TrainingAttempt } from "../../domain";
import { completionAttemptIdentity, type ChapterCompletionStatus, type PackageCompletionState } from "../../domain/learning/packageCompletionRule";
import { overallScoreCredit } from "../canonical/overallScoreCredit";
import type { TrainingCatalog } from "../trainingLifecycle/contracts";
import type { LearningEvidenceProjection } from "./learningEvidenceProjection";

const CHAPTER_WINDOW = 20;
const TREND_MIN_RESPONSES = 20;
const TREND_WINDOW = 40;
const TREND_POINTS = 4;

export type ProgressAnswerEvidence = Readonly<{ responseCount: number; percent: number | null }>;
export type ProgressTopicEvidence = ProgressAnswerEvidence & Readonly<{ mentalUnitId: string }>;
/** `percent` covers the last answers of the chapter (`windowCount` of them), like the chapter completion rule. */
export type ProgressChapterEvidence = ProgressAnswerEvidence & Readonly<{
  nodeId: string;
  windowCount: number;
  /** Null while old answers without a known question leave the completion rule undecided. */
  completion: ChapterCompletionStatus | null;
  topics: readonly ProgressTopicEvidence[];
}>;
export type ProgressTrend = Readonly<{ responseCount: number; points: readonly Readonly<{ percent: number; endedAt: string }>[] }>;
export type ProgressOverview = Readonly<{
  completion: PackageCompletionState;
  chapters: readonly ProgressChapterEvidence[];
  /** Null until there are enough scored answers to compare periods. */
  trend: ProgressTrend | null;
  /** Correct answers of each session of this track (older content versions included), for the recent activity list. */
  correctBySession: Readonly<Record<string, number>>;
}>;

/** The same chapter, topic and trend facts for every learning path. */
export function projectProgressOverview(track: TrainingCatalog, evidence: LearningEvidenceProjection, allAttempts: readonly TrainingAttempt<unknown>[]): ProgressOverview {
  const byNode = new Map<string, TrainingAttempt<unknown>[]>();
  const byTopic = new Map<string, TrainingAttempt<unknown>[]>();
  const scored = [...evidence.attempts]
    .filter(attempt => attempt.result.maxPoints > 0)
    .sort((left, right) => left.answeredAt.localeCompare(right.answeredAt) || left.id.localeCompare(right.id));
  for (const attempt of scored) {
    const unit = completionAttemptIdentity(track, attempt, track.getQuestion);
    if (!unit) continue;
    append(byNode, unit.nodeId, attempt);
    append(byTopic, unit.mentalUnitId, attempt);
  }
  // The topic inventory comes from the questions: older completion rules do not list their topics.
  const topicsByNode = new Map<string, Set<string>>();
  for (const { nodeId, mentalUnitId } of track.questions) topicsByNode.set(nodeId, (topicsByNode.get(nodeId) ?? new Set()).add(mentalUnitId));
  const statuses = new Map(evidence.completion.kind === "unknown" ? [] : evidence.completion.chapters.map(chapter => [chapter.nodeId, chapter]));
  const chapters = (track.completionRule?.chapters ?? []).map(({ nodeId }) => {
    const attempts = byNode.get(nodeId) ?? [];
    const window = attempts.slice(-CHAPTER_WINDOW);
    return {
      nodeId,
      responseCount: attempts.length,
      windowCount: window.length,
      percent: percentCorrect(window),
      completion: statuses.get(nodeId) ?? null,
      topics: [...topicsByNode.get(nodeId) ?? []].map(mentalUnitId => {
        const answers = byTopic.get(mentalUnitId) ?? [];
        return { mentalUnitId, responseCount: answers.length, percent: percentCorrect(answers) };
      }),
    };
  });
  const correctBySession: Record<string, number> = {};
  for (const attempt of allAttempts) {
    if (attempt.trackId !== track.trackId) continue;
    correctBySession[attempt.sessionId] = (correctBySession[attempt.sessionId] ?? 0) + (attempt.result.kind === "correct" ? 1 : 0);
  }
  return Object.freeze({ completion: evidence.completion, chapters, trend: buildTrend(scored.slice(-TREND_WINDOW)), correctBySession });
}

function buildTrend(attempts: readonly TrainingAttempt<unknown>[]): ProgressTrend | null {
  if (attempts.length < TREND_MIN_RESPONSES) return null;
  const points = Array.from({ length: TREND_POINTS }, (_, index) => {
    const slice = attempts.slice(Math.floor(index * attempts.length / TREND_POINTS), Math.floor((index + 1) * attempts.length / TREND_POINTS));
    return { percent: percentCorrect(slice)!, endedAt: slice[slice.length - 1]!.answeredAt };
  });
  return { responseCount: attempts.length, points };
}

function percentCorrect(attempts: readonly TrainingAttempt<unknown>[]): number | null {
  const max = attempts.reduce((sum, attempt) => sum + attempt.result.maxPoints, 0);
  return max > 0 ? Math.round(attempts.reduce((sum, attempt) => sum + overallScoreCredit(attempt.result), 0) / max * 100) : null;
}

function append<T>(groups: Map<string, T[]>, key: string, value: T): void {
  const group = groups.get(key);
  if (group) group.push(value); else groups.set(key, [value]);
}
