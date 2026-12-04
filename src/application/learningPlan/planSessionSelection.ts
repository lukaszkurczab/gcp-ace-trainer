import type { TrainingSession } from "../../domain";

/** Owner decision 04.12.2026: last days before a dated goal in which the plan proposes a mock exam. */
export const EXAM_REHEARSAL_WINDOW_DAYS = 14;
/** A proposed mock exam is not repeated within this many days of the last completed one. */
export const EXAM_REHEARSAL_REPEAT_DAYS = 7;
export const EXAM_SIMULATION_MODE_ID = "certification-exam-simulation";
export const MIXED_PRACTICE_MODE_ID = "certification-mixed-practice";
export const FOCUS_PRACTICE_MODE_ID = "certification-focus-practice";
/** Owner decision 04.12.2026: Mixed Practice needs this many practiced units... */
export const MIXED_PRACTICE_MINIMUM_UNITS = 3;
/** ...and at least this many completed Focus sessions since the last Mixed one (about every 3rd session). */
export const MIXED_PRACTICE_FOCUS_SESSIONS_BETWEEN = 2;
const DAY_MS = 86_400_000;

export type PlanSessionChoice =
  | Readonly<{ kind: "recommended" }>
  | Readonly<{ kind: "exam_rehearsal"; daysToTarget: number }>
  | Readonly<{ kind: "interleaved" }>
  | Readonly<{ kind: "coverage" }>;

const dayMs = (isoDate: string) => Date.parse(`${isoDate.slice(0, 10)}T00:00:00.000Z`);

/**
 * Chooses the purpose of the next plan session. Order (product definition: active session, due
 * review, then planned work; owner decision 04.12.2026 for the mock exam): an active session, a due
 * review or the one-off diagnosis keep the canonical recommendation; then a mock exam in the last
 * 14 days before a dated goal (Premium access verified, track with an exam profile, none completed
 * in the last 7 days); then interleaved Mixed Practice (owner decision 04.12.2026: at least 3 practiced
 * units, at least 2 completed Focus sessions since the last Mixed one, pace not at risk); then the
 * required-coverage Focus target; otherwise the recommendation.
 */
export function choosePlanSession(input: Readonly<{
  recommendationPhase: "diagnosis" | "practice" | "review";
  continuesActiveSession: boolean;
  hasCoverageTarget: boolean;
  premiumAccess: "allowed" | "denied" | "unavailable";
  hasExamSimulation: boolean;
  /** Goal target date (YYYY-MM-DD) when the active goal has one; null otherwise. */
  targetDate: string | null;
  today: string;
  trackId: string;
  sessions: readonly TrainingSession[];
  /** Mixed Practice is installed for the track and its scope has this many practiced units. */
  mixedPracticeUnitCount?: number;
  /** The pace forecast says the goal is at risk: new material first, no Mixed Practice. */
  paceAtRisk?: boolean;
}>): PlanSessionChoice {
  if (input.continuesActiveSession || input.recommendationPhase !== "practice") return { kind: "recommended" };
  if (input.premiumAccess === "allowed" && input.hasExamSimulation && input.targetDate) {
    const todayMs = dayMs(input.today);
    const daysToTarget = Math.round((dayMs(input.targetDate) - todayMs) / DAY_MS);
    if (Number.isFinite(daysToTarget) && daysToTarget >= 0 && daysToTarget <= EXAM_REHEARSAL_WINDOW_DAYS) {
      const recentExam = input.sessions.some((session) => session.trackId === input.trackId && session.status === "completed"
        && session.modeId === EXAM_SIMULATION_MODE_ID && session.completedAt !== undefined
        && todayMs - dayMs(session.completedAt) < EXAM_REHEARSAL_REPEAT_DAYS * DAY_MS);
      if (!recentExam) return { kind: "exam_rehearsal", daysToTarget };
    }
  }
  if (!input.paceAtRisk && (input.mixedPracticeUnitCount ?? 0) >= MIXED_PRACTICE_MINIMUM_UNITS
    && completedFocusSinceLastMixed(input.sessions, input.trackId) >= MIXED_PRACTICE_FOCUS_SESSIONS_BETWEEN) return { kind: "interleaved" };
  return input.hasCoverageTarget ? { kind: "coverage" } : { kind: "recommended" };
}

function completedFocusSinceLastMixed(sessions: readonly TrainingSession[], trackId: string): number {
  const completed = sessions.filter((session) => session.trackId === trackId && session.status === "completed" && session.completedAt !== undefined);
  const lastMixed = completed.filter((session) => session.modeId === MIXED_PRACTICE_MODE_ID).reduce((latest, session) => session.completedAt! > latest ? session.completedAt! : latest, "");
  return completed.filter((session) => session.modeId === FOCUS_PRACTICE_MODE_ID && session.completedAt! > lastMixed).length;
}
