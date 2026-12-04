import assert from "node:assert/strict";
import test from "node:test";

import type { TrainingSession } from "../../domain";
import { choosePlanSession } from "./planSessionSelection";

const trackId = "google-cloud-associate-cloud-engineer";
const base = {
  recommendationPhase: "practice" as const,
  continuesActiveSession: false,
  hasCoverageTarget: true,
  premiumAccess: "allowed" as const,
  hasExamSimulation: true,
  targetDate: "2026-12-14",
  today: "2026-12-04",
  trackId,
  sessions: [] as readonly TrainingSession[],
};
const exam = (completedAt: string, extra: Partial<TrainingSession> = {}) => ({ trackId, modeId: "certification-exam-simulation", status: "completed", completedAt, ...extra }) as unknown as TrainingSession;

test("an active session, a due review and the diagnosis keep the canonical recommendation over coverage and the mock exam", () => {
  assert.deepEqual(choosePlanSession({ ...base, continuesActiveSession: true }), { kind: "recommended" });
  assert.deepEqual(choosePlanSession({ ...base, recommendationPhase: "review" }), { kind: "recommended" });
  assert.deepEqual(choosePlanSession({ ...base, recommendationPhase: "diagnosis" }), { kind: "recommended" });
});

test("in the last 14 days before the target date the plan proposes a mock exam", () => {
  assert.deepEqual(choosePlanSession(base), { kind: "exam_rehearsal", daysToTarget: 10 });
  assert.deepEqual(choosePlanSession({ ...base, today: "2026-11-30" }), { kind: "exam_rehearsal", daysToTarget: 14 });
  assert.deepEqual(choosePlanSession({ ...base, today: "2026-12-14" }), { kind: "exam_rehearsal", daysToTarget: 0 });
  assert.deepEqual(choosePlanSession({ ...base, today: "2026-11-29" }), { kind: "coverage" }, "15 days out");
  assert.deepEqual(choosePlanSession({ ...base, today: "2026-12-15" }), { kind: "coverage" }, "after the date");
});

test("a mock exam completed in the last 7 days is not proposed again; older or other-track ones do not count", () => {
  assert.deepEqual(choosePlanSession({ ...base, sessions: [exam("2026-11-28T18:00:00.000Z")] }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...base, sessions: [exam("2026-11-27T18:00:00.000Z")] }), { kind: "exam_rehearsal", daysToTarget: 10 });
  assert.deepEqual(choosePlanSession({ ...base, sessions: [exam("2026-12-03T18:00:00.000Z", { trackId: "claude-certified-architect-professional-certification" } as never)] }), { kind: "exam_rehearsal", daysToTarget: 10 });
  assert.deepEqual(choosePlanSession({ ...base, sessions: [exam("2026-12-03T18:00:00.000Z", { status: "abandoned" } as never)] }), { kind: "exam_rehearsal", daysToTarget: 10 });
});

test("without Premium access, an exam profile or a target date the plan keeps coverage or the recommendation", () => {
  for (const premiumAccess of ["denied", "unavailable"] as const) assert.deepEqual(choosePlanSession({ ...base, premiumAccess }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...base, hasExamSimulation: false }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...base, targetDate: null }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...base, targetDate: null, hasCoverageTarget: false }), { kind: "recommended" });
});

const completed = (modeId: string, completedAt: string) => ({ trackId, modeId, status: "completed", completedAt }) as unknown as TrainingSession;
const noExam = { ...base, targetDate: null, mixedPracticeUnitCount: 3 };

test("about every third plan session interleaves practiced units when the pace is not at risk", () => {
  const twoFocus = [completed("certification-focus-practice", "2026-12-01T10:00:00Z"), completed("certification-focus-practice", "2026-12-02T10:00:00Z")];
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: twoFocus }), { kind: "interleaved" });
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: twoFocus.slice(0, 1) }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: twoFocus, mixedPracticeUnitCount: 2 }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: twoFocus, paceAtRisk: true }), { kind: "coverage" });
  const afterMixed = [...twoFocus, completed("certification-mixed-practice", "2026-12-03T10:00:00Z"), completed("certification-focus-practice", "2026-12-04T09:00:00Z")];
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: afterMixed }), { kind: "coverage" });
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: [...afterMixed, completed("certification-focus-practice", "2026-12-04T11:00:00Z")] }), { kind: "interleaved" });
});

test("due reviews, an active session and the mock exam stay ahead of mixed practice", () => {
  const twoFocus = [completed("certification-focus-practice", "2026-12-01T10:00:00Z"), completed("certification-focus-practice", "2026-12-02T10:00:00Z")];
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: twoFocus, recommendationPhase: "review" }), { kind: "recommended" });
  assert.deepEqual(choosePlanSession({ ...noExam, sessions: twoFocus, continuesActiveSession: true }), { kind: "recommended" });
  assert.deepEqual(choosePlanSession({ ...base, mixedPracticeUnitCount: 3, sessions: twoFocus }), { kind: "exam_rehearsal", daysToTarget: 10 });
});
