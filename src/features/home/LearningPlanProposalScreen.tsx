import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import {
  type LearningPlanSnapshot,
  type LearningPlanProposalResult,
} from "../../application/learningPlan";
import { productionLearningPlanProposalRuntime, type LearningPlanProposalScreenRuntime } from "./learningPlanProposalRuntime";
import { AppShellHeader, Button, Card, EmptyState, Icon, IconTile, Screen, SkeletonShape, useSkeletonGlassMotion } from "../../components";
import { ROUTES } from "../../constants/routes";
import { buildFitAdvice, type FitAdvice, type FitSuggestion } from "./learningPlanFitAdvice";
import { buildProposalReview, formatReviewDate, type ProposalReview, type ProposalReviewFit, type ProposalReviewNext } from "./learningPlanProposalReview";
import { type LearningPlan, type ProposalOutcome } from "../../domain";
import { getTrackDisplay, type TrackId } from "../../domain";
import type { RootStackParamList } from "../../navigation";
import { useAppPreferences, useThemedStyles, type AppLocale } from "../../preferences";
import { targetCopy, type Translate } from "./homePlanUiContract";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { WEEKDAY_LABEL_KEYS, WEEKDAY_SHORT_LABEL_KEYS, WeekdayChips } from "./WeekdayPicker";
import { isPatternlySmokeRuntime } from "../../infrastructure/runtime/runtimeMode";
import { readLearningPlanStorageScope } from "../../application/learningReadModels";
import { useRouteLifetime } from "./routeLifetime";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.LEARNING_PLAN_PROPOSAL>;
type ViewState = { kind: "loading" } | LearningPlanProposalResult;
type ProposalActionError = "accept-validation" | "accept-storage" | "accept-reminders-pending" | "open-proposal-storage";

function currentScopeMatches(expected: object): boolean {
  try { return readLearningPlanStorageScope() === expected; } catch { return false; }
}

