import type { TrackId } from "../../domain";
import { STORAGE_KEYS } from "../keys";
import { readCanonicalKeyPresence, removeCanonicalValue, withCanonicalWriteLocks } from "./canonicalRecordCodec";
import { assertGoalPlanPairReadable } from "./mutationJournalRepository";

export type GoalPlanDeletionOutcome = Readonly<{ removedGoal: boolean; removedPlan: boolean }>;

/**
 * UI-18 (owner decision D2, 10.12.2026): physical deletion of one track's goal and learning plan.
 *
 * Only the goal/plan pair keys are removed; attempts, sessions, results, reviews and content pins
 * stay untouched. The plan goes first, so an interruption between the two removals leaves a goal
 * without a plan — the ordinary pre-acceptance state — and never a plan without its goal.
 * Account sync turns the missing acknowledged records into tombstones on its next pass.
 */
export function deleteGoalPlanPair(trackId: TrackId): GoalPlanDeletionOutcome {
  assertGoalPlanPairReadable();
  const goalKey = STORAGE_KEYS.goal(trackId);
  const planKey = STORAGE_KEYS.learningPlan(trackId);
  return withCanonicalWriteLocks([goalKey, planKey], () => {
    const removedPlan = readCanonicalKeyPresence(planKey);
    if (removedPlan) removeCanonicalValue(planKey);
    const removedGoal = readCanonicalKeyPresence(goalKey);
    if (removedGoal) removeCanonicalValue(goalKey);
    if (readCanonicalKeyPresence(planKey) || readCanonicalKeyPresence(goalKey)) throw new Error("The goal and learning plan could not be removed.");
    return Object.freeze({ removedGoal, removedPlan });
  });
}
