import type { ActivitySessionRecord } from "../../../application/activityReadModels";
import type { PackageCompletionState } from "../../../domain";

/** Owner decision 04.12.2026: a mock exam counts for readiness when completed within this many days. */
export const READINESS_MOCK_EXAM_DAYS = 14;
const DAY_MS = 86_400_000;

export type ReadinessItemState = "done" | "open" | "unknown";
export type ReadinessItem = Readonly<{
  id: "chapters" | "mock_exam" | "reviews";
  state: ReadinessItemState;
  /** Translation key (common namespace) and its parameters. */
  key: string;
  params?: Readonly<Record<string, string | number>>;
}>;

/**
 * Exam readiness checklist without a percentage (owner decision 04.12.2026): three practice facts
 * a learner can act on — every required chapter complete by the package rule, a full mock exam in
 * the last 14 days (tracks with an exam profile), no due reviews. It is not a prediction of passing
 * and never combines the facts into a score.
 */
export function buildReadinessChecklist(input: Readonly<{
  trackId: string;
  completion: PackageCompletionState | null;
  hasExamSimulation: boolean;
  activityRecords: readonly ActivitySessionRecord[];
  dueReviewCount: number;
  now: string;
}>): readonly ReadinessItem[] {
  const items: ReadinessItem[] = [];
  const completion = input.completion;
  if (!completion || completion.kind === "unknown") items.push({ id: "chapters", state: "unknown", key: "readiness.chapters.unknown" });
  else if (completion.kind === "completed") items.push({ id: "chapters", state: "done", key: "readiness.chapters.done", params: { count: completion.requiredChapterCount } });
  else items.push({ id: "chapters", state: "open", key: "readiness.chapters.open", params: { completed: completion.completedChapterCount, required: completion.requiredChapterCount } });
  if (input.hasExamSimulation) {
    const nowMs = Date.parse(input.now);
    const latest = input.activityRecords
      .map((record) => record.session)
      .filter((session) => session.trackId === input.trackId && session.status === "completed" && session.modeId === "certification-exam-simulation" && session.completedAt !== undefined)
      .map((session) => Date.parse(session.completedAt!))
      .filter((completedMs) => Number.isFinite(completedMs) && completedMs <= nowMs)
      .sort((left, right) => right - left)[0];
    const daysAgo = latest === undefined ? null : Math.floor((nowMs - latest) / DAY_MS);
    items.push(daysAgo !== null && daysAgo < READINESS_MOCK_EXAM_DAYS
      ? { id: "mock_exam", state: "done", key: "readiness.mockExam.done", params: { count: daysAgo } }
      : { id: "mock_exam", state: "open", key: "readiness.mockExam.open" });
  }
  items.push(input.dueReviewCount > 0
    ? { id: "reviews", state: "open", key: "readiness.reviews.open", params: { count: input.dueReviewCount } }
    : { id: "reviews", state: "done", key: "readiness.reviews.done" });
  return Object.freeze(items.map((item) => Object.freeze(item)));
}