export function LearningPlanProposalScreen({ navigation, route, runtime = productionLearningPlanProposalRuntime }: Props & Readonly<{ runtime?: LearningPlanProposalScreenRuntime }>) {
  const styles = useThemedStyles(createStyles);
  const { locale } = useAppPreferences();
  const { t } = useTranslation("learningPlan");
  const { t: tCommon } = useTranslation("common");
  const { proposalId, trackId } = route.params;
  const lifetime = useRouteLifetime(JSON.stringify([route.key, proposalId, trackId]));
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  const [loadedIdentity, setLoadedIdentity] = useState<Readonly<{ scope: object; proposalId: string; trackId: TrackId }> | null>(null);
  const [updating, setUpdating] = useState(false);
  const [acceptedPlan, setAcceptedPlan] = useState<LearningPlanSnapshot | null>(null);
  const [actionError, setActionError] = useState<ProposalActionError | null>(null);
  const track = getTrackDisplay(trackId);

  useEffect(() => () => lifetime.remove(() => runtime.discardProposal(proposalId)), [lifetime, proposalId, runtime]);

  useFocusEffect(useCallback(() => {
    let active = true;
    const scope = readLearningPlanStorageScope();
    void runtime.resolve(proposalId, trackId).then((result) => {
      if (active && currentScopeMatches(scope)) {
        setState(result);
        setLoadedIdentity({ scope, proposalId, trackId });
      }
    });
    return () => { active = false; };
  }, [proposalId, trackId, runtime]));

  let identityMatches = false;
  try {
    identityMatches = loadedIdentity?.scope === readLearningPlanStorageScope() &&
      loadedIdentity.proposalId === proposalId && loadedIdentity.trackId === trackId;
  } catch {
    identityMatches = false;
  }

  const goBack = useCallback(() => {
    if (runtime.exitFixture) {
      runtime.exitFixture();
      return;
    }
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate(ROUTES.HOME);
  }, [navigation, runtime]);

  async function updatePlan(): Promise<void> {
    setUpdating(true);
    try {
      const result = await runtime.create(trackId);
      if (!lifetime.isCurrent()) {
        if (isProposal(result)) runtime.discardProposal(result.proposal.proposalId);
        return;
      }
      if (isProposal(result)) {
        navigation.replace(ROUTES.LEARNING_PLAN_PROPOSAL, { proposalId: result.proposal.proposalId, trackId });
        return;
      }
      setState(result);
    } catch {
      if (lifetime.isCurrent()) setState({ kind: "package_error" });
    } finally {
      if (lifetime.isCurrent()) setUpdating(false);
    }
  }

  async function editProposal(): Promise<void> {
    setUpdating(true);
    setActionError(null);
    const finish = lifetime.beginAction();
    try {
      const result = await runtime.startProposalEdit(proposalId, trackId);
      if (!lifetime.isCurrent()) {
        if (result.kind === "ready") runtime.discardEditor(result.session.editorId);
        return;
      }
      if (result.kind === "ready") {
        navigation.navigate(ROUTES.LEARNING_PLAN_EDITOR, { editorId: result.session.editorId, trackId });
      } else if (result.kind === "stale") {
        setActionError(null);
        setState({ kind: "stale" });
      } else {
        setActionError("open-proposal-storage");
      }
    } catch {
      if (lifetime.isCurrent()) setActionError("open-proposal-storage");
    } finally {
      if (lifetime.isCurrent()) setUpdating(false);
      finish();
    }
  }

  async function acceptProposal(): Promise<void> {
    setUpdating(true);
    setActionError(null);
    const finish = lifetime.beginAction();
    try {
      const result = await runtime.accept(proposalId, trackId);
      if (!lifetime.isCurrent()) return;
      if (result.kind === "plan_saved_reminders_synced" || result.kind === "plan_saved_reminders_cleared") {
        // Goal edit path (11.12.2026): an accepted plan returns to the goal summary, which shows the saved goal,
        // its practice time and the reminders switch; one Back from there leads to where the goal was opened.
        returnToGoal();
      } else if (result.kind === "plan_saved_reminders_pending") {
        setAcceptedPlan(result.snapshot);
        setActionError("accept-reminders-pending");
      } else if (result.kind === "stale") {
        setActionError(null);
        setAcceptedPlan(null);
        setState({ kind: "stale" });
      } else if (result.kind === "validation_error") {
        setActionError("accept-validation");
      } else {
        setActionError("accept-storage");
      }
    } catch {
      if (lifetime.isCurrent()) setActionError("accept-storage");
    } finally {
      if (lifetime.isCurrent()) setUpdating(false);
      finish();
    }
  }

  async function retryReminders(): Promise<void> {
    setUpdating(true);
    try {
      const result = await runtime.retryReminders();
      if (lifetime.isCurrent()) setActionError(result.kind === "synced" || result.kind === "disabled" ? null : "accept-reminders-pending");
    } catch {
      if (lifetime.isCurrent()) setActionError("accept-reminders-pending");
    } finally {
      if (lifetime.isCurrent()) setUpdating(false);
    }
  }

  /** Back to the goal screen this proposal came from, or the goal screen in its place when it came from elsewhere (Today, Progress). */
  function returnToGoal(): void {
    if (runtime.exitFixture) {
      runtime.exitFixture();
      return;
    }
    const routes = navigation.getState()?.routes ?? [];
    if (routes[routes.length - 2]?.name === ROUTES.GOAL_CADENCE) navigation.goBack();
    else navigation.replace(ROUTES.GOAL_CADENCE, { trackId, returnTo: "progress" });
  }

  const backDestinationLabel = navigation.canGoBack() ? undefined : tCommon("Today");
  const headerWith = (trailingAction?: ReactNode) => <AppShellHeader backAction={{ destinationLabel: backDestinationLabel, onPress: goBack }} context={t("Learning plan")} placement="stack" trailingAction={trailingAction} />;
  const header = headerWith();

  if (state.kind === "loading" || !identityMatches) {
    return <LearningPlanProposalLoadingSkeleton header={header} />;
  }
  if (acceptedPlan) {
    return <PersistedPlanView plan={acceptedPlan.plan} track={tCommon(track.shortTitle)} t={t} tCommon={tCommon} updating={updating} actionError={actionError} onDone={returnToGoal} onRetryReminders={() => { void retryReminders(); }} onBack={returnToGoal} backDestinationLabel={backDestinationLabel} />;
  }

  if (state.kind === "stale") {
    return (
      <Screen edges={["bottom"]} footer={<Button loading={updating} onPress={() => { void updatePlan(); }} testID={runtimeSelectors.learningPlan.update()}>{t("Update plan")}</Button>} footerVariant="sticky" header={header}>
        <View testID={runtimeSelectors.learningPlan.state("stale")}><EmptyState description={t("Your goal, content package, or timezone changed. Create a new proposal to continue.")} title={t("This proposal is out of date")} /><FixtureCallDiagnostics runtime={runtime} /></View>
      </Screen>
    );
  }

  if (!isProposal(state)) {
    const description = state.kind === "generator_error" && state.classification !== "retryable"
      ? "The plan cannot be created with the current goal. Adjust the goal to continue."
      : failureDescription(state.kind, state.kind === "active_session_unavailable" ? state.reason : undefined);
    const canUpdate = state.kind === "package_error" || (state.kind === "generator_error" && state.classification === "retryable");
    const shouldAdjust = state.kind === "goal_paused" || state.kind === "budget_required" || (state.kind === "generator_error" && state.classification !== "retryable");
    return (
      <Screen edges={["bottom"]} footer={canUpdate ? <Button loading={updating} onPress={() => { void updatePlan(); }} testID={runtimeSelectors.learningPlan.update()}>{t("Update plan")}</Button> : shouldAdjust ? <Button onPress={() => navigation.navigate(ROUTES.GOAL_CADENCE, { trackId, returnTo: "progress" })} testID={runtimeSelectors.learningPlan.adjustGoal()}>{t("Adjust goal")}</Button> : undefined} footerVariant="sticky" header={header}>
        <View testID={runtimeSelectors.learningPlan.state(state.kind)}><EmptyState description={t(description)} title={t("Plan unavailable")} /><FixtureCallDiagnostics runtime={runtime} /></View>
      </Screen>
    );
  }

  const outcome = state.proposal.outcome;
  const review = buildProposalReview(state.proposal);
  // Coming from the goal form, go back to it so the draft (and the date the user wants to move) is kept;
  // from elsewhere, open the saved goal straight in its form (days, minutes a day and target date).
  const openGoal = () => {
    const routes = navigation.getState()?.routes ?? [];
    if (routes[routes.length - 2]?.name === ROUTES.GOAL_CADENCE) navigation.goBack();
    else navigation.navigate(ROUTES.GOAL_CADENCE, { trackId, returnTo: "progress", edit: true });
  };
  /** UI-76: the same goal form, at the field a suggestion is about; the draft of the form underneath is kept. */
  const openGoalField = (suggestion: FitSuggestion) => {
    const routes = navigation.getState()?.routes ?? [];
    // The date sheet opens on the suggested day, so the learner does not page through months to reach it.
    const params = suggestion.field === "date" ? { field: suggestion.field, suggestedDate: suggestion.targetDate } : { field: suggestion.field };
    if (routes[routes.length - 2]?.name === ROUTES.GOAL_CADENCE) navigation.popTo(ROUTES.GOAL_CADENCE, params, { merge: true });
    else navigation.navigate(ROUTES.GOAL_CADENCE, { trackId, returnTo: "progress", edit: true, ...params });
  };
  if (state.kind === "shortfall") {
    const capacity = outcome.sessionCapacity;
    if (capacity.kind !== "shortfall") return null;
    return (
      <Screen
        edges={["bottom"]}
        footer={<View style={styles.footerActions}><Button onPress={() => navigation.navigate(ROUTES.PRACTICE_HUB, { trackId })} testID={runtimeSelectors.learningPlan.backToPractice()}>{t("Back to Practice")}</Button><Button onPress={openGoal} testID={runtimeSelectors.learningPlan.adjustGoal()} variant="secondary">{t("Adjust goal")}</Button></View>}
        footerVariant="sticky"
        header={header}
      >
        <View style={styles.root} testID={runtimeSelectors.learningPlan.state("shortfall")}>
          <PlanHeader subtitle={t("A proposal based on your current goal")} title={t("Not enough material for this plan")} track={tCommon(track.shortTitle)} />
          <Card variant="warning"><Text maxFontSizeMultiplier={2} style={styles.body}>{t("The package needs {{requested}} eligible questions per session, but only {{available}} are available. {{missing}} more are required.", { available: capacity.eligibleItemCount, missing: capacity.missingItemCount, requested: capacity.requestedLength })}</Text></Card>
          <ReviewFactsCard goalType={outcome.goal.goalType} locale={locale} review={review} t={t} tCommon={tCommon} />
          <FixtureCallDiagnostics runtime={runtime} />
        </View>
      </Screen>
    );
  }

  // UI-06: a plan that does not fit before the target keeps "Accept anyway" (D1) but leads with "Adjust schedule".
  // 11.12.2026: that one repair opens the goal form, where days, minutes a day and the target date all change.
  const doesNotFit = review.fit.kind === "does_not_fit";
  const footer = doesNotFit
    ? <View style={styles.footerActions}><Button disabled={updating} onPress={openGoal} testID={runtimeSelectors.learningPlan.adjustGoal()}>{t("review.action.adjustSchedule")}</Button><Button loading={updating} onPress={() => { void acceptProposal(); }} testID={runtimeSelectors.learningPlan.accept()} variant="ghost">{t("review.action.acceptAnyway")}</Button></View>
    : <Button loading={updating} onPress={() => { void acceptProposal(); }} testID={runtimeSelectors.learningPlan.accept()}>{t("Accept plan")}</Button>;
  const editAction = doesNotFit ? undefined : <HeaderTextAction disabled={updating} label={t("Edit schedule")} onPress={() => { void editProposal(); }} testID={runtimeSelectors.learningPlan.editSchedule()} />;

  return (
    <Screen edges={["bottom"]} footer={footer} footerVariant="sticky" header={headerWith(editAction)}>
      <View style={styles.root} testID={runtimeSelectors.learningPlan.root()}>
        <PlanHeader testID={__DEV__ && isPatternlySmokeRuntime() ? runtimeSelectors.learningPlan.proposalIdentity(proposalId) : undefined} title={t("Review your learning plan")} track={tCommon(track.shortTitle)} />
        <ReviewFactsCard goalType={outcome.goal.goalType} locale={locale} review={review} t={t} tCommon={tCommon} testID={runtimeSelectors.learningPlan.state(state.kind)} />
        {review.fit.kind === "does_not_fit" ? <FitWarning advice={buildFitAdvice(state.proposal)} disabled={updating} fit={review.fit} locale={locale} onOpenField={openGoalField} t={t} tCommon={tCommon} /> : null}
        {review.fit.kind === "accelerated" ? <FitAccelerated fit={review.fit} locale={locale} t={t} tCommon={tCommon} /> : null}
        <NextSessionLine locale={locale} next={review.next} t={t} tCommon={tCommon} />
        {review.fit.kind === "fits" ? <FitConfirmation fit={review.fit} locale={locale} t={t} /> : null}
        {review.fit.kind === "uncertain" ? <Card><Text maxFontSizeMultiplier={2} style={styles.body}>{targetCopy(outcome.targetAssessment, t)}</Text></Card> : null}
        {state.kind === "shortened" && outcome.sessionCapacity.kind === "shortened" ? (
          <Card variant="warning"><Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{t("A shorter path is available")}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{t("The package explicitly supports shorter sessions. Your proposal uses {{count}} questions instead of {{requested}}.", { count: outcome.sessionCapacity.actualLength, requested: outcome.sessionCapacity.requestedLength })}</Text></Card>
        ) : null}
        {actionError ? <PlanActionError kind={actionError} t={t} /> : null}
        <FixtureCallDiagnostics runtime={runtime} />
      </View>
    </Screen>
  );
}

