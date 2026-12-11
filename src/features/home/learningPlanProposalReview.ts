import type { CoordinatedLearningPlanProposal } from "../../application/learningPlan/LearningPlanProposalCoordinator";
import type { GoalDay } from "../../domain";
import { scheduleDaysOf } from "./learningPlanScheduleDays";

/**
 * UI-06: whether the reviewed plan fits before the goal's target date.
 * `does_not_fit` switches the screen to the warning state ("Adjust schedule" primary, "Accept anyway" secondary, D1).
 */
export type ProposalReviewFit =
  | Readonly<{ kind: "fits"; targetDate: string; sessions: number }>
  /**
   * Tight target (owner, 11.12.2026): the plan fits only at a faster pace, `questionsPerStudyDay` instead of the
   * recurring `baseQuestions`. `typicalMinutes` is that day's estimated time (null when unknown); it may exceed
   * the minutes a day the learner set, which the review then says plainly.
   */
  | Readonly<{ kind: "accelerated"; targetDate: string; sessions: number; questionsPerStudyDay: number; baseQuestions: number; typicalMinutes: number | null; minutesPerStudyDay: number }>
  | Readonly<{ kind: "does_not_fit"; reason: "missing_sessions"; targetDate: string; missingSessions: number }>
  | Readonly<{ kind: "does_not_fit"; reason: "not_enough_time" | "past_target"; targetDate: string }>
  | Readonly<{ kind: "open_ended" }>
  | Readonly<{ kind: "uncertain" }>;

export type ProposalReviewNext = Readonly<{
  /** Local civil date (YYYY-MM-DD) of the first scheduled session, or null when the calendar has none. */
  localDate: string | null;
  localTime: string | null;
  kind: "diagnosis" | "practice" | "review" | "continue_existing" | "pending_topic";
  questionCount: number;
  /** Typical length of that one session; never the min–max range of the whole estimate. */
  typicalMinutes: number | null;
}>;

export type ProposalReview = Readonly<{
  days: readonly GoalDay[];
  minutesPerStudyDay: number;
  targetDate: string | null;
  daysToTarget: number | null;
  next: ProposalReviewNext;
  fit: ProposalReviewFit;
}>;

const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/u;

