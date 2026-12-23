import { PracticeQuestionCard } from "./PracticeQuestionCard";
import { markStartup } from "../../infrastructure/diagnostics/startupTrace";
import { getPracticeSessionExitCopy } from "./practiceSessionExitCopy";
import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { Button, Icon, LoadingState, SkeletonShape, useSkeletonGlassMotion } from "../../components";
import type { ResolvedContentRef, TrackId } from "../../domain";
import type { SessionMetricPresentation } from "../coding-interview/session/sessionAccessibility";
import { SessionShell } from "../coding-interview/session/SessionShell";
import { radius, spacing, typography } from "../../theme";
import { PracticeFeedbackBlock } from "./PracticeFeedbackBlock";
import { PracticeResponseControls } from "./PracticeResponseControls";
import type { PracticeResponseRenderer } from "./practiceResponseRendererRegistry";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import type { PracticeGlossaryInput } from "../glossary/glossaryPolicy";
import { DEFAULT_TRACK_QUESTION_PRESENTATION, isSupportedTrackQuestionPresentation, type TrackQuestionPresentation } from "../../domain/tracks/trackAdmission";

import {
  allowsPracticeFeedback,
  allowsPracticeResponseEditing,
  acceptPracticePrimaryActionActivation,
  buildPracticePrimaryActionIdentity,
  type PracticePrimaryActionActivation,
  type PracticeFeedback,
  type PracticeNotice,
  type PracticeResponseControl,
  type PracticeSurfacePhase,
} from "./practiceSessionPresentation";

export type PracticeQuestionPresentation = Readonly<{
  presentation?: TrackQuestionPresentation;
  itemId: string;
  prompt: string;
  glossary?: PracticeGlossaryInput;
  responseControl: PracticeResponseControl;
}>;

export type PracticeRuntimeIdentity = Readonly<{
  actualLength: number;
  feedbackTiming: "afterEachAnswer" | "atSessionEnd";
  itemId: string;
  modeId: string;
  ordinal: number;
  roadmapNodeId: string;
  sessionId: string;
  trackId: TrackId;
}>;

export type PracticeExitPresentation =
  | Readonly<{ kind: "leave" }>
  | Readonly<{ kind: "none" }>;

export type PracticeSessionSurfaceProps = Readonly<{
  actionBar?: ReactNode;
  allowLeave?: boolean;
  exit: PracticeExitPresentation;
  feedback?: PracticeFeedback;
  feedbackItem?: ResolvedContentRef;
  headerAction?: ReactNode;
  isFinalPosition: boolean;
  modeLabel?: string;
  notice?: PracticeNotice;
  onAbandon: () => void;
  onChoicePress: (optionId: string) => void;
  onComplexityValuePress: (dimensionId: string, value: string) => void;
  onConfirmLeave: () => void;
  onDismissExit: () => void;
  onOrderingMove: (elementId: string, direction: "up" | "down") => void;
  onInteractionResponseChange?: (response: unknown) => void;
  interactionResponse?: unknown;
  responseRendererBindings?: ReadonlyMap<string, PracticeResponseRenderer>;
  onFirstPromptLayout?: () => void;
  onPrimaryAction?: () => void;
  onRequestLeave: () => void;
  onRetry?: () => void;
  phase: PracticeSurfacePhase;
  position?: SessionMetricPresentation;
  primaryAction?: Readonly<{ enabled: boolean; label: string; loading: boolean }>;
  progress?: number;
  question?: PracticeQuestionPresentation;
  retryLabel?: string;
  responseEditable?: boolean;
  retryVariant?: "primary" | "secondary";
  runtimeIdentity?: PracticeRuntimeIdentity;
  timer?: SessionMetricPresentation;
}>;

/**
 * Stateless canonical Practice composition. It only renders the supplied
 * projection and emits UI events; session, scoring, content, timing and
 * recovery remain application-owned.
 */