function FixtureCallDiagnostics({ runtime }: Readonly<{ runtime: LearningPlanProposalScreenRuntime }>) {
  const styles = useThemedStyles(createStyles);
  const counts = runtime.getFixtureInvocationCounts?.();
  if (!counts) return null;
  return <View accessibilityLabel="Local proposal fixture action counts" style={styles.fixtureDiagnostics}>{Object.entries(counts).map(([action, count]) => <Text key={action} maxFontSizeMultiplier={2} style={styles.body} testID={runtimeSelectors.learningPlan.fixtureCall(action, count)}>{`Fixture ${action}: ${count}`}</Text>)}</View>;
}

export function LearningPlanProposalLoadingSkeleton({ header }: Readonly<{ header: ReactNode }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("learningPlan");
  const motion = useSkeletonGlassMotion();
  return <Screen edges={["bottom"]} header={header}><View accessibilityLabel={`${t("Preparing your plan")}. ${t("We are checking your goal and current learning package.")}`} accessibilityLiveRegion="polite" accessibilityRole="progressbar" accessibilityState={{ busy: true }} style={styles.root} testID={runtimeSelectors.learningPlan.state("loading")}><SkeletonShape motion={motion} style={styles.loadingTitle} /><SkeletonShape motion={motion} style={styles.loadingTrack} /><SkeletonShape motion={motion} style={styles.loadingCard} /><SkeletonShape motion={motion} style={styles.loadingCard} /></View></Screen>;
}

