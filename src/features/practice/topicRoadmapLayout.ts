import type { AlgorithmRoadmapNodeKind } from "../../tracks/coding-interview";
import type { TopicRoadmapNodeModel } from "./practiceFlowModel";

export type TopicRoadmapSection = Readonly<{
  id: AlgorithmRoadmapNodeKind | "topics";
  /** Translation key of the block heading; absent when the track is one block. */
  titleKey?: string;
  topics: readonly TopicRoadmapNodeModel[];
}>;

const SECTION_TITLE_KEYS: Readonly<Record<AlgorithmRoadmapNodeKind, string>> = {
  foundation: "Foundations",
  approach: "Approaches",
  mechanics: "Patterns",
  strategy_selection: "Strategy selection",
  contrast: "Pattern contrasts",
  mixed_practice: "Mixed practice",
};

/**
 * Groups topics into roadmap blocks by node kind, in the order each block first
 * appears; topics keep their roadmap order inside a block. A track without
 * blocks is one untitled section.
 */
export function buildTopicRoadmapSections(topics: readonly TopicRoadmapNodeModel[]): TopicRoadmapSection[] {
  if (!topics.some((topic) => topic.section)) return topics.length ? [{ id: "topics", topics }] : [];
  const sections = new Map<AlgorithmRoadmapNodeKind | "topics", TopicRoadmapNodeModel[]>();
  for (const topic of topics) {
    const id = topic.section ?? "topics";
    sections.set(id, [...(sections.get(id) ?? []), topic]);
  }
  return [...sections].map(([id, sectionTopics]) => ({
    id,
    ...(id === "topics" ? {} : { titleKey: SECTION_TITLE_KEYS[id] }),
    topics: sectionTopics,
  }));
}

/** Titles of a topic's real prerequisites, for the "Recommended after" marker; empty when the data has none. */
export function prerequisiteTitles(topics: readonly TopicRoadmapNodeModel[], topic: TopicRoadmapNodeModel): string[] {
  return topic.prerequisiteNodeIds.flatMap((nodeId) => {
    const prerequisite = topics.find((candidate) => candidate.id === nodeId);
    return prerequisite ? [prerequisite.title] : [];
  });
}

/**
 * Premium topics the learner can open (an available Premium package offer, the
 * same access source the chooser uses to prepare it) become ordinary choices;
 * only topics without access stay `premium`, i.e. behind the paywall.
 */
export function applyPremiumAccess(topics: readonly TopicRoadmapNodeModel[], accessibleNodeIds: readonly string[]): TopicRoadmapNodeModel[] {
  return topics.map((topic) => topic.status === "premium" && accessibleNodeIds.includes(topic.id)
    ? { ...topic, label: "Available", status: "available", tone: "primary" }
    : topic);
}

function isUnfinished(topic: TopicRoadmapNodeModel): boolean {
  return topic.status !== "completed" && topic.progress < 1;
}

/**
 * Earlier topics the learner can practise but has not finished: the topic's
 * real prerequisites when the data has them, otherwise every topic in an
 * earlier block. Premium topics are never recommended (they are the paywall).
 */
export function findUnfinishedEarlierTopics(topics: readonly TopicRoadmapNodeModel[], topicId: string): TopicRoadmapNodeModel[] {
  const topic = topics.find((candidate) => candidate.id === topicId);
  if (!topic) return [];
  const practicable = (candidate: TopicRoadmapNodeModel) => candidate.id !== topic.id && candidate.status !== "premium" && isUnfinished(candidate);
  if (topic.prerequisiteNodeIds.length > 0) {
    return topics.filter((candidate) => topic.prerequisiteNodeIds.includes(candidate.id) && practicable(candidate));
  }
  const sections = buildTopicRoadmapSections(topics);
  const sectionIndex = sections.findIndex((section) => section.topics.some((candidate) => candidate.id === topic.id));
  return sections.slice(0, Math.max(sectionIndex, 0)).flatMap((section) => section.topics.filter(practicable));
}

export type TopicSelectionOutcome =
  | Readonly<{ kind: "select"; topicId: string }>
  | Readonly<{ kind: "paywall"; topicId: string }>
  | Readonly<{ kind: "recommendEarlier"; topicId: string; earlierTopics: readonly TopicRoadmapNodeModel[] }>;

/** D4: dependencies only recommend an order; Premium alone blocks a topic and leads to the paywall. */
export function resolveTopicSelection(topics: readonly TopicRoadmapNodeModel[], topicId: string): TopicSelectionOutcome {
  const topic = topics.find((candidate) => candidate.id === topicId);
  if (topic?.status === "premium") return { kind: "paywall", topicId };
  const earlierTopics = findUnfinishedEarlierTopics(topics, topicId);
  return earlierTopics.length > 0 ? { kind: "recommendEarlier", topicId, earlierTopics } : { kind: "select", topicId };
}