export function PracticeSessionSurface(props: PracticeSessionSurfaceProps) {
  const usableLayoutMeasured = useRef(false);
  const promptLayoutMeasured = useRef(false);
  const feedbackAnchor = useRef<View>(null);
  const lastPrimaryActionActivation = useRef<PracticePrimaryActionActivation | null>(null);
  const styles = useThemedStyles(createStyles);
  const editable = props.responseEditable ?? allowsPracticeResponseEditing(props.phase);
  const visibleFeedback = allowsPracticeFeedback(props.phase) ? props.feedback : undefined;
  // These UI-only IDs are explicitly mapped from the canonical questionId by each screen.
  const displayedQuestionId = props.runtimeIdentity?.itemId ?? props.question?.itemId;
  const handlePrimaryAction = () => {
    if (!props.primaryAction || !props.onPrimaryAction) return;
    const identity = buildPracticePrimaryActionIdentity({
      actionLabel: props.primaryAction.label,
      itemId: displayedQuestionId,
      phase: props.phase,
      sessionId: props.runtimeIdentity?.sessionId,
    });
    const activation = acceptPracticePrimaryActionActivation(lastPrimaryActionActivation.current, identity, Date.now());
    if (!activation.accepted) return;
    lastPrimaryActionActivation.current = activation.lastAccepted;
    props.onPrimaryAction();
  };
  // Before the answer a definition look-up is recorded and announced (G4); afterwards it changes nothing.
  const glossary = props.question?.glossary;
  const beforeAnswer = editable && allowsPracticeResponseEditing(props.phase) && glossary?.occurrence !== undefined;
  const presentation = props.question?.presentation ?? DEFAULT_TRACK_QUESTION_PRESENTATION;
  const supportedPresentation = isSupportedTrackQuestionPresentation(presentation);
  const controls = props.question && props.phase !== "preparing" && props.phase !== "completing" ? (
    <>
      <PracticeQuestionCard
        question={beforeAnswer ? { ...props.question, glossary: { ...glossary, showReviewNotice: true } } : props.question}
        presentation={presentation}
      />
      {supportedPresentation ? <PracticeResponseControls
        control={props.question.responseControl}
        editable={editable}
        itemId={displayedQuestionId}
        onChoicePress={props.onChoicePress}
        onComplexityValuePress={props.onComplexityValuePress}
        onOrderingMove={props.onOrderingMove}
        onInteractionResponseChange={props.onInteractionResponseChange}
        interactionResponse={props.interactionResponse}
        rendererBindings={props.responseRendererBindings}
      /> : null}
    </>
  ) : null;

  return (
    <SessionShell
      actionBar={props.phase === "preparing" ? undefined : props.actionBar ?? <ActionBar {...props} onPrimaryAction={handlePrimaryAction} />}
      scrollFocus={visibleFeedback && props.feedbackItem && displayedQuestionId && props.runtimeIdentity && presentation.focusFeedback && supportedPresentation
        ? { key: `${props.runtimeIdentity.sessionId}:${props.runtimeIdentity.ordinal}:${displayedQuestionId}`, target: feedbackAnchor }
        : undefined}
      key={displayedQuestionId}
      headerAction={props.headerAction}
      modeTestID={props.runtimeIdentity ? runtimeSelectors.session.mode(props.runtimeIdentity.modeId) : undefined}
      modeLabel={props.modeLabel}
      position={props.position}
      positionTestID={props.runtimeIdentity ? runtimeSelectors.session.counter(props.runtimeIdentity.sessionId, props.runtimeIdentity.ordinal, props.runtimeIdentity.actualLength) : undefined}
      progress={props.progress}
      progressTestID={props.runtimeIdentity ? runtimeSelectors.session.configuration(props.runtimeIdentity.sessionId, props.runtimeIdentity.actualLength, props.runtimeIdentity.feedbackTiming) : undefined}
      rootTestID={props.runtimeIdentity ? runtimeSelectors.session.root(props.runtimeIdentity.sessionId) : undefined}
      timer={props.timer}
      timerTestID={props.runtimeIdentity ? runtimeSelectors.session.timer(props.runtimeIdentity.sessionId) : undefined}
    >
      {props.phase === "preparing" ? <PracticeSessionLoadingSkeleton /> : null}
      {props.phase === "completing" ? <CompletingNotice /> : null}
      {props.runtimeIdentity && controls ? (
        <View testID={runtimeSelectors.session.track(props.runtimeIdentity.trackId)} onLayout={() => {
          if (!usableLayoutMeasured.current && supportedPresentation && editable && props.phase === "unanswered" && props.exit.kind === "none") {
            usableLayoutMeasured.current = true;
            markStartup("practice_usable_layout");
          }
          if (!promptLayoutMeasured.current && props.onFirstPromptLayout && props.runtimeIdentity?.ordinal === 1) {
            promptLayoutMeasured.current = true;
            props.onFirstPromptLayout();
          }
        }}>
          <View style={styles.questionAndResponse} testID={runtimeSelectors.session.roadmapNode(props.runtimeIdentity.roadmapNodeId)}>{controls}</View>
        </View>
      ) : controls ? <View style={styles.questionAndResponse}>{controls}</View> : null}
      {props.notice && props.phase !== "completing" ? <DurabilityNotice notice={props.notice} /> : null}
      {visibleFeedback && props.feedbackItem && displayedQuestionId ? <View ref={feedbackAnchor} collapsable={false}><PracticeFeedbackBlock glossary={glossary} feedback={visibleFeedback} item={props.feedbackItem} itemId={displayedQuestionId} reportSurface={{ modeRoute: "practice_feedback_details", trackNode: props.runtimeIdentity?.roadmapNodeId ?? null }} /></View> : null}
      {props.exit.kind === "leave" ? <ExitModal onAbandon={props.onAbandon} onDismiss={props.onDismissExit} onLeave={props.onConfirmLeave} sessionId={props.runtimeIdentity?.sessionId} trackId={props.runtimeIdentity?.trackId} /> : null}
    </SessionShell>
  );
}