function civilDayNumber(value: string): number | null {
  if (!CIVIL_DATE.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(time) ? Math.round(time / 86_400_000) : null;
}

/** Facts shown by "Review your learning plan"; pure so both fit states are unit-testable without rendering. */
type ReviewInput = Pick<CoordinatedLearningPlanProposal, "outcome" | "nextSessionCalendar" | "fullGoalTimeCapacity"> & Partial<Pick<CoordinatedLearningPlanProposal, "practiceSessionOptions">>;

export function buildProposalReview(proposal: ReviewInput): ProposalReview {
  const { outcome } = proposal;
  const calendar = proposal.nextSessionCalendar.kind === "available" ? proposal.nextSessionCalendar.calendar : null;
  const target = outcome.targetAssessment;
  const targetDate = target.kind === "open_ended" ? null : outcome.goal.targetDate ?? null;
  const today = calendar ? civilDayNumber(calendar.localToday) : null;
  const targetDay = targetDate ? civilDayNumber(targetDate) : null;
  const daysToTarget = today !== null && targetDay !== null && targetDay >= today ? targetDay - today : null;

  const selectedDay = calendar?.availableDays.find((day) => day.selectedSession !== null) ?? null;
  const awaitingRequiredTopicAccess = outcome.nextSession.kind !== "continue_existing" && outcome.completionState.kind === "in_progress" &&
    outcome.completionState.chapters.some((chapter) => chapter.coverage.length > 0);
  // An accelerated plan starts its next practice session at the faster pace too (Today uses the slot length).
  const pace = acceleratedPace(proposal);
  const nextAtPace = pace !== null && !awaitingRequiredTopicAccess && outcome.nextSession.kind === "practice";
  const next: ProposalReviewNext = {
    localDate: selectedDay?.localDate ?? null,
    localTime: selectedDay ? outcome.slots.find((slot) => slot.day === selectedDay.day)?.localTime ?? null : null,
    kind: awaitingRequiredTopicAccess ? "pending_topic" : outcome.nextSession.kind,
    questionCount: awaitingRequiredTopicAccess ? outcome.executionPolicy.practice.requestedLength : nextAtPace ? pace.length : outcome.nextSession.requestedLength,
    typicalMinutes: awaitingRequiredTopicAccess ? null : nextAtPace ? pace.typicalMinutes : selectedDay?.selectedSession?.typicalMinutes ?? null,
  };

  return {
    days: scheduleDaysOf(outcome.slots),
    minutesPerStudyDay: outcome.minutesPerStudyDay,
    targetDate,
    daysToTarget,
    next,
    fit: fitOf(proposal, targetDate),
  };
}

function fitOf(proposal: ReviewInput, targetDate: string | null): ProposalReviewFit {
  const target = proposal.outcome.targetAssessment;
  if (target.kind === "open_ended" || targetDate === null) return { kind: "open_ended" };
  const calendar = proposal.nextSessionCalendar.kind === "available" ? proposal.nextSessionCalendar.calendar : null;
  if (calendar?.kind === "past_target") return { kind: "does_not_fit", reason: "past_target", targetDate };
  if (target.kind === "minimum_volume_exceeds_capacity") {
    const neededSessions = target.actualLength > 0 ? Math.ceil(target.remainingAttempts / target.actualLength) : target.occurrences + 1;
    return { kind: "does_not_fit", reason: "missing_sessions", targetDate, missingSessions: Math.max(1, neededSessions - target.occurrences) };
  }
  if (calendar?.kind === "shortfall") {
    return calendar.unscheduledSessionCount > 0
      ? { kind: "does_not_fit", reason: "missing_sessions", targetDate, missingSessions: calendar.unscheduledSessionCount }
      : { kind: "does_not_fit", reason: "not_enough_time", targetDate };
  }
  // The faster pace replaces the minutes-a-day budget check: its own time is shown instead (it may exceed the budget).
  const pace = acceleratedPace(proposal);
  if (pace !== null && target.kind === "minimum_volume_fits") {
    return { kind: "accelerated", targetDate, sessions: target.occurrences, questionsPerStudyDay: pace.length, baseQuestions: target.baseLength, typicalMinutes: pace.typicalMinutes, minutesPerStudyDay: proposal.outcome.minutesPerStudyDay };
  }
  const capacity = proposal.fullGoalTimeCapacity.kind;
  if (capacity === "minimum_exceeds_available_time" || capacity === "unscheduled_due_reviews") return { kind: "does_not_fit", reason: "not_enough_time", targetDate };
  if (target.kind === "minimum_volume_fits") return { kind: "fits", targetDate, sessions: target.occurrences };
  return { kind: "uncertain" };
}

/** The faster study-day pace of a tight target and its estimated minutes, or null when the plan keeps the recurring length. */
function acceleratedPace(proposal: ReviewInput): Readonly<{ length: number; typicalMinutes: number | null }> | null {
  const target = proposal.outcome.targetAssessment;
  if (target.kind !== "minimum_volume_fits" && target.kind !== "minimum_volume_exceeds_capacity") return null;
  if (target.actualLength <= target.baseLength) return null;
  return { length: target.actualLength, typicalMinutes: estimatedMinutes(proposal.practiceSessionOptions ?? [], target.actualLength) };
}

/** The practice estimate for a length, else scaled from the closest estimated length; null without any estimate. */
function estimatedMinutes(options: readonly Readonly<{ sessionLength: number; typicalMinutes: number }>[], length: number): number | null {
  const exact = options.find((option) => option.sessionLength === length);
  if (exact) return exact.typicalMinutes;
  const closest = options.filter((option) => option.sessionLength > 0)
    .sort((left, right) => Math.abs(left.sessionLength - length) - Math.abs(right.sessionLength - length))[0];
  return closest ? Math.round(closest.typicalMinutes * length / closest.sessionLength) : null;
}

/** Local date of a civil YYYY-MM-DD value, e.g. "24 Dec 2026" (en) or "24 gru 2026" (pl); never the ISO string. */
export function formatReviewDate(value: string, locale: string, options: Readonly<{ weekday?: boolean; year?: boolean }> = {}): string {
  if (!CIVIL_DATE.test(value)) return value;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(options.weekday ? { weekday: "long" as const } : {}),
    ...(options.year === false ? {} : { year: "numeric" as const }),
  }).format(new Date(`${value}T00:00:00.000Z`));
}
