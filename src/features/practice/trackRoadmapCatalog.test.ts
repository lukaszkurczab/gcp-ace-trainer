import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getTrackRoadmapCatalog, titleForNode, topicTitleForNode } from "./trackRoadmapCatalog";
import { TRACK_TOPIC_NAMES } from "../../domain/tracks/trackTopicNames";
import { CODING_INTERVIEW_TRACK_ID, LAUNCH_TRACK_IDS, findTrackDescriptor, type TrackId } from "../../domain";

// snake_case anywhere, or kebab-case chains of three or more parts (plain hyphenated words such as "real-time" are prose).
const IDENTIFIER_SHAPE = /[a-z0-9]_[a-z0-9]|\b[a-z0-9]+(?:-[a-z0-9]+){2,}\b/u;
const NAMED_TRACKS = LAUNCH_TRACK_IDS.filter((trackId) => trackId !== CODING_INTERVIEW_TRACK_ID) as TrackId[];

function bundledChapterIds(trackId: TrackId): string[] {
  const content = JSON.parse(readFileSync(`src/content/generated/canonical-content/${trackId}.json`, "utf8")) as { completionRule: { chapters: { nodeId: string }[] } };
  return content.completionRule.chapters.map((chapter) => chapter.nodeId);
}

test("all eight non-DSA tracks have authored topic names", () => {
  assert.equal(NAMED_TRACKS.length, 8);
  for (const trackId of NAMED_TRACKS) assert.ok(TRACK_TOPIC_NAMES[trackId], `${trackId} has no topic names`);
});

test("every roadmap node of the eight tracks has an authored title", () => {
  for (const trackId of NAMED_TRACKS) {
    const table = TRACK_TOPIC_NAMES[trackId]!;
    for (const nodeId of findTrackDescriptor(trackId)!.presentation.roadmapNodeIds) {
      assert.ok(Object.hasOwn(table, nodeId), `${trackId}/${nodeId} has no authored title`);
    }
  }
});

test("the roadmap lists exactly the chapters of the bundled content package", () => {
  for (const trackId of NAMED_TRACKS) {
    assert.deepEqual(
      [...findTrackDescriptor(trackId)!.presentation.roadmapNodeIds].sort(),
      bundledChapterIds(trackId).sort(),
      `${trackId} roadmap differs from its content chapters`,
    );
  }
});

test("no visible topic title in any of the nine tracks is an identifier", () => {
  for (const trackId of LAUNCH_TRACK_IDS) {
    for (const node of getTrackRoadmapCatalog(trackId)) {
      assert.doesNotMatch(node.title, IDENTIFIER_SHAPE, `${trackId}/${node.id}: ${node.title}`);
      assert.notEqual(node.title.trim(), "");
      if (node.description !== undefined) assert.doesNotMatch(node.description, IDENTIFIER_SHAPE, `${trackId}/${node.id}`);
    }
  }
});

test("topic descriptions say more than the title and never use the old template", () => {
  for (const trackId of LAUNCH_TRACK_IDS) {
    const titles = new Set<string>();
    for (const node of getTrackRoadmapCatalog(trackId)) {
      assert.equal(titles.has(node.title), false, `${trackId}: duplicate title ${node.title}`);
      titles.add(node.title);
      if (node.description === undefined) continue;
      assert.doesNotMatch(node.description, /^Practice scenarios for /u);
      assert.notEqual(node.description.toLowerCase().replace(/\.$/u, ""), node.title.toLowerCase());
      assert.match(node.description, /\.$/u, `${trackId}/${node.id} description is one sentence`);
    }
  }
});

test("curated roadmap titles retain their authored wording", () => {
  const chapter = getTrackRoadmapCatalog(CODING_INTERVIEW_TRACK_ID).find((node) => node.id === "complexity_and_constraints");
  assert.equal(chapter?.title, "Complexity and constraints");
  assert.equal(topicTitleForNode("google-cloud-associate-cloud-engineer", "gke_clusters_workloads_autoscaling_and_operations"), "Google Kubernetes Engine (GKE)");
  assert.equal(topicTitleForNode("aws-certified-solutions-architect-associate", "identity_federation_and_root_access"), "Identity federation and root access");
});

test("the last-resort label uses sentence case, lower-case joining words, and acronyms", () => {
  assert.equal(titleForNode("network_cost_optimization_nat_connectivity_routing_and_delivery"), "Network cost optimization NAT connectivity routing and delivery");
  assert.equal(titleForNode("api-contracts-and-flows"), "API contracts and flows");
  assert.equal(topicTitleForNode("backend-system-design-interview", "future_node_and_more"), "Future node and more");
});