const GOAL_LABELS: Readonly<Record<ProposalOutcome["goal"]["goalType"], string>> = {
  prepare_for_an_interview: "Interview preparation",
  prepare_for_a_certification: "Certification preparation",
  build_foundations: "Build foundations",
  refresh_and_maintain_skills: "Keep skills fresh",
  learn_at_own_pace: "Self-paced",
};

/** Edit action in the stack header (UI-06): text button with a 44 pt target. */
function HeaderTextAction({ disabled, label, onPress, testID }: Readonly<{ disabled?: boolean; label: string; onPress(): void; testID?: string }>) {
  const styles = useThemedStyles(createStyles);
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled) }} disabled={disabled} hitSlop={spacing.xs} onPress={onPress} style={({ pressed }) => [styles.headerAction, pressed ? styles.pressed : null, disabled ? styles.disabled : null]} testID={testID}><Text maxFontSizeMultiplier={1.6} style={styles.headerActionLabel}>{label}</Text></Pressable>;
}

/** One card of label–value facts (UI-06): goal, local target date, schedule days as chips, time per study day. */
function ReviewFactsCard({ goalType, locale, review, t, tCommon, testID }: Readonly<{ goalType: ProposalOutcome["goal"]["goalType"]; locale: AppLocale; review: ProposalReview; t: Translate; tCommon: Translate; testID?: string }>) {
  const styles = useThemedStyles(createStyles);
  const target = review.targetDate === null
    ? tCommon("No target date")
    : review.daysToTarget === null
      ? formatReviewDate(review.targetDate, locale)
      : t("review.fact.targetDaysLeft", { count: review.daysToTarget, date: formatReviewDate(review.targetDate, locale) });
  return (
    <Card testID={testID}>
      <View style={styles.facts}>
        <FactRow label={tCommon("Goal")}><Text maxFontSizeMultiplier={2} style={styles.factValue}>{tCommon(GOAL_LABELS[goalType])}</Text></FactRow>
        <FactRow label={tCommon("Target date")}><Text maxFontSizeMultiplier={2} style={styles.factValue}>{target}</Text></FactRow>
        <FactRow label={t("Days")}>
          <WeekdayChips days={review.days} style={styles.dayChips} testID="learning-plan-review-days" />
        </FactRow>
        <FactRow label={t("review.fact.timePerDay")} last><Text maxFontSizeMultiplier={2} style={styles.factValue}>{tCommon("{{count}} min", { count: review.minutesPerStudyDay })}</Text></FactRow>
      </View>
    </Card>
  );
}

