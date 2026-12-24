import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { collapsedChapterRows, planChapterRows } from "./planGuidanceCopy";

const t = (key: string) => key;
const chapter = (nodeId: string, qualifyingAttemptCount = 0, status: "in_progress" | "completed" = "in_progress") => ({
  nodeId, status, reason: status === "completed" ? null : "minimum_attempts_unmet" as const, qualifyingAttemptCount, requiredAttemptCount: 40,
  remainingAttemptCount: 40 - qualifyingAttemptCount, coverageDeficit: 0, coverage: [], rollingWindowSize: 20, qualityThreshold: 0.8, quality: null,
});
const rows = (chapters: ReturnType<typeof chapter>[], pathOrder: string[]) => planChapterRows({
  chapters, chapterAccess: [], titleOf: (nodeId) => `Title ${nodeId}`, pathOrder, t, tCommon: t,
});

// F0 (owner, 11.12): Target outlook lists chapters in the learning-path order of the topic map, never by name.
test("chapter rows follow the track's learning-path order, not the order or names they arrive in", () => {
  const path = ["complexity", "arrays", "hashing", "two-pointers", "backtracking"];
  const ordered = rows([chapter("arrays"), chapter("backtracking"), chapter("complexity"), chapter("hashing"), chapter("unknown"), chapter("two-pointers")], path);
  assert.deepEqual(ordered.map((row) => row.nodeId), [...path, "unknown"]);
});

test("the collapsed view starts at the chapter in progress and continues along the path", () => {
  const path = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const all = rows(path.map((nodeId) => chapter(nodeId, nodeId === "e" ? 3 : 0, nodeId === "a" ? "completed" : "in_progress")), path);
  assert.deepEqual(collapsedChapterRows(all).map((row) => row.nodeId), ["e", "f", "g", "h", "b"]);
  const fresh = rows(path.map((nodeId) => chapter(nodeId)), path);
  assert.deepEqual(collapsedChapterRows(fresh).map((row) => row.nodeId), ["a", "b", "c", "d", "e"]);
});

test("Progress and Today take the path order from the same roadmap catalogue as Choose topic", () => {
  const shared = readFileSync("src/features/home/tabs/todayNextSteps.ts", "utf8");
  assert.match(shared, /const roadmap = getTrackRoadmapCatalog\(input\.trackId\);/u);
  assert.match(shared, /pathOrder: roadmap\.map\(\(node\) => node\.id\),/u);
  for (const file of ["progressOverviewModel.ts", "HomeNextSteps.tsx"]) assert.match(readFileSync(`src/features/home/tabs/${file}`, "utf8"), /trackChapterRows\(\{/u);
  assert.doesNotMatch(readFileSync("src/features/home/planGuidanceCopy.ts", "utf8"), /localeCompare/u);
});