export function PracticeSessionLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const largeLayout = fontScale >= 1.8;
  const motion = useSkeletonGlassMotion();

  return (
    <View
      accessibilityLabel={t("Preparing session")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.practiceSessionLoading}
      testID="practice-session-loading-skeleton"
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.practiceSessionLoadingShapes}>
        <View style={styles.practiceSessionLoadingQuestion} testID="practice-session-loading-question">
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingQuestionTitle, { height: 22 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingQuestionLine, { height: 15 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingQuestionLineShort, { height: 15 * textScale }]} />
        </View>
        <View style={[styles.practiceSessionLoadingResponse, largeLayout ? styles.practiceSessionLoadingResponseLarge : null]} testID="practice-session-loading-response">
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingResponseTitle, { height: 16 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingResponseLine, { height: 15 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingResponseLineLong, { height: 15 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.practiceSessionLoadingLine, styles.practiceSessionLoadingResponseLineShort, { height: 15 * textScale }]} />
        </View>
      </View>
    </View>
  );
}

function CompletingNotice() {
  const { t } = useTranslation("common");
  return <LoadingState description={t("Preparing your summary.")} title={t("Finishing this session…")} />;
}

export function DurabilityNotice({ notice }: Readonly<{ notice: PracticeNotice }>) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("common");
  const operationFailure = notice.tone === "error";
  const message = t(notice.message);
  return <View accessible accessibilityLabel={message} accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.notice, operationFailure ? styles.noticeError : notice.tone === "success" ? styles.noticeSuccess : null]}>{operationFailure ? <Icon color={palette.warning} name="alert-triangle" size={20} /> : null}<Text maxFontSizeMultiplier={2} style={[styles.noticeText, operationFailure ? styles.noticeErrorText : null]}>{message}</Text></View>;
}

type PracticeActionBarProps = Pick<PracticeSessionSurfaceProps, "exit" | "phase" | "primaryAction" | "onPrimaryAction" | "onRetry" | "retryLabel" | "retryVariant" | "allowLeave" | "onRequestLeave">
  & Readonly<{ runtimeIdentity?: Pick<PracticeRuntimeIdentity, "sessionId" | "itemId"> }>;

export function ActionBar(props: PracticeActionBarProps) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  if (props.exit.kind !== "none") return null;
  if (props.phase === "completing") return <View style={styles.completingActions} />;
  return (
    <View style={styles.actions}>
      {props.primaryAction ? (
        <Button
          accessibilityLabel={t(props.primaryAction.label)}
          disabled={!props.primaryAction.enabled}
          labelStyle={styles.sessionActionLabel}
          loading={props.primaryAction.loading}
          onPress={props.onPrimaryAction ?? noop}
          testID={primaryActionTestID(props)}
        >
          {t(props.primaryAction.label)}
        </Button>
      ) : null}
      {props.onRetry && props.retryLabel ? <Button labelStyle={styles.sessionActionLabel} onPress={props.onRetry} variant={props.retryVariant ?? "secondary"}>{t(props.retryLabel)}</Button> : null}
      {props.allowLeave !== false && props.exit.kind === "none" && props.phase !== "preparing" && props.phase !== "completion_failed" && props.phase !== "abandoning" && props.phase !== "abandonment_failed_before_journal" && props.phase !== "abandonment_recovery_required" ? <Button labelStyle={styles.sessionActionLabel} onPress={props.onRequestLeave} style={styles.leaveAction} testID={props.runtimeIdentity ? runtimeSelectors.session.leave(props.runtimeIdentity.sessionId) : undefined} variant="ghost">{t("Leave session")}</Button> : null}
    </View>
  );
}

function primaryActionTestID(props: PracticeActionBarProps): string | undefined {
  if (!props.runtimeIdentity || !props.primaryAction) return undefined;
  return props.phase === "unanswered" || props.phase === "submit_journal_failed"
    ? runtimeSelectors.session.submit(props.runtimeIdentity.itemId)
    : runtimeSelectors.session.continue(props.runtimeIdentity.itemId);
}