function FactRow({ children, label, last = false }: Readonly<{ children: ReactNode; label: string; last?: boolean }>) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.factRow, last ? null : styles.factRowDivider]}><Text maxFontSizeMultiplier={2} style={styles.factLabel}>{label}</Text><View style={styles.factValueSlot}>{children}</View></View>;
}

/** The one "what's next" line: when, and how many questions for about how long (UI-06). */
function NextSessionLine({ locale, next, t, tCommon }: Readonly<{ locale: AppLocale; next: ProposalReviewNext; t: Translate; tCommon: Translate }>) {
  const styles = useThemedStyles(createStyles);
  const date = next.localDate === null ? null : formatReviewDate(next.localDate, locale, { weekday: true, year: false });
  const title = date === null ? t("review.next.unscheduled") : next.localTime ? t("review.next.titleAt", { date, time: next.localTime }) : t("review.next.title", { date });
  const questions = next.kind === "diagnosis" ? t("review.next.diagnosis", { count: next.questionCount })
    : next.kind === "review" ? t("review.next.review", { count: next.questionCount })
      : next.kind === "continue_existing" ? t("review.next.continue", { count: next.questionCount })
        : next.kind === "pending_topic" ? t("review.next.upTo", { count: next.questionCount })
          : t("{{count}} question", { count: next.questionCount });
  const detail = next.typicalMinutes === null ? questions : `${questions} · ${t("review.next.about", { value: tCommon("{{count}} min", { count: next.typicalMinutes }) })}`;
  return (
    <Card testID="learning-plan-review-next">
      <View style={styles.inlineRow}>
        <IconTile name="play" size={40} />
        <View style={styles.inlineCopy}><Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{title}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{detail}</Text></View>
      </View>
    </Card>
  );
}

function FitConfirmation({ fit, locale, t }: Readonly<{ fit: Extract<ProposalReviewFit, { kind: "fits" }>; locale: AppLocale; t: Translate }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Card testID="learning-plan-review-fits">
      <View style={styles.inlineRow}>
        <IconTile name="check" size={40} tone="success" />
        <View style={styles.inlineCopy}><Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{t("review.fit.fits", { date: formatReviewDate(fit.targetDate, locale, { year: false }) })}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{t("review.fit.sessions", { count: fit.sessions })}</Text></View>
      </View>
    </Card>
  );
}

