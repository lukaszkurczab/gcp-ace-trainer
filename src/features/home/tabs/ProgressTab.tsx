import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";

import { Badge, Button, Card, ErrorState, Icon, IconButton, InfoBlock, ListRow, ProgressBar, SectionLabel, SkeletonShape, TabScreenName, useSkeletonGlassMotion } from "../../../components";
import { showSheetDialog } from "../../../components/SheetDialog";
import type { ProgressTrend } from "../../../application/learningPlan/progressOverviewProjection";
import type { ProgressEvidenceModel } from "../../../application/learningPlan/progressReadProjection";
import type { ActivitySessionRecord } from "../../../application/activityReadModels";
import type { GuidanceAction } from "../../../application/learningPlan";
import type { HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import type { TrackDisplay } from "../../../domain";
import { useAppPreferences, useThemedStyles } from "../../../preferences";
import type { AppColors } from "../../../theme";
import { radius, shadows, spacing, typography } from "../../../theme";
import { runtimeSelectors } from "../../../testing/runtimeSelectors";
import { buildProgressPlanPresentationModel, type ProgressPlanPresentationModel } from "../progressPlanPresentationModel";
import type { ActivityItem } from "./activityModel";
import { collapsedChapters, progressActivitySummary, progressChapters, progressFocus, progressGoal, shortDay, type ProgressChapterView, type ProgressFocus } from "./progressOverviewModel";
import { presentProgressEvidence } from "./progressTabModel";
import { ReadinessChecklistSection } from "./ReadinessChecklistSection";

const RECENT_ACTIVITY_COUNT = 5;

type ProgressTabProps = {
  activeTrack: TrackDisplay;
  evidence: ProgressEvidenceModel | null;
  evidenceError?: string | null;
  activityRecords: readonly ActivitySessionRecord[];
  onChangeTrack: () => void;
  onOpenActivity: () => void;
  onOpenActivityItem: (item: ActivityItem) => void;
  onOpenChapter: (nodeId: string) => void;
  onOpenGoal: () => void;
  onOpenGoals: () => void;
  onOpenPractice: () => void;
  onPracticeChapter: (nodeId: string) => void;
  onHomePlanAction: (action: GuidanceAction) => void;
  onRetryHomePlan?: () => void;
  homePlan?: HomePlanSnapshot | null;
};

export function ProgressLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const motion = useSkeletonGlassMotion();
  const line = (width: `${number}%`, height: number) => <SkeletonShape motion={motion} style={[styles.progressLoadingLine, { height: height * textScale, width }]} />;

  return (
    <View
      accessibilityLabel={t("Loading progress")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.progressLoading}
      testID="progress-loading-skeleton"
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.progressLoadingShapes}>
        <View style={styles.progressLoadingTrackSelector}>
          {line("56%", 14)}
          <SkeletonShape motion={motion} style={styles.progressLoadingChevron} />
        </View>
        <View style={styles.section}>
          {line("36%", 13)}
          <View style={[styles.progressLoadingCard, styles.progressLoadingFocusCard]}>
            {line("62%", 20)}
            {line("78%", 14)}
            {line("100%", 6)}
            <SkeletonShape motion={motion} style={styles.progressLoadingAction} />
          </View>
        </View>
        <View style={styles.section}>
          {line("44%", 13)}
          <View style={styles.progressLoadingCard}>
            <SkeletonShape motion={motion} style={styles.progressLoadingChart} />
          </View>
        </View>
        <View style={styles.section}>
          {line("30%", 13)}
          <View style={styles.progressLoadingCard}>
            {[0, 1, 2].map((row) => (
              <View key={row} style={styles.progressLoadingChapterRow}>
                {line("62%", 15)}
                {line("100%", 4)}
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** UI-72 (D17): what happened on the track — focus, trend, goal, chapters and the last sessions. */
export function ProgressTab({
  activeTrack,
  activityRecords,
  evidence,
  evidenceError,
  onChangeTrack,
  onOpenActivity,
  onOpenActivityItem,
  onOpenChapter,
  onOpenGoal,
  onOpenGoals,
  onOpenPractice,
  onPracticeChapter,
  onHomePlanAction,
  onRetryHomePlan,
  homePlan = null,
}: ProgressTabProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const { colors: palette, locale } = useAppPreferences();
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  if (evidence === null || evidenceError) return <ErrorState actionLabel={tCommon("Try again")} description={tCommon("We couldn't load your Patternly data. Check your connection and try again.")} fill={false} onActionPress={onRetryHomePlan} title={`${tCommon("Progress")} · ${tCommon("Unavailable")}`} />;
  const model = presentProgressEvidence(evidence, { activeTrackId: activeTrack.id, activityRecords }, evidence.capturedAt);
  const { overview } = model;
  const plan = buildProgressPlanPresentationModel({ snapshot: homePlan, activeTrackId: activeTrack.id, locale });
  const chapters = progressChapters({ trackId: activeTrack.id, overview, homePlan, t, tCommon });
  const focus = progressFocus({ chapters, homePlan, t });
  const recent = model.activity.slice(0, RECENT_ACTIVITY_COUNT);

  return (
    // A new text size remounts the content: iOS keeps the old text measurements and clips the labels.
    <View key={`progress:${fontScale}`} style={styles.root} testID={runtimeSelectors.progress.root()}>
      <TabScreenName title={tCommon("Progress")} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tCommon("Change track")}: ${tCommon(activeTrack.shortTitle)}`}
        onPress={onChangeTrack}
        style={({ pressed }) => [styles.trackSelector, pressed ? styles.pressed : null]}
        testID="patternly:progress:track-selector"
      >
        <Text maxFontSizeMultiplier={2} style={styles.trackSelectorText}>{tCommon(activeTrack.shortTitle)}</Text>
        <Icon color={palette.textPrimary} name="chevron-down" size={18} />
      </Pressable>

      <FocusCard dueReviewCount={model.reviewQueueCount} focus={focus} onOpenPractice={onOpenPractice} onPracticeChapter={onPracticeChapter} />

      {overview.trend ? <TrendCard trend={overview.trend} /> : null}

      <GoalCard homePlan={homePlan} onAction={onHomePlanAction} onOpenGoal={onOpenGoal} onOpenGoals={onOpenGoals} onRetry={onRetryHomePlan} plan={plan} />

      {activeTrack.familyId === "certification" ? <ReadinessChecklistSection trackId={activeTrack.id} homePlan={homePlan} activityRecords={activityRecords} evidence={evidence} /> : null}

      <ChapterList chapters={chapters} onOpenChapter={onOpenChapter} />

      {recent.length > 0 ? (
        <View style={styles.section} testID={runtimeSelectors.progress.activitySection()}>
          <SectionLabel title={tCommon("Recent activity")} />
          <Card style={styles.listCard}>
            {recent.map((item) => (
              <ListRow
                key={item.id}
                detail={progressActivitySummary(item, overview, locale, { t, tCommon })}
                onPress={() => onOpenActivityItem(item)}
                style={styles.listRow}
                testID={runtimeSelectors.activity.row(item.sessionId)}
                title={tCommon(item.modeTitle)}
                trailing={<Icon color={palette.textMuted} name="chevron-right" size={18} />}
                variant="grouped"
              />
            ))}
            <Button labelStyle={styles.linkLabel} onPress={onOpenActivity} testID={runtimeSelectors.progress.activity()} variant="ghost">{t("review.fit.showMore")}</Button>
          </Card>
        </View>
      ) : activityRecords.length > 0 ? (
        // Review 11.12: the global activity link only when another track has sessions; with none anywhere it leads to an empty list.
        <Button labelStyle={styles.linkLabel} onPress={onOpenActivity} testID={runtimeSelectors.progress.activity()} variant="ghost">{tCommon("View all activity")}</Button>
      ) : null}
    </View>
  );
}

function FocusCard({ dueReviewCount, focus, onOpenPractice, onPracticeChapter }: Readonly<{
  dueReviewCount: number;
  focus: ProgressFocus | null;
  onOpenPractice: () => void;
  onPracticeChapter: (nodeId: string) => void;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  const chapter = focus?.chapter ?? null;
  return (
    <View style={styles.section}>
      <SectionLabel title={tCommon("Current focus")} />
      <Card style={styles.card} testID={runtimeSelectors.progress.focus()}>
        <View style={styles.focusHeader}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.focusTitle}>{chapter ? chapter.title : t("progressOverview.allDone")}</Text>
          {chapter?.locked ? <Badge label={tCommon("Premium")} /> : null}
          {focus ? <IconButton accessibilityLabel={t("progressOverview.whyTitle")} icon="info-circle" onPress={() => showSheetDialog(t("progressOverview.whyTitle"), focus.reason)} testID={runtimeSelectors.progress.focusReason()} /> : null}
        </View>
        <Text maxFontSizeMultiplier={2} style={styles.bodyText}>{chapter ? chapter.summary : t("progressOverview.allDoneDetail")}</Text>
        {chapter && chapter.progress !== null ? <ProgressBar progress={chapter.progress} size="regular" tone={chapter.tone} trackVisible /> : null}
        {dueReviewCount > 0 ? <Text maxFontSizeMultiplier={2} style={styles.smallText}>{t("progressOverview.reviewsDue", { count: dueReviewCount })}</Text> : null}
        <Button onPress={() => { if (chapter) onPracticeChapter(chapter.nodeId); else onOpenPractice(); }} testID={runtimeSelectors.progress.focusAction()}>
          {chapter ? t("progressOverview.practice", { chapter: chapter.title }) : tCommon("Open Practice")}
        </Button>
      </Card>
    </View>
  );
}

const CHART = { bottom: 112, height: 128, left: 44, right: 282, top: 16, width: 290 } as const;
const chartY = (percent: number) => CHART.bottom - (percent * (CHART.bottom - CHART.top)) / 100;

function TrendCard({ trend }: Readonly<{ trend: ProgressTrend }>) {
  const styles = useThemedStyles(createStyles);
  const { colors, locale } = useAppPreferences();
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  const points = trend.points.map((point, index) => ({
    x: CHART.left + 6 + (index * (CHART.right - CHART.left - 12)) / Math.max(1, trend.points.length - 1),
    y: chartY(point.percent),
  }));
  const days = [trend.points[0]!, trend.points.at(-1)!].map((point) => shortDay(point.endedAt, locale));
  return (
    <View style={styles.section}>
      <SectionLabel title={tCommon("Effectiveness trend")} />
      <Card style={styles.card}>
        <View accessible accessibilityLabel={tCommon("Effectiveness trend: {{points}} percent", { points: trend.points.map((point) => point.percent).join(", ") })}>
          <View style={styles.chart}>
            <Svg height="100%" viewBox={`0 0 ${CHART.width} ${CHART.height}`} width="100%">
              {[100, 50, 0].map((percent) => <Line key={percent} stroke={colors.border} strokeWidth={1} x1={CHART.left} x2={CHART.right} y1={chartY(percent)} y2={chartY(percent)} />)}
              <Polyline fill="none" points={points.map((point) => `${point.x},${point.y}`).join(" ")} stroke={colors.primary} strokeWidth={2} />
              {points.map((point) => <Circle key={point.x} cx={point.x} cy={point.y} fill={colors.primary} r={3} />)}
            </Svg>
            {[100, 50, 0].map((percent) => <Text key={percent} maxFontSizeMultiplier={1.4} style={[styles.chartLabel, { top: `${(chartY(percent) / CHART.height) * 100}%` }]}>{`${percent}%`}</Text>)}
          </View>
          <View style={styles.chartDays}>
            {(days[0] === days[1] ? [days[0]] : days).map((day) => <Text key={day} maxFontSizeMultiplier={2} style={styles.chartDay}>{day}</Text>)}
          </View>
        </View>
        <Text maxFontSizeMultiplier={2} style={styles.smallText}>{t("progressOverview.trendCaption", { count: trend.responseCount })}</Text>
      </Card>
    </View>
  );
}

function GoalCard({ homePlan, onAction, onOpenGoal, onOpenGoals, onRetry, plan }: Readonly<{
  homePlan: HomePlanSnapshot | null;
  onAction: (action: GuidanceAction) => void;
  onOpenGoal: () => void;
  onOpenGoals: () => void;
  onRetry?: () => void;
  plan: ProgressPlanPresentationModel;
}>) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette, locale } = useAppPreferences();
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  let content: ReactNode;
  if (plan.kind === "unavailable") {
    content = (
      <View style={styles.section} testID={runtimeSelectors.progressPlan.unavailable(plan.reason)}>
        <InfoBlock accessibilityAlert body={t(`homePlan.unavailable.${plan.reason}`)} title={t("Progress plan unavailable")} tone="warning" />
        {onRetry ? <Button onPress={onRetry} testID={runtimeSelectors.targetDateGuidance.primary("progress")} variant="secondary">{t("Try again")}</Button> : null}
      </View>
    );
  } else {
    const goal = progressGoal({ plan, homePlan, locale, t, tCommon });
    const { action, label } = goal.row;
    content = (
      <Card style={[styles.card, styles.goalCard]} testID={runtimeSelectors.targetDateGuidance.root("progress")}>
        <View style={styles.goalCopy} testID={runtimeSelectors.targetDateGuidance.state("progress", plan.guidance.state)}>
          <Text maxFontSizeMultiplier={2} style={[styles.goalTitle, goal.warning ? styles.warningText : null]}>{goal.title}</Text>
          {goal.details.map((detail) => <Text key={detail} maxFontSizeMultiplier={2} style={styles.bodyText}>{detail}</Text>)}
        </View>
        <ListRow
          onPress={() => { if (action) onAction(action); else onOpenGoal(); }}
          style={styles.goalRow}
          testID={runtimeSelectors.progress.goal()}
          title={label}
          trailing={<Icon color={palette.textMuted} name="chevron-right" size={18} />}
          variant="grouped"
        />
      </Card>
    );
  }
  return (
    <View style={styles.section} testID={runtimeSelectors.progressPlan.root()}>
      <SectionLabel title={tCommon("Goal")} action={{ label: t("goals.all"), onPress: onOpenGoals, testID: runtimeSelectors.progress.allGoals() }} />
      {content}
    </View>
  );
}

function ChapterList({ chapters, onOpenChapter }: Readonly<{ chapters: readonly ProgressChapterView[]; onOpenChapter: (nodeId: string) => void }>) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  const { fontScale } = useWindowDimensions();
  const largeTextLayout = fontScale >= 1.8;
  const [showAll, setShowAll] = useState(false);
  const collapsed = collapsedChapters(chapters);
  const collapsible = collapsed.length < chapters.length;
  const shown = showAll ? chapters : collapsed;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <SectionLabel title={t("progressOverview.chapters")} />
        <Text maxFontSizeMultiplier={2} style={styles.sectionCount}>{t("progressOverview.countOf", { done: chapters.filter((chapter) => chapter.done).length, total: chapters.length })}</Text>
      </View>
      <Card style={styles.listCard} testID={runtimeSelectors.progressPlan.chapterList()}>
        {shown.map((chapter) => {
          const status = chapter.done ? t("planOutlook.chapter.done") : chapter.count;
          return (
            <Pressable
              key={chapter.nodeId}
              accessibilityLabel={[chapter.title, chapter.locked ? t("Premium access required") : null, chapter.summary].filter(Boolean).join(", ")}
              accessibilityRole="button"
              onPress={() => onOpenChapter(chapter.nodeId)}
              style={({ pressed }) => [styles.listRow, styles.chapterRow, pressed ? styles.pressed : null]}
              testID={runtimeSelectors.progress.node(chapter.nodeId)}
            >
              <View style={styles.chapterLine}>
                <View style={[styles.chapterCopy, largeTextLayout ? styles.chapterCopyLarge : null]}>
                  <Text maxFontSizeMultiplier={2} style={[styles.chapterTitle, largeTextLayout ? styles.chapterTitleLarge : null]}>{chapter.title}</Text>
                  {chapter.locked ? <Badge label={tCommon("Premium")} /> : null}
                  {status ? <Text maxFontSizeMultiplier={2} style={[styles.chapterStatus, chapter.done ? styles.successText : null]}>{status}</Text> : null}
                </View>
                <Icon color={palette.textMuted} name="chevron-right" size={18} />
              </View>
              {/* Owner report 11.12: a chapter with all its answers names what still blocks it instead of a bare "40/40". */}
              {chapter.blocker ? <Text maxFontSizeMultiplier={2} style={styles.smallText}>{chapter.blocker}</Text> : null}
              {!chapter.done && chapter.progress !== null ? <ProgressBar progress={chapter.progress} size="thin" tone={chapter.tone} trackVisible /> : null}
            </Pressable>
          );
        })}
        {collapsible ? (
          <Button labelStyle={styles.linkLabel} onPress={() => setShowAll((current) => !current)} variant="ghost">
            {showAll ? t("planOutlook.showFewerChapters") : t("planOutlook.showAllChapters", { count: chapters.length })}
          </Button>
        ) : null}
      </Card>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  progressLoading: { gap: spacing.lg, width: "100%" },
  progressLoadingShapes: { gap: 28, width: "100%" },
  progressLoadingLine: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill },
  progressLoadingTrackSelector: { alignItems: "center", backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: "row", gap: spacing.sm, justifyContent: "space-between", minHeight: 40, paddingHorizontal: spacing.md },
  progressLoadingChevron: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill, height: 14, width: 14 },
  progressLoadingCard: { backgroundColor: palette.surface, borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  progressLoadingFocusCard: { gap: spacing.md, paddingVertical: spacing.lg },
  progressLoadingAction: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.md, height: 48, width: "100%" },
  progressLoadingChart: { aspectRatio: CHART.width / CHART.height, backgroundColor: palette.progress.loadingTrack, borderRadius: radius.md, width: "100%" },
  progressLoadingChapterRow: { borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, gap: spacing.sm, justifyContent: "center", minHeight: 56 },
  root: { gap: 28 },
  trackSelector: { alignItems: "center", backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: "row", gap: spacing.sm, justifyContent: "space-between", minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  trackSelectorText: { ...typography.bodyStrong, color: palette.textSecondary, flexShrink: 1 },
  pressed: { opacity: 0.78 },
  section: { gap: 10 },
  sectionHeader: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "space-between" },
  sectionCount: { ...typography.sectionLabel, color: palette.textMuted, fontVariant: ["tabular-nums"] },
  card: { ...shadows.none, borderColor: palette.border },
  listCard: { ...shadows.none, borderColor: palette.border, gap: 0, paddingBottom: spacing.xs, paddingTop: 0 },
  listRow: { backgroundColor: "transparent", borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 0, paddingHorizontal: 0 },
  linkLabel: { color: palette.primary },
  bodyText: { color: palette.textSecondary, fontSize: 14, lineHeight: 20 },
  smallText: { color: palette.textSecondary, fontSize: 13, lineHeight: 18 },
  warningText: { color: palette.warning },
  successText: { color: palette.success, fontWeight: "600" },
  focusHeader: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  focusTitle: { ...typography.heading, color: palette.textPrimary, flex: 1, minWidth: 0 },
  chart: { aspectRatio: CHART.width / CHART.height, width: "100%" },
  chartLabel: { color: palette.textSecondary, fontSize: 11, fontVariant: ["tabular-nums"], left: 0, lineHeight: 14, marginTop: -7, position: "absolute" },
  chartDays: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "space-between", paddingLeft: `${(CHART.left / CHART.width) * 100}%` },
  chartDay: { color: palette.textSecondary, fontSize: 11, lineHeight: 14 },
  goalCard: { paddingBottom: 0 },
  goalCopy: { gap: spacing.xs },
  goalTitle: { ...typography.bodyStrong, color: palette.textPrimary },
  goalRow: { backgroundColor: "transparent", borderRadius: 0, borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 52, paddingHorizontal: 0 },
  chapterRow: { gap: spacing.sm, justifyContent: "center", minHeight: 56, paddingVertical: spacing.md },
  chapterLine: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  chapterCopy: { alignItems: "center", flex: 1, flexDirection: "row", gap: spacing.sm, minWidth: 0 },
  chapterCopyLarge: { alignItems: "flex-start", flexDirection: "column", gap: spacing.xs },
  chapterTitle: { color: palette.textPrimary, flex: 1, fontSize: 15, lineHeight: 21, minWidth: 0 },
  chapterTitleLarge: { flex: 0 },
  chapterStatus: { color: palette.textSecondary, flexShrink: 0, fontSize: 14, fontVariant: ["tabular-nums"], lineHeight: 20 },
});
