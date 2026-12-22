import type { CoordinatedLearningPlanProposal } from "../../application/learningPlan/LearningPlanProposalCoordinator";
import { GOAL_DAY_IDS, type GoalDay, type GoalRecord } from "../../domain";
import { assessProposalTarget, capPaceLengths, paceLengthsWithinTime } from "../../domain/learning/learningPlanProposalGenerator";
import { MINUTE_PRESETS } from "./goalFormValidation";

/** One change of the goal form that is enough on its own (UI-76); `field` is where the action leads. */
export type FitSuggestion =
  | Readonly<{ field: "date"; targetDate: string }>
  | Readonly<{ field: "days"; addDays: readonly GoalDay[] }>
  | Readonly<{ field: "minutes"; minutes: number }>;

/** Why a plan does not fit, in numbers; the units of `needed` and `available` are sessions or minutes. */
export type FitReason =
  | Readonly<{ kind: "sessions" | "time" | "next_session"; needed: number; available: number }>
  | Readonly<{ kind: "past_target" }>;

export type FitAdvice = Readonly<{ reason: FitReason; suggestions: readonly FitSuggestion[] }>;

type AdviceInput = Pick<CoordinatedLearningPlanProposal, "outcome" | "nextSessionCalendar" | "fullGoalTimeCapacity" | "practiceSessionOptions">;

const DAY_MS = 86_400_000;
const MAX_DAYS_AHEAD = 730;

function addDays(localDate: string, days: number): string {
  return new Date(Date.parse(`${localDate}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Numbers and changes for a plan that does not fit, checked with the generator's own rule (`assessProposalTarget`)
 * plus the two time checks of `buildProposalReview`. Null when those rules cannot explain the misfit in numbers.
 */
export function buildFitAdvice({ outcome, nextSessionCalendar, fullGoalTimeCapacity, practiceSessionOptions }: AdviceInput): FitAdvice | null {
  if (nextSessionCalendar.kind !== "available" || outcome.goal.targetDate === undefined) return null;
  const { calendar } = nextSessionCalendar;
  const { goal, minutesPerStudyDay, targetAssessment: target } = outcome;
  const today = calendar.localToday;
  const targetDate = goal.targetDate!;
  const { availableMinutes } = fullGoalTimeCapacity;
  const nextOption = calendar.kind === "shortfall" ? practiceSessionOptions.find((option) => option.sessionLength === outcome.nextSession.requestedLength) : undefined;
  // The calendar spreads a started session over several study days; a new one must fit in a single day.
  const isContinuation = outcome.nextSession.kind === "continue_existing";
  const nextSessionMinutes = isContinuation ? 0 : nextOption?.maxMinutes ?? 0;
  const workMinutes = Math.max(fullGoalTimeCapacity.workMinMinutes ?? 0, isContinuation ? nextOption?.typicalMinutes ?? 0 : 0);
  const usedToday = "occurrences" in target && availableMinutes !== null ? Math.max(0, target.occurrences * minutesPerStudyDay - availableMinutes) : 0;

  const fits = (candidate: GoalRecord, minutes: number): boolean => {
    const paceLengths = minutes === minutesPerStudyDay || outcome.paceLengths[0] === undefined ? outcome.paceLengths : capPaceLengths(outcome.paceLengths[0], paceLengthsWithinTime({
      candidates: practiceSessionOptions.map((option) => option.sessionLength),
      minutesPerStudyDay: minutes,
      sessionOptions: practiceSessionOptions,
    }));
    const assessment = assessProposalTarget({ ...outcome, paceLengths }, candidate, today);
    if (assessment.kind !== "minimum_volume_fits") return false;
    // A faster pace replaces the minutes-a-day checks, as in `buildProposalReview`.
    if (assessment.actualLength > assessment.baseLength) return true;
    return nextSessionMinutes <= minutes && assessment.occurrences * minutes - usedToday >= workMinutes;
  };

  let reason: FitReason;
  if (calendar.kind === "past_target") reason = { kind: "past_target" };
  else if (target.kind === "minimum_volume_exceeds_capacity" && target.actualLength > 0) reason = { kind: "sessions", needed: Math.ceil(target.remainingAttempts / target.actualLength), available: target.occurrences };
  else if (nextSessionMinutes > minutesPerStudyDay) reason = { kind: "next_session", needed: Math.ceil(nextSessionMinutes), available: minutesPerStudyDay };
  else if (availableMinutes !== null && workMinutes > availableMinutes) reason = { kind: "time", needed: Math.ceil(workMinutes), available: Math.floor(availableMinutes) };
  else return null;

  const suggestions: FitSuggestion[] = [];
  const firstDate = targetDate > today ? targetDate : today;
  for (let days = 1; days <= MAX_DAYS_AHEAD; days += 1) {
    const moved = addDays(firstDate, days);
    if (!fits({ ...goal, targetDate: moved }, minutesPerStudyDay)) continue;
    suggestions.push({ field: "date", targetDate: moved });
    break;
  }
  if (reason.kind === "past_target") return { reason, suggestions };

  const occurrencesOf = (day: GoalDay): number => {
    const assessment = assessProposalTarget(outcome, { ...goal, preferredDays: [day] }, today);
    return "occurrences" in assessment ? assessment.occurrences : 0;
  };
  // The weekdays that come up most often before the date first, so the suggestion adds as few days as possible.
  const freeDays = GOAL_DAY_IDS.filter((day) => !goal.preferredDays.includes(day))
    .map((day) => ({ day, occurrences: occurrencesOf(day) }))
    .sort((left, right) => right.occurrences - left.occurrences)
    .map(({ day }) => day);
  for (let count = 1; count <= freeDays.length; count += 1) {
    const added = freeDays.slice(0, count);
    if (!fits({ ...goal, preferredDays: [...goal.preferredDays, ...added] }, minutesPerStudyDay)) continue;
    suggestions.push({ field: "days", addDays: GOAL_DAY_IDS.filter((day) => added.includes(day)) });
    break;
  }

  const minutes = MINUTE_PRESETS.find((preset) => preset > minutesPerStudyDay && fits(goal, preset));
  if (minutes !== undefined) suggestions.push({ field: "minutes", minutes });
  return { reason, suggestions };
}