/**
 * Tight target (owner, 11.12.2026): the plan fits by answering more questions each study day. The review names
 * that pace and its time plainly, including when it is more than the minutes a day the learner set.
 */
function FitAccelerated({ fit, locale, t, tCommon }: Readonly<{ fit: Extract<ProposalReviewFit, { kind: "accelerated" }>; locale: AppLocale; t: Translate; tCommon: Translate }>) {
  const styles = useThemedStyles(createStyles);
  const date = formatReviewDate(fit.targetDate, locale, { year: false });
  const time = fit.typicalMinutes === null ? null
    : fit.typicalMinutes > fit.minutesPerStudyDay
      ? t("review.fit.acceleratedOverBudget", { minutes: tCommon("{{count}} min", { count: fit.typicalMinutes }), budget: tCommon("{{count}} min", { count: fit.minutesPerStudyDay }) })
      : t("review.fit.acceleratedTime", { minutes: tCommon("{{count}} min", { count: fit.typicalMinutes }) });
  return (
    <Card testID="learning-plan-review-accelerated">
      <View style={styles.inlineRow}>
        <IconTile name="check" size={40} tone="success" />
        <View style={styles.inlineCopy}>
          <Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{t("review.fit.accelerated", { date })}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.body}>{t("review.fit.acceleratedPace", { count: fit.questionsPerStudyDay, base: fit.baseQuestions, date })}</Text>
          {time === null ? null : <Text maxFontSizeMultiplier={2} style={styles.body}>{time}</Text>}
        </View>
      </View>
    </Card>
  );
}

/**
 * Does-not-fit warning (UI-06, UI-76): a short title, and under "Show more" the reason in numbers with the changes that
 * are each enough on their own. The general repair, the whole goal form, stays the footer's "Adjust schedule".
 */
function FitWarning({ advice, disabled, fit, locale, onOpenField, t, tCommon }: Readonly<{ advice: FitAdvice | null; disabled: boolean; fit: Extract<ProposalReviewFit, { kind: "does_not_fit" }>; locale: AppLocale; onOpenField(suggestion: FitSuggestion): void; t: Translate; tCommon: Translate }>) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const [expanded, setExpanded] = useState(false);
  const date = formatReviewDate(fit.targetDate, locale, { year: false });
  const title = fit.reason === "past_target" ? t("review.fit.pastTarget", { date }) : t("review.fit.doesNotFit", { date });
  const detail = fit.reason === "missing_sessions" ? t("review.fit.missingSessions", { count: fit.missingSessions })
    : fit.reason === "past_target" ? t("review.fit.pastTargetDetail")
      : t("review.fit.notEnoughTime");
  const suggestions = advice?.suggestions ?? [];
  return (
    <View accessibilityLiveRegion="polite" testID="learning-plan-review-does-not-fit">
      <Card variant="warning">
        <View style={styles.inlineRow}>
          <IconTile name="alert-triangle" size={40} tone="warning" />
          <View style={styles.inlineCopy}><Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.cardTitle}>{title}</Text>{advice === null ? <Text maxFontSizeMultiplier={2} style={styles.body}>{detail}</Text> : null}</View>
        </View>
        {advice !== null && expanded ? (
          <View style={styles.fitDetails} testID="learning-plan-review-fit-details">
            <Text maxFontSizeMultiplier={2} style={styles.body}>{fitReasonCopy(advice.reason, detail, t, tCommon)}</Text>
            {suggestions.length > 1 ? <Text maxFontSizeMultiplier={2} style={styles.body}>{t("review.fit.anyOneIsEnough")}</Text> : null}
            {suggestions.length === 0 && advice.reason.kind !== "past_target" ? <Text maxFontSizeMultiplier={2} style={styles.body}>{t("review.fit.noSingleChange")}</Text> : null}
            {suggestions.map((suggestion) => (
              <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} key={suggestion.field} onPress={() => onOpenField(suggestion)} style={({ pressed }) => [styles.fitSuggestion, pressed ? styles.pressed : null]} testID={`learning-plan-review-fit-${suggestion.field}`}>
                <Text maxFontSizeMultiplier={2} style={styles.fitSuggestionLabel}>{fitSuggestionCopy(suggestion, locale, t, tCommon)}</Text>
                <Icon color={palette.textSecondary} name="chevron-right" size={20} />
              </Pressable>
            ))}
          </View>
        ) : null}
        {advice !== null ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [styles.fitToggle, pressed ? styles.pressed : null]} testID="learning-plan-review-fit-toggle">
            <Text maxFontSizeMultiplier={2} style={styles.headerActionLabel}>{t(expanded ? "review.fit.showLess" : "review.fit.showMore")}</Text>
            <Icon color={palette.primary} name={expanded ? "chevron-up" : "chevron-down"} size={18} />
          </Pressable>
        ) : null}
      </Card>
    </View>
  );
}

