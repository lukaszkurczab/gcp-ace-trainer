/** One roadmap topic of a completed session with the items that were not fully correct. */
export type SessionWeakTopic = Readonly<{ nodeId: string; missedCount: number; totalCount: number }>;

/**
 * The topics of one completed session ranked by items that were not fully correct
 * (incorrect, partial or unanswered). Counts are facts of this session only; they choose a
 * next practice and are not a mastery or readiness measure. A session that covered a single
 * topic has nothing to compare, so it returns no topics.
 */
export function projectSessionWeakTopics(input: Readonly<{
  items: readonly Readonly<{ questionId: string; result: string }>[];
  nodeIdForQuestion: (questionId: string) => string | undefined;
  limit?: number;
}>): readonly SessionWeakTopic[] {
  const topics = new Map<string, { nodeId: string; missedCount: number; totalCount: number; order: number }>();
  for (const item of input.items) {
    const nodeId = input.nodeIdForQuestion(item.questionId);
    if (!nodeId) continue;
    const topic = topics.get(nodeId) ?? { nodeId, missedCount: 0, totalCount: 0, order: topics.size };
    topic.totalCount += 1;
    if (item.result !== "correct") topic.missedCount += 1;
    topics.set(nodeId, topic);
  }
  if (topics.size < 2) return Object.freeze([]);
  return Object.freeze([...topics.values()]
    .filter((topic) => topic.missedCount > 0)
    .sort((left, right) => right.missedCount - left.missedCount
      || right.missedCount / right.totalCount - left.missedCount / left.totalCount
      || left.order - right.order)
    .slice(0, input.limit ?? 3)
    .map(({ nodeId, missedCount, totalCount }) => Object.freeze({ nodeId, missedCount, totalCount })));
}
