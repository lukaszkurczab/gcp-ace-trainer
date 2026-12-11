import { HomeDecisionCard, createHomeDecisionStyles } from "./HomeDecisionCard";
import { homePlanDayStatusCopy } from "../homePlanDayStatus";
import type { HomePracticeProjection } from "../../../application/homePracticeProjection";
import { markStartup } from "../../../infrastructure/diagnostics/startupTrace";
import { getTrackIconName } from "../../../components/trackIcon";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { Button, Card, Icon, SkeletonShape, useSkeletonGlassMotion } from "../../../components";
import { FRONTEND_SYSTEM_DESIGN_INTERVIEW_TRACK_ID } from "../../../domain";
import type { TrackDisplay, TrainingSession } from "../../../domain";
import type { CodingInterviewDashboard } from "../../../application/coding-interview";
import type { GuidanceAction } from "../../../application/learningPlan";
import { presentTargetDateGuidance } from "../../../application/learningPlan";
import type { HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import { colorWithOpacity, radius, spacing, typography } from "../../../theme";
import { modeLabel } from "./activityPresentation";
import { homePlanPlacement, buildHomeTabModel, type HomeRecommendationAction } from "./homeTabModel";
import type { HomeHistorySummary } from "./homeHistorySummary";
import { useAppPreferences, useThemedStyles } from "../../../preferences";
import type { AppColors } from "../../../theme";
import { runtimeSelectors } from "../../../testing/runtimeSelectors";
import {
  formatPracticeTopicDetail,
  formatPracticeTopicTitle,
} from "../../practice/practiceFlowPresentation";
import { localizeHomePlanArea } from "../homePlanUiContract";
import { MAIN_TAB_ITEMS } from "../shellModel";
import type { FirstScreenTodayView } from "../../../application/bootstrap/firstScreenRecord";
import type { FirstScreenTodayAction } from "../../../application/bootstrap/firstScreenHandover";


type HomeTabProps = {
  activeTrack: TrackDisplay;
  homePractice: HomePracticeProjection | null;
  currentNodeId?: string;
  activeSession: TrainingSession | null;
  resumeUnavailableReason?: "premium_entitlement_denied" | "premium_entitlement_unavailable";
  algorithmsDashboard: CodingInterviewDashboard | null;
  dashboardError: string | null;
  onChangeTrack: () => void;
  onChooseTopic: () => void;
  onDismissGoalOnboarding: () => Promise<void>;
  onOpenActivity: () => void;
  onOpenSettings: () => void;
  onSetGoal: () => void;
  onRecommendationAction: (action: HomeRecommendationAction) => void;
  onHomePlanAction: (action: GuidanceAction) => void;
  onRetryHomePlan: () => void;
  onStartLearning: (topicId: string) => void;
  homePlan: HomePlanSnapshot | null;
  goalInvitationAudience: "guest" | "account";
  showGoalInvitation: boolean;
  /** T27: what Today shows from the learning history, projected with the shell read. */
  history: HomeHistorySummary;
  /** T2.5: the strings this render shows, for the native first screen of the next launch. */
  onFirstScreenView?: (view: FirstScreenTodayView) => void;
  /** T2.5: an action tapped on the native first screen, run once through this tab's own handlers. */
  firstScreenAction?: Readonly<{ id: string; action: FirstScreenTodayAction }> | null;
  /** T2.5: the tapped action no longer matched Today ("Today changed. Choose again."). */
  firstScreenNotice?: boolean;
  onFirstScreenActionSettled?: (notice: boolean) => void;
};

type HomeActionKey = "focus" | "activity";
type HomeActionWidths = Readonly<Record<HomeActionKey, number>>;
type HomeActionMeasurements = Readonly<{ key: string; widths: HomeActionWidths }>;

export function HomeLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const largeLayout = fontScale >= 1.8;
  const motion = useSkeletonGlassMotion();

  return (
    <View
      accessibilityLabel={t("Loading Today")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.homeLoading}
      testID="home-loading-skeleton"
    >
      <Text accessible={false} maxFontSizeMultiplier={2} style={styles.pageTitle}>{t("Today")}</Text>
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.homeLoadingShapes}>
        <View style={styles.homeLoadingTrackContext}>
          <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingTrackLabel, { height: 15 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingTrackAction, { height: 13 * textScale }]} />
        </View>
        <View style={styles.homeLoadingDecisionCard}>
          <View style={styles.homeLoadingDecisionHeader}>
            <SkeletonShape motion={motion} style={styles.homeLoadingDecisionIcon} />
            <View style={styles.homeLoadingDecisionCopy}>
              <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingDecisionTitle, { height: 20 * textScale }]} />
              <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingDecisionDetail, { height: 13 * textScale }]} />
            </View>
          </View>
          <SkeletonShape motion={motion} style={[styles.homeLoadingAction, { minHeight: 48 * textScale }]} />
        </View>
        <View style={styles.homeLoadingSection}>
          <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingSectionLabel, { height: 12 * textScale }]} />
          <View style={styles.homeLoadingOverview}>
            {[0, 1, 2].map((row) => (
              <View key={row} style={[styles.homeLoadingOverviewRow, largeLayout ? styles.homeLoadingOverviewRowLarge : null]}>
                <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingOverviewLabel, { height: 14 * textScale }]} />
                <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingOverviewValue, { height: 14 * textScale }]} />
              </View>
            ))}
          </View>
        </View>
        <View style={styles.homeLoadingSection}>
          <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingSectionLabelShort, { height: 12 * textScale }]} />
          <View style={[styles.homeLoadingFocusRow, largeLayout ? styles.homeLoadingFocusRowLarge : null]}>
            <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingFocusTitle, { height: 16 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingFocusAction, { height: 16 * textScale }]} />
          </View>
        </View>
        <View style={styles.homeLoadingSection}>
          <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingSectionLabel, { height: 12 * textScale }]} />
          <View style={styles.homeLoadingActivityRow}>
            <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingActivityTitle, { height: 15 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.homeLoadingLine, styles.homeLoadingActivityAction, { height: 15 * textScale }]} />
          </View>
        </View>
      </View>
    </View>
  );
}