function fitReasonCopy(reason: FitAdvice["reason"], pastTargetDetail: string, t: Translate, tCommon: Translate): string {
  if (reason.kind === "past_target") return pastTargetDetail;
  if (reason.kind === "sessions") return t("review.fit.reasonSessions", { needed: reason.needed, available: reason.available });
  const minutes = (count: number) => tCommon("{{count}} min", { count });
  return t(reason.kind === "time" ? "review.fit.reasonTime" : "review.fit.reasonNextSession", { needed: minutes(reason.needed), available: minutes(reason.available) });
}

function fitSuggestionCopy(suggestion: FitSuggestion, locale: AppLocale, t: Translate, tCommon: Translate): string {
  if (suggestion.field === "date") return t("review.fit.suggestDate", { date: formatReviewDate(suggestion.targetDate, locale) });
  if (suggestion.field === "days") return t("review.fit.suggestDays", { days: suggestion.addDays.map((day) => tCommon(WEEKDAY_SHORT_LABEL_KEYS[day])).join(", ") });
  return t("review.fit.suggestMinutes", { minutes: tCommon("{{count}} min", { count: suggestion.minutes }) });
}

function isProposal(state: LearningPlanProposalResult): state is Extract<LearningPlanProposalResult, { proposal: unknown }> { return "proposal" in state; }

export function failureDescription(kind: Exclude<LearningPlanProposalResult["kind"], "ready" | "shortened" | "shortfall" | "stale">, activeSessionReason?: "another_track_active" | "active_session_not_indexed" | "active_session_mode_unavailable" | "active_session_length_unavailable"): string {
  if (kind === "no_goal") return "Set an active goal before creating a plan.";
  if (kind === "goal_paused") return "Resume your goal before creating a plan.";
  if (kind === "budget_required") return "Choose how much time you can spend on this track each study day.";
  if (kind === "package_error") return "The learning package could not be loaded. Try again later.";
  if (kind === "package_unavailable") return "This learning package is not available for planning.";
  if (kind === "active_session_unavailable") return activeSessionReason === "another_track_active"
    ? "Finish the active session on its track before creating a plan for another track."
    : "The active session cannot be safely resumed with the available session data.";
  return "The plan could not be prepared. Try again.";
}

function PlanHeader({ subtitle, title, track, testID }: Readonly<{ subtitle?: string; title: string; track: string; testID?: string }>) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.heading}><Text maxFontSizeMultiplier={2} style={styles.title} testID={testID}>{title}</Text><Text maxFontSizeMultiplier={2} style={styles.trackText}>{track}</Text>{subtitle ? <Text maxFontSizeMultiplier={2} style={styles.subtitle}>{subtitle}</Text> : null}</View>;
}

