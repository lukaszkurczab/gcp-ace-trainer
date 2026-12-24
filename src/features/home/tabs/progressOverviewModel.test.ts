// UI-72: what the Progress screen says about the focus chapter, the goal, the chapters and recent sessions.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import i18next, { type Resource } from "i18next";

import type { ProgressChapterEvidence, ProgressOverview } from "../../../application/learningPlan/progressOverviewProjection";
import type { TrackId } from "../../../domain";
import { getTrackRoadmapCatalog } from "../../practice/trackRoadmapCatalog";
import { collapsedChapters, passPercent, progressActivitySummary, progressChapters, progressFocus, progressGoal, progressTopics } from "./progressOverviewModel";

const trackId = "coding-interview-dsa-problem-solving" as TrackId;
const nodes = getTrackRoadmapCatalog(trackId);
const i18n = i18next.createInstance();
const resources: Resource = { en: Object.fromEntries(["common", "learningPlan"].map((namespace) => [namespace, JSON.parse(readFileSync(`src/locales/en/${namespace}.json`, "utf8"))])) };
void i18n.init({ initAsync: false, lng: "en", fallbackLng: false, keySeparator: false, resources, interpolation: { escapeValue: false } });
const copy = { t: i18n.getFixedT("en", "learningPlan") as never, tCommon: i18n.getFixedT("en", "common") as never };

type Seed = Readonly<{ answers?: number; percent?: number | null; reason?: string; quality?: number | null }>;
function evidence(index: number, seed: Seed): ProgressChapterEvidence {
  const answers = seed.answers ?? 0;
  const complete = seed.reason === "complete";
  const completion = {
    nodeId: nodes[index]!.id, status: complete ? "completed" : "in_progress", reason: seed.reason ?? "minimum_attempts_unmet",
    qualifyingAttemptCount: answers, requiredAttemptCount: 40, remainingAttemptCount: Math.max(0, 40 - answers), coverageDeficit: 0, coverage: [],
    rollingWindowSize: 20, qualityThreshold: 0.8, quality: seed.quality ?? null,
  };
  return { nodeId: nodes[index]!.id, responseCount: answers, windowCount: Math.min(answers, 20), percent: seed.percent ?? null, completion, topics: [] } as unknown as ProgressChapterEvidence;
}
function overview(seeds: readonly Seed[], known = true): ProgressOverview {
  const chapters = seeds.map((seed, index) => evidence(index, seed));
  return {
    completion: known ? { kind: "known", chapters: chapters.map((chapter) => chapter.completion) } : { kind: "unknown" },
    chapters: known ? chapters : chapters.map((chapter) => ({ ...chapter, completion: null })),
    trend: null, correctBySession: { done: 8, early: 2 },
  } as unknown as ProgressOverview;
}
function screen(seeds: readonly Seed[], homePlan: unknown = null, known = true) {
  const input = { trackId, overview: overview(seeds, known), homePlan: homePlan as never, ...copy };
  const chapters = progressChapters(input);
  return { chapters, focus: progressFocus({ chapters, homePlan: input.homePlan, t: copy.t }) };
}

test("the focus is the weakest chapter with enough answers and says why", () => {
  const { focus } = screen([{ answers: 28, percent: 75 }, { answers: 28, percent: 55 }, { answers: 4, percent: 0 }]);
  assert.equal(focus?.chapter.nodeId, nodes[1]!.id);
  assert.equal(focus?.chapter.summary, "55% correct · 12 answers left in this chapter");
  assert.equal(focus?.reason, "Recommended because your last 20 answers here were 55% correct, the lowest in this track.");
  assert.equal(passPercent(focus!.chapter), 80);
});

test("without comparable results the focus is the started chapter, then the first one on the path", () => {
  const started = screen([{}, { answers: 4, percent: 25 }, {}]).focus;
  assert.equal(started?.chapter.nodeId, nodes[1]!.id);
  assert.equal(started?.reason, "Recommended because you have already started this chapter.");
  const fresh = screen([{}, {}]).focus;
  assert.equal(fresh?.chapter.nodeId, nodes[0]!.id);
  assert.equal(fresh?.chapter.summary, "No answers yet");
  assert.equal(screen([{ answers: 40, percent: 90, reason: "complete", quality: 0.9 }]).focus, null, "a finished path has no focus chapter");
});

test("chapter rows show answers, what blocks a full chapter, or Done; locked only when the plan says so", () => {
  const seeds = [{ answers: 40, percent: 90, reason: "complete", quality: 0.9 }, { answers: 28, percent: 55 }, { answers: 40, percent: 60, reason: "quality_unmet", quality: 0.6 }];
  const [done, building, blocked] = screen(seeds).chapters;
  assert.deepEqual([done!.done, done!.count, done!.tone], [true, null, "success"]);
  assert.deepEqual([building!.count, building!.blocker, building!.progress], ["28/40", null, 0.7]);
  assert.deepEqual([blocked!.count, blocked!.blocker, blocked!.tone], [null, "Accuracy 60% · needs 80%", "warning"]);
  assert.equal(building!.locked, false, "no plan means unknown access, not a locked chapter");
  const plan = { kind: "ready", session: {}, chapterAccess: [{ nodeId: nodes[1]!.id, access: "locked" }] };
  assert.equal(screen(seeds, plan).chapters[1]!.locked, true);
});

