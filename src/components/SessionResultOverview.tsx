import type { ReactNode } from "react";
import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle } from "react-native";
import { useTranslation } from "react-i18next";

import { useThemedStyles } from "../preferences";
import { Card } from "./Card";
import { Button } from "./Button";
import { radius, spacing, typography, type AppColors } from "../theme";

export type SessionResultScore = Readonly<{
  correctCount: number;
  incorrectCount: number;
  partialCount: number;
}>;

export type SessionResultWeightedPoints = Readonly<{
  earned: number;
  max: number;
}>;

/**
 * `practice` leads with what to review next; `assessment` (exam and interview simulations) leads
 * with the score, because a simulation is read as a result, not as a to-do list (UI-23, D8).
 */
export type SessionResultVariant = "assessment" | "practice";

export type SessionResultHeadline =
  | Readonly<{ kind: "allCorrect" }>
  | Readonly<{ kind: "score"; percent: number }>
  | Readonly<{ count: number; kind: "toReview" }>;

export type SessionResultReviewFilter = "all" | "toRevisit";

type OutcomeTone = "danger" | "secondary" | "success" | "warning";
type OutcomeSegment = Readonly<{ label: string; tone: OutcomeTone; value: number }>;

export type SessionResultOverviewProps = Readonly<{
  completionTitle?: string;
  backLabel?: string;
  activeTime: string;
  answeredCount: number;
  backTestID?: string;
  completion: "completed" | "endedEarly";
  configurationTestID?: string;
  context: Readonly<{
    modeLabel: string;
    topicLabel?: string;
    trackLabel?: string;
  }>;
  /** Only the first completed session in local history gets the one-time welcome line. */
  firstSession?: boolean;
  onBack: () => void;
  points?: SessionResultWeightedPoints;
  requestedCount?: number;
  /**
   * The review action only navigates to a separate answer review (UI-23); it never expands content
   * here. It receives the list to open: mistakes when the label is "Review mistakes (N)", else all.
   */
  review?: Readonly<{
    onPress: (filter: SessionResultReviewFilter) => void;
    testID?: string;
  }>;
  rootTestID?: string;
  score: SessionResultScore | null;
  /** Distinct questions behind the missed answers; topic practice asks a missed question again, so answers can outnumber questions. */
  toReviewQuestionCount?: number;
  secondaryNote?: Readonly<{ testID?: string; text: string }>;
  totalOccurrences: number;
  unansweredCount: number;
  variant?: SessionResultVariant;
  /** "footer": the screen renders `SessionResultActions` in its sticky footer (D10: main action pinned at the bottom). */
  actionsPlacement?: "inline" | "footer";
}>;

/** Which action leads: review only while there is something to fix; a clean result leads back to practice (D8). */
export function sessionResultActionPlan({ answeredCount, review, score, variant = "practice" }: Readonly<Pick<SessionResultOverviewProps, "answeredCount" | "review" | "score" | "variant">>): Readonly<{ reviewLeads: boolean; reviewMistakes: boolean; toReviewCount: number }> {
  const visibleScore = answeredCount === 0 ? null : score;
  const toReviewCount = visibleScore ? visibleScore.incorrectCount + visibleScore.partialCount : 0;
  return { reviewLeads: review !== undefined && toReviewCount > 0, reviewMistakes: variant === "practice" && toReviewCount > 0, toReviewCount };
}

/** The result's actions (review and back); inline under the card by default, or in the screen's sticky footer. */
export function SessionResultActions(props: SessionResultOverviewProps) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { backLabel, backTestID, onBack, review } = props;
  const { reviewLeads, reviewMistakes, toReviewCount } = sessionResultActionPlan(props);
  const reviewLabel = reviewMistakes ? t("result.reviewMistakes", { count: toReviewCount }) : t("Review answers");
  const reviewAction = review ? (
    <Button onPress={() => review.onPress(reviewMistakes ? "toRevisit" : "all")} testID={review.testID} variant={reviewLeads ? "primary" : "secondary"}>{reviewLabel}</Button>
  ) : null;
  const backAction = <Button onPress={onBack} testID={backTestID} variant={reviewLeads ? "secondary" : "primary"}>{t(backLabel ?? "Back to practice")}</Button>;
  return (
    <View style={styles.actions}>
      {reviewLeads ? reviewAction : null}
      {backAction}
      {reviewLeads ? null : reviewAction}
    </View>
  );
}

