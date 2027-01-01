import { HomeDecisionCard, createHomeDecisionStyles } from "./HomeDecisionCard";
import { HomeNextSteps } from "./HomeNextSteps";
import { pausedSessionPosition, separateDueReviewCount } from "./todayNextSteps";
import { homePlanCardCopy } from "../planGuidanceCopy";
import type { HomePracticeProjection } from "../../../application/homePracticeProjection";
import { markStartup } from "../../../infrastructure/diagnostics/startupTrace";
import { getTrackIconName } from "../../../components/trackIcon";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { Button, Card, Icon, SkeletonShape, TabScreenName, useSkeletonGlassMotion } from "../../../components";
import type { TrackDisplay, TrackId, TrainingSession } from "../../../domain";
import type { OtherGoalToday } from "../../../application/goalsOverview";
import type { CodingInterviewDashboard } from "../../../application/coding-interview";
import type { GuidanceAction } from "../../../application/learningPlan";
import { presentTargetDateGuidance } from "../../../application/learningPlan";
import type { HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import { colorWithOpacity, radius, spacing, typography } from "../../../theme";
import { homePlanPlacement, buildHomeTabModel, type HomeRecommendationAction } from "./homeTabModel";
import type { HomeHistorySummary } from "./homeHistorySummary";
import { useAppPreferences, useThemedStyles } from "../../../preferences";
import type { AppColors } from "../../../theme";
import { runtimeSelectors } from "../../../testing/runtimeSelectors";
import {
  formatPracticeTopicDetail,
  formatPracticeTopicTitle,
} from "../../practice/practiceFlowPresentation";
import { MAIN_TAB_ITEMS } from "../shellModel";
import type { FirstScreenTodayView } from "../../../application/bootstrap/firstScreenRecord";
import type { FirstScreenTodayAction } from "../../../application/bootstrap/firstScreenHandover";

type HomeTabProps = {
  activeTrack: TrackDisplay;
  homePractice: HomePracticeProjection | null;
  currentNodeId?: string;
  activeSession: TrainingSession | null;
  /** An open session the plan does not schedule (for example a paused Approach Challenge); the plan card stays first. */
  pausedSession: TrainingSession | null;
  resumeUnavailableReason?: "premium_entitlement_denied" | "premium_entitlement_unavailable";
  algorithmsDashboard: CodingInterviewDashboard | null;
  dashboardError: string | null;
  onChangeTrack: () => void;
  onChooseTopic: () => void;
  onDismissGoalOnboarding: () => Promise<void>;
  onOpenSettings: () => void;
  onSetGoal: () => void;
  onRecommendationAction: (action: HomeRecommendationAction) => void;
  onHomePlanAction: (action: GuidanceAction) => void;
  onRetryHomePlan: () => void;
  /** Opens the setup of this track's due review. */
  onReviewDue: () => void;
  onStartLearning: (topicId: string) => void;
  homePlan: HomePlanSnapshot | null;
  /** UI-74: goals of other tracks still planned for today; a tap switches the track. */
  otherGoalsToday: readonly OtherGoalToday[];
  onSwitchTrack: (trackId: TrackId) => void;
  onOpenGoals: () => void;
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

export function HomeLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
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
      </View>
    </View>
  );
}

