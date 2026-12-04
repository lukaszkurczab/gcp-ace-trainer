import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { ActivitySessionRecord } from "../../../application/activityReadModels";
import type { PackageCompletionState } from "../../../domain";
import { buildReadinessChecklist } from "./readinessChecklist";

const trackId = "google-cloud-associate-cloud-engineer";
const NOW = "2026-12-04T12:00:00.000Z";
const record = (modeId: string, completedAt: string, extra: Record<string, unknown> = {}) => ({ session: { trackId, modeId, status: "completed", completedAt, ...extra } }) as unknown as ActivitySessionRecord;
const inProgress = { kind: "in_progress", completedChapterCount: 2, requiredChapterCount: 5 } as unknown as PackageCompletionState;
const completed = { kind: "completed", completedChapterCount: 5, requiredChapterCount: 5 } as unknown as PackageCompletionState;
const states = (items: ReturnType<typeof buildReadinessChecklist>) => items.map((item) => `${item.id}:${item.state}`);

test("lists chapters, a recent mock exam and due reviews as separate facts", () => {
  const items = buildReadinessChecklist({ trackId, completion: inProgress, hasExamSimulation: true, activityRecords: [], dueReviewCount: 3, now: NOW });
  assert.deepEqual(states(items), ["chapters:open", "mock_exam:open", "reviews:open"]);
  assert.deepEqual(items[0]!.params, { completed: 2, required: 5 });
  assert.deepEqual(items[2]!.params, { count: 3 });
});

test("everything done: completed rule, mock exam within 14 days, no due reviews", () => {
  const items = buildReadinessChecklist({ trackId, completion: completed, hasExamSimulation: true, activityRecords: [record("certification-exam-simulation", "2026-11-25T09:00:00.000Z")], dueReviewCount: 0, now: NOW });
  assert.deepEqual(states(items), ["chapters:done", "mock_exam:done", "reviews:done"]);
  assert.deepEqual(items[1]!.params, { count: 9 });
});

test("a mock exam older than 14 days, abandoned, from another track or of another mode does not count", () => {
  for (const activity of [
    record("certification-exam-simulation", "2026-11-19T09:00:00.000Z"),
    record("certification-exam-simulation", "2026-12-03T09:00:00.000Z", { status: "abandoned" }),
    record("certification-exam-simulation", "2026-12-03T09:00:00.000Z", { trackId: "claude-certified-architect-professional-certification" }),
    record("certification-focus-practice", "2026-12-03T09:00:00.000Z"),
  ]) {
    const items = buildReadinessChecklist({ trackId, completion: completed, hasExamSimulation: true, activityRecords: [activity], dueReviewCount: 0, now: NOW });
    assert.equal(items.find((item) => item.id === "mock_exam")!.state, "open");
  }
});

test("without a plan the chapter fact is unknown; tracks without an exam profile have no mock-exam item", () => {
  const items = buildReadinessChecklist({ trackId, completion: null, hasExamSimulation: false, activityRecords: [], dueReviewCount: 0, now: NOW });
  assert.deepEqual(states(items), ["chapters:unknown", "reviews:done"]);
  assert.deepEqual(states(buildReadinessChecklist({ trackId, completion: { kind: "unknown" }, hasExamSimulation: false, activityRecords: [], dueReviewCount: 0, now: NOW })), ["chapters:unknown", "reviews:done"]);
});

test("every checklist key exists with its placeholders in all seven locales and no percentage is shown", () => {
  const keys = ["readiness.title", "readiness.note", "readiness.chapters.unknown", "readiness.chapters.open", "readiness.mockExam.open", "readiness.reviews.done",
    ...["done", "open", "unknown"].map((state) => `readiness.state.${state}`),
    ...["one", "few", "many", "other"].flatMap((form) => [`readiness.chapters.done_${form}`, `readiness.mockExam.done_${form}`, `readiness.reviews.open_${form}`])];
  for (const locale of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const messages = JSON.parse(readFileSync(new URL(`../../../locales/${locale}/common.json`, import.meta.url), "utf8")) as Record<string, string>;
    for (const key of keys) {
      assert.ok(messages[key]?.trim(), `${locale} ${key}`);
      assert.doesNotMatch(messages[key]!, /%/, `${locale} ${key} has no percentage`);
    }
    assert.match(messages["readiness.chapters.open"]!, /\{\{completed\}\}[\s\S]*\{\{required\}\}/, locale);
  }
});
