import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { scheduleDaysOf } from "./learningPlanScheduleDays";

test("schedule days follow plan slots in week order and ignore duplicates", () => {
  assert.deepEqual(scheduleDaysOf([{ day: "fri" }, { day: "mon" }, { day: "mon" }, { day: "wed" }]), ["mon", "wed", "fri"]);
  assert.deepEqual(scheduleDaysOf([]), []);
});

test("proposal Days card shows plan schedule days, not goal preferredDays (D-T1 variant B)", () => {
  const screen = readFileSync("src/features/home/LearningPlanProposalScreen.tsx", "utf8");
  assert.match(screen, /scheduleDaysOf\(outcome\.slots\)\.map/);
  assert.doesNotMatch(screen, /outcome\.goal\.preferredDays/);
});
