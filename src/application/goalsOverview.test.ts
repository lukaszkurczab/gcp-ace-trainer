import assert from "node:assert/strict";
import test from "node:test";

import type { GoalRecord, LearningPlanSnapshot, TrackId } from "../domain";
import { goalOverviewDetail } from "../features/home/goalsOverviewPresentation";
import type { ActivitySessionRecord } from "./activityReadModels";
import { loadGoalsOverview, loadOtherGoalsToday, type GoalsOverviewDependencies } from "./goalsOverview";

const DSA = "coding-interview-dsa-problem-solving" as TrackId;
const AWS = "aws-certified-solutions-architect-associate" as TrackId;
const AZ = "microsoft-azure-administrator-associate-az-104" as TrackId;
// Thursday.
const now = "2026-12-24T10:00:00.000Z";

const goal = (trackId: TrackId, overrides: Partial<GoalRecord> = {}): GoalRecord => ({ trackId, goalType: "practice", preferredDays: ["mon"], status: "active", weeklySessionTarget: 1, ...overrides }) as GoalRecord;
const plan = (trackId: TrackId, status = "accepted", day = "thu"): LearningPlanSnapshot => ({ revision: 1, plan: { trackId, status, timezone: "UTC", slots: [{ day, localTime: "18:00", sessionLength: 10 }] } }) as unknown as LearningPlanSnapshot;
const session = (trackId: TrackId, status: string, attemptCount: number): ActivitySessionRecord => ({ attemptCount, session: { id: `${trackId}-${status}`, trackId, status, completedAt: "2026-12-24T08:00:00.000Z" } }) as unknown as ActivitySessionRecord;

const dependencies = (goals: readonly GoalRecord[], plans: readonly LearningPlanSnapshot[]): GoalsOverviewDependencies => ({
  getTrackIds: () => [DSA, AWS, AZ],
  getGoal: async (trackId) => goals.find((value) => value.trackId === trackId) ?? null,
  getPlan: async (trackId) => plans.find((value) => value.plan.trackId === trackId) ?? null,
});

test("lists one goal per track with its state; tracks without a goal are left out", async () => {
  const entries = await loadGoalsOverview(dependencies([goal(AZ, { targetDate: "2027-01-30" }), goal(DSA)], [plan(AZ)]));
  assert.deepEqual(entries, [
    { trackId: DSA, targetDate: null, days: ["mon"], state: "no_plan" },
    { trackId: AZ, targetDate: "2027-01-30", days: ["thu"], state: "active" },
  ]);
  const t = (key: string) => key;
  assert.equal(goalOverviewDetail(entries[1]!, { locale: "en", now, t }), "Jan 30, 2027 · Thu");
  assert.equal(goalOverviewDetail(entries[0]!, { locale: "en", now, t }), "Mon · goals.state.no_plan");
});

test("only another track's active goal still open today is offered", async () => {
  const both = dependencies([goal(DSA), goal(AWS), goal(AZ)], [plan(DSA), plan(AWS), plan(AZ, "accepted", "fri")]);
  const read = (activityRecords: readonly ActivitySessionRecord[], deps = both) => loadOtherGoalsToday({ activeTrackId: DSA, activityRecords, now }, deps);
  const awsOpen = [{ trackId: AWS, localTime: "18:00" }];

  assert.deepEqual(await read([]), awsOpen);
  assert.deepEqual(await read([session(AWS, "completed", 5)]), []);
  assert.deepEqual(await read([session(AWS, "abandoned", 0)]), awsOpen, "leaving without an answer keeps the day");
  assert.deepEqual(await read([session(DSA, "completed", 5)]), awsOpen, "another track's session does not count");
  assert.deepEqual(await read([], dependencies([goal(AWS, { status: "paused" })], [plan(AWS)])), []);
  assert.deepEqual(await read([], { ...both, getPlan: async () => { throw new Error("corrupt"); } }), [], "an unreadable goal does not take Today down");
});