/** Pure presentation for the durable result shared by every practice family. */
export function SessionResultOverview(props: SessionResultOverviewProps) {
  const {
  completionTitle,
  activeTime,
  actionsPlacement = "inline",
  answeredCount,
  completion,
  configurationTestID,
  context,
  firstSession = false,
  points,
  requestedCount,
  review,
  rootTestID,
  score,
  secondaryNote,
  toReviewQuestionCount,
  totalOccurrences,
  unansweredCount,
  variant = "practice",
  } = props;
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const noAnswers = answeredCount === 0;
  const statusTitle = completionTitle ?? (noAnswers ? "Session ended without answers" : completion === "endedEarly" ? "Session ended early" : "Session complete");
  const scoreStatus = noAnswers ? "No answers were submitted." : score === null ? "Score unavailable." : null;
  const visibleScore = noAnswers ? null : score;
  const toReviewCount = visibleScore ? visibleScore.incorrectCount + visibleScore.partialCount : 0;
  const leadHeadline = sessionResultHeadline({ completion, score: visibleScore, toReviewQuestionCount, totalOccurrences, variant });
  // "N to review" only when the screen offers the way to review them; otherwise the score leads (UI-23).
  const headline = leadHeadline?.kind === "toReview" && review === undefined && visibleScore !== null
    ? { kind: "score" as const, percent: Math.round(visibleScore.correctCount / totalOccurrences * 100) }
    : leadHeadline;
  const headlineText = headline === null
    ? null
    : headline.kind === "toReview"
      ? t("result.headline.toReview", { count: headline.count })
      : headline.kind === "allCorrect" ? t("result.headline.allCorrect") : t("result.headline.score", { percent: headline.percent });
  // Points are shown only when partial credit makes them differ from the correct count; otherwise they repeat it.
  const showPoints = visibleScore !== null && points !== undefined && (points.earned !== visibleScore.correctCount || points.max !== totalOccurrences);
  const segments: readonly OutcomeSegment[] = [
    ...(visibleScore ? [
      { label: t("Correct"), tone: "success" as const, value: visibleScore.correctCount },
      { label: t("Partial"), tone: "warning" as const, value: visibleScore.partialCount },
      { label: t("Incorrect"), tone: "danger" as const, value: visibleScore.incorrectCount },
    ] : []),
    ...(unansweredCount > 0 && (visibleScore !== null || noAnswers) ? [{ label: t("Unanswered"), tone: "secondary" as const, value: unansweredCount }] : []),
  ];

  return (
    <View style={styles.root} testID={rootTestID}>
      <View style={styles.context}>
        <ResultText selectable style={styles.mode}>{context.modeLabel}</ResultText>
        {context.trackLabel ? <ResultText selectable style={styles.contextDetail}>{t("Track")}: {context.trackLabel}</ResultText> : null}
        {context.topicLabel ? <ResultText selectable style={styles.contextDetail}>{t("Topic")}: {context.topicLabel}</ResultText> : null}
      </View>

      <View style={styles.heading}>
        {headlineText !== null ? <ResultText selectable style={styles.status}>{t(statusTitle)}</ResultText> : null}
        <ResultText header selectable style={styles.title}>{headlineText ?? t(statusTitle)}</ResultText>
        {firstSession ? <ResultText selectable style={styles.welcome}>{t("result.firstSession")}</ResultText> : null}
      </View>

      <Card style={styles.scoreCard}>
        {!noAnswers ? (
          <View style={styles.heroValue}>
            <ResultText selectable style={[styles.heroScore, visibleScore === null ? styles.heroScoreUnavailable : null]}>{visibleScore?.correctCount ?? "—"}</ResultText>
            <ResultText selectable style={styles.heroTotal}>{t("result.scoreOf", { total: totalOccurrences })}</ResultText>
          </View>
        ) : null}
        {scoreStatus ? <ResultText selectable style={styles.scoreStatus}>{t(scoreStatus)}</ResultText> : null}
        {segments.length > 0 ? <OutcomeBar segments={segments} /> : null}
        <View style={styles.details} testID={configurationTestID}>
          <ResultText selectable style={styles.detail}>{`${t("Active time")} ${activeTime}`}</ResultText>
          {showPoints ? <ResultText selectable style={styles.detail}>{`${t("Points")} ${points.earned} / ${points.max}`}</ResultText> : null}
          {requestedCount !== undefined && requestedCount !== totalOccurrences ? <ResultText selectable style={styles.detail}>{`${t("Requested questions")} ${requestedCount}`}</ResultText> : null}
          {secondaryNote ? <ResultText selectable style={styles.detail} testID={secondaryNote.testID}>{secondaryNote.text}</ResultText> : null}
        </View>
      </Card>

      {actionsPlacement === "footer" ? null : <SessionResultActions {...props} />}
    </View>
  );
}