test("unreadable completion still lists the chapters with their results", () => {
  const { chapters, focus } = screen([{ answers: 12, percent: 50 }, {}], null, false);
  assert.equal(chapters.length, 2);
  assert.deepEqual([chapters[0]!.summary, chapters[0]!.count, chapters[0]!.progress], ["50% correct · 12 answers", null, null]);
  assert.equal(focus?.chapter.nodeId, nodes[0]!.id);
});

test("the short list keeps five neighbours around the current chapter and never hides a single row", () => {
  const ids = (seeds: readonly Seed[]) => collapsedChapters(screen(seeds).chapters).map((chapter) => nodes.findIndex((node) => node.id === chapter.nodeId));
  const done: Seed = { answers: 40, percent: 90, reason: "complete", quality: 0.9 };
  assert.deepEqual(ids([{}, {}, {}, {}, {}, {}, {}, {}]), [0, 1, 2, 3, 4]);
  assert.deepEqual(ids([done, done, done, { answers: 4, percent: 50 }, {}, {}, {}, {}]), [2, 3, 4, 5, 6]);
  assert.deepEqual(ids([done, done, done, done, done, done, done, {}]), [3, 4, 5, 6, 7]);
  assert.deepEqual(ids([done, done, done, done, done, done, done, done]), [0, 1, 2, 3, 4]);
  assert.equal(ids([{}, {}, {}, {}, {}, {}]).length, 6);
});

test("a chapter row and its practice button lead to that chapter", () => {
  const home = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
  const chapter = readFileSync("src/features/home/ProgressChapterScreen.tsx", "utf8");
  assert.match(home, /onOpenChapter=\{\(nodeId\) => navigation\.navigate\(ROUTES\.PROGRESS_CHAPTER, \{ nodeId, trackId: activeTrack\.id \}\)\}/);
  assert.match(home, /onPracticeChapter=\{\(topicId\) => navigation\.navigate\(ROUTES\.PRACTICE_HUB, \{ topicId, trackId: activeTrack\.id \}\)\}/);
  assert.match(chapter, /navigation\.navigate\(ROUTES\.PRACTICE_HUB, \{ topicId: nodeId, trackId \}\)/);
});

test("topics appear only when their ids are readable names", () => {
  const chapter = screen([{ answers: 12, percent: 50 }]).chapters[0]!;
  const withTopics = (...ids: string[]) => ({ ...chapter, evidence: { ...chapter.evidence, topics: ids.map((mentalUnitId, index) => ({ mentalUnitId, responseCount: index * 3, percent: index === 0 ? null : 50 })) } });
  assert.deepEqual(progressTopics(withTopics("two_pointers", "sliding_window"), copy.t).map(({ title, summary }) => [title, summary]), [["Two pointers", "No answers yet"], ["Sliding window", "50% · 3 answers"]]);
  assert.deepEqual(progressTopics(withTopics("AZ104-N01-B01"), copy.t), []);
});

const adjust = { kind: "adjust_schedule", destination: "GoalCadence" };
const practise = { kind: "start_next_session", destination: "Practice" };
function goal(guidance: object, forecast: object, primaryAction: object | null = practise, secondaryAction: object | null = adjust) {
  const labels = { primaryLabel: "Start next session", secondaryLabel: secondaryAction ? "Adjust schedule" : null, stateLabel: "State", message: "Message", facts: [] };
  const homePlan = { kind: "ready", today: "2026-12-24", goal: { record: { targetDate: "2027-01-08" } }, session: { sessionLength: 10 }, paceForecast: forecast };
  return progressGoal({ plan: { kind: "ready", guidance: { ...labels, ...guidance }, primaryAction, secondaryAction } as never, homePlan: homePlan as never, locale: "en", ...copy });
}

test("an unreachable goal names the date, the missing sessions and leads to what can change", () => {
  const view = goal({ state: "unreachable", tone: "danger" }, { kind: "available", remainingRequiredAttempts: 235, remainingPlannedCapacity: 100 });
  assert.deepEqual(view, { title: "Won’t finish by January 8, 2027", warning: true, details: ["About 14 sessions are missing."], row: { label: "See what you can change", action: adjust } });
  assert.deepEqual(goal({ state: "unreachable", tone: "danger" }, { kind: "unavailable" }).details, ["Message"]);
});

test("the goal row never starts practice: other states lead to the goal", () => {
  const onTrack = goal({ state: "on_track", tone: "positive" }, { kind: "unavailable" }, practise, null);
  assert.deepEqual([onTrack.title, onTrack.warning, onTrack.row], ["State", false, { label: "Manage goal", action: null }]);
  const setGoal = { kind: "set_goal", destination: "GoalCadence" };
  assert.deepEqual(goal({ state: "no_goal", tone: "neutral", primaryLabel: "Set goal" }, { kind: "unavailable" }, setGoal, null).row, { label: "Set goal", action: setGoal });
});

test("recent sessions say how many answers were correct; an early end counts only given answers", () => {
  const item = { sessionId: "done", status: "completed", statusLabel: "Completed", totalCount: 10, answerCount: 10, dateLabel: { kind: "calendar", timestamp: "2026-12-21T12:00:00.000Z" } };
  const view = overview([]);
  assert.equal(progressActivitySummary(item as never, view, "en", copy), "Dec 21 · 8 of 10 correct");
  assert.match(progressActivitySummary({ ...item, sessionId: "early", status: "ended-early", statusLabel: "Ended early", answerCount: 3 } as never, view, "en", copy), /^Dec 21 · 2 of 3 correct · /u);
  assert.equal(progressActivitySummary({ ...item, sessionId: "unknown" } as never, view, "en", copy), "Dec 21");
});
