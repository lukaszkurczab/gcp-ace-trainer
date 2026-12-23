import { useTranslation } from "react-i18next";
import type { ApproachChallengeDetailedHistory } from "../../application/coding-interview/approachChallengeSessionFacade";
import type { TFunction } from "i18next";
import { SessionResultOverview, type SessionResultOverviewProps, type SessionResultReviewFilter } from "../../components";

/** Outcome totals count the two saved stage answers of each problem; the answer review is a separate list screen. */
export function ApproachChallengeSummary({ detail, onBack, onReview }: Readonly<{
  detail: ApproachChallengeDetailedHistory;
  onBack: () => void;
  onReview: (filter: SessionResultReviewFilter) => void;
}>) {
  const { t } = useTranslation("common");
  return <SessionResultOverview {...approachChallengeResultProps({ detail, onBack, onReview, t })} />;
}

/** Result props for the Approach Challenge summary; the screen pins its actions in the sticky footer (W7). */
export function approachChallengeResultProps({ detail, onBack, onReview, t }: Readonly<{
  detail: ApproachChallengeDetailedHistory;
  onBack: () => void;
  onReview: (filter: SessionResultReviewFilter) => void;
  t: TFunction;
}>): SessionResultOverviewProps {
  const summary = detail.summary;
  const seconds = Math.floor(summary.elapsedForegroundMs / 1000);
  return {
    activeTime: `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`,
    answeredCount: summary.answeredCount,
    completion: detail.status === "completed" ? "completed" : "endedEarly",
    context: { modeLabel: t("Approach Challenge"), trackLabel: t("Coding Interview") },
    backLabel: "Activity",
    onBack: onBack,
    points: detail.status === "completed" ? summary.points ?? undefined : undefined,
    requestedCount: summary.requestedLength,
    score: summary.score,
    totalOccurrences: summary.totalOccurrences,
    unansweredCount: summary.unansweredCount,
    rootTestID: `acm-summary-${detail.sessionId}`,
    secondaryNote: { text: t("{{count}} problems, 2 scored steps each · {{status}}", { count: detail.problems.length, status: t(detail.status === "completed" ? "Completed" : "Ended early") }) },
    review: { onPress: onReview, testID: `acm-summary-review-${detail.sessionId}` },
  };
}
