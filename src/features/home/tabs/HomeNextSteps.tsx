import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import type { HomePlanReady } from "../../../application/homePlanSnapshotReader";
import { Card, Icon, ListRow, ProgressBar, type IconName } from "../../../components";
import { SectionLabel } from "../../../components/SectionLabel";
import type { OtherGoalToday } from "../../../application/goalsOverview";
import { getTrackDisplay, type TrackId, type TrainingSession } from "../../../domain";
import { useAppPreferences, useThemedStyles } from "../../../preferences";
import { runtimeSelectors } from "../../../testing/runtimeSelectors";
import { spacing, type AppColors } from "../../../theme";
import { getTrackIconName } from "../../../components/trackIcon";
import { sessionModeTitle } from "../../practice/activeSessionConflict";
import { buildTodayWeek, currentChapterRow, pausedSessionPosition, trackChapterRows, type TodayWeek } from "./todayNextSteps";

type Props = Readonly<{
  homePlan: HomePlanReady | null;
  largeText: boolean;
  pausedSession: TrainingSession | null;
  /** Null when the paused session cannot be resumed from Today. */
  onResumePaused: (() => void) | null;
  /** Due reviews the plan card does not cover; 0 hides the row. */
  separateReviewCount: number;
  onReviewDue: () => void;
  onOpenProgress: () => void;
  /** UI-74: goals of other tracks still planned for today. */
  otherGoalsToday: readonly OtherGoalToday[];
  onSwitchTrack: (trackId: TrackId) => void;
  onOpenGoals: () => void;
}>;

/**
 * What Today offers under its decision card (owner, 12.12.2026: "Today looks empty"): an open session, due
 * reviews, the plan's week and the chapter in progress. Results and history stay on Progress (decision D3).
 */
export function HomeNextSteps({ homePlan, largeText, onOpenGoals, onOpenProgress, onResumePaused, onReviewDue, onSwitchTrack, otherGoalsToday, pausedSession, separateReviewCount }: Props) {
  const styles = useThemedStyles(createStyles);
  const { locale } = useAppPreferences();
  const { t } = useTranslation("common");
  const { t: tPlan } = useTranslation("learningPlan");
  const week = homePlan ? buildTodayWeek({ plan: homePlan, locale }) : null;
  const chapter = homePlan ? currentChapterRow(trackChapterRows({ ...homePlan, t: tPlan, tCommon: t }), homePlan.session.topicId) : null;
  const position = pausedSession ? pausedSessionPosition(pausedSession) : null;

  return (
    <>
      {otherGoalsToday.map(({ localTime, trackId }) => {
        const track = getTrackDisplay(trackId);
        return (
          <ActionRow
            key={trackId}
            action={tPlan("todayNext.switchTrack")}
            detail={tPlan("todayNext.plannedAt", { time: localTime })}
            icon={getTrackIconName(trackId)}
            largeText={largeText}
            onPress={() => onSwitchTrack(trackId)}
            testID={runtimeSelectors.home.alsoToday(trackId)}
            title={tPlan("todayNext.alsoToday", { track: t(track.shortTitle) })}
          />
        );
      })}
      {pausedSession && position && onResumePaused ? (
        <ActionRow
          action={t("Resume")}
          detail={tPlan(`todayNext.paused.${position.unit}`, { current: position.current, total: position.total })}
          icon="play"
          largeText={largeText}
          onPress={onResumePaused}
          testID={runtimeSelectors.home.pausedSession()}
          title={t(sessionModeTitle(pausedSession.modeId))}
        />
      ) : null}
      {separateReviewCount > 0 ? (
        <ActionRow
          action={t("Review")}
          detail={tPlan("todayNext.reviewsDetail")}
          icon="rotate-ccw"
          largeText={largeText}
          onPress={onReviewDue}
          testID={runtimeSelectors.home.dueReviews()}
          title={tPlan("homePlan.reviewsDue", { count: separateReviewCount })}
        />
      ) : null}
      {week ? <WeekCard largeText={largeText} onOpenGoals={onOpenGoals} week={week} /> : null}
      {chapter ? (
        <View style={styles.section}>
          <SectionLabel title={tPlan("todayNext.currentChapter")} action={{ label: t("Progress"), onPress: onOpenProgress }} />
          <Card style={styles.card} testID={runtimeSelectors.home.currentChapter()}>
            <View style={[styles.line, largeText ? styles.lineLarge : null]}>
              <Text maxFontSizeMultiplier={2} style={styles.title}>{chapter.title}</Text>
              <Text maxFontSizeMultiplier={2} style={styles.count}>{`${chapter.answered}/${chapter.required}`}</Text>
            </View>
            {chapter.blocker ? <Text maxFontSizeMultiplier={2} style={styles.detail}>{chapter.blocker}</Text> : null}
            <ProgressBar progress={chapter.progress} tone={chapter.state === "accuracy" ? "warning" : "primary"} trackVisible />
          </Card>
        </View>
      ) : null}
    </>
  );
}