export function HomeTab({
  activeTrack,
  homePractice,
  currentNodeId,
  activeSession,
  resumeUnavailableReason,
  algorithmsDashboard,
  dashboardError,
  onChangeTrack,
  onChooseTopic,
  onDismissGoalOnboarding,
  onOpenActivity,
  onOpenSettings,
  onSetGoal,
  onRecommendationAction,
  onHomePlanAction,
  onRetryHomePlan,
  onStartLearning,
  homePlan,
  goalInvitationAudience,
  showGoalInvitation,
  history,
  onFirstScreenView,
  firstScreenAction,
  firstScreenNotice,
  onFirstScreenActionSettled,
}: HomeTabProps) {
  const usableLayoutMeasured = useRef(false);
  const styles = useThemedStyles(createStyles);
  const { colors: palette, locale } = useAppPreferences();
  const { i18n, t } = useTranslation("common");
  const { t: tPlan } = useTranslation("learningPlan");
  const { fontScale, width } = useWindowDimensions();
  const largeText = fontScale >= 1.3;
  const actionMeasurementKey = `${i18n.resolvedLanguage ?? i18n.language}:${fontScale}:${width}`;
  const [actionMeasurements, setActionMeasurements] = useState<HomeActionMeasurements>({ key: "", widths: { activity: 0, focus: 0 } });
  const [goalOnboardingError, setGoalOnboardingError] = useState<string | null>(null);
  const [savingGoalOnboarding, setSavingGoalOnboarding] = useState(false);
  const actionWidths = actionMeasurements.key === actionMeasurementKey
    ? actionMeasurements.widths
    : { activity: 0, focus: 0 };
  const actionWidth = Math.max(actionWidths.focus, actionWidths.activity);
  const dueReviewRecommendation: import("./homeTabModel").HomeRecommendationModel | null = homePractice?.kind === "due"
    ? { action: { kind: "start_certification_due_review", trackId: homePractice.trackId }, title: "Review weak areas", detail: t("home.review.dueNow", { count: homePractice.dueCount }), enabled: true, icon: "practice", label: "Start review", primaryLabel: "Start review", tone: "primary" } : null;
  const singleCaseRecommendation: import("./homeTabModel").HomeRecommendationModel | null = homePractice?.kind === "case"
    ? { action: { kind: "start_single_case", caseId: homePractice.caseId, nodeId: homePractice.nodeId, decisionCount: homePractice.decisionCount }, title: homePractice.title, detail: `${t("One case · {{count}} decisions", { count: homePractice.decisionCount })} · ${t("Initial estimate: about {{minutes}} min", { minutes: homePractice.initialMinutes })}`, enabled: true, icon: "practice", label: "Start", primaryLabel: "Start", tone: "primary" }
    : homePractice?.kind === "unavailable" ? { action: { kind: "unavailable", reason: "This practice mode is unavailable." }, title: "Recommendation unavailable", detail: "This practice mode is unavailable.", unavailableReason: "This practice mode is unavailable.", enabled: false, icon: "alert-triangle", label: "Unavailable", primaryLabel: "Unavailable", tone: "warning" } : null;
  const model = buildHomeTabModel({ activeSession, activeTrack, currentNodeId, algorithmsDashboard, dashboardError, hasTrackAttempts: history.hasTrackAttempts, singleCaseRecommendation, dueReviewRecommendation });
  const recommendation = model.recommendations[0];
  const hasActiveSession = activeSession?.status === "active" && activeSession.trackId === activeTrack.id;
  // A plan pinned to a retired content bank has no ready snapshot; Today still offers the re-pin review.
  const planNeedsReview = homePlan?.kind === "none" && homePlan.guidance.home.primary.kind === "review_updated_plan";
  const planPlacement = homePlanPlacement({ hasActiveSession, hasPracticeRecommendation: Boolean(singleCaseRecommendation || dueReviewRecommendation), planKind: homePlan?.kind, planNeedsReview });
  const secondaryPlan = planPlacement === "secondary" && homePlan?.kind === "ready" ? homePlan : null;
  const secondaryPlanPresentation = secondaryPlan ? presentTargetDateGuidance({ guidance: secondaryPlan.guidance, locale, timezone: secondaryPlan.plan.timezone }) : null;
  const readyHomePlan = planPlacement === "primary" && homePlan?.kind === "ready" ? homePlan : null;
  const homePlanReady = readyHomePlan !== null;
  const homePlanUnavailable = planPlacement === "primary" && homePlan?.kind === "unavailable";
  const reviewHomePlan = planPlacement === "primary" && planNeedsReview && homePlan?.kind === "none" ? homePlan : null;
  const homePlanPresentation = homePlanReady
    ? presentTargetDateGuidance({
      guidance: readyHomePlan.guidance,
      locale,
      timezone: readyHomePlan.plan.timezone,
    })
    : reviewHomePlan
      ? presentTargetDateGuidance({ guidance: reviewHomePlan.guidance, locale, timezone: "UTC" })
      : null;
  const isReviewRecommendation = recommendation?.action.kind === "start_supported_mode" &&
    recommendation.action.evidenceSources !== undefined;
  const isRecommendationSettingsAction = !hasActiveSession && !homePlanReady && !homePlanUnavailable && reviewHomePlan === null && recommendation !== undefined;
  const resumeSessionId = recommendation?.action.kind === "resume_active_practice" || recommendation?.action.kind === "resume_certification_practice" || recommendation?.action.kind === "resume_design_interview"
    ? recommendation.action.sessionId
    : undefined;
  const decisionTitle = hasActiveSession
    ? "Session in progress"
    : homePlanPresentation && (readyHomePlan || reviewHomePlan)
      ? homePlanPresentation.stateLabel
      : homePlanUnavailable
        ? tPlan("Home plan unavailable")
    : isReviewRecommendation
      ? "Review weak areas"
      : recommendation?.title ?? formatPracticeTopicTitle(model.heroTitle, t);
  const decisionDetail = hasActiveSession
    ? t(modeLabel(activeSession.modeId))
    : homePlanPresentation && readyHomePlan
      ? readyHomePlan.guidance.home.primary.kind === "access_premium"
        ? tPlan("Premium access is required to continue covering the remaining exam topics.")
        : tPlan("homePlan.todayDetail", {
        area: localizeHomePlanArea(readyHomePlan, t),
        count: readyHomePlan.session.sessionLength,
        message: [homePlanPresentation.message,
          readyHomePlan.session.purpose === "exam_rehearsal" ? tPlan("homePlan.purpose.examRehearsal", { count: readyHomePlan.session.daysToTarget ?? 0 }) : null,
          readyHomePlan.session.purpose === "interleaved" ? tPlan("homePlan.purpose.interleaved") : null,
          readyHomePlan.chapterAccess.some((chapter) => chapter.access === "locked") ? tPlan("A Premium chapter is locked but remains required to complete this track.") : null,
          readyHomePlan.chapterAccess.some((chapter) => chapter.access === "unavailable") ? tPlan("Premium chapter access could not be verified. The chapter remains required.") : null,
        ].filter(Boolean).join(" "),
        reviews: readyHomePlan.dueReviewCount,
        status: homePlanDayStatusCopy(readyHomePlan.day, tPlan),
        })
      : homePlanPresentation && reviewHomePlan
        ? homePlanPresentation.message
      : homePlanUnavailable
        ? tPlan(`homePlan.unavailable.${homePlan.reason}`)
    : isReviewRecommendation
      ? t("Review due items before they become stale.")
    : recommendation
      ? t(recommendation.unavailableReason ?? recommendation.detail)
    : formatPracticeTopicDetail(model.heroSubtitle, t);
  // UI-38: a session that cannot resume says why on its own line and offers the action that fits the reason.
  const premiumResumeDenied = hasActiveSession && resumeUnavailableReason === "premium_entitlement_denied";
  const premiumResumeUnverified = hasActiveSession && resumeUnavailableReason === "premium_entitlement_unavailable";
  const decisionReason = premiumResumeDenied
    ? tPlan("Premium access required")
    : premiumResumeUnverified ? t("Reconnect to verify Premium access, then try again.") : undefined;
  const decisionLabel = premiumResumeDenied
    ? "Review Premium access"
    : premiumResumeUnverified
      ? "Try again"
      : hasActiveSession
    ? "Resume session"
    : homePlanPresentation?.primaryLabel ?? (homePlanUnavailable ? tPlan("Try again") : recommendation?.primaryLabel ?? model.primaryLabel);
  const isCodingInterviewTrack = activeTrack.id === "coding-interview-dsa-problem-solving";
  const isFrontendTrack = activeTrack.id === FRONTEND_SYSTEM_DESIGN_INTERVIEW_TRACK_ID;
  const decisionIcon = homePlanUnavailable
    ? "alert-triangle"
    : homePlanPresentation?.tone === "danger"
      ? "alert-triangle"
      : homePlanPresentation
        ? "route"
        : recommendation?.icon ?? (isFrontendTrack ? getTrackIconName(activeTrack.id) : isCodingInterviewTrack ? "route" : "cloud");
  const decisionTone = homePlanUnavailable || recommendation?.enabled === false ? "muted" : "primary";
  const decisionEnabled = homePlanUnavailable || homePlanReady || reviewHomePlan !== null || recommendation?.enabled !== false;
  const recentAttemptModeId = history.recentAttemptModeId;
  const overview = history.overview;
  const isFirstUse = !hasActiveSession && history.isEmpty;

  const trackIcon = isFrontendTrack ? getTrackIconName(activeTrack.id) : isCodingInterviewTrack ? "code-brackets" : "cloud";
  const renderedTitle = (homePlanReady || reviewHomePlan) && homePlanPresentation ? decisionTitle : t(decisionTitle);
  const renderedPrimaryLabel = homePlanReady || homePlanUnavailable || reviewHomePlan ? decisionLabel : t(decisionLabel);
  const renderedSecondary = hasActiveSession || isFirstUse ? null : { label: t(isRecommendationSettingsAction ? "Manage settings" : "Choose another topic"), chevron: !isRecommendationSettingsAction };
  const firstScreenView = useMemo<FirstScreenTodayView | null>(() => {
    if (!onFirstScreenView) return null;
    return {
      title: t("Today"),
      track: { label: t(activeTrack.shortTitle), icon: trackIcon, change: { label: t("Change"), action: "change_track" } },
      decision: {
        icon: decisionIcon,
        title: renderedTitle,
        detail: decisionDetail,
        primary: { label: renderedPrimaryLabel, action: "primary" },
        enabled: decisionEnabled,
        muted: decisionTone === "muted",
        secondary: renderedSecondary ? { ...renderedSecondary, action: "secondary" } : null,
      },
      secondaryPlan: secondaryPlan && secondaryPlanPresentation ? {
        title: secondaryPlanPresentation.stateLabel,
        detail: tPlan("homePlan.todayDetail", { area: localizeHomePlanArea(secondaryPlan, t), count: secondaryPlan.session.sessionLength, message: secondaryPlanPresentation.message, reviews: secondaryPlan.dueReviewCount, status: homePlanDayStatusCopy(secondaryPlan.day, tPlan) }),
        button: { label: secondaryPlanPresentation.primaryLabel, action: "secondary_plan" },
      } : null,
      goalInvitation: showGoalInvitation ? {
        title: t(goalInvitationAudience === "account" ? "No goal is set for this track" : "Set a goal for this track"),
        detail: goalInvitationAudience === "guest" ? t("Choose when and why you want to practise {{trackName}}.", { trackName: t(activeTrack.shortTitle) }) : null,
        primary: { label: t("Set a goal"), action: "goal_set" },
        notNow: { label: t("Not now"), action: "goal_not_now" },
      } : null,
      firstUse: isFirstUse && !showGoalInvitation ? { title: t("Your learning starts here"), detail: t("Complete your first session to see progress and activity here.") } : null,
      overview: isFirstUse ? null : {
        label: t("Overview"),
        rows: overview.map((metric) => ({ label: t(metric.label), value: t(metric.value, { count: metric.count, dueCount: metric.dueCount, manualCount: metric.manualCount }) })),
      },
      focus: isFirstUse ? null : { label: t("Current focus"), title: formatPracticeTopicTitle(model.heroTitle, t), button: { label: t("Open Practice"), action: "open_practice_topic" } },
      activity: isFirstUse ? null : {
        label: t("Recent activity"),
        title: recentAttemptModeId ? t(modeLabel(recentAttemptModeId)) : null,
        empty: t("No activity yet"),
        button: { label: t("View activity"), action: "open_activity" },
      },
      tabs: MAIN_TAB_ITEMS.map((item) => ({ id: item.id, label: t(item.label), icon: item.icon })),
      loading: t("Loading Today"),
    };
  // Every rendered string below depends on these values; `t` changes with the language.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFirstScreenView, t, tPlan, activeTrack, trackIcon, decisionIcon, renderedTitle, decisionDetail, renderedPrimaryLabel, decisionEnabled, decisionTone, renderedSecondary?.label, renderedSecondary?.chevron, secondaryPlan, secondaryPlanPresentation, showGoalInvitation, goalInvitationAudience, isFirstUse, overview, model.heroTitle, recentAttemptModeId]);
  useEffect(() => {
    if (firstScreenView && onFirstScreenView && !dashboardError) onFirstScreenView(firstScreenView);
  }, [firstScreenView, onFirstScreenView, dashboardError]);

  function runPrimary(): void {
    if (premiumResumeDenied) {
      onHomePlanAction({ kind: "access_premium", destination: "PremiumPurchase" });
      return;
    }
    if (homePlanReady) {
      onHomePlanAction(readyHomePlan.guidance.home.primary);
      return;
    }
    if (reviewHomePlan) {
      onHomePlanAction(reviewHomePlan.guidance.home.primary);
      return;
    }
    if (homePlanUnavailable) {
      onRetryHomePlan();
      return;
    }
    if (recommendation) {
      if (recommendation.action.kind === "start_single_case") markStartup("claude_case_start");
      onRecommendationAction(recommendation.action);
      return;
    }
    onStartLearning(model.topicId);
  }

  // T2.5: the native first screen's tapped control, if this Today still offers it (else the notice).
  function firstScreenHandler(action: FirstScreenTodayAction): (() => void) | null {
    switch (action) {
      case "primary": return decisionEnabled ? runPrimary : null;
      case "secondary": return renderedSecondary ? (isRecommendationSettingsAction ? onOpenSettings : onChooseTopic) : null;
      case "change_track": return onChangeTrack;
      case "open_practice_topic": return isFirstUse ? null : onChooseTopic;
      case "open_activity": return isFirstUse ? null : onOpenActivity;
      case "goal_set": return showGoalInvitation ? onSetGoal : null;
      case "goal_not_now": return showGoalInvitation ? () => { void dismissGoalOnboarding(); } : null;
      case "secondary_plan": return secondaryPlan ? () => onHomePlanAction(secondaryPlan.guidance.home.primary) : null;
      default: return null;
    }
  }
  const settledFirstScreenAction = useRef<string | null>(null);
  useEffect(() => {
    if (!firstScreenAction || settledFirstScreenAction.current === firstScreenAction.id) return;
    settledFirstScreenAction.current = firstScreenAction.id;
    const handler = firstScreenHandler(firstScreenAction.action);
    onFirstScreenActionSettled?.(handler === null);
    handler?.();
  // Runs once per tapped action id, against the Today rendered in this commit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstScreenAction]);

  function recordActionWidth(key: HomeActionKey, width: number): void {
    setActionMeasurements((current) => {
      const widths = current.key === actionMeasurementKey ? current.widths : { activity: 0, focus: 0 };
      return current.key === actionMeasurementKey && widths[key] === width
        ? current
        : { key: actionMeasurementKey, widths: { ...widths, [key]: width } };
    });
  }

  async function dismissGoalOnboarding(): Promise<void> {
    if (savingGoalOnboarding) return;
    setSavingGoalOnboarding(true);
    setGoalOnboardingError(null);
    try {
      await onDismissGoalOnboarding();
    } catch {
      setGoalOnboardingError(t("We couldn't hide this goal invitation. Try again. Your goal data was not changed."));
    } finally {
      setSavingGoalOnboarding(false);
    }
  }

  return (
    <Fragment key={fontScale}>
      <View style={styles.pageIntro}>
        <Text maxFontSizeMultiplier={2} style={styles.pageTitle}>{t("Today")}</Text>
        <Pressable
          accessibilityRole="button"
          onLayout={() => {
            if (!usableLayoutMeasured.current && !dashboardError && !homePlanUnavailable && decisionEnabled) {
              usableLayoutMeasured.current = true;
              markStartup("home_usable_layout");
            }
          }}
          onPress={onChangeTrack}
          style={({ pressed }) => [
            styles.trackContext,
            largeText ? styles.trackContextLargeText : null,
            pressed ? styles.pressed : null,
          ]}
          testID={runtimeSelectors.home.changeTrack()}
        >
          <View style={styles.trackContextCopy}>
            <View style={styles.trackIconContainer}>
              <Icon color={palette.primary} name={isFrontendTrack ? getTrackIconName(activeTrack.id) : isCodingInterviewTrack ? "code-brackets" : "cloud"} size={22} />
            </View>
            <Text maxFontSizeMultiplier={2} style={styles.focusTitle} testID={runtimeSelectors.home.trackCard(activeTrack.id)}>
              {t(activeTrack.shortTitle)}
            </Text>
          </View>
          <Text maxFontSizeMultiplier={2} style={styles.changeTrack}>{t("Change")}</Text>
        </Pressable>
      </View>

      {firstScreenNotice ? (
        <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={2} style={styles.firstScreenNotice} testID="home-first-screen-notice">
          {t("Today changed. Choose again.")}
        </Text>
      ) : null}
      <HomeDecisionCard
        largeText={largeText} stretchCopy={largeText && activeTrack.id === "claude-certified-architect-professional-certification"}
        icon={decisionIcon} muted={decisionTone === "muted"} enabled={decisionEnabled}
        title={renderedTitle} detail={decisionDetail} reason={decisionReason}
        primaryLabel={renderedPrimaryLabel}
        secondary={hasActiveSession || isFirstUse ? undefined : { label: t(isRecommendationSettingsAction ? "Manage settings" : "Choose another topic"), chevron: !isRecommendationSettingsAction, onPress: isRecommendationSettingsAction ? onOpenSettings : onChooseTopic }}
        headingTestID={resumeSessionId
            ? runtimeSelectors.resume.card(resumeSessionId)
            : homePlanReady || homePlanUnavailable || reviewHomePlan
              ? runtimeSelectors.targetDateGuidance.root("home")
              : undefined}

        titleTestID={resumeSessionId
                ? runtimeSelectors.resume.title(resumeSessionId)
                : homePlanReady && homePlanPresentation
                  ? runtimeSelectors.targetDateGuidance.state("home", homePlanPresentation.state)
                  : homePlanUnavailable
                    ? runtimeSelectors.targetDateGuidance.state("home", "unavailable")
                  : undefined}

        reasonTestID={resumeSessionId ? runtimeSelectors.resume.reason(resumeSessionId) : undefined}

        detailTestID={resumeSessionId
                ? runtimeSelectors.resume.status(resumeSessionId)
                : homePlanReady && homePlanPresentation
                  ? runtimeSelectors.targetDateGuidance.reason("home", homePlanPresentation.reason)
                  : homePlanUnavailable
                    ? runtimeSelectors.homePlan.reason(homePlan.reason)
                  : undefined}

        primaryTestID={resumeSessionId
            ? runtimeSelectors.resume.continue(resumeSessionId)
            : homePlanReady || homePlanUnavailable
              ? runtimeSelectors.targetDateGuidance.primary("home")
              : runtimeSelectors.home.primaryAction()}

          onPrimary={runPrimary}
      />
      {secondaryPlan && secondaryPlanPresentation ? <Card style={styles.decisionCard}>
        <Text maxFontSizeMultiplier={2} style={styles.decisionTitle}>{secondaryPlanPresentation.stateLabel}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.decisionDetail}>{tPlan("homePlan.todayDetail", { area: localizeHomePlanArea(secondaryPlan, t), count: secondaryPlan.session.sessionLength, message: secondaryPlanPresentation.message, reviews: secondaryPlan.dueReviewCount, status: homePlanDayStatusCopy(secondaryPlan.day, tPlan) })}</Text>
        <Button variant="secondary" onPress={() => onHomePlanAction(secondaryPlan.guidance.home.primary)}>{secondaryPlanPresentation.primaryLabel}</Button>
      </Card> : null}
      {planPlacement === "secondary" && homePlan?.kind === "unavailable" ? <Card><Text style={styles.decisionTitle}>{tPlan("Home plan unavailable")}</Text><Text style={styles.decisionDetail}>{tPlan(`homePlan.unavailable.${homePlan.reason}`)}</Text><Button variant="secondary" onPress={onRetryHomePlan}>{tPlan("Try again")}</Button></Card> : null}
      {showGoalInvitation ? (
        <Card style={styles.goalOnboardingCard} testID={runtimeSelectors.goalOnboarding.root()}>
          <View style={[styles.goalOnboardingHeading, largeText ? styles.goalOnboardingHeadingLargeText : null]}>
            <View style={styles.firstUseIcon}>
              <Icon color={palette.accentTeal} name="route" size={20} />
            </View>
            <View style={styles.goalOnboardingCopy}>
              <Text maxFontSizeMultiplier={2} style={styles.firstUseTitle}>{t(goalInvitationAudience === "account" ? "No goal is set for this track" : "Set a goal for this track")}</Text>
              {goalInvitationAudience === "guest" ? (
                <Text maxFontSizeMultiplier={2} style={styles.firstUseDetail}>
                  {t("Choose when and why you want to practise {{trackName}}.", { trackName: t(activeTrack.shortTitle) })}
                </Text>
              ) : null}
            </View>
          </View>
          <Button onPress={onSetGoal} testID={runtimeSelectors.goalOnboarding.setGoal()} variant="secondary">
            {t("Set a goal")}
          </Button>
          <Pressable
            accessibilityRole="button"
            disabled={savingGoalOnboarding}
            onPress={() => { void dismissGoalOnboarding(); }}
            style={({ pressed }) => [styles.goalOnboardingSecondary, pressed ? styles.pressed : null]}
            testID={runtimeSelectors.goalOnboarding.notNow()}
          >
            <Text maxFontSizeMultiplier={2} style={styles.secondaryActionText}>{t("Not now")}</Text>
          </Pressable>
          {goalOnboardingError ? (
            <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={2} style={styles.goalOnboardingError} testID={runtimeSelectors.goalOnboarding.error()}>
              {goalOnboardingError}
            </Text>
          ) : null}
        </Card>
      ) : null}
      {isFirstUse && !showGoalInvitation ? (
        <View style={styles.firstUseState}>
          <View style={styles.firstUseIcon}>
            <Icon color={palette.accentTeal} name="route" size={20} />
          </View>
          <View style={styles.firstUseCopy}>
            <Text maxFontSizeMultiplier={2} style={styles.firstUseTitle}>{t("Your learning starts here")}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.firstUseDetail}>{t("Complete your first session to see progress and activity here.")}</Text>
          </View>
        </View>
      ) : null}
      {!isFirstUse ? <View style={styles.overviewSection} testID="home-overview">
        <Text maxFontSizeMultiplier={2} style={styles.sectionLabel}>{t("Overview")}</Text>
        {overview.map((metric, index) => (
          <View key={metric.label} style={[styles.overviewRow, largeText ? styles.overviewRowLargeText : null, index < overview.length - 1 ? styles.overviewRowDivider : null]} accessibilityLabel={`${t(metric.label)}: ${t(metric.value, { count: metric.count, dueCount: metric.dueCount, manualCount: metric.manualCount })}`}>
            <Text maxFontSizeMultiplier={2} style={[styles.overviewLabel, largeText ? styles.overviewLabelLargeText : null]}>{t(metric.label)}</Text>
            <Text maxFontSizeMultiplier={2} style={[styles.overviewValue, largeText ? styles.overviewValueLargeText : null]}>{t(metric.value, { count: metric.count, dueCount: metric.dueCount, manualCount: metric.manualCount })}</Text>
          </View>
        ))}
      </View> : null}
      {!isFirstUse ? <View style={styles.detailSection}>
        <Text maxFontSizeMultiplier={2} style={styles.sectionLabel}>{t("Current focus")}</Text>
        <View style={[styles.focusRow, largeText ? styles.focusRowLargeText : null]}>
          <Text maxFontSizeMultiplier={2} style={styles.currentFocusTitle}>{formatPracticeTopicTitle(model.heroTitle, t)}</Text>
          <View key={`focus-action-${actionMeasurementKey}`} style={[styles.actionWidthWrapper, actionWidth > 0 ? { width: actionWidth } : null]}>
            <View onLayout={({ nativeEvent }) => recordActionWidth("focus", nativeEvent.layout.width)} style={styles.measuredControl}>
              <Button
                labelStyle={styles.focusActionLabel}
                onPress={onChooseTopic}
                style={styles.measuredAction}
                variant="ghost"
              >
                {t("Open Practice")}
              </Button>
            </View>
          </View>
        </View>
      </View> : null}
      {!isFirstUse ? <View style={styles.detailSection}>
        <Text maxFontSizeMultiplier={2} style={styles.sectionLabel}>{t("Recent activity")}</Text>
        <View style={[styles.activityRow, largeText ? styles.activityRowLargeText : null]}>
          {recentAttemptModeId ? (
            <View style={styles.activityCopy}>
              <Text maxFontSizeMultiplier={2} style={styles.activityTitle}>{t(modeLabel(recentAttemptModeId))}</Text>
            </View>
          ) : (
            <Text maxFontSizeMultiplier={2} style={styles.activityEmpty}>{t("No activity yet")}</Text>
          )}
          <View key={`activity-action-${actionMeasurementKey}`} style={[styles.actionWidthWrapper, actionWidth > 0 ? { width: actionWidth } : null]}>
            <Pressable
              accessibilityRole="button"
              onLayout={({ nativeEvent }) => recordActionWidth("activity", nativeEvent.layout.width)}
              onPress={onOpenActivity}
              style={({ pressed }) => [styles.activityAction, styles.measuredAction, pressed ? styles.pressed : null]}
              testID={runtimeSelectors.home.activity()}
            >
              <Text maxFontSizeMultiplier={2} style={styles.activityActionText}>{t("View activity")}</Text>
            </Pressable>
          </View>
        </View>
      </View> : null}
    </Fragment>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  ...createHomeDecisionStyles(palette),
  homeLoading: {
    gap: spacing.lg,
    width: "100%",
  },
  homeLoadingShapes: {
    gap: spacing.xl,
    width: "100%",
  },
  homeLoadingLine: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
  },
  homeLoadingTrackContext: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  homeLoadingTrackLabel: {
    maxWidth: "62%",
    width: "62%",
  },
  homeLoadingTrackAction: {
    width: "18%",
  },
  homeLoadingDecisionCard: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.lg,
    padding: spacing.xl,
  },
  homeLoadingDecisionHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  homeLoadingDecisionIcon: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.lg,
    height: 44,
    width: 44,
  },
  homeLoadingDecisionCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  homeLoadingDecisionTitle: {
    width: "76%",
  },
  homeLoadingDecisionDetail: {
    width: "58%",
  },
  homeLoadingAction: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.button,
    width: "100%",
  },
  homeLoadingSection: {
    gap: spacing.sm,
  },
  homeLoadingSectionLabel: {
    width: "29%",
  },
  homeLoadingSectionLabelShort: {
    width: "25%",
  },
  homeLoadingOverview: {
    gap: spacing.xs,
  },
  homeLoadingOverviewRow: {
    alignItems: "center",
    borderBottomColor: palette.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    minHeight: 42,
    paddingVertical: spacing.xs,
  },
  homeLoadingOverviewRowLarge: {
    alignItems: "flex-start",
    flexDirection: "column",
    gap: spacing.xxs,
    justifyContent: "center",
  },
  homeLoadingOverviewLabel: {
    maxWidth: "62%",
    width: "62%",
  },
  homeLoadingOverviewValue: {
    width: "27%",
  },
  homeLoadingFocusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  homeLoadingFocusRowLarge: {
    alignItems: "flex-start",
    flexDirection: "column",
    gap: spacing.xs,
  },
  homeLoadingFocusTitle: {
    width: "54%",
  },
  homeLoadingFocusAction: {
    width: "24%",
  },
  homeLoadingActivityRow: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  homeLoadingActivityTitle: {
    maxWidth: "64%",
    width: "64%",
  },
  homeLoadingActivityAction: {
    width: "22%",
  },
  pageIntro: {
    gap: 18,
  },
  pageTitle: {
    ...typography.title,
    color: palette.textPrimary,
  },
  trackContext: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
    minHeight: 44,
  },
  trackContextLargeText: {
    alignItems: "flex-start",
    alignSelf: "stretch",
  },
  trackContextCopy: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: spacing.sm,
    minWidth: 0,
  },
  trackIconContainer: {
    alignItems: "center",
    backgroundColor: colorWithOpacity(palette.accentTeal, 0.08),
    borderRadius: 8,
    flexShrink: 0,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  firstScreenNotice: {
    ...typography.small,
    color: palette.textSecondary,
  },
  changeTrack: {
    color: palette.primary,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },











  firstUseState: {
    alignItems: "flex-start",
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
  },
  firstUseIcon: {
    alignItems: "center",
    backgroundColor: colorWithOpacity(palette.accentTeal, 0.08),
    borderRadius: 12,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  firstUseCopy: { flex: 1, gap: spacing.xxs, minWidth: 0 },
  firstUseTitle: { ...typography.bodyStrong, color: palette.textPrimary },
  firstUseDetail: { ...typography.body, color: palette.textSecondary },
  goalOnboardingCard: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  goalOnboardingHeading: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
  },
  goalOnboardingHeadingLargeText: {
    flexDirection: "column",
  },
  goalOnboardingCopy: {
    flex: 1,
    gap: spacing.xxs,
    minWidth: 0,
  },
  goalOnboardingSecondary: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  goalOnboardingError: {
    ...typography.small,
    color: palette.danger,
    textAlign: "center",
  },
  overviewSection: {
    gap: 2,
  },
  sectionLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.5,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  overviewRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    paddingVertical: 10,
  },
  overviewRowLargeText: {
    alignItems: "flex-start",
    flexDirection: "column",
    gap: spacing.xxs,
  },
  overviewRowDivider: {
    borderBottomColor: palette.border,
    borderBottomWidth: 1,
  },
  overviewLabel: {
    color: palette.textSecondary,
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    minWidth: 0,
  },
  overviewLabelLargeText: {
    flex: 0,
  },
  overviewValue: {
    ...typography.bodyStrong,
    color: palette.textPrimary,
    flexShrink: 1,
    textAlign: "right",
  },
  overviewValueLargeText: {
    alignSelf: "stretch",
    textAlign: "left",
  },


  detailSection: {
    gap: spacing.sm,
  },
  focusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  focusRowLargeText: {
    alignItems: "stretch",
    flexDirection: "column",
    gap: spacing.sm,
  },
  actionWidthWrapper: {
    alignSelf: "center",
  },
  measuredControl: {
    alignSelf: "center",
  },
  measuredAction: {
    alignSelf: "center",
  },
  focusTitle: {
    ...typography.heading,
    color: palette.textPrimary,
    flexShrink: 1,
    minWidth: 0,
  },
  currentFocusTitle: {
    color: palette.textPrimary,
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 18,
    minWidth: 0,
  },
  focusActionLabel: {
    color: palette.primary,
    fontSize: 13,
    lineHeight: 18,
  },
  activityRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    minHeight: 44,
  },
  activityRowLargeText: {
    alignItems: "stretch",
    flexDirection: "column",
    gap: spacing.sm,
  },
  activityCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  activityTitle: {
    color: palette.textPrimary,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 18,
  },
  activityEmpty: {
    ...typography.small,
    color: palette.textSecondary,
  },
  activityAction: {
    alignItems: "center",
    flexShrink: 0,
    minHeight: 44,
    paddingHorizontal: spacing.xs,
  },
  activityActionText: {
    color: palette.primary,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
});
