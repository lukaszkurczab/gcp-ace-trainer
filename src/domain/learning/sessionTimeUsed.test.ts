import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { sessionTimeUsedMs } from "./sessionTimeUsed";

type Input = Parameters<typeof sessionTimeUsedMs>[0];
const exam = {
  activeForegroundMs: 0,
  completedAt: "2026-12-12T06:05:30.000Z",
  configurationSnapshot: { timer: "absoluteDeadline", timerDeadlineAt: "2026-12-12T08:00:00.000Z" },
  startedAt: "2026-12-12T06:00:00.000Z",
} as unknown as Input;

test("an exam with a deadline reports the time from start to finish", () => {
  assert.equal(sessionTimeUsedMs(exam), 330_000);
});

test("an exam closed after its deadline reports no more than the exam length", () => {
  assert.equal(sessionTimeUsedMs({ ...exam, completedAt: "2026-12-13T06:00:00.000Z" }), 7_200_000);
});

test("practice keeps its recorded foreground time", () => {
  assert.equal(sessionTimeUsedMs({ ...exam, activeForegroundMs: 42_000, configurationSnapshot: { timer: "elapsedForeground" } } as unknown as Input), 42_000);
});

test("results and activity read the same time, and an exam shows no topic row", () => {
  const result = readFileSync("src/features/exam/ResultScreen.tsx", "utf8");
  assert.match(result, /activeTime: formatElapsed\(sessionTimeUsedMs\(session\)\)/);
  assert.match(result, /const domainPresentation = certificationExam\s*\? undefined/);
  assert.match(readFileSync("src/features/home/tabs/activityModel.ts", "utf8"), /duration: formatElapsed\(sessionTimeUsedMs\(session\)\)/);
  const coding = readFileSync("src/application/coding-interview/codingInterviewSessionFacade.ts", "utf8");
  assert.equal(coding.match(/elapsedForegroundMs: sessionTimeUsedMs\(session\)/g)?.length, 2);
});
