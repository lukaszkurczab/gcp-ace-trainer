import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

import { Badge, Button, Card, ErrorState, Icon, IconTile, InfoBlock, ProgressBar, SectionLabel, SkeletonShape, useSkeletonGlassMotion } from "../../../components";
import type { ProgressEvidenceModel } from "../../../application/learningPlan/progressReadProjection";
import type { ActivitySessionRecord } from "../../../application/activityReadModels";
import type { GuidanceAction } from "../../../application/learningPlan";
import type { HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import { completionCopy } from "../homePlanUiContract";
import { chapterWaitingSummary, collapsedChapterRows, planChapterRows, visibleGuidanceFacts, type PlanChapterRow } from "../planGuidanceCopy";
import { currentFocusEvidenceCopy, effectivenessTrendCopy, trackNodeEvidenceCopy } from "./progressEvidenceCopy";
import type { GoalRecord, TrackDisplay } from "../../../domain";
import { useAppPreferences, useThemedStyles, type AppLocale } from "../../../preferences";
import type { AppColors } from "../../../theme";
import { radius, shadows, spacing, typography } from "../../../theme";
import { runtimeSelectors } from "../../../testing/runtimeSelectors";
import {
  presentProgressEvidence,
  type ProgressAction,
  type ProgressTabActivityItem,
} from "./progressTabModel";
import { formatActivityDateLabel } from "./activityPresentation";
import type { ActivityItem } from "./activityModel";
import { buildProgressPlanPresentationModel, type ProgressPlanPresentationModel, type ProgressPlanReadyPresentation } from "../progressPlanPresentationModel";
import { getTrackRoadmapCatalog } from "../../practice/trackRoadmapCatalog";
import { ReadinessChecklistSection } from "./ReadinessChecklistSection";

type ProgressTabProps = {
  activeTrack: TrackDisplay;
  evidence: ProgressEvidenceModel | null;
  evidenceError?: string | null;
  activityRecords: readonly ActivitySessionRecord[];
  goal?: GoalRecord | null;
  onChangeTrack: () => void;
  onOpenActivity?: () => void;
  onOpenActivityItem?: (item: ActivityItem) => void;
  onOpenPractice?: () => void;
  onOpenGoal?: () => void;
  onHomePlanAction?: (action: GuidanceAction) => void;
  onRetryHomePlan?: () => void;
  onProgressAction?: (action: ProgressAction) => void;
  homePlan?: HomePlanSnapshot | null;
};

export function ProgressLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const largeLayout = fontScale >= 1.8;
  const motion = useSkeletonGlassMotion();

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
      <Text accessible={false} maxFontSizeMultiplier={2} style={styles.screenTitle}>{t("Progress")}</Text>
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.progressLoadingShapes}>
        <View style={styles.progressLoadingTrackSelector}>
          <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingTrackLabel, { height: 14 * textScale }]} />
          <SkeletonShape motion={motion} style={styles.progressLoadingChevron} />
        </View>
        <View style={styles.progressLoadingWeekSection}>
          <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingSectionLabel, { height: 12 * textScale }]} />
          <View style={styles.progressLoadingWeekCard}>
            <View style={styles.progressLoadingWeekCopy}>
              <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingWeekTitle, { height: 16 * textScale }]} />
              <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingWeekDetail, { height: 13 * textScale }]} />
            </View>
            <SkeletonShape motion={motion} style={styles.progressLoadingWeekBar} />
          </View>
        </View>
        <View style={styles.progressLoadingSection}>
          <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingSectionTitle, { height: 16 * textScale }]} />
          <View style={styles.progressLoadingFocusCard}>
            <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingFocusTitle, { height: 18 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingFocusStatus, { height: 13 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingFocusValue, { height: 36 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingFocusAction, { height: 16 * textScale }]} />
          </View>
        </View>
        <View style={styles.progressLoadingSection}>
          <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingSectionTitleShort, { height: 16 * textScale }]} />
          <View style={[styles.progressLoadingAttentionCard, largeLayout ? styles.progressLoadingAttentionCardLarge : null]}>
            <SkeletonShape motion={motion} style={styles.progressLoadingDot} />
            <View style={styles.progressLoadingAttentionCopy}>
              <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingAttentionTitle, { height: 15 * textScale }]} />
              <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingAttentionDetail, { height: 13 * textScale }]} />
            </View>
          </View>
        </View>
        <View style={styles.progressLoadingSection}>
          <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingSectionTitle, { height: 16 * textScale }]} />
          <View style={styles.progressLoadingEvidenceCard}>
            {[0, 1, 2].map((row) => (
              <View key={row} style={styles.progressLoadingEvidenceRow}>
                <SkeletonShape motion={motion} style={styles.progressLoadingEvidenceIcon} />
                <View style={styles.progressLoadingEvidenceCopy}>
                  <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingEvidenceTitle, { height: 15 * textScale }]} />
                  <SkeletonShape motion={motion} style={[styles.progressLoadingLine, styles.progressLoadingEvidenceDetail, { height: 12 * textScale }]} />
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/** Figma 09A-09G progress shell backed by the existing local evidence model. */
export function ProgressTab({
  activeTrack,
  activityRecords,
  evidence,
  evidenceError,
  goal = null,
  onChangeTrack,
  onOpenActivity,
  onOpenActivityItem,
  onOpenPractice,
  onOpenGoal,
  onHomePlanAction,
  onRetryHomePlan,
  onProgressAction,
  homePlan = null,
}: ProgressTabProps) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette, locale } = useAppPreferences();
  const { t } = useTranslation("common");
  if (evidence === null || evidenceError) return <ErrorState actionLabel={t("Try again")} description={t("We couldn't load your Patternly data. Check your connection and try again.")} fill={false} onActionPress={onRetryHomePlan} title={`${t("Progress")} · ${t("Unavailable")}`} />;
  const model = presentProgressEvidence(evidence, { activeTrackId: activeTrack.id, activityRecords }, evidence.capturedAt);
  const focus = model.algorithmsProgress?.currentFocus;
  const planPresentation = buildProgressPlanPresentationModel({ snapshot: homePlan, activeTrackId: activeTrack.id, locale });
  const planOffersGoalSetup = Boolean(onHomePlanAction) && planPresentation.kind !== "unavailable" && planPresentation.primaryAction?.kind === "set_goal";
  // D10: one primary action per screen — when the plan card leads with "Set a goal", the empty-state action is secondary.
  const emptyStateActionVariant = planOffersGoalSetup ? "secondary" : "primary";
  const focusTitle = focus?.title ?? model.performanceScores[0]?.label ?? activeTrack.shortTitle;
  const focusDescription = focus ? undefined : model.performanceScores[0]?.description;
  const focusProgress = focus?.showProgress ? focus.progressPercent : model.performanceScores[0]?.percent ?? 0;
  const focusAction = model.algorithmsProgress?.priority.primaryAction ?? model.reviewAction;
  const focusActionLabel = model.algorithmsProgress ? "Open Practice" : model.reviewActionLabel;
  const hasFocusEvidence = focus?.showProgress === true || model.performanceScores.length > 0;
  const algorithmEvidenceState = model.algorithmsProgress?.evidenceSummary.state;
  const compactProgressLayout = !model.hasData || (algorithmEvidenceState !== undefined && algorithmEvidenceState !== "established");
  const showNeedsAttention = !model.algorithmsProgress || algorithmEvidenceState !== "building" || model.reviewQueueCount > 0;
  const weeklyActivity = model.weeklyActivity;

  return (
    <View style={styles.root} testID={runtimeSelectors.progress.root()}>
      <View style={styles.header}>
        <Text maxFontSizeMultiplier={2} style={styles.screenTitle}>{t("Progress")}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("Change track")}: ${t(activeTrack.shortTitle)}`}
          onPress={onChangeTrack}
          style={({ pressed }) => [styles.trackSelector, pressed ? styles.pressed : null]}
          testID="patternly:progress:track-selector"
        >
          <Text maxFontSizeMultiplier={2} style={styles.trackSelectorText}>{t(activeTrack.shortTitle)}</Text>
          <Icon color={palette.textPrimary} name="chevron-down" size={18} />
        </Pressable>
      </View>

      <ProgressPlanSection model={planPresentation} onAction={onHomePlanAction} onRetry={onRetryHomePlan} />

      {activeTrack.familyId === "certification" ? <ReadinessChecklistSection trackId={activeTrack.id} homePlan={homePlan} activityRecords={activityRecords} evidence={evidence} /> : null}

      {model.hasData ? (
        <View style={[styles.weekSection, compactProgressLayout ? styles.emptyWeekSection : null]}>
          <SectionLabel title={t("This week")} />
          <Card style={[styles.weekCard, compactProgressLayout ? styles.emptyWeekCard : null]}>
            <View style={styles.weekHeader}>
              <View style={styles.weekCopy}>
                <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={2} style={styles.weekTitle}>{weeklyActivity.kind === "ready" ? t("progress.week.completedSessions", { count: weeklyActivity.completedSessionCount }) : t("progress.week.unavailable")}</Text>
                <Text maxFontSizeMultiplier={2} style={styles.weekDetail}>{t("progress.week.selectedTrack")}</Text>
              </View>
            </View>
            {model.reviewQueueCount > 0 ? <Text maxFontSizeMultiplier={2} style={styles.weekAction}>{t(model.reviewQueueCopy, model.reviewQueueCopyParams)}</Text> : null}
            {onOpenGoal && !planOffersGoalSetup ? <Pressable accessibilityRole="button" accessibilityLabel={t(goal ? "Manage learning goal" : "Set a learning goal")} onPress={onOpenGoal} style={({ pressed }) => [styles.weekGoalAction, pressed ? styles.pressed : null]} testID={runtimeSelectors.progress.goal()}><Text maxFontSizeMultiplier={2} style={styles.weekAction}>{t(goal ? "Manage goal" : "Set a goal")}</Text></Pressable> : null}
          </Card>
        </View>
      ) : null}

      {!model.hasData ? (
        <>
        <View style={styles.emptyProgressState}>
          <View style={styles.emptyProgressIcon}>
            <Icon color={palette.primary} name="progress" size={24} />
          </View>
          <Text maxFontSizeMultiplier={2} style={styles.emptyProgressTitle}>{t(model.emptyState.title)}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.emptyProgressDescription}>{t(model.emptyState.description)}</Text>
          {model.algorithmsProgress && onProgressAction ? (
            <Button onPress={() => onProgressAction(model.algorithmsProgress!.priority.primaryAction)} variant={emptyStateActionVariant}>
              {t("Open Practice")}
            </Button>
          ) : model.emptyState.reviewAction && model.reviewAction && onProgressAction ? (
            <Button onPress={() => onProgressAction(model.reviewAction!)} variant={emptyStateActionVariant}>
              {t(model.reviewActionLabel)}
            </Button>
          ) : onOpenPractice ? (
            <Button onPress={onOpenPractice} variant={emptyStateActionVariant}>
              {t("Open Practice")}
            </Button>
          ) : null}
          {onOpenGoal && !planOffersGoalSetup ? (
            <Button onPress={onOpenGoal} testID={runtimeSelectors.progress.goal()} variant="ghost">
              {t(goal ? "Manage goal" : "Set a goal")}
            </Button>
          ) : null}
          {/* Review 11.12: the global activity link only when another track has sessions; with none anywhere it leads to an empty list. */}
          {onOpenActivity && model.activity.length === 0 && activityRecords.length > 0 ? (
            <Button labelStyle={styles.activityLink} onPress={onOpenActivity} testID={runtimeSelectors.progress.activity()} variant="ghost">
              {t("View all activity")}
            </Button>
          ) : null}
        </View>
        {model.activity.length > 0 ? <ActivitySection items={model.activity} locale={locale} onOpenActivity={onOpenActivity} onOpenActivityItem={onOpenActivityItem} /> : null}
        </>
      ) : (
        <>
          <View style={styles.section}>
            <SectionLabel title={t("Current focus")} />
            <Card style={styles.focusCard}>
              <Text maxFontSizeMultiplier={2} style={styles.focusTitle}>{t(focusTitle)}</Text>
              {focusDescription ? <Text maxFontSizeMultiplier={2} style={styles.focusEvidenceDetail}>{t(focusDescription)}</Text> : null}
              {focus && model.algorithmsProgress ? (
                <>
                  <Text maxFontSizeMultiplier={2} style={styles.focusStatus}>{t(model.algorithmsProgress.evidenceSummary.currentFocus.label)}</Text>
                  {model.algorithmsProgress.evidenceSummary.currentFocus.percent !== undefined ? (
                    <>
                      <Text maxFontSizeMultiplier={2} style={styles.focusPercent}>{`${model.algorithmsProgress.evidenceSummary.currentFocus.percent}%`}</Text>
                      <Text maxFontSizeMultiplier={2} style={styles.focusEvidenceDetail}>{currentFocusEvidenceCopy(model.algorithmsProgress.evidenceSummary.currentFocus, t)}</Text>
                    </>
                  ) : (
                    <Text maxFontSizeMultiplier={2} style={styles.focusEvidenceDetail}>{currentFocusEvidenceCopy(model.algorithmsProgress.evidenceSummary.currentFocus, t)}</Text>
                  )}
                </>
              ) : focus ? (
                <>
                  <Text maxFontSizeMultiplier={2} style={styles.focusStatus}>{t(focus.statusLabel)}</Text>
                  <Text maxFontSizeMultiplier={2} style={styles.focusEvidenceDetail}>{`${t("Items practiced")}: ${focus.practicedLabel}`}</Text>
                </>
              ) : hasFocusEvidence ? (
                <Text maxFontSizeMultiplier={2} style={styles.focusPercent}>{focusProgress}%</Text>
              ) : (
                <Text maxFontSizeMultiplier={2} style={styles.focusEmpty}>{t("No evidence yet")}</Text>
              )}
              {focusAction && onProgressAction ? (
                <Button labelStyle={styles.focusActionLabel} onPress={() => onProgressAction(focusAction)} variant="ghost">
                  {t(focusActionLabel)}
                </Button>
              ) : null}
            </Card>
          </View>

          {model.algorithmsProgress?.evidenceSummary.state === "building" ? (
            <Card style={styles.evidenceBuildingCard}>
              <Text maxFontSizeMultiplier={2} style={styles.evidenceBuildingTitle}>{t("Evidence is building")}</Text>
              <Text maxFontSizeMultiplier={2} style={styles.evidenceBuildingDetail}>{t(model.algorithmsProgress.evidenceSummary.buildingCopy ?? "More practice is needed before recurring patterns can be identified.")}</Text>
            </Card>
          ) : null}

          {showNeedsAttention ? <View style={styles.section}>
              <SectionLabel title={t("Needs attention")} />
              {model.reviewQueueCount > 0 ? (
                <Card style={styles.attentionCard}>
                  <View style={styles.attentionTitleRow}>
                    <View style={styles.attentionDot} />
                    <Text maxFontSizeMultiplier={2} style={styles.attentionTitle}>{t("Review")}</Text>
                  </View>
                  <Text maxFontSizeMultiplier={2} style={styles.attentionDetail}>{t(model.reviewQueueCopy, model.reviewQueueCopyParams)}</Text>
                  {model.reviewAction && onProgressAction ? (
                    <Button labelStyle={styles.attentionActionLabel} onPress={() => onProgressAction(model.reviewAction!)} variant="ghost">
                      {t(model.reviewActionLabel)}
                    </Button>
                  ) : null}
                </Card>
              ) : (
                <Card style={styles.emptyAttentionCard}>
                  <Text maxFontSizeMultiplier={2} style={styles.attentionTitle}>{t("Nothing needs attention")}</Text>
                  <Text maxFontSizeMultiplier={2} style={styles.attentionDetail}>{t("Keep practicing to build local evidence for this track.")}</Text>
                </Card>
              )}
            </View> : null}

          {model.algorithmsProgress ? (
            <AlgorithmsEvidenceSection
              activity={model.activity}
              locale={locale}
              model={model.algorithmsProgress}
              onOpenActivity={onOpenActivity}
              onOpenActivityItem={onOpenActivityItem}
              onProgressAction={onProgressAction}
            />
          ) : (
            <>
              <ActivitySection items={model.activity} onOpenActivity={onOpenActivity} onOpenActivityItem={onOpenActivityItem} locale={locale} />
              <PerformanceEvidenceSection scores={model.performanceScores} trackFamily={activeTrack.familyId} />
            </>
          )}
        </>
      )}
    </View>
  );
}

function ProgressPlanSection({ model, onAction, onRetry }: Readonly<{
  model: ProgressPlanPresentationModel;
  onAction?: (action: GuidanceAction) => void;
  onRetry?: () => void;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("learningPlan");
  const { t: tCommon } = useTranslation("common");
  const { colors: palette } = useAppPreferences();
  const { fontScale } = useWindowDimensions();
  const largeTextLayout = fontScale >= 1.8;
  const [showAllChapters, setShowAllChapters] = useState(false);

  if (model.kind === "unavailable") {
    return (
      <View style={styles.planSection} testID={runtimeSelectors.progressPlan.root()}>
        <View testID={runtimeSelectors.progressPlan.unavailable(model.reason)}>
          <InfoBlock
            accessibilityAlert
            body={t(`homePlan.unavailable.${model.reason}`)}
            testID={runtimeSelectors.targetDateGuidance.state("progress", "unavailable")}
            title={t("Progress plan unavailable")}
            tone="warning"
          />
          {onRetry ? <Button onPress={onRetry} testID={runtimeSelectors.targetDateGuidance.primary("progress")}>{t("Try again")}</Button> : null}
        </View>
      </View>
    );
  }

  const factSelector = {
    requiredPace: "required-pace",
    actualPace: "actual-pace",
    forecast: "forecast",
    target: "target",
  } as const;
  const action = model.primaryAction;
  const secondary = model.secondaryAction;
  const railColor = planToneColor(model.guidance.tone, palette);
  // UI-11: one number and a bar for the completion rule, then the chapters as rows.
  const completion = model.kind === "ready" && model.completion.kind !== "unknown" ? model.completion : null;
  const chapterRows = completion && model.kind === "ready" ? planChapterRows({
    chapters: completion.chapters,
    chapterAccess: model.chapterAccess,
    pathOrder: getTrackRoadmapCatalog(model.trackId).map((node) => node.id),
    titleOf: (nodeId) => {
      const title = getTrackRoadmapCatalog(model.trackId).find((node) => node.id === nodeId)?.title;
      return title === undefined ? undefined : tCommon(title);
    },
    t,
    tCommon,
  }) : [];
  const shownChapterRows = showAllChapters ? chapterRows : collapsedChapterRows(chapterRows);
  const answered = completion ? Math.min(completion.qualifyingAttemptCount, completion.requiredAttemptCount) : 0;
  const waitingSummary = chapterWaitingSummary(chapterRows, t);

  return (
    <View style={styles.planSection} testID={runtimeSelectors.progressPlan.root()}>
      <SectionLabel title={t("Target outlook")} />
      <Card style={styles.planCard} testID={runtimeSelectors.targetDateGuidance.root("progress")}>
        {railColor ? <View pointerEvents="none" style={[styles.planStatusRail, { backgroundColor: railColor }]} /> : null}
        <View style={styles.planHeader} testID={runtimeSelectors.targetDateGuidance.state("progress", model.guidance.state)}>
          <Text maxFontSizeMultiplier={2} style={styles.planState}>{model.guidance.stateLabel}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.planMessage} testID={runtimeSelectors.targetDateGuidance.reason("progress", model.guidance.reason)}>{model.guidance.message}</Text>
        </View>

        {model.kind === "ready" && completion ? (
          <View style={styles.planCompletion} testID={runtimeSelectors.progressPlan.completion(completion.kind)}>
            <Text maxFontSizeMultiplier={2} style={styles.planCompletionValue}>{t("{{completed}} of {{required}} chapters complete", { completed: completion.completedChapterCount, required: completion.requiredChapterCount })}</Text>
            {waitingSummary ? <Text maxFontSizeMultiplier={2} style={styles.planCompletionWaiting}>{waitingSummary}</Text> : null}
            <ProgressBar progress={answered / completion.requiredAttemptCount} size="thick" tone="primary" trackVisible />
            <Text maxFontSizeMultiplier={2} style={styles.planCompletionDetail}>{t("planOutlook.answers", { answered, required: completion.requiredAttemptCount })}</Text>
            <View style={styles.planChapterList} testID={runtimeSelectors.progressPlan.chapterList()}>
              {shownChapterRows.map((row, index) => (
                <View
                  key={row.nodeId}
                  accessible
                  accessibilityLabel={[row.title, chapterStatusLabel(row, t), row.access === "locked" ? t("Premium access required") : null, row.note].filter(Boolean).join(", ")}
                  style={[styles.planChapterRow, index === shownChapterRows.length - 1 ? styles.planChapterRowLast : null]}
                >
                  <View style={[styles.planChapterLine, largeTextLayout ? styles.planChapterLineLarge : null]}>
                    <Text maxFontSizeMultiplier={2} style={styles.planChapterTitle}>{row.title}</Text>
                    <View style={styles.planChapterStatus}>
                      {row.access === "locked" ? <Badge label={tCommon("Premium")} /> : null}
                      {row.complete ? (
                        <>
                          <Icon color={palette.success} name="check" size={18} />
                          <Text maxFontSizeMultiplier={2} style={styles.planChapterDone}>{t("planOutlook.chapter.done")}</Text>
                        </>
                      ) : row.state === "building" ? <Text maxFontSizeMultiplier={2} style={styles.planChapterCount}>{`${row.answered}/${row.required}`}</Text> : null}
                    </View>
                  </View>
                  {/* Owner report 11.12: a chapter with all its answers names what still blocks it instead of a bare "40/40". */}
                  {row.blocker ? <Text maxFontSizeMultiplier={2} style={styles.planChapterBlocker}>{row.blocker}</Text> : null}
                  {/* UI-11: each chapter row has its own bar; Premium chapters are greyed, finished ones green, low accuracy amber. */}
                  <ProgressBar progress={row.progress} size="thin" tone={chapterBarTone(row)} trackVisible />
                  {row.note ? <Text maxFontSizeMultiplier={2} style={styles.planChapterNote}>{row.note}</Text> : null}
                </View>
              ))}
            </View>
            {chapterRows.length > shownChapterRows.length || showAllChapters ? (
              <Button onPress={() => setShowAllChapters((current) => !current)} variant="ghost">
                {showAllChapters ? t("planOutlook.showFewerChapters") : t("planOutlook.showAllChapters", { count: chapterRows.length })}
              </Button>
            ) : null}
          </View>
        ) : model.kind === "ready" ? (
          <View style={styles.planCompletion} testID={runtimeSelectors.progressPlan.completion("unknown")}>
            <Text maxFontSizeMultiplier={2} style={styles.planCompletionDetail}>{completionCopy({ completionState: model.completion }, t)}</Text>
          </View>
        ) : null}

        {model.kind === "ready" && model.activeSession ? (
          <InfoBlock
            body={t("Continue your active session.")}
            testID={runtimeSelectors.progressPlan.activeSession()}
            title={t("Active session")}
            tone="neutral"
          />
        ) : null}

        {model.kind === "ready" ? <View style={styles.planFacts}>
          {visibleGuidanceFacts(model.guidance).map((fact) => (
            <View key={fact.key} style={[styles.planFact, largeTextLayout ? styles.planFactLarge : null]} testID={runtimeSelectors.targetDateGuidance.fact(factSelector[fact.key])}>
              <Text maxFontSizeMultiplier={2} style={styles.planFactLabel}>{fact.label}</Text>
              <Text maxFontSizeMultiplier={2} style={[styles.planFactValue, largeTextLayout ? styles.planFactValueLarge : null]}>{fact.value}</Text>
            </View>
          ))}
          <View style={[styles.planFact, styles.planFactLast, largeTextLayout ? styles.planFactLarge : null]} testID={runtimeSelectors.progressPlan.session()}>
            <Text maxFontSizeMultiplier={2} style={styles.planFactLabel}>{t("Your learning rhythm")}</Text>
            <Text maxFontSizeMultiplier={2} style={[styles.planFactValue, largeTextLayout ? styles.planFactValueLarge : null]}>{`${tCommon(model.session.areaLabel)} · ${t("{{count}} question", { count: model.session.sessionLength })}`}</Text>
          </View>
        </View> : null}

        {action && onAction ? <Button onPress={() => onAction(action)} testID={runtimeSelectors.targetDateGuidance.primary("progress")}>{model.guidance.primaryLabel}</Button> : null}
        {secondary && onAction ? <Button onPress={() => onAction(secondary)} testID={runtimeSelectors.targetDateGuidance.secondary()} variant="secondary">{model.guidance.secondaryLabel}</Button> : null}
        {/* Goal edit path (11.12.2026): no standing "Edit schedule" here; Progress has one goal entry ("Manage goal") and the schedule is a row of the goal screen. Guidance actions above stay contextual. */}
      </Card>
    </View>
  );
}

function chapterStatusLabel(row: PlanChapterRow, t: (key: string, options?: Record<string, unknown>) => string): string {
  if (row.complete) return t("Chapter complete");
  return row.blocker ?? t("planOutlook.answers", { answered: row.answered, required: row.required });
}

function chapterBarTone(row: PlanChapterRow): "primary" | "success" | "warning" | "muted" {
  if (row.access === "locked") return "muted";
  if (row.complete) return "success";
  // D10: amber only for a result below the bar (accuracy); missing answers are an ordinary state.
  return row.state === "accuracy" ? "warning" : "primary";
}

/** D10: the rail marks a result state only (success, warning, danger); neutral and paused plans have none. */
function planToneColor(tone: ProgressPlanReadyPresentation["guidance"]["tone"], palette: AppColors): string | null {
  if (tone === "positive") return palette.success;
  if (tone === "warning") return palette.warning;
  if (tone === "danger") return palette.danger;
  return null;
}

function ActivitySection({ items, locale, onOpenActivity, onOpenActivityItem }: Readonly<{ items: readonly ProgressTabActivityItem[]; locale: AppLocale; onOpenActivity?: () => void; onOpenActivityItem?: (item: ActivityItem) => void }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const groups = ["Today", "Yesterday", "This week", "Earlier"] as const;
  return (
    <View style={styles.section} testID={runtimeSelectors.progress.activitySection()}>
      <SectionLabel action={onOpenActivity ? { label: t("View all activity"), onPress: onOpenActivity, testID: runtimeSelectors.progress.activity() } : undefined} title={t("Recent activity")} />
      {items.length > 0 ? groups.map((group) => {
        const groupItems = items.filter((item) => item.group === group);
        if (groupItems.length === 0) return null;
        return (
          <View key={group} style={styles.activityGroup}>
            <Text maxFontSizeMultiplier={2} style={styles.activityGroupLabel}>{t(group)}</Text>
            <View style={styles.activityRows}>
              {groupItems.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityLabel={`${t(item.modeTitle)}, ${t(item.trackTitle)}`}
                  accessibilityRole={onOpenActivityItem || onOpenActivity ? "button" : undefined}
                  onPress={item.interaction.kind === "open_result" && onOpenActivityItem ? () => onOpenActivityItem(item) : onOpenActivity}
                  style={({ pressed }) => [styles.activityRow, index === groupItems.length - 1 ? styles.activityRowLast : null, pressed ? styles.pressed : null]}
                  testID={runtimeSelectors.activity.row(item.sessionId)}
                >
                  <IconTile iconSize={20} name={item.icon} size={36} tone={activityTone(item.status)} />
                  <View style={styles.activityCopy}>
                    <Text maxFontSizeMultiplier={2} style={styles.activityTitle}>{t(item.modeTitle)}</Text>
                    <Text maxFontSizeMultiplier={2} style={styles.activityDetail}>{[t(item.trackTitle), item.scopeLabel].filter(Boolean).join(" · ")}</Text>
                    <Text maxFontSizeMultiplier={2} style={styles.activityDetail}>{`${activityCountLabel(item, t)} · ${item.duration}`}</Text>
                    <Text maxFontSizeMultiplier={2} style={[styles.activityDetail, item.status === "completed" ? null : styles.activityStatusDetail]}>{`${t(item.statusLabel)} · ${formatActivityDateLabel(item.dateLabel, locale, t)}`}</Text>
                  </View>
                  {item.interaction.kind === "open_result" || onOpenActivity ? <Icon color={styles.activityChevron.color} name="chevron-right" size={18} /> : null}
                </Pressable>
              ))}
            </View>
          </View>
        );
      }) : (
        <Card style={styles.emptyActivityCard}>
          <Text maxFontSizeMultiplier={2} style={styles.activityTitle}>{t("No activity yet")}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.activityDetail}>{t("Complete a practice session to see it in Activity.")}</Text>
        </Card>
      )}
    </View>
  );
}

function activityCountLabel(item: ProgressTabActivityItem, translate: (value: string) => string): string {
  if (item.answerCount === item.totalCount) return `${item.totalCount} ${translate(item.totalCount === 1 ? "item" : "items")}`;
  if (item.status === "ended-early") return `${item.answerCount} ${translate("of")} ${item.totalCount} ${translate("answered")}`;
  return `${item.answerCount} ${translate("answered")} · ${Math.max(0, item.totalCount - item.answerCount)} ${translate("unanswered")}`;
}

/** UI-19 (D10): the tile is the track's teal; "Ended early" and "Time expired" are said by the status text, not by a red or amber tile. */
function activityTone(_status: ProgressTabActivityItem["status"]): "primary" {
  return "primary";
}

function AlgorithmsEvidenceSection({
  activity,
  locale,
  onOpenActivityItem,
  model,
  onOpenActivity,
  onProgressAction,
}: Readonly<{
  activity: readonly ProgressTabActivityItem[];
  locale: AppLocale;
  model: NonNullable<ReturnType<typeof presentProgressEvidence>["algorithmsProgress"]>;
  onOpenActivity?: () => void;
  onOpenActivityItem?: (item: ActivityItem) => void;
  onProgressAction?: (action: ProgressAction) => void;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const [showAllTrackNodes, setShowAllTrackNodes] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const { fontScale } = useWindowDimensions();
  // UI-19: only track areas with evidence are listed (each with its count); none at all is one message, not empty rows.
  const evidencedNodes = model.trackNodes.filter((node) => node.responseCount > 0);
  const trackNodes = showAllTrackNodes ? evidencedNodes : evidencedNodes.slice(0, 4);
  return (
    <View style={styles.section}>
      <SectionLabel title={t("Effectiveness trend")} />
      <Text maxFontSizeMultiplier={2} style={styles.trendCopy}>{effectivenessTrendCopy(model.effectivenessTrend, t)}</Text>
      {model.effectivenessTrend.available ? <TrendChart points={model.effectivenessTrend.points} /> : null}

      {/* UI-19: the expand toggle is the same link-style header action as "View all activity". */}
      <SectionLabel action={evidencedNodes.length > 4 ? { label: t(showAllTrackNodes ? "Show fewer track areas" : "View all track evidence"), onPress: () => setShowAllTrackNodes((current) => !current) } : undefined} title={t("Across this track")} />
      {trackNodes.length === 0 ? <Text maxFontSizeMultiplier={2} style={styles.trendCopy}>{t("Complete a focused session to build track-aware evidence here.")}</Text> : <View style={styles.trackEvidenceCard}>
        {trackNodes.map((node, index) => (
          <View key={node.id} style={[styles.trackEvidenceRow, index === trackNodes.length - 1 ? styles.trackEvidenceRowLast : null]} testID={runtimeSelectors.progress.node(node.id)}>
            <View style={styles.trackEvidenceCopy}>
              <Text maxFontSizeMultiplier={2} style={styles.trackEvidenceTitle}>{t(node.title)}</Text>
              <Text maxFontSizeMultiplier={2} style={styles.trackEvidenceDetail}>{trackNodeEvidenceCopy(node, t)}</Text>
            </View>
          </View>
        ))}
      </View>}

      <ActivitySection items={activity} locale={locale} onOpenActivity={onOpenActivity} onOpenActivityItem={onOpenActivityItem} />

      <View style={styles.diagnosticsCard}>
        <View style={[styles.diagnosticsHeader, fontScale >= 1.3 ? styles.diagnosticsHeaderLarge : null]}>
          <View style={styles.diagnosticsCopy}>
            <Text maxFontSizeMultiplier={2} style={styles.diagnosticsTitle}>{t(model.diagnostics.title)}</Text>
          </View>
          <Button labelStyle={styles.linkActionLabel} onPress={() => setShowDiagnostics((current) => !current)} variant="ghost">{t(showDiagnostics ? model.diagnostics.hideActionLabel : model.diagnostics.showActionLabel)}</Button>
        </View>
        {showDiagnostics ? <View style={styles.diagnosticsDetails}>
          <Text maxFontSizeMultiplier={2} style={styles.diagnosticsText}>{`${t("Attempt outcomes")}: ${formatDiagnosticFacts(model.diagnostics.outcomeSummary)}`}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.diagnosticsText}>{`${t("Detected mistake patterns")}: ${model.diagnostics.mistakePatterns === null ? t("Unavailable") : model.diagnostics.mistakePatterns.length ? model.diagnostics.mistakePatterns.join(" · ") : t("No repeated mistake patterns detected yet.")}`}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.diagnosticsText}>{`${t("Roadmap state")}: ${formatDiagnosticFacts(model.diagnostics.roadmapFacts)}`}</Text>
        </View> : null}
      </View>
    </View>
  );
}

function TrendChart({ points }: Readonly<{
  points: readonly number[];
}>) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppPreferences();
  const { t } = useTranslation("common");
  return (
    <View accessible accessibilityLabel={t("Effectiveness trend: {{points}} percent", { points: points.join(", ") })} style={styles.trendChart}>
          <View style={styles.trendReferenceLineTop} />
          <View style={styles.trendReferenceLineMiddle} />
          <Svg height={130} viewBox="0 0 290 130" width="100%">
            <Polyline fill="none" points={formatTrendPoints(points)} stroke={colors.progress.chartLine} strokeWidth={2} />
            {points.map((point, index) => {
              const coordinate = trendPointCoordinate(point, index, points.length);
              return <Circle key={`${point}-${index}`} cx={coordinate.x} cy={coordinate.y} fill={colors.progress.chartPoint} r={3} />;
            })}
          </Svg>
          <View style={styles.trendAxisLabels}>
            <Text maxFontSizeMultiplier={2} style={styles.trendAxisLabel}>{t("Earlier")}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.trendAxisLabel}>{t("Recent")}</Text>
          </View>
    </View>
  );
}

function formatTrendPoints(points: readonly number[]): string {
  return points.map((point, index) => {
    const coordinate = trendPointCoordinate(point, index, points.length);
    return `${coordinate.x},${coordinate.y}`;
  }).join(" ");
}

function trendPointCoordinate(value: number, index: number, count: number): { x: number; y: number } {
  const x = count <= 1 ? 145 : 8 + (index * 274) / (count - 1);
  const y = 112 - (Math.max(0, Math.min(100, value)) * 88) / 100;
  return { x, y };
}

function PerformanceEvidenceSection({ scores, trackFamily }: Readonly<{ scores: readonly { correct: number; description?: string; detail?: string; id: string; label: string; percent: number; total: number }[]; trackFamily: string }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const largeTextLayout = fontScale >= 1.8;
  return (
    <View style={styles.section}>
      <SectionLabel title={t("Performance evidence")} />
      {scores.length > 0 ? scores.map((score) => <Card key={score.id} style={styles.evidenceRow}><View style={[styles.evidenceRowHeader, largeTextLayout ? styles.evidenceRowHeaderLargeText : null]}><IconTile name={trackFamily === "certification" ? "cloud" : "route"} tone="info" /><View style={styles.roadmapCopy}><Text maxFontSizeMultiplier={2} style={styles.roadmapTitle}>{t(score.label)}</Text>{score.description ? <Text maxFontSizeMultiplier={2} style={styles.evidenceDetail}>{t(score.description)}</Text> : null}<Text maxFontSizeMultiplier={2} style={styles.evidenceDetail}>{t(score.detail ?? `${score.correct}/${score.total} correct`)}</Text></View><Text maxFontSizeMultiplier={2} style={styles.evidencePercent}>{score.percent}%</Text></View><ProgressBar progress={score.percent / 100} tone="primary" /></Card>) : <Card style={styles.emptyEvidenceCard}><Text maxFontSizeMultiplier={2} style={styles.roadmapTitle}>{t("No evidence yet")}</Text><Text maxFontSizeMultiplier={2} style={styles.evidenceDetail}>{t("Complete a focused session to build track-aware evidence here.")}</Text></Card>}
    </View>
  );
}

function formatDiagnosticFacts(facts: readonly { label: string; value: number | string }[]): string {
  return facts.map((fact) => `${fact.label}: ${fact.value}`).join(" · ");
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  progressLoading: {
    gap: spacing.lg,
    width: "100%",
  },
  progressLoadingShapes: {
    gap: spacing.xl,
    width: "100%",
  },
  progressLoadingLine: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
  },
  progressLoadingTrackSelector: {
    alignItems: "center",
    backgroundColor: palette.surfaceInput,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  progressLoadingTrackLabel: {
    width: "56%",
  },
  progressLoadingChevron: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
    height: 14,
    width: 14,
  },
  progressLoadingWeekSection: {
    gap: spacing.sm,
  },
  progressLoadingSectionLabel: {
    width: "25%",
  },
  progressLoadingWeekCard: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  progressLoadingWeekCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  progressLoadingWeekTitle: {
    width: "62%",
  },
  progressLoadingWeekDetail: {
    width: "78%",
  },
  progressLoadingWeekBar: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
    height: 4,
    width: "100%",
  },
  progressLoadingSection: {
    gap: spacing.sm,
  },
  progressLoadingSectionTitle: {
    width: "36%",
  },
  progressLoadingSectionTitleShort: {
    width: "30%",
  },
  progressLoadingFocusCard: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  progressLoadingFocusTitle: {
    width: "72%",
  },
  progressLoadingFocusStatus: {
    width: "45%",
  },
  progressLoadingFocusValue: {
    width: "32%",
  },
  progressLoadingFocusAction: {
    width: "28%",
  },
  progressLoadingAttentionCard: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 72,
    padding: spacing.lg,
  },
  progressLoadingAttentionCardLarge: {
    alignItems: "flex-start",
    flexDirection: "column",
  },
  progressLoadingDot: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.xs,
    height: 8,
    width: 8,
  },
  progressLoadingAttentionCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
    width: "100%",
  },
  progressLoadingAttentionTitle: {
    width: "36%",
  },
  progressLoadingAttentionDetail: {
    width: "76%",
  },
  progressLoadingEvidenceCard: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  progressLoadingEvidenceRow: {
    alignItems: "center",
    borderBottomColor: palette.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 72,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  progressLoadingEvidenceIcon: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.md,
    height: 32,
    width: 32,
  },
  progressLoadingEvidenceCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  progressLoadingEvidenceTitle: {
    width: "62%",
  },
  progressLoadingEvidenceDetail: {
    width: "82%",
  },
  root: { gap: 28 },
  header: { gap: 28 },
  screenTitle: { ...typography.title, color: palette.textPrimary },
  trackSelector: { alignItems: "center", backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: 12, borderWidth: 1, flexDirection: "row", justifyContent: "space-between", minHeight: 44, paddingHorizontal: 14 },
  trackSelectorText: { ...typography.bodyStrong, color: palette.textSecondary },
  pressed: { opacity: 0.78 },
  planSection: { gap: spacing.sm },
  planCard: { backgroundColor: palette.surface, gap: spacing.lg, overflow: "hidden", padding: spacing.lg, position: "relative" },
  planStatusRail: { bottom: 0, left: 0, position: "absolute", top: 0, width: 4 },
  planHeader: { gap: spacing.xxs },
  planState: { ...typography.bodyStrong, color: palette.textPrimary },
  planMessage: { color: palette.textSecondary, fontSize: 13, lineHeight: 19 },
  planCompletion: { gap: spacing.sm },
  planCompletionValue: { ...typography.heading, color: palette.textPrimary },
  planCompletionDetail: { color: palette.textSecondary, fontSize: 13, lineHeight: 19 },
  planChapterList: { backgroundColor: palette.elevatedSurface, borderRadius: radius.md, marginTop: spacing.xs, paddingHorizontal: spacing.md },
  planChapterRow: { borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, gap: spacing.xxs, minHeight: 44, justifyContent: "center", paddingVertical: spacing.sm },
  planChapterRowLast: { borderBottomWidth: 0 },
  planChapterLine: { alignItems: "center", flexDirection: "row", gap: spacing.sm, justifyContent: "space-between" },
  planChapterLineLarge: { alignItems: "flex-start", flexDirection: "column", gap: spacing.xxs },
  planChapterTitle: { color: palette.textPrimary, flex: 1, fontSize: 14, lineHeight: 20, minWidth: 0 },
  planChapterStatus: { alignItems: "center", flexDirection: "row", flexShrink: 0, gap: spacing.sm },
  planCompletionWaiting: { color: palette.textPrimary, fontSize: 13, fontWeight: "600", lineHeight: 19 },
  planChapterDone: { color: palette.success, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  planChapterBlocker: { color: palette.textPrimary, fontSize: 13, fontVariant: ["tabular-nums"], fontWeight: "600", lineHeight: 18 },
  planChapterCount: { color: palette.textSecondary, fontSize: 13, fontVariant: ["tabular-nums"], fontWeight: "600", lineHeight: 18 },
  planChapterNote: { color: palette.textSecondary, fontSize: 12, lineHeight: 17 },
  planFacts: { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth },
  planFact: { alignItems: "center", borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.sm, justifyContent: "space-between", minHeight: 44, paddingVertical: spacing.sm },
  planFactLast: { borderBottomWidth: 0 },
  planFactLarge: { alignItems: "flex-start", flexDirection: "column", gap: spacing.xxs },
  planFactLabel: { color: palette.textSecondary, flexShrink: 1, fontSize: 14, lineHeight: 20 },
  planFactValue: { ...typography.bodyStrong, color: palette.textPrimary, flexShrink: 1, textAlign: "right" },
  planFactValueLarge: { textAlign: "left" },
  weekSection: { gap: 10 },
  emptyWeekSection: { gap: 8 },
  emptyProgressState: { alignItems: "center", gap: 16, paddingBottom: 40, paddingHorizontal: spacing.lg, paddingTop: 40 },
  emptyProgressIcon: { alignItems: "center", backgroundColor: palette.surface, borderRadius: 20, height: 48, justifyContent: "center", width: 48 },
  emptyProgressTitle: { color: palette.textPrimary, fontSize: 16, fontWeight: "600", lineHeight: 20, textAlign: "center" },
  emptyProgressDescription: { color: palette.textSecondary, fontSize: 14, lineHeight: 20, maxWidth: 280, textAlign: "center" },
  activityGroup: { gap: spacing.xs },
  activityGroupLabel: { color: palette.textMuted, fontSize: 11, fontWeight: "600", letterSpacing: 0.8, lineHeight: 13, textTransform: "uppercase" },
  activityRows: { backgroundColor: palette.surface, borderRadius: 14, overflow: "hidden" },
  activityRow: { alignItems: "center", borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: 10, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  activityRowLast: { borderBottomWidth: 0 },
  activityCopy: { flex: 1, gap: spacing.xxs, minWidth: 0 },
  activityTitle: { color: palette.textPrimary, fontSize: 14, fontWeight: "500", lineHeight: 18 },
  activityDetail: { color: palette.textSecondary, fontSize: 12, fontWeight: "400", lineHeight: 18 },
  activityStatusDetail: { color: palette.warning },
  activityChevron: { color: palette.textMuted },
  emptyActivityCard: { backgroundColor: palette.surface, borderColor: "transparent", borderRadius: 14, borderWidth: 0, gap: spacing.xs, padding: spacing.lg },
  weekCard: { ...shadows.none, backgroundColor: palette.surface, borderColor: "transparent", borderRadius: 14, borderWidth: 0, gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: 14 },
  emptyWeekCard: { gap: 4, paddingHorizontal: 14, paddingVertical: 12 },
  weekHeader: { alignItems: "flex-start", flexDirection: "row", gap: 10, justifyContent: "space-between" },
  weekCopy: { flex: 1, gap: spacing.xs },
  weekTitle: { color: palette.textPrimary, fontSize: 14, fontWeight: "500", lineHeight: 18 },
  weekDetail: { color: palette.textSecondary, fontSize: 13, fontWeight: "400", lineHeight: 18 },
  weekAction: { color: palette.primary, fontSize: 12, fontWeight: "500", lineHeight: 18 },
  weekGoalAction: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  section: { gap: 10 },
  activityLink: { color: palette.primary, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  focusCard: { ...shadows.none, backgroundColor: palette.surface, borderColor: palette.border, borderRadius: 14, gap: spacing.md, padding: spacing.lg },
  focusTitle: { color: palette.textPrimary, fontSize: 16, fontWeight: "600" },
  focusStatus: { color: palette.textSecondary, fontSize: 12, fontWeight: "500", lineHeight: 18 },
  focusEvidenceDetail: { color: palette.primary, fontSize: 13 },
  focusPercent: { color: palette.textPrimary, fontSize: 36, fontWeight: "700" },
  focusEmpty: { ...typography.small, color: palette.textSecondary },
  focusActionLabel: { color: palette.primary, fontSize: 14, fontWeight: "600", lineHeight: 18 },
  evidenceBuildingCard: { ...shadows.none, backgroundColor: palette.surface, borderColor: "transparent", borderRadius: 14, borderWidth: 0, gap: 6, paddingHorizontal: spacing.lg, paddingVertical: 14 },
  evidenceBuildingTitle: { color: palette.textPrimary, fontSize: 14, fontWeight: "500", lineHeight: 18 },
  evidenceBuildingDetail: { color: palette.textSecondary, fontSize: 13, lineHeight: 19 },
  attentionCard: { ...shadows.none, backgroundColor: palette.surface, borderColor: "transparent", borderRadius: 14, borderWidth: 0, gap: 6, paddingHorizontal: spacing.lg, paddingVertical: 14 },
  emptyAttentionCard: { ...shadows.none, backgroundColor: palette.surface, borderColor: "transparent", borderRadius: 14, borderWidth: 0, gap: 6, paddingHorizontal: spacing.lg, paddingVertical: 14 },
  attentionTitleRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  attentionDot: { backgroundColor: palette.danger, borderRadius: 3, height: 6, width: 6 },
  attentionTitle: { ...typography.bodyStrong, color: palette.textPrimary },
  attentionDetail: { color: palette.textSecondary, fontSize: 13, fontWeight: "400", lineHeight: 18 },
  attentionActionLabel: { color: palette.primary, fontSize: 13, lineHeight: 18 },
  evidenceCard: { backgroundColor: palette.surface, borderColor: palette.border, gap: spacing.md, padding: spacing.lg },
  roadmapRow: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  roadmapCopy: { flex: 1, gap: spacing.xs, minWidth: 0 },
  roadmapTitle: { ...typography.bodyStrong, color: palette.textPrimary, lineHeight: undefined },
  diagnosticsCard: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, gap: spacing.md, padding: spacing.md },
  diagnosticsHeader: { alignItems: "center", flexDirection: "row", gap: spacing.md, justifyContent: "space-between" },
  diagnosticsHeaderLarge: { alignItems: "stretch", flexDirection: "column" },
  diagnosticsCopy: { flex: 1, gap: spacing.xs },
  diagnosticsTitle: { ...typography.bodyStrong, color: palette.textPrimary },
  diagnosticsDetails: { borderColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth, gap: spacing.sm, paddingTop: spacing.md },
  diagnosticsText: { ...typography.small, color: palette.textSecondary },
  trackEvidenceCard: { backgroundColor: palette.surface, borderRadius: 14, overflow: "hidden" },
  trackEvidenceRow: { alignItems: "center", borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.sm, minHeight: 72, paddingHorizontal: 14, paddingVertical: 12 },
  trackEvidenceRowLast: { borderBottomWidth: 0 },
  trackEvidenceCopy: { flex: 1, gap: 4, minWidth: 0 },
  trackEvidenceTitle: { color: palette.textPrimary, fontSize: 14, fontWeight: "500", lineHeight: 18 },
  trackEvidenceDetail: { color: palette.textSecondary, fontSize: 12, lineHeight: 18 },
  // UI-19: a description, not a link: secondary text colour.
  trendCopy: { color: palette.textSecondary, fontSize: 13, lineHeight: 18, marginBottom: spacing.sm },
  linkActionLabel: { color: palette.primary },
  trendChart: { backgroundColor: palette.surface, borderRadius: 12, minHeight: 130, overflow: "hidden", paddingHorizontal: 16, paddingTop: 8 },
  trendReferenceLineTop: { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth, left: 40, position: "absolute", right: 16, top: 42 },
  trendReferenceLineMiddle: { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth, left: 40, position: "absolute", right: 16, top: 86 },
  trendAxisLabels: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 24, paddingBottom: 8 },
  trendAxisLabel: { color: palette.primary, fontSize: 10, lineHeight: 12 },
  evidenceRow: { backgroundColor: palette.surface, borderColor: palette.border, gap: spacing.sm, padding: spacing.lg },
  evidenceRowHeader: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  evidenceRowHeaderLargeText: { alignItems: "stretch", flexDirection: "column" },
  evidenceDetail: { ...typography.caption, color: palette.textSecondary, lineHeight: undefined },
  evidencePercent: { ...typography.bodyStrong, alignSelf: "flex-start", color: palette.primary, lineHeight: undefined },
  emptyEvidenceCard: { backgroundColor: palette.surface, borderColor: palette.border, gap: spacing.xs, padding: spacing.lg },
});