function ActionRow({ action, detail, icon, largeText, onPress, testID, title }: Readonly<{ action: string; detail: string; icon: IconName; largeText: boolean; onPress: () => void; testID: string; title: string }>) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppPreferences();
  return (
    <ListRow
      accessibilityLabel={`${title}, ${detail}, ${action}`}
      detail={detail}
      leading={<Icon color={colors.accentTeal} name={icon} size={20} />}
      onPress={onPress}
      testID={testID}
      title={title}
      trailing={largeText
        ? <Icon color={colors.primary} name="chevron-right" size={18} />
        : <Text maxFontSizeMultiplier={2} style={styles.action}>{action}</Text>}
    />
  );
}

function WeekCard({ largeText, onOpenGoals, week }: Readonly<{ largeText: boolean; onOpenGoals: () => void; week: TodayWeek }>) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppPreferences();
  const { t } = useTranslation("common");
  const { t: tPlan } = useTranslation("learningPlan");
  const nextDay = week.next ? week.next.isToday ? t("Today") : week.next.label : null;
  const next = week.next && nextDay ? tPlan("todayNext.next", { when: week.next.time ? `${nextDay}, ${week.next.time}` : nextDay }) : null;
  return (
    <View style={styles.section}>
      <SectionLabel title={t("This week")} action={{ label: tPlan("goals.all"), onPress: onOpenGoals, testID: runtimeSelectors.home.allGoals() }} />
      <Card style={styles.card} testID={runtimeSelectors.home.planWeek()}>
        <View style={styles.week}>
          {week.days.map((day) => (
            <View
              key={day.date}
              accessible
              accessibilityLabel={[day.isToday ? t("Today") : day.accessibleLabel, tPlan(`todayNext.day.${day.state}`)].join(", ")}
              style={styles.day}
            >
              <View style={[styles.mark, day.state === "practiced" ? styles.markPracticed : day.state === "planned" ? styles.markPlanned : null]}>
                {day.state === "practiced" ? <Icon color={colors.surface} name="check" size={16} /> : day.state === "none" ? <View style={styles.dot} /> : null}
              </View>
              <Text adjustsFontSizeToFit maxFontSizeMultiplier={largeText ? 1.4 : 2} numberOfLines={1} style={[styles.dayLabel, day.isToday ? styles.dayLabelToday : null]}>{day.label}</Text>
            </View>
          ))}
        </View>
        {next ? <Text maxFontSizeMultiplier={2} style={styles.detail}>{next}</Text> : null}
      </Card>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  section: { gap: spacing.sm },
  card: { gap: spacing.md, padding: spacing.lg },
  line: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  lineLarge: { flexDirection: "column" },
  title: { color: palette.textPrimary, flexShrink: 1, fontSize: 14, fontWeight: "600", lineHeight: 20, minWidth: 0 },
  count: { color: palette.textSecondary, flexShrink: 0, fontSize: 13, fontVariant: ["tabular-nums"], fontWeight: "600", lineHeight: 20 },
  detail: { color: palette.textSecondary, fontSize: 13, lineHeight: 18 },
  action: { color: palette.primary, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  week: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", flex: 1, gap: spacing.xs, minWidth: 0 },
  mark: { alignItems: "center", borderRadius: 14, height: 28, justifyContent: "center", width: 28 },
  markPracticed: { backgroundColor: palette.primary },
  markPlanned: { borderColor: palette.primary, borderWidth: 1.5 },
  dot: { backgroundColor: palette.border, borderRadius: 3, height: 6, width: 6 },
  dayLabel: { color: palette.textSecondary, fontSize: 12, lineHeight: 16 },
  dayLabelToday: { color: palette.textPrimary, fontWeight: "700" },
});
