import { getTrackDisplays, type GoalDay, type GoalRecord, type LearningPlanSnapshot, type TrackId } from "../domain";
import type { ActivitySessionRecord } from "./activityReadModels";
import { buildHomeDay, localDateForInstant } from "./homePlanSnapshotReader";
import { loadGoal, loadLearningPlan } from "./learningReadModels";

export type GoalOverviewEntry = Readonly<{
  trackId: TrackId;
  targetDate: string | null;
  /** Study days of the plan; the goal's own days until a plan is accepted. */
  days: readonly GoalDay[];
  state: "active" | "paused" | "completed" | "no_plan";
}>;

export type OtherGoalToday = Readonly<{ trackId: TrackId; localTime: string }>;

export type GoalsOverviewDependencies = Readonly<{
  getTrackIds(): readonly TrackId[];
  getGoal(trackId: TrackId): Promise<GoalRecord | null>;
  getPlan(trackId: TrackId): Promise<LearningPlanSnapshot | null>;
}>;

const defaultDependencies: GoalsOverviewDependencies = {
  getTrackIds: () => getTrackDisplays().map((track) => track.id),
  getGoal: loadGoal,
  getPlan: loadLearningPlan,
};

/** UI-74 (D18): one goal per track, listed in catalog order. */
export async function loadGoalsOverview(dependencies: GoalsOverviewDependencies = defaultDependencies): Promise<readonly GoalOverviewEntry[]> {
  const entries = await Promise.all(dependencies.getTrackIds().map(async (trackId): Promise<GoalOverviewEntry | null> => {
    const [goal, snapshot] = await Promise.all([dependencies.getGoal(trackId), dependencies.getPlan(trackId)]);
    if (!goal) return null;
    const plan = snapshot?.plan ?? null;
    const state = goal.status === "paused" || plan?.status === "paused" ? "paused" : !plan ? "no_plan" : plan.status === "completed" ? "completed" : "active";
    return Object.freeze({ trackId, targetDate: goal.targetDate ?? null, days: plan ? plan.slots.map((slot) => slot.day) : goal.preferredDays, state });
  }));
  return Object.freeze(entries.filter((entry): entry is GoalOverviewEntry => entry !== null));
}

/** UI-74: tracks other than the active one whose plan still has a session open today. The app never switches by itself. */
export async function loadOtherGoalsToday(
  input: Readonly<{ activeTrackId: TrackId; activityRecords: readonly ActivitySessionRecord[]; now: string }>,
  dependencies: GoalsOverviewDependencies = defaultDependencies,
): Promise<readonly OtherGoalToday[]> {
  const entries = await Promise.all(dependencies.getTrackIds().filter((trackId) => trackId !== input.activeTrackId).map(async (trackId): Promise<OtherGoalToday | null> => {
    try {
      const goal = await dependencies.getGoal(trackId);
      if (goal?.status !== "active") return null;
      const plan = (await dependencies.getPlan(trackId))?.plan;
      if (plan?.status !== "accepted") return null;
      const sessions = input.activityRecords.filter((record) => record.session.trackId === trackId && record.attemptCount > 0).map((record) => record.session);
      const day = buildHomeDay(plan, localDateForInstant(input.now, plan.timezone), sessions, input.now, sessions.map((session) => ({ sessionId: session.id })));
      return day.status === "scheduled" && day.slot ? Object.freeze({ trackId, localTime: day.slot.localTime }) : null;
    } catch {
      // An unreadable goal of another track must not take Today down; that track's own screens report it.
      return null;
    }
  }));
  return Object.freeze(entries.filter((entry): entry is OtherGoalToday => entry !== null));
}