function PersistedPlanView({ plan, track, t, tCommon, updating, actionError, onDone, onRetryReminders, onBack, backDestinationLabel }: Readonly<{
  plan: LearningPlan;
  track: string;
  t: Translate;
  tCommon: Translate;
  updating: boolean;
  actionError: ProposalActionError | null;
  onDone(): void;
  onRetryReminders(): void;
  onBack(): void;
  backDestinationLabel?: string;
}>) {
  const styles = useThemedStyles(createStyles);
  return (
    // Goal edit path (11.12.2026): reached only while reminders are pending; "Done" returns to the goal (no second schedule edit here).
    <Screen edges={["bottom"]} footer={<View style={styles.footerActions}>{actionError === "accept-reminders-pending" ? <Button loading={updating} onPress={onRetryReminders} testID={runtimeSelectors.learningPlan.retryReminders()}>{t("Retry reminders")}</Button> : null}<Button disabled={updating} onPress={onDone} testID={runtimeSelectors.learningPlan.done()} variant={actionError === "accept-reminders-pending" ? "secondary" : "primary"}>{t("Done")}</Button></View>} footerVariant="sticky" header={<AppShellHeader backAction={{ destinationLabel: backDestinationLabel, onPress: onBack }} context={t("Learning plan")} placement="stack" />}>
      <View style={styles.root} testID={runtimeSelectors.learningPlan.persisted()}>
        <PlanHeader subtitle={t("Saved learning plan")} title={t("Your learning rhythm")} track={track} />
        <Card testID={runtimeSelectors.learningPlan.state("accepted") }>
          <Text maxFontSizeMultiplier={2} style={styles.cardTitle}>{t("Weekly schedule")}</Text>
          {plan.slots.map((slot) => <View key={slot.slotId} style={styles.slot} testID={runtimeSelectors.learningPlan.slot(slot.slotId)}><Text maxFontSizeMultiplier={2} style={styles.slotDay}>{tCommon(WEEKDAY_LABEL_KEYS[slot.day])}</Text><Text maxFontSizeMultiplier={2} style={styles.slotDetail}>{slot.localTime} · {t("{{count}} question", { count: slot.sessionLength })}</Text></View>)}
        </Card>
        {plan.schemaVersion === 2 ? <Card><Text maxFontSizeMultiplier={2} style={styles.body}>{t("Recurring practice: {{count}} questions in each scheduled session.", { count: plan.executionPolicy.practice.requestedLength })}</Text></Card> : null}
        {actionError ? <PlanActionError kind={actionError} t={t} /> : null}
      </View>
    </Screen>
  );
}

function PlanActionError({ kind, t }: Readonly<{ kind: ProposalActionError; t: Translate }>) {
  const styles = useThemedStyles(createStyles);
  const copy = kind === "accept-validation"
    ? t("Review the schedule and try again.")
    : kind === "accept-storage"
      ? t("The plan could not be saved. Try again.")
      : kind === "accept-reminders-pending"
        ? t("The plan was saved, but reminders are pending. Try again.")
      : t("The schedule editor could not be opened. Try again.");
  return <View accessibilityLiveRegion="assertive" accessibilityRole="alert" accessible><Card testID={runtimeSelectors.learningPlan.actionError(kind)} variant="warning"><Text maxFontSizeMultiplier={2} style={styles.body}>{copy}</Text></Card></View>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  root: { gap: spacing.lg },
  heading: { gap: spacing.sm },
  title: { ...typography.title, color: palette.textPrimary },
  subtitle: { ...typography.body, color: palette.textSecondary },
  trackText: { ...typography.bodyStrong, color: palette.textSecondary },
  cardTitle: { ...typography.bodyStrong, color: palette.textPrimary },
  body: { ...typography.body, color: palette.textSecondary },
  facts: { gap: spacing.md },
  factRow: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.md, justifyContent: "space-between" },
  factRowDivider: { borderBottomColor: palette.effects.divider, borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: spacing.md },
  factLabel: { ...typography.small, color: palette.textSecondary },
  factValueSlot: { alignItems: "flex-end", flexGrow: 1, flexShrink: 1 },
  factValue: { ...typography.bodyStrong, color: palette.textPrimary, textAlign: "right" },
  dayChips: { justifyContent: "flex-end" },
  inlineRow: { alignItems: "center", flexDirection: "row", gap: spacing.md },
  inlineCopy: { flex: 1, gap: spacing.xxs },
  fitDetails: { gap: spacing.sm, marginTop: spacing.md },
  fitSuggestion: { alignItems: "center", borderTopColor: palette.effects.divider, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.md, justifyContent: "space-between", minHeight: 48, paddingTop: spacing.sm },
  fitSuggestionLabel: { ...typography.bodyStrong, color: palette.textPrimary, flex: 1 },
  fitToggle: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", gap: spacing.xs, minHeight: 44 },
  headerAction: { alignItems: "center", justifyContent: "center", minHeight: 44, minWidth: 44, paddingHorizontal: spacing.xs },
  headerActionLabel: { ...typography.bodyStrong, color: palette.primary },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  slot: { alignItems: "center", borderTopColor: palette.effects.divider, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: "row", gap: spacing.md, justifyContent: "space-between", paddingTop: spacing.md },
  slotDay: { ...typography.bodyStrong, color: palette.textPrimary, flexShrink: 1 },
  slotDetail: { ...typography.small, color: palette.textSecondary },
  footerActions: { gap: spacing.sm },
  fixtureDiagnostics: { borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, gap: spacing.xs, padding: spacing.md },
  loadingTitle: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.md, height: 34, width: "72%" },
  loadingTrack: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.md, height: 20, width: "40%" },
  loadingCard: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.lg, height: 116, width: "100%" },
});