export function HomeTab({
  activeTrack,
  homePractice,
  currentNodeId,
  activeSession,
  pausedSession,
  resumeUnavailableReason,
  algorithmsDashboard,
  dashboardError,
  onChangeTrack,
  onChooseTopic,
  onDismissGoalOnboarding,
  onOpenGoals,
  onOpenSettings,
  onSetGoal,
  onRecommendationAction,
  onHomePlanAction,
  onRetryHomePlan,
  onReviewDue,
  onSwitchTrack,
  otherGoalsToday,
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
  const { t } = useTranslation("common");
  const { t: tPlan } = useTranslation("learningPlan");
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.3;
  const [goalOnboardingError, setGoalOnboardingError] = useState<string | null>(null);
  const [savingGoalOnboarding, setSavingGoalOnboarding] = useState(false);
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
  const secondaryPlanCopy = secondaryPlan && secondaryPlanPresentation ? homePlanCardCopy({ plan: secondaryPlan, guidance: secondaryPlanPresentation, t: tPlan, tCommon: t }) : null;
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
  // UI-10: the plan card says what to do today in a title, one detail line and an optional note.
  const separateReviewCount = separateDueReviewCount(homePlan, homePlanReady);
  const homePlanCopy = homePlanPresentation && readyHomePlan ? homePlanCardCopy({ plan: readyHomePlan, guidance: homePlanPresentation, reviewsShownSeparately: separateReviewCount > 0, t: tPlan, tCommon: t }) : null;
  const pausedResume = pausedSession && !hasActiveSession
    ? buildHomeTabModel({ activeSession: pausedSession, activeTrack, currentNodeId, algorithmsDashboard, dashboardError, hasTrackAttempts: history.hasTrackAttempts }).recommendations[0]
    : undefined;
  const isReviewRecommendation = recommendation?.action.kind === "start_supported_mode" &&
    recommendation.action.evidenceSources !== undefined;
  const isRecommendationSettingsAction = !hasActiveSession && !homePlanReady && !homePlanUnavailable && reviewHomePlan === null && recommendation !== undefined;
  const resumeSessionId = recommendation?.action.kind === "resume_active_practice" || recommendation?.action.kind === "resume_certification_practice" || recommendation?.action.kind === "resume_design_interview"
    ? recommendation.action.sessionId
    : undefined;
  const decisionTitle = hasActiveSession
    ? "Session in progress"
    : homePlanCopy
      ? homePlanCopy.title
      : homePlanPresentation && reviewHomePlan
      ? homePlanPresentation.stateLabel
      : homePlanUnavailable
        ? tPlan("Home plan unavailable")
    : isReviewRecommendation
      ? "Review weak areas"
      : recommendation?.title ?? formatPracticeTopicTitle(model.heroTitle, t);
  const pausedPosition = activeSession ? pausedSessionPosition(activeSession) : null;
  const decisionDetail = hasActiveSession && pausedPosition
    ? tPlan(`todayNext.paused.${pausedPosition.unit}`, { current: pausedPosition.current, total: pausedPosition.total })
    : homePlanCopy
      ? homePlanCopy.detail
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
    : premiumResumeUnverified ? t("Reconnect to verify Premium access, then try again.") : homePlanCopy?.note ?? undefined;
  const decisionLabel = premiumResumeDenied
    ? "Review Premium access"
    : premiumResumeUnverified
      ? "Try again"
      : hasActiveSession
    ? "Resume session"
    : homePlanPresentation?.primaryLabel ?? (homePlanUnavailable ? tPlan("Try again") : recommendation?.primaryLabel ?? model.primaryLabel);
  const isCodingInterviewTrack = activeTrack.id === "coding-interview-dsa-problem-solving";
  const decisionIcon = homePlanUnavailable
    ? "alert-triangle"
    : homePlanPresentation?.tone === "danger"
      ? "alert-triangle"
      : homePlanPresentation
        ? "route"
        : recommendation?.icon ?? getTrackIconName(activeTrack.id);
  const decisionTone = homePlanUnavailable || recommendation?.enabled === false ? "muted" : "primary";
  const decisionEnabled = homePlanUnavailable || homePlanReady || reviewHomePlan !== null || recommendation?.enabled !== false;
  const isFirstUse = !hasActiveSession && history.isEmpty;
  // UI-10: "Your learning starts here" only while Today has no plan to show instead.
  const showFirstUse = isFirstUse && !showGoalInvitation && !homePlanReady && reviewHomePlan === null && secondaryPlan === null;

  const trackIcon = getTrackIconName(activeTrack.id);
  const renderedTitle = (homePlanReady || reviewHomePlan) && homePlanPresentation ? decisionTitle : t(decisionTitle);
  const renderedPrimaryLabel = homePlanReady || homePlanUnavailable || reviewHomePlan ? decisionLabel : t(decisionLabel);
  // Owner, 11.12.2026: a pace warning (at risk, unreachable, overdue) keeps "Start next session" as the primary
  // action; its repair replaces "Choose another topic" as the secondary one, next to the warning note.
  const planRepairAction = !hasActiveSession && readyHomePlan && homePlanCopy && homePlanPresentation?.secondaryLabel ? readyHomePlan.guidance.progress.secondary : null;
  const renderedSecondary = planRepairAction && homePlanPresentation?.secondaryLabel
    ? { label: homePlanPresentation.secondaryLabel, chevron: true }
    : hasActiveSession || isFirstUse ? null : { label: t(isRecommendationSettingsAction ? "Manage settings" : "Choose another topic"), chevron: !isRecommendationSettingsAction };
  const runSecondary = planRepairAction ? () => onHomePlanAction(planRepairAction) : isRecommendationSettingsAction ? onOpenSettings : onChooseTopic;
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
      secondaryPlan: secondaryPlanCopy && secondaryPlanPresentation ? {
        title: secondaryPlanCopy.title,
        detail: secondaryPlanCopy.detail,
        button: { label: secondaryPlanPresentation.primaryLabel, action: "secondary_plan" },
      } : null,
      goalInvitation: showGoalInvitation ? {
        title: t(goalInvitationAudience === "account" ? "No goal is set for this track" : "Set a goal for this track"),
        detail: goalInvitationAudience === "guest" ? t("Choose when and why you want to practise {{trackName}}.", { trackName: t(activeTrack.shortTitle) }) : null,
        primary: { label: t("Set a goal"), action: "goal_set" },
        notNow: { label: t("Not now"), action: "goal_not_now" },
      } : null,
      firstUse: showFirstUse ? { title: t("Your learning starts here"), detail: t("Your progress and activity will appear in Progress after your first session.") } : null,
      // UI-42 (D3): Today shows what to do now; overview, focus and recent activity live on Progress.
      overview: null,
      focus: null,
      activity: null,
      tabs: MAIN_TAB_ITEMS.map((item) => ({ id: item.id, label: t(item.label), icon: item.icon })),
      loading: t("Loading Today"),
    };
  // Every rendered string below depends on these values; `t` changes with the language.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFirstScreenView, t, tPlan, activeTrack, trackIcon, decisionIcon, renderedTitle, decisionDetail, renderedPrimaryLabel, decisionEnabled, decisionTone, renderedSecondary?.label, renderedSecondary?.chevron, secondaryPlanCopy, secondaryPlanPresentation, showGoalInvitation, goalInvitationAudience, showFirstUse]);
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
      case "secondary": return renderedSecondary ? runSecondary : null;
      case "change_track": return onChangeTrack;
      // UI-42 (D3): Today no longer offers these; a record written before the change gets the notice.
      case "open_practice_topic": return null;
      case "open_activity": return null;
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
      {/* `home-overview` stays the Today anchor of the QA navigation flows. */}
      <View style={styles.pageIntro} testID="home-overview">
        <TabScreenName title={t("Today")} />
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
          <View style={[styles.trackContextCopy, largeText ? styles.trackContextCopyLargeText : null]}>
            <View style={styles.trackIconContainer}>
              <Icon color={palette.primary} name={trackIcon} size={22} />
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
        secondary={renderedSecondary ? { ...renderedSecondary, onPress: runSecondary, ...(planRepairAction ? { testID: runtimeSelectors.targetDateGuidance.secondary("home") } : {}) } : undefined}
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
      {secondaryPlan && secondaryPlanCopy && secondaryPlanPresentation ? <Card style={styles.decisionCard}>
        <Text maxFontSizeMultiplier={2} style={styles.decisionTitle}>{secondaryPlanCopy.title}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.decisionDetail}>{secondaryPlanCopy.detail}</Text>
        <Button variant="secondary" onPress={() => onHomePlanAction(secondaryPlan.guidance.home.primary)}>{secondaryPlanPresentation.primaryLabel}</Button>
      </Card> : null}
      <HomeNextSteps
        homePlan={homePlan?.kind === "ready" ? homePlan : null}
        largeText={largeText}
        onOpenProgress={() => onHomePlanAction({ kind: "view_progress", destination: "Progress" })}
        onResumePaused={pausedResume?.enabled ? () => onRecommendationAction(pausedResume.action) : null}
        onOpenGoals={onOpenGoals}
        onReviewDue={onReviewDue}
        onSwitchTrack={onSwitchTrack}
        otherGoalsToday={otherGoalsToday}
        pausedSession={pausedSession}
        separateReviewCount={separateReviewCount}
      />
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
      {showFirstUse ? (
        <View style={styles.firstUseState}>
          <View style={styles.firstUseIcon}>
            <Icon color={palette.accentTeal} name="route" size={20} />
          </View>
          <View style={styles.firstUseCopy}>
            <Text maxFontSizeMultiplier={2} style={styles.firstUseTitle}>{t("Your learning starts here")}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.firstUseDetail}>{t("Your progress and activity will appear in Progress after your first session.")}</Text>
          </View>
        </View>
      ) : null}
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
  pageIntro: {
    gap: 18,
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
    flexDirection: "column",
  },
  trackContextCopyLargeText: {
    alignSelf: "stretch",
    flex: 0,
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

  focusTitle: {
    ...typography.heading,
    color: palette.textPrimary,
    flexShrink: 1,
    minWidth: 0,
  },
});