export function ExitModal({ onAbandon, onDismiss, onLeave, sessionId, trackId }: Readonly<{ onAbandon: () => void; onDismiss: () => void; onLeave: () => void; sessionId?: string; trackId?: TrackId }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const insets = useSafeAreaInsets();
  const copy = getPracticeSessionExitCopy(trackId);
  return (
    <Modal animationType="fade" onRequestClose={onDismiss} transparent visible>
      <View style={[styles.modalBackdrop, { paddingTop: Math.max(insets.top, spacing.sm) }]}>
        <Pressable accessibilityLabel={t("Keep learning")} accessibilityRole="button" onPress={onDismiss} style={styles.modalDismissArea} />
        <View accessibilityViewIsModal style={styles.exitModalSheet}>
          <ScrollView
            alwaysBounceVertical={false}
            bounces={false}
            contentContainerStyle={[styles.exitModalScrollContent, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.exitModalScroll}
          >
            <Text maxFontSizeMultiplier={2} style={styles.exitTitle}>{t("Pause or end this session?")}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.noticeText}>{t(copy.description)}</Text>
            <View style={styles.exitSheetActions}>
              <Button onPress={onDismiss} testID={sessionId ? runtimeSelectors.session.keepLearning(sessionId) : undefined}>{t("Keep learning")}</Button>
              <Button onPress={onLeave} testID={sessionId ? runtimeSelectors.session.leaveAndResume(sessionId) : undefined} variant="secondary">{t("Pause and resume later")}</Button>
            </View>
            <View style={styles.exitDestructiveAction}>
              <Button labelStyle={styles.exitDestructiveLabel} onPress={onAbandon} testID={sessionId ? runtimeSelectors.session.abandon(sessionId) : undefined} variant="ghost">{t(copy.destructiveLabel)}</Button>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function noop() {}

const createStyles = (palette: AppColors) => StyleSheet.create({
  actions: { gap: spacing.sm },
  sessionActionLabel: { fontSize: 13, fontWeight: "600", lineHeight: 16 },
  practiceSessionLoading: { gap: spacing.lg, width: "100%" },
  practiceSessionLoadingShapes: { gap: spacing.lg, width: "100%" },
  practiceSessionLoadingQuestion: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.xl,
  },
  practiceSessionLoadingResponse: {
    backgroundColor: palette.surfaceInput,
    borderColor: palette.border,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    minHeight: 184,
    padding: spacing.xl,
  },
  practiceSessionLoadingResponseLarge: {
    minHeight: 240,
  },
  practiceSessionLoadingLine: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
  },
  practiceSessionLoadingQuestionTitle: { width: "88%" },
  practiceSessionLoadingQuestionLine: { width: "94%" },
  practiceSessionLoadingQuestionLineShort: { width: "66%" },
  practiceSessionLoadingResponseTitle: { width: "48%" },
  practiceSessionLoadingResponseLine: { width: "74%" },
  practiceSessionLoadingResponseLineLong: { width: "92%" },
  practiceSessionLoadingResponseLineShort: { width: "56%" },
  completingActions: { minHeight: 48 },
  exitModalSheet: { backgroundColor: palette.bottomSheet.surface, borderColor: palette.bottomSheet.border, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderTopWidth: StyleSheet.hairlineWidth, maxHeight: "100%", overflow: "hidden", width: "100%" },
  exitModalScroll: { flexShrink: 1, width: "100%" },
  exitModalScrollContent: { gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  exitSheetActions: { gap: spacing.sm },
  exitDestructiveAction: { borderColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  exitDestructiveLabel: { color: palette.danger },
  exitTitle: { ...typography.heading, color: palette.textPrimary },
  leaveAction: { minHeight: 48, paddingVertical: spacing.sm },
  notice: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, padding: spacing.md },
  noticeError: { alignItems: "center", backgroundColor: palette.elevatedSurface, borderColor: palette.warning, borderRadius: radius.lg, flexDirection: "row", gap: spacing.md, padding: spacing.lg },
  noticeErrorText: { color: palette.warning, flex: 1 },
  noticeSuccess: { backgroundColor: palette.successSoft, borderColor: palette.success },
  noticeText: { ...typography.small, color: palette.textSecondary },
  modalBackdrop: { backgroundColor: palette.effects.sessionScrim, flex: 1, justifyContent: "flex-end" },
  modalDismissArea: { ...StyleSheet.absoluteFill },
  questionAndResponse: { gap: spacing.md },
});
