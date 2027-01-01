import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Badge, EmptyState, ErrorState, Icon, Screen, ScreenHeader, SkeletonShape, useSkeletonGlassMotion } from "../../components";
import { inlineCodeLabel, withInlineCode } from "../../components/inlineCode";
import type { AnswerReviewFilter } from "../../navigation/types";
import { useThemedStyles } from "../../preferences";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { filterAnswerReviewRows, rowNeedsRevisit, type AnswerReviewOutcome, type AnswerReviewRow } from "./answerReviewModel";
import { PracticeSetupSegment, PracticeSetupSegmentGroup } from "./PracticeSetupControls";

export type AnswerReviewListState =
  | Readonly<{ kind: "pending" }>
  | Readonly<{ kind: "ready"; rows: readonly AnswerReviewRow[] }>
  | Readonly<{ description: string; kind: "unavailable" }>;

/**
 * Shared answer-review list for one finished session (UI-23): a numbered row per question with its
 * saved outcome, filtered to every answer or to the ones to revisit. Rows open the question review.
 */
export function AnswerReviewList({ context, filter, onBack, onFilterChange, rootTestID, state }: Readonly<{
  context: string;
  filter: AnswerReviewFilter;
  onBack: () => void;
  onFilterChange: (filter: AnswerReviewFilter) => void;
  rootTestID: string;
  state: AnswerReviewListState;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const backAction = { destinationLabel: t("Session result"), onPress: onBack };

  if (state.kind === "pending") {
    return <Screen backAction={backAction} edges={["top", "bottom"]}><AnswerReviewListLoadingSkeleton /></Screen>;
  }
  if (state.kind === "unavailable" || state.rows.length === 0) {
    const description = state.kind === "unavailable" ? state.description : t("No answers were submitted.");
    return <Screen backAction={backAction} edges={["top", "bottom"]}><ErrorState title={t("Answer review is unavailable")} description={description} actionLabel={t("Back to results")} onActionPress={onBack} /></Screen>;
  }

  const toRevisitCount = state.rows.filter(rowNeedsRevisit).length;
  const visibleRows = filterAnswerReviewRows(state.rows, filter);
  return (
    <Screen backAction={backAction} edges={["top", "bottom"]}>
      <View style={styles.root} testID={rootTestID}>
        <ScreenHeader context={context} title={t("Answer review")} />
        <PracticeSetupSegmentGroup accessibilityLabel={t("answerReview.filterLabel")} accessibilityRole="radiogroup">
          <PracticeSetupSegment label={t("answerReview.filter.all")} meta={String(state.rows.length)} onPress={() => onFilterChange("all")} selected={filter === "all"} testID={runtimeSelectors.answerReview.filter("all")} />
          <PracticeSetupSegment label={t("answerReview.filter.toRevisit")} meta={String(toRevisitCount)} onPress={() => onFilterChange("toRevisit")} selected={filter === "toRevisit"} testID={runtimeSelectors.answerReview.filter("toRevisit")} />
        </PracticeSetupSegmentGroup>
        {visibleRows.length === 0 ? (
          <View testID={runtimeSelectors.answerReview.empty()}>
            <EmptyState title={t("answerReview.emptyTitle")} description={t("answerReview.emptyDescription")} actionLabel={t("answerReview.showAll")} onActionPress={() => onFilterChange("all")} />
          </View>
        ) : (
          <View style={styles.rows}>
            {visibleRows.map((row) => <AnswerReviewListRow key={row.key} row={row} />)}
          </View>
        )}
      </View>
    </Screen>
  );
}

function AnswerReviewListRow({ row }: Readonly<{ row: AnswerReviewRow }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  // A title that already ends its sentence gets no second period in the screen-reader label.
  const label = `${t("Question")} ${row.number}: ${row.title}${/[.?!…:]$/u.test(row.title) ? "" : "."} ${row.badges.map((badge) => badge.label).join(", ")}`;
  return (
    <Pressable
      accessibilityLabel={inlineCodeLabel(label)}
      accessibilityRole="button"
      onPress={row.onPress}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
      testID={row.testID}
    >
      <Text key={`number:${fontScale}`} maxFontSizeMultiplier={2} style={styles.number}>{row.number}</Text>
      <View style={styles.copy}>
        <Text key={`title:${fontScale}`} ellipsizeMode="tail" maxFontSizeMultiplier={2} numberOfLines={2} style={styles.title}>{withInlineCode(row.title)}</Text>
        <View style={styles.badges}>
          {row.badges.map((badge) => <Badge key={badge.key} label={badge.label} tone={badgeTone(badge.outcome)} />)}
        </View>
      </View>
      <Icon color={styles.chevron.color} name="chevron-right" size={20} />
    </Pressable>
  );
}

/** Result colors only for result state (D10); unanswered stays neutral. */
function badgeTone(outcome: AnswerReviewOutcome): "danger" | "neutral" | "success" | "warning" {
  return outcome === "correct" ? "success" : outcome === "partial" ? "warning" : outcome === "incorrect" ? "danger" : "neutral";
}

export function AnswerReviewListLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const motion = useSkeletonGlassMotion();

  return (
    <View
      accessibilityLabel={t("Loading review…")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.root}
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.root}>
        <View style={styles.loadingHeading}>
          <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingContext, { height: 14 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingTitle, { height: 28 * textScale }]} />
        </View>
        <SkeletonShape motion={motion} style={[styles.loadingFilter, { minHeight: 54 * textScale }]} />
        <View style={styles.rows}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={styles.loadingRow}>
              <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingRowTitle, { height: 16 * textScale }]} />
              <SkeletonShape motion={motion} style={[styles.loadingLine, styles.loadingRowBadge, { height: 20 * textScale }]} />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  badges: { columnGap: spacing.sm, flexDirection: "row", flexWrap: "wrap", rowGap: spacing.xs },
  chevron: { color: palette.textSecondary },
  copy: { flex: 1, gap: spacing.sm, minWidth: 0 },
  loadingContext: { width: "38%" },
  loadingFilter: { backgroundColor: palette.progress.loadingTrack, borderColor: palette.border, borderRadius: radius.button, borderWidth: 1, width: "100%" },
  loadingHeading: { gap: spacing.sm },
  loadingLine: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill },
  loadingRow: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, gap: spacing.sm, minHeight: 72, padding: spacing.lg },
  loadingRowBadge: { width: "24%" },
  loadingRowTitle: { width: "82%" },
  loadingTitle: { width: "58%" },
  number: { ...typography.bodyStrong, color: palette.textSecondary, fontVariant: ["tabular-nums"], minWidth: 24, textAlign: "right" },
  pressed: { opacity: 0.84 },
  root: { gap: spacing.xl, width: "100%" },
  row: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.md, minHeight: 72, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rows: { gap: spacing.sm },
  title: { ...typography.bodyStrong, color: palette.textPrimary },
});
