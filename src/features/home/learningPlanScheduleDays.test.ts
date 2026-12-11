import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { scheduleDaysOf } from "./learningPlanScheduleDays";

test("schedule days follow plan slots in week order and ignore duplicates", () => {
  assert.deepEqual(scheduleDaysOf([{ day: "fri" }, { day: "mon" }, { day: "mon" }, { day: "wed" }]), ["mon", "wed", "fri"]);
  assert.deepEqual(scheduleDaysOf([]), []);
});

test("proposal Days card shows plan schedule days, not goal preferredDays (D-T1 variant B)", () => {
  const review = readFileSync("src/features/home/learningPlanProposalReview.ts", "utf8");
  const screen = readFileSync("src/features/home/LearningPlanProposalScreen.tsx", "utf8");
  assert.match(review, /days: scheduleDaysOf\(outcome\.slots\)/);
  assert.doesNotMatch(review, /preferredDays/);
  assert.doesNotMatch(screen, /outcome\.goal\.preferredDays/);
});
