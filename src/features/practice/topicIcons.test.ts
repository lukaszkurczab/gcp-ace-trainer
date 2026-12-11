import assert from "node:assert/strict";
import test from "node:test";
import { ALGORITHM_ROADMAP_PRESENTATION } from "../../tracks/coding-interview/algorithmRoadmapPresentation";
import { TRACK_TOPIC_NAMES } from "../../domain/tracks/trackTopicNames";
import { TOPIC_ICONS, TOPIC_ICON_FALLBACK, topicIconFor } from "./topicIcons";

const DSA = "coding-interview-dsa-problem-solving";

test("every topic of every track gets a specific, non-sparkle icon", () => {
  const ids: Record<string, string[]> = { [DSA]: Object.keys(ALGORITHM_ROADMAP_PRESENTATION) };
  for (const [trackId, table] of Object.entries(TRACK_TOPIC_NAMES)) ids[trackId] = Object.keys(table ?? {});
  assert.equal(Object.keys(ids).length, 9);
  assert.deepEqual(Object.keys(TOPIC_ICONS).sort(), Object.keys(ids).sort());
  for (const [trackId, topicIds] of Object.entries(ids)) {
    assert.ok(topicIds.length > 0, trackId);
    assert.deepEqual(Object.keys(TOPIC_ICONS[trackId] ?? {}).sort(), [...topicIds].sort(), `${trackId} ids match`);
    for (const id of topicIds) {
      const icon = topicIconFor(trackId, id);
      assert.notEqual(icon, "sparkle", `${trackId}/${id}`);
      assert.notEqual(icon, TOPIC_ICON_FALLBACK, `${trackId}/${id} should not fall back`);
    }
  }
});

test("unknown ids fall back to a neutral icon, never sparkle", () => {
  assert.equal(topicIconFor("no-such-track", "x"), TOPIC_ICON_FALLBACK);
  assert.equal(topicIconFor(DSA, "no_such_topic"), TOPIC_ICON_FALLBACK);
  assert.equal(topicIconFor(DSA, "constructor"), TOPIC_ICON_FALLBACK);
  assert.notEqual(TOPIC_ICON_FALLBACK, "sparkle");
});