/** Practice leads with the count to review; a simulation leads with its score; nothing invented without a score. */
export function sessionResultHeadline({ completion, score, toReviewQuestionCount, totalOccurrences, variant }: Readonly<{
  completion: "completed" | "endedEarly";
  score: SessionResultScore | null;
  toReviewQuestionCount?: number;
  totalOccurrences: number;
  variant: SessionResultVariant;
}>): SessionResultHeadline | null {
  if (score === null || totalOccurrences <= 0) return null;
  if (variant === "assessment") return { kind: "score", percent: Math.round(score.correctCount / totalOccurrences * 100) };
  const toReview = score.incorrectCount + score.partialCount;
  if (toReview > 0) return { count: toReviewQuestionCount || toReview, kind: "toReview" };
  return completion === "completed" && score.correctCount === totalOccurrences ? { kind: "allCorrect" } : null;
}

/** One stacked bar for the whole session; the legend carries the numbers for screen readers. */
function OutcomeBar({ segments }: Readonly<{ segments: readonly OutcomeSegment[] }>) {
  const styles = useThemedStyles(createStyles);
  const visible = segments.filter((segment) => segment.value > 0);
  return (
    <View style={styles.outcomes}>
      {visible.length > 0 ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.bar}>
          {visible.map((segment) => <View key={segment.tone} style={[styles.barSegment, toneFill(styles, segment.tone), { flexGrow: segment.value }]} />)}
        </View>
      ) : null}
      <View style={styles.legend}>
        {segments.map((segment) => (
          <View key={segment.tone} style={styles.legendItem}>
            <View style={[styles.legendDot, toneFill(styles, segment.tone)]} />
            <ResultText selectable style={styles.legendLabel}>{segment.label}</ResultText>
            <ResultText selectable style={styles.legendValue}>{segment.value}</ResultText>
          </View>
        ))}
      </View>
    </View>
  );
}

function toneFill(styles: ReturnType<typeof createStyles>, tone: OutcomeTone) {
  return tone === "success" ? styles.successFill : tone === "warning" ? styles.warningFill : tone === "danger" ? styles.dangerFill : styles.secondaryFill;
}

function ResultText({ children, header = false, selectable = false, style, testID }: Readonly<{ children: ReactNode; header?: boolean; selectable?: boolean; style?: StyleProp<TextStyle>; testID?: string }>) {
  const { fontScale } = useWindowDimensions();
  return <Text accessibilityRole={header ? "header" : undefined} key={fontScale} maxFontSizeMultiplier={2} selectable={selectable} style={style} testID={testID}>{children}</Text>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  actions: { gap: spacing.md },
  bar: { borderRadius: radius.pill, flexDirection: "row", gap: 2, height: 10, overflow: "hidden", width: "100%" },
  barSegment: { flexBasis: 0, minWidth: 4 },
  context: { gap: spacing.xs },
  contextDetail: { ...typography.caption, color: palette.textSecondary },
  dangerFill: { backgroundColor: palette.danger },
  detail: { ...typography.caption, color: palette.textSecondary },
  details: { gap: spacing.xs },
  heading: { gap: spacing.xs },
  heroScore: { color: palette.textPrimary, fontSize: 48, fontWeight: "700", lineHeight: 56 },
  heroScoreUnavailable: { color: palette.textSecondary },
  heroTotal: { ...typography.bodyStrong, color: palette.textSecondary, flexShrink: 1, paddingBottom: spacing.sm },
  heroValue: { alignItems: "baseline", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  legend: { columnGap: spacing.lg, flexDirection: "row", flexWrap: "wrap", rowGap: spacing.xs },
  legendDot: { borderRadius: radius.xs, height: 8, width: 8 },
  legendItem: { alignItems: "center", flexDirection: "row", gap: spacing.xs },
  legendLabel: { ...typography.small, color: palette.textSecondary },
  legendValue: { ...typography.bodyStrong, color: palette.textPrimary, fontVariant: ["tabular-nums"] },
  mode: { ...typography.bodyStrong, color: palette.textPrimary },
  outcomes: { gap: spacing.md },
  root: { gap: spacing.xxl, width: "100%" },
  scoreCard: { borderRadius: radius.xxl, gap: spacing.lg, padding: spacing.xxl },
  scoreStatus: { ...typography.body, color: palette.textSecondary },
  secondaryFill: { backgroundColor: palette.borderStrong },
  status: { ...typography.bodyStrong, color: palette.textSecondary },
  successFill: { backgroundColor: palette.success },
  title: { ...typography.title, color: palette.textPrimary },
  warningFill: { backgroundColor: palette.warning },
  welcome: { ...typography.body, color: palette.textSecondary, paddingTop: spacing.xs },
});
