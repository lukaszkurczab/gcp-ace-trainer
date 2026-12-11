import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { contentPackageRuntimeOwner } from "../../application/contentPackageRuntimeOwner";
import { CODING_INTERVIEW_TRACK_ID, LAUNCH_TRACK_IDS } from "../../domain";
import { buildTopicRoadmapNodes, type TopicRoadmapNodeModel } from "./practiceFlowModel";
import { buildTopicRoadmapSections, findUnfinishedEarlierTopics, prerequisiteTitles, resolveTopicSelection } from "./topicRoadmapLayout";
import { ALGORITHM_ROADMAP } from "../../tracks/coding-interview";

function topic(id: string, overrides: Partial<TopicRoadmapNodeModel> = {}): TopicRoadmapNodeModel {
  return { detail: { kind: "authored" }, id, label: "Current", prerequisiteNodeIds: [], progress: 0, status: "available", title: id, tone: "primary", ...overrides };
}

test("topics are grouped into blocks by node kind, in first-appearance order", () => {
  const sections = buildTopicRoadmapSections([
    topic("a", { section: "foundation" }), topic("b", { section: "mechanics" }), topic("c", { section: "contrast" }),
    topic("d", { section: "mechanics" }), topic("e", { section: "foundation" }),
  ]);
  assert.deepEqual(sections.map((section) => [section.id, section.titleKey, section.topics.map((item) => item.id)]), [
    ["foundation", "Foundations", ["a", "e"]],
    ["mechanics", "Patterns", ["b", "d"]],
    ["contrast", "Pattern contrasts", ["c"]],
  ]);
  const single = buildTopicRoadmapSections([topic("x"), topic("y")]);
  assert.equal(single.length, 1);
  assert.equal(single[0]!.titleKey, undefined);
});

test("choosing a topic with unfinished earlier blocks recommends them but never blocks (D4)", () => {
  const topics = [
    topic("start", { section: "foundation", status: "current" }),
    topic("done", { section: "foundation", progress: 1 }),
    topic("later", { section: "mechanics" }),
    topic("sibling", { section: "mechanics" }),
  ];
  const outcome = resolveTopicSelection(topics, "later");
  assert.equal(outcome.kind, "recommendEarlier");
  if (outcome.kind === "recommendEarlier") assert.deepEqual(outcome.earlierTopics.map((item) => item.id), ["start"]);
  assert.deepEqual(resolveTopicSelection(topics, "start"), { kind: "select", topicId: "start" });
  assert.deepEqual(findUnfinishedEarlierTopics(topics, "sibling").map((item) => item.id), ["start"], "topics in the same block are parallel");
  const finished = topics.map((item) => item.section === "foundation" ? { ...item, progress: 1 } : item);
  assert.deepEqual(resolveTopicSelection(finished, "later"), { kind: "select", topicId: "later" });
});

test("real prerequisites take precedence over block order", () => {
  const topics = [
    topic("a", { section: "foundation" }),
    topic("b", { section: "mechanics" }),
    topic("c", { section: "contrast", prerequisiteNodeIds: ["b"] }),
  ];
  assert.deepEqual(findUnfinishedEarlierTopics(topics, "c").map((item) => item.id), ["b"]);
});

test("a Premium topic leads to the paywall, never to the dependency notice", () => {
  const topics = [
    topic("start", { section: "foundation", status: "current" }),
    topic("paid", { section: "mechanics", status: "premium", label: "Premium" }),
  ];
  assert.deepEqual(resolveTopicSelection(topics, "paid"), { kind: "paywall", topicId: "paid" });
  const unlocked = [topic("paid-earlier", { section: "foundation", status: "premium" }), topic("free-later", { section: "mechanics", status: "current" })];
  assert.deepEqual(resolveTopicSelection(unlocked, "free-later"), { kind: "select", topicId: "free-later" }, "Premium topics are never recommended");
});

test("roadmaps of all nine tracks label only the paywall as Premium and never as Locked", async () => {
  await contentPackageRuntimeOwner.verifyBundledPackages();
  for (const trackId of LAUNCH_TRACK_IDS) {
    const topics = buildTopicRoadmapNodes({ activeTrackId: trackId, trainingAttempts: [] });
    assert.ok(topics.length > 1, trackId);
    assert.equal(topics.some((item) => item.label === "Locked"), false, trackId);
    for (const item of topics) assert.equal(item.status === "premium", item.label === "Premium", `${trackId}/${item.id}`);
    assert.deepEqual(resolveTopicSelection(topics, topics.find((item) => item.status === "current")!.id).kind, "select", `${trackId}: the free topic opens directly`);
  }
  const coding = buildTopicRoadmapSections(buildTopicRoadmapNodes({ activeTrackId: CODING_INTERVIEW_TRACK_ID, trainingAttempts: [] }));
  assert.equal(coding[0]!.id, "foundation");
  assert.ok(coding.length > 1);
});

test("Choose topic draws no invented dependency lines and uses no off-palette accent", () => {
  const screen = readFileSync(new URL("./TopicRoadmapScreen.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(screen, /Connector|DotGrid|accentPurple/u);
  assert.doesNotMatch(screen, /"Locked"/u);
  assert.match(screen, /navigation\.navigate\(ROUTES\.PREMIUM_PURCHASE\)/u);
});

test("dependency markers appear only for real prerequisites in the data", () => {
  const topics = [topic("a", { title: "Arrays" }), topic("b", { title: "Binary search", prerequisiteNodeIds: ["a", "unknown"] })];
  assert.deepEqual(prerequisiteTitles(topics, topics[1]!), ["Arrays"]);
  assert.deepEqual(prerequisiteTitles(topics, topics[0]!), []);
  const coding = buildTopicRoadmapNodes({ activeTrackId: CODING_INTERVIEW_TRACK_ID, trainingAttempts: [] });
  for (const item of coding) {
    assert.deepEqual(item.prerequisiteNodeIds, ALGORITHM_ROADMAP.nodes.find((node) => node.id === item.id)!.prerequisiteNodeIds, item.id);
  }
});

test("Choose topic opens the D4 notice for unfinished earlier blocks and the paywall for Premium", () => {
  const screen = readFileSync(new URL("./TopicRoadmapScreen.tsx", import.meta.url), "utf8");
  const selectTopic = screen.slice(screen.indexOf("function selectTopic("), screen.indexOf("function chooseFromNotice("));
  assert.match(selectTopic, /resolveTopicSelection\(topics, topic\.id\)/u);
  assert.match(selectTopic, /outcome\.kind === "paywall"\) \{\s*navigation\.navigate\(ROUTES\.PREMIUM_PURCHASE\);\s*return;/u);
  assert.match(selectTopic, /outcome\.kind === "recommendEarlier"[\s\S]*?setEarlierTopicNotice\(/u);
  assert.ok(selectTopic.indexOf("PREMIUM_PURCHASE") < selectTopic.indexOf("setEarlierTopicNotice"), "Premium is resolved before any dependency notice");
  assert.match(screen, /title=\{t\("We recommend finishing the earlier topics first"\)\}/u);
  assert.match(screen, /chooseFromNotice\(earlierTopicNotice\.earlierTopics\[0\]!\.id\)[\s\S]*?variant="primary"/u);
  assert.match(screen, /chooseFromNotice\(earlierTopicNotice\.topicId\)[\s\S]*?variant="secondary"[\s\S]*?t\("Continue anyway"\)/u);
});
