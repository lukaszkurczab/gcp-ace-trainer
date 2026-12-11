import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { usePreventRemove, type NavigationAction } from "@react-navigation/native";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, AppState, StyleSheet, Text } from "react-native";

import {
  abandonAlgorithmsSession,
  advanceAlgorithmsPracticeSession,
  clearAlgorithmsPracticeAnswerDraft,
  completeAlgorithmsPracticeSession,
  enterAlgorithmsPracticeForeground,
  getAlgorithmsPracticeProjection,
  isAlgorithmsPracticeInteractionResponseComplete,
  leaveAlgorithmsPracticeForeground,
  persistAlgorithmsPracticeAnswerDraft,
  previewAlgorithmsPracticeFeedback,
  recoverAlgorithmsPracticeOperation,
  recoverAlgorithmsPracticeCompletion,
  recoverAlgorithmsPracticeCompletionCheckpoint,
  retryAlgorithmsPracticeCompletionCheckpoint,
  resumeAlgorithmsPracticeAnswerDraft,
  retryAlgorithmsPracticeResponse,
  startAlgorithmsSession,
  subscribeAlgorithmsPracticeOperation,
  subscribeAlgorithmsPracticeProjectionRefresh,
  type AlgorithmsPracticeProjection,
  submitAlgorithmsPracticeResponse,
  submitAlgorithmsPracticeInteractionResponse,
} from "../../application/coding-interview";
import { TrainingApplicationFailure, type PracticeDurableOperationState } from "../../application/trainingLifecycle";
import { describeOperationalFailure } from "../../application/operationalDiagnostics";
import { loadActiveTrainingSession, selectActiveTrack } from "../../application/learningReadModels";
import { Button, ErrorState, Screen } from "../../components";
import { getTrackRegistration } from "../../domain";
import { ROUTES } from "../../constants";
import { CODING_INTERVIEW_TRACK_ID, type TrainingSession } from "../../domain";
import type { RootStackParamList } from "../../navigation";
import { getAlgorithmMode, isAlgorithmModeId, type AlgorithmResponse } from "../../tracks/coding-interview";
import { ALGORITHM_MODE_IDS } from "../../tracks/coding-interview/domain";
import { spacing, typography } from "../../theme";
import { PracticeSessionSurface } from "./PracticeSessionSurface";
import { buildPracticeGlossaryInput } from "../glossary/glossaryPolicy";
import { builtinPracticeResponseRenderers } from "./PracticeResponseControls";
import { createPracticeResponseRendererRegistry, type PracticeResponseRenderer } from "./practiceResponseRendererRegistry";
import {
  buildPracticeResponseControl,
  getPracticePrimaryAction,
  allowsPracticeResponseEditing,
  noticeForPracticeCompletionCheckpoint,
  noticeForPracticeOperation,
  practiceChoiceSelectionMode,
  isPracticeResponseOwnerCurrent,
  practiceOrderingElementIds,
  resolvePracticeLocalResponse,
  toggleDimensionSelection,
  hasBuiltinPracticeControlProjector,
  describeSessionPreparationFailure,
  type PracticeLocalResponse,
  type PracticeSurfacePhase,
} from "./practiceSessionPresentation";
import type { PracticeSessionRouteParams } from "./sessionConfig";
import { useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { CertificationPracticeSessionScreen } from "./CertificationPracticeSessionScreen";
import { DesignInterviewPracticeScreen } from "./DesignInterviewPracticeScreen";
import { canonicalResponseToPracticeLocalResponse } from "./canonicalQuestionViewModel";
import { markStartup, markVisible, startupTraceEnabled } from "../../infrastructure/diagnostics/startupTrace";
import { afterFeedbackFrame } from "./optimisticFeedbackFrame";
import { conflictSessionLabel, resumeConflictingSession as resumeConflictingSessionTarget } from "./activeSessionConflict";
import { abandonConflictingTrainingSession } from "../../application/practice/abandonConflictingSession";

// SLA markers (Plan §1 S2/S3a/S3b) are recorded only where the startup trace is on.
const SLA_TRACE = startupTraceEnabled();
// T2.2: feedback from the pure evaluation renders first; the command commits after that frame.
/** Plan T2.2: the durability indicator appears only when the commit takes longer than this. */
const DURABILITY_INDICATOR_DELAY_MS = 150;

type PracticeSessionScreenProps = NativeStackScreenProps<RootStackParamList, typeof ROUTES.PRACTICE_SESSION> & Readonly<{ additionalResponseRendererBindings?: ReadonlyMap<string, PracticeResponseRenderer> }>;
type ViewState =
  | Readonly<{ kind: "session"; projection: AlgorithmsPracticeProjection }>
  | Readonly<{ kind: "active_session_conflict"; session: TrainingSession }>
  | Readonly<{ kind: "unavailable"; reason: string }>;
type CompletionFailure = Exclude<Awaited<ReturnType<typeof completeAlgorithmsPracticeSession>>, { kind: "verified" }>;

/** Canonical Algorithms Practice runner. It renders application projections and sends only facade commands. */
export function PracticeSessionScreen({ navigation, route, additionalResponseRendererBindings }: PracticeSessionScreenProps) {
  if (getTrackRegistration(route.params.trackId).familyId === "certification" && (route.params.mode === "certification-diagnostic-baseline" || route.params.mode === "certification-focus-practice" || route.params.mode === "certification-scenario-practice" || route.params.mode === "certification-weak-area-review" || route.params.mode === "certification-mixed-practice" || route.params.mode === "certification-quick-review")) {
    return <CertificationPracticeSessionScreen navigation={navigation} route={route} />;
  }
  if (getTrackRegistration(route.params.trackId).familyId === "design_interview") {
    return <DesignInterviewPracticeScreen navigation={navigation} route={route} />;
  }
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const [state, setState] = useState<ViewState | null>(null);
  const [localResponse, setLocalResponse] = useState<PracticeLocalResponse>(null);
  const [interactionResponse, setInteractionResponse] = useState<unknown>(null);
  const [interactionResponseComplete, setInteractionResponseComplete] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [completionFailure, setCompletionFailure] = useState<CompletionFailure | null>(null);
  const [completionOperation, setCompletionOperation] = useState<Extract<PracticeDurableOperationState, { kind: "completing" | "completion_failed" | "completed" }> | null>(null);
  const [exit, setExit] = useState<"none" | "leave">("none");
  const permitRouteExit = useRef(false);
  const pendingRouteAction = useRef<NavigationAction | null>(null);
  const actionPending = useRef(false);
  const interactionResponseValidation = useRef(0);
  const interactionResponseOwner = useRef<string | null>(null);
  // Long-lived subscriptions (timer ticks, AppState) must call this render's
  // refresh: an older closure carries a superseded response owner and a stale
  // projection, so its owner fence would silently drop every later refresh.
  const latestRefresh = useRef<() => Promise<void>>(async () => undefined);
  // Bumped when a command (submit, continue, recover) starts. A passive
  // refresh (tick, AppState) is dropped if a command started since it began:
  // it may have read the command's transient state (e.g. "advancing"), and
  // applying it would move the owner fence so the command's own refresh is
  // dropped and the next question waits for the next tick (S2, ~1 s outliers).
  const commandEpoch = useRef(0);
  const [pendingPhase, setPendingPhase] = useState<PracticeSurfacePhase | null>(null);
  // SLA trace only: which user press waits for its `*_visible` frame.
  const slaPending = useRef<Readonly<{ kind: "option" } | { kind: "submit" } | { kind: "continue"; from: string }> | null>(null);
  // T2.2: an optimistic answer whose command has not settled. "Continue" is
  // held (a press is queued) until the answer is durable in the session.
  const optimisticCommit = useRef<{ projection: AlgorithmsPracticeProjection; scheduled: boolean; run: () => Promise<void> } | null>(null);
  const [durabilityPending, setDurabilityPending] = useState(false);
  const [durabilitySlow, setDurabilitySlow] = useState(false);
  const [continueQueued, setContinueQueued] = useState(false);
  const continueQueuedRef = useRef(false);

  usePreventRemove(!permitRouteExit.current && state?.kind === "session", ({ data }) => {
    if (permitRouteExit.current) {
      navigation.dispatch(data.action);
      return;
    }
    pendingRouteAction.current = data.action;
    setExit("leave");
  });

  const algorithmsMode = route.params.trackId === CODING_INTERVIEW_TRACK_ID && isAlgorithmModeId(route.params.mode)
    ? route.params.mode
    : null;
  const requestedMode = algorithmsMode as Exclude<typeof ALGORITHM_MODE_IDS[keyof typeof ALGORITHM_MODE_IDS], typeof ALGORITHM_MODE_IDS.interviewSimulation>;
  const certificationUnavailableDescription = "Certification practice is not available yet. Coding Interview sessions remain available.";

  useEffect(() => {
    if (!algorithmsMode || algorithmsMode === ALGORITHM_MODE_IDS.interviewSimulation) return;
    let live = true;
    setState(null);
    setLocalResponse(null);
    setInteractionResponse(null);
    interactionResponseOwner.current = null;
    interactionResponseValidation.current += 1;
    setInteractionResponseComplete(false);
    setSubmissionError(null);
    setCompletionFailure(null);
    setCompletionOperation(null);
    void loadOrStartAlgorithmsPractice(route.params, algorithmsMode)
      .then(async () => {
        await enterAlgorithmsPracticeForeground();
        // D6 (a): an answer whose feedback was shown before a kill commits now, unchanged.
        await resumeAlgorithmsPracticeAnswerDraft().catch(() => undefined);
        return getAlgorithmsPracticeProjection();
      })
      .then((projection) => {
        if (!live) return;
        setState({ kind: "session", projection });
      })
      .catch((error) => {
        if (!live) return;
        setState(error instanceof ActiveAlgorithmsSessionConflict
          ? { kind: "active_session_conflict", session: error.session }
          : { kind: "unavailable", reason: describePreparationFailure(error, t) });
      });
    return () => {
      live = false;
      void leaveAlgorithmsPracticeForeground().catch(() => undefined);
    };
  }, [algorithmsMode, route.params]);

  useEffect(() => {
    if (state?.kind !== "session") return;
    const listener = AppState.addEventListener("change", (appState) => {
      void (appState === "active" ? enterAlgorithmsPracticeForeground() : leaveAlgorithmsPracticeForeground("app_background"))
        .then(() => latestRefresh.current())
        .catch(() => undefined);
    });
    return () => listener.remove();
  }, [state?.kind]);

  useEffect(() => {
    if (state?.kind !== "session") return;
    return subscribeAlgorithmsPracticeProjectionRefresh((event) => {
      if (event.sessionId === state.projection.session.id) void latestRefresh.current();
    });
  // Session identity is the only subscription key; the handler is read through latestRefresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.kind, state?.kind === "session" ? state.projection.session.id : null]);

  useEffect(() => {
    if (state?.kind !== "session") return;
    return subscribeAlgorithmsPracticeOperation(state.projection.session.id, (operation) => {
      setCompletionOperation(operation.kind === "completing" || operation.kind === "completion_failed" || operation.kind === "completed" ? operation : null);
    });
  }, [state?.kind, state?.kind === "session" ? state.projection.session.id : null]);

  useEffect(() => {
    if (permitRouteExit.current || state?.kind !== "session" || pendingPhase || durabilityPending || completionFailure || submissionError) return;
    if (state.projection.session.configurationSnapshot.feedbackMode === "atSessionEnd" && state.projection.operation.kind === "feedback") {
      void advanceOrFinish();
    }
  // This also continues a locally committed answer after resume or recovery.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, pendingPhase, durabilityPending, completionFailure, submissionError]);

  // T2.2: the command starts after the frame that shows the optimistic
  // feedback. Scheduled from an effect, so its frames come after the SLA
  // marker's own (layout-effect) frames.
  useEffect(() => {
    const pending = optimisticCommit.current;
    if (!pending || pending.scheduled) return;
    pending.scheduled = true;
    afterFeedbackFrame(() => { void pending.run(); });
  }, [state]);

  useEffect(() => {
    if (!durabilityPending) { setDurabilitySlow(false); return; }
    const timer = setTimeout(() => setDurabilitySlow(true), DURABILITY_INDICATOR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [durabilityPending]);

  useEffect(() => {
    if (durabilityPending || !continueQueuedRef.current) return;
    continueQueuedRef.current = false;
    setContinueQueued(false);
    if (state?.kind === "session" && state.projection.operation.kind === "feedback" && !submissionError) void advanceOrFinish(true, true);
  // The queued press continues on the committed projection.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durabilityPending, state]);

  const slaProjection = SLA_TRACE && state?.kind === "session" ? state.projection : null;
  const slaPhase = slaProjection ? completionOperation ? toPracticeSurfacePhase(completionOperation.kind) : pendingPhase ?? toPracticeSurfacePhase(slaProjection.operation.kind) : null;
  const slaOwner = slaProjection ? practiceResponseOwner(slaProjection) : null;
  const slaOperation = slaProjection?.operation.kind ?? null;
  // The surface shows feedback and the next question as soon as the projection
  // has them, even while `pendingPhase` still reports the command (verified
  // against simctl video in T0.2), so the projection decides "visible".
  useLayoutEffect(() => {
    const pending = slaPending.current;
    if (!pending) return;
    if (pending.kind === "option") { slaPending.current = null; markVisible("option_visible"); return; }
    if (pending.kind === "submit") {
      if (slaOperation === "feedback") { slaPending.current = null; markVisible("feedback_visible"); }
      else if (slaPhase && slaPhase !== "submitting_before_journal") slaPending.current = null; // failed: nothing shown
      return;
    }
    if (slaOwner !== null && slaOwner !== pending.from) { slaPending.current = null; markVisible("question_visible"); }
    else if (slaPhase === "advance_failed") slaPending.current = null;
  }, [localResponse, slaPhase, slaOwner, slaOperation]);

  if (!algorithmsMode) {
    return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}><ErrorState title={t("Certification Practice unavailable")} description={t(certificationUnavailableDescription)} actionLabel={t("Back to practice")} onActionPress={() => navigation.navigate(ROUTES.PRACTICE_HUB)} /></Screen>;
  }
  if (algorithmsMode === ALGORITHM_MODE_IDS.interviewSimulation) {
    return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}><ErrorState title={t("Interview Simulation unavailable")} description={t("This session cannot be opened as Interview Simulation.")} actionLabel={t("Back to practice")} onActionPress={() => navigation.navigate(ROUTES.PRACTICE_HUB)} /></Screen>;
  }
  if (!state) return <PracticeSessionSurface exit={{ kind: "none" }} isFinalPosition={false} onAbandon={noop} onChoicePress={noop} onComplexityValuePress={noop} onConfirmLeave={noop} onDismissExit={noop} onOrderingMove={noop} onRequestLeave={noop} phase="preparing" />;
  if (state.kind === "active_session_conflict") {
    const activeModeLabel = conflictSessionLabel(state.session, t, route.params.trackId);
    return (
      <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]} style={styles.conflictScreen}>

        <Text maxFontSizeMultiplier={2} style={styles.conflictTitle}>{t("{{mode}} is in progress", { mode: activeModeLabel })}</Text>
        <Button onPress={() => { void resumeConflictingSession(state.session); }}>{t("Resume {{mode}}", { mode: activeModeLabel })}</Button>
        <Button labelStyle={styles.conflictDangerLabel} onPress={() => confirmReplacement(state.session)} variant="secondary">{t("End and start {{mode}}", { mode: t(getAlgorithmMode(algorithmsMode).title) })}</Button>
      </Screen>
    );
  }
  if (state.kind === "unavailable") return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}><ErrorState title={t("We can’t open this session")} description={t(state.reason)} actionLabel={t("Back to practice")} onActionPress={() => navigation.navigate(ROUTES.PRACTICE_HUB)} /></Screen>;
  const sessionState = state;
  const projection = sessionState.projection;
  const currentResponseOwner = practiceResponseEventOwner(projection);
  if (interactionResponseOwner.current === null) interactionResponseOwner.current = currentResponseOwner;
  const retryFrozenResponse = projection.operation.kind === "submit_journal_failed" && projection.operation.error.allowedAction === "retry_same_command";
  const frozenPracticeResponse = projection.operation.kind === "submit_journal_failed" && projection.operation.error.allowedAction !== "submit_again";
  const renderedCompletionOperation = completionFailure?.kind === "retry_completion" || completionFailure?.kind === "recover_completion" ? completionFailure.operation : completionOperation;
  const phase = renderedCompletionOperation ? toPracticeSurfacePhase(renderedCompletionOperation.kind) : pendingPhase ?? toPracticeSurfacePhase(projection.operation.kind);
  const notice = submissionError
    ? { tone: "error" as const, message: submissionError }
    : durabilitySlow
      ? { tone: "neutral" as const, message: "Saving your answer…" }
    : completionFailure?.kind === "retry_final_checkpoint"
      ? noticeForPracticeCompletionCheckpoint("retry")
      : completionFailure?.kind === "recover_final_checkpoint"
        ? noticeForPracticeCompletionCheckpoint("recover")
        : noticeForPracticeOperation(renderedCompletionOperation ?? projection.operation);
  const builtinControl = hasBuiltinPracticeControlProjector(projection.interaction.interactionType);
  const activeRendererBindings = additionalResponseRendererBindings
    ? createPracticeResponseRendererRegistry([...builtinPracticeResponseRenderers, ...additionalResponseRendererBindings])
    : builtinPracticeResponseRenderers;
  const responseControl = builtinControl ? buildPracticeResponseControl({
      choiceSelectionMode: projection.interaction.interactionType === "choice_multiple" ? "multiple" : "single",
      feedbackControls: projection.session.configurationSnapshot.feedbackMode === "afterEachAnswer" ? projection.feedback?.controls : undefined,
      localResponse: localResponse ?? canonicalResponseToPracticeLocalResponse(projection.response?.value ?? null),
      renderer: projection.interaction,
    }) : projection.interaction;
  if (!activeRendererBindings.has(responseControl.interactionType)) {
    return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}><ErrorState title={t("Practice interaction unavailable")} description={t("This practice interaction is not available in this version.")} actionLabel={t("Back to practice")} onActionPress={() => navigation.navigate(ROUTES.PRACTICE_HUB)} /></Screen>;
  }
  const effectiveLocalResponse = resolvePracticeLocalResponse(localResponse, responseControl);
  const committedPrimaryAction = completionFailure ? null : getPracticePrimaryAction({ feedbackTiming: feedbackTiming(projection.session.configurationSnapshot.feedbackMode), hasLocalResponse: (builtinControl ? effectiveLocalResponse !== null : interactionResponseComplete) && (!frozenPracticeResponse || retryFrozenResponse), isFinalPosition: projection.position.current === projection.position.total, phase });
  // A queued "Continue" waits for durability; the button shows it only after the indicator delay.
  const primaryAction = committedPrimaryAction && continueQueued && durabilitySlow ? { ...committedPrimaryAction, enabled: false, loading: true } : committedPrimaryAction;

  // Passive refresh: never while a command runs; the command refreshes itself.
  latestRefresh.current = () => actionPending.current ? Promise.resolve() : refresh(currentResponseOwner, false, commandEpoch.current);
  async function refresh(expectedOwner: string = currentResponseOwner, settlesOptimistic = false, passiveEpoch: number | null = null) {
    // An optimistic answer is replaced only by its own command's projection.
    if (optimisticCommit.current && !settlesOptimistic) return;
    if (!isPracticeResponseOwnerCurrent(expectedOwner, interactionResponseOwner.current)) return;
    const next = await getAlgorithmsPracticeProjection();
    if (passiveEpoch !== null && passiveEpoch !== commandEpoch.current) return;
    if (!isPracticeResponseOwnerCurrent(expectedOwner, interactionResponseOwner.current)) return;
    const sameResponseOwner = practiceResponseOwner(next) === practiceResponseOwner(projection);
    // Fence queued handlers before React schedules the projection render.
    interactionResponseOwner.current = practiceResponseEventOwner(next);
    if (sameResponseOwner && (next.operation.kind === "unanswered" || next.operation.kind === "submit_journal_failed")) {
      // A pre-journal retry preserves the user-owned editable response. Every
      // committed response is supplied by the projection, never guessed here.
    } else {
      setLocalResponse(null);
      setInteractionResponse(null);
      interactionResponseValidation.current += 1;
      setInteractionResponseComplete(false);
    }
    setState({ kind: "session", projection: next });
  }

  async function submit() {
    if (!isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current) || actionPending.current || (builtinControl ? !effectiveLocalResponse : !interactionResponseComplete) || (projection.operation.kind !== "unanswered" && projection.operation.kind !== "submit_journal_failed")) return;
    if (SLA_TRACE) { markStartup("submit_press"); slaPending.current = { kind: "submit" }; }
    actionPending.current = true;
    commandEpoch.current += 1;
    if (builtinControl && effectiveLocalResponse && !retryFrozenResponse && projection.operation.kind === "unanswered" && await submitOptimistically(effectiveLocalResponse)) return;
    setPendingPhase("submitting_before_journal");
    setSubmissionError(null);
    try {
      if (retryFrozenResponse) await retryAlgorithmsPracticeResponse();
      else if (builtinControl && effectiveLocalResponse) await submitAlgorithmsPracticeResponse(effectiveLocalResponse);
      else await submitAlgorithmsPracticeInteractionResponse(interactionResponse);
      await refresh();
    } catch (error) {
      setSubmissionError(describePracticeSubmissionFailure(error, t));
      await refresh();
    } finally {
      actionPending.current = false;
      setPendingPhase(null);
    }
  }

  /**
   * T2.2: render feedback from the pure evaluation, with the answer durable
   * as a draft first (D6 (a)); the command commits after that frame. False
   * leaves the submit to the regular (pre-T2.2) path.
   */
  async function submitOptimistically(response: NonNullable<typeof effectiveLocalResponse>): Promise<boolean> {
    let preview: Awaited<ReturnType<typeof previewAlgorithmsPracticeFeedback>> = null;
    try { preview = await previewAlgorithmsPracticeFeedback(projection, response); } catch { preview = null; }
    if (!preview || !isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current)) return false;
    if (!persistAlgorithmsPracticeAnswerDraft(preview.draft)) return false;
    const optimistic = preview.projection;
    const target = preview.draft.target;
    const optimisticOwner = practiceResponseEventOwner(optimistic);
    setSubmissionError(null);
    optimisticCommit.current = {
      projection: optimistic,
      scheduled: false,
      run: async () => {
        let failure: unknown = null;
        try { await submitAlgorithmsPracticeResponse(response); }
        catch (error) { failure = error; }
        // The command has settled: its journal or its failure state owns the answer now.
        clearAlgorithmsPracticeAnswerDraft(target);
        try {
          if (failure) setSubmissionError(describePracticeSubmissionFailure(failure, t));
          await refresh(optimisticOwner, true);
        } catch (error) {
          setSubmissionError(describeOperationalFailure(error, t("We couldn't save your answer. Choose an answer and try again.")));
        } finally {
          optimisticCommit.current = null;
          actionPending.current = false;
          if (failure) { continueQueuedRef.current = false; setContinueQueued(false); }
          setDurabilityPending(false);
        }
      },
    };
    interactionResponseOwner.current = optimisticOwner;
    setDurabilityPending(true);
    setState({ kind: "session", projection: optimistic });
    return true;
  }

  async function advanceOrFinish(userPress = false, queued = false) {
    if (!isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current) || (projection.operation.kind !== "feedback" && projection.operation.kind !== "advance_failed")) return;
    if (actionPending.current && !optimisticCommit.current) return;
    if (optimisticCommit.current && continueQueuedRef.current) return;
    // S2 covers only a user's continue to the next question, not the final step to the summary.
    if (SLA_TRACE && userPress && !queued && projection.position.current !== projection.position.total) { markStartup("continue_press"); slaPending.current = { kind: "continue", from: practiceResponseOwner(projection) }; }
    if (optimisticCommit.current) {
      // T2.2: "Continue" waits until the shown answer is durable, then runs once.
      if (userPress) { continueQueuedRef.current = true; setContinueQueued(true); }
      return;
    }
    actionPending.current = true;
    commandEpoch.current += 1;
    setSubmissionError(null);
    setPendingPhase(projection.position.current === projection.position.total ? "completing" : "advancing");
    try {
      if (projection.position.current === projection.position.total) {
        await applyCompletionResult(await completeAlgorithmsPracticeSession());
      } else {
        try { await advanceAlgorithmsPracticeSession(); }
        catch { /* The immutable committed outcome is described by the projection. */ }
        await refresh();
      }
    } catch (error) {
    setSubmissionError(describeOperationalFailure(error, t("We couldn't continue the session. Try again.")));
    } finally {
      actionPending.current = false;
      setPendingPhase(null);
    }
  }

  async function recover() {
    commandEpoch.current += 1;
    setSubmissionError(null);
    try { await recoverAlgorithmsPracticeOperation(); await refresh(); }
    catch (error) { setSubmissionError(describeOperationalFailure(error, t("We couldn't restore the session. Try again."))); }
  }

  async function applyCompletionResult(result: Awaited<ReturnType<typeof completeAlgorithmsPracticeSession>>) {
    if (result.kind !== "verified") { setCompletionFailure(result); return; }
    permitRouteExit.current = true;
    navigation.replace(ROUTES.ALGORITHMS_PRACTICE_SUMMARY, { sessionId: result.value.session.id });
  }

  async function retryOrRecoverCompletion() {
    if (!completionFailure) return;
    setSubmissionError(null);
    try {
      if (completionFailure.kind === "retry_final_checkpoint") {
        const next = await retryAlgorithmsPracticeCompletionCheckpoint(completionFailure.expectedSessionId);
        setCompletionFailure(null);
        interactionResponseOwner.current = practiceResponseEventOwner(next);
        setState({ kind: "session", projection: next });
        return;
      }
      if (completionFailure.kind === "recover_final_checkpoint") {
        const next = await recoverAlgorithmsPracticeCompletionCheckpoint(completionFailure.expectedSessionId);
        setCompletionFailure(null);
        interactionResponseOwner.current = practiceResponseEventOwner(next);
        setState({ kind: "session", projection: next });
        return;
      }
      if (completionFailure.kind === "recover_completion") {
        const result = await recoverAlgorithmsPracticeCompletion(completionFailure.expectedSessionId);
        permitRouteExit.current = true;
        navigation.replace(ROUTES.ALGORITHMS_PRACTICE_SUMMARY, { sessionId: result.session.id });
        return;
      }
      await applyCompletionResult(await completeAlgorithmsPracticeSession());
    } catch (error) { setSubmissionError(describeOperationalFailure(error, t("We couldn't finish the session. Try again."))); }
  }

  async function abandon() {
    setExit("none");
    try {
      const abandoned = await abandonAlgorithmsSession();
      permitRouteExit.current = true;
      navigation.replace(ROUTES.ALGORITHMS_PRACTICE_SUMMARY, { sessionId: abandoned.id });
    } catch { await refresh(); }
  }

  async function replaceActiveSession(session: TrainingSession) {
    try {
      await abandonConflictingTrainingSession(session);
      const projection = await loadOrStartAlgorithmsPractice(route.params, requestedMode);
      interactionResponseOwner.current = practiceResponseEventOwner(projection);
      setState({ kind: "session", projection });
    } catch (error) {
      setState(error instanceof ActiveAlgorithmsSessionConflict
        ? { kind: "active_session_conflict", session: error.session }
        : { kind: "unavailable", reason: describePreparationFailure(error, t) });
    }
  }

  function confirmReplacement(session: TrainingSession) {
    const activeMode = conflictSessionLabel(session, t, route.params.trackId);
    Alert.alert(
      t("End active session?"),
      t("This ends the active {{mode}} session. You won't be able to resume it. Your saved answers remain available.", { mode: activeMode }),
      [
        { text: t("Keep session"), style: "cancel" },
        { text: t("End and start {{mode}}", { mode: t(getAlgorithmMode(requestedMode).title) }), style: "destructive", onPress: () => { void replaceActiveSession(session); } },
      ],
    );
  }

  async function resumeConflictingSession(session: TrainingSession) {
    if (session.trackId === CODING_INTERVIEW_TRACK_ID && session.modeId === ALGORITHM_MODE_IDS.interviewSimulation && typeof session.configurationSnapshot.simulationProfileId !== "string") {
      setState({ kind: "unavailable", reason: t("This session cannot be opened as Interview Simulation.") });
      return;
    }
    await resumeConflictingSessionTarget({ navigate: (name, params) => { if (name === ROUTES.HOME) navigation.navigate(ROUTES.HOME); else (navigation as unknown as { replace: (route: string, routeParams?: unknown) => void }).replace(name, params); }, params: route.params, selectTrack: selectActiveTrack, session });
  }

  function leave() {
    permitRouteExit.current = true;
    const action = pendingRouteAction.current;
    pendingRouteAction.current = null;
    if (action) navigation.dispatch(action);
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate(ROUTES.PRACTICE_HUB);
  }

  return (
    <PracticeSessionSurface
      allowLeave={!completionFailure}
      exit={{ kind: exit }}
      feedback={projection.session.configurationSnapshot.feedbackMode === "afterEachAnswer" && projection.feedback ? { details: projection.feedback.details, messages: projection.feedback.messages, reason: projection.feedback.reason, result: projection.feedback.correctness, sources: projection.feedback.sources } : undefined}
      feedbackItem={projection.item}
      isFinalPosition={projection.position.current === projection.position.total}
      modeLabel={t(getAlgorithmMode(algorithmsMode).title)}
      notice={notice}
      onAbandon={() => void abandon()}
      onChoicePress={(optionId) => { if (!isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current) || actionPending.current || !allowsPracticeResponseEditing(phase) || frozenPracticeResponse) return; if (SLA_TRACE) { markStartup("option_press"); slaPending.current = { kind: "option" }; } setSubmissionError(null); setLocalResponse((current) => toggleChoice(current, optionId, practiceChoiceSelectionMode(responseControl) ?? "single")); }}
      onComplexityValuePress={(dimensionId, value) => { if (!isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current) || actionPending.current || !allowsPracticeResponseEditing(phase) || frozenPracticeResponse) return; if (SLA_TRACE) { markStartup("option_press"); slaPending.current = { kind: "option" }; } setSubmissionError(null); setLocalResponse((current) => setComplexityValue(current, dimensionId, value)); }}
      onConfirmLeave={leave}
      onDismissExit={() => { pendingRouteAction.current = null; setExit("none"); }}
      onOrderingMove={(elementId, direction) => { if (!isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current) || actionPending.current || !allowsPracticeResponseEditing(phase) || frozenPracticeResponse) return; setSubmissionError(null); setLocalResponse((current) => moveOrderingElement(current, elementId, direction, responseControl)); }}
      onPrimaryAction={() => void (retryFrozenResponse ? submit() : frozenPracticeResponse ? undefined : (phase === "unanswered" || phase === "submit_journal_failed") ? submit() : advanceOrFinish(true))}
      onRequestLeave={() => { pendingRouteAction.current = null; setExit("leave"); }}
      onRetry={completionFailure ? () => void retryOrRecoverCompletion() : "error" in projection.operation && projection.operation.error.allowedAction === "recover" ? () => void recover() : undefined}
      phase={phase}
      position={{ accessibilityLabel: `${t("Question")} ${projection.position.current} ${t("of")} ${projection.position.total}`, label: `${projection.position.current} ${t("of")} ${projection.position.total}` }}
      primaryAction={primaryAction ?? undefined}
      progress={projection.position.current / projection.position.total}
      question={{ itemId: projection.item.questionId, prompt: projection.prompt, glossary: buildPracticeGlossaryInput({ trackId: projection.session.trackId, modeId: projection.session.modeId, termIds: projection.glossaryTermIds }), responseControl }}
      responseRendererBindings={activeRendererBindings}
      interactionResponse={interactionResponse ?? projection.response?.value ?? null}
      onInteractionResponseChange={async (response) => {
        if (!isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current) || actionPending.current || !allowsPracticeResponseEditing(phase) || frozenPracticeResponse) return;
        const validation = ++interactionResponseValidation.current;
        setInteractionResponse(response);
        setInteractionResponseComplete(false);
        try {
          const complete = await isAlgorithmsPracticeInteractionResponseComplete(response);
          if (interactionResponseValidation.current === validation && isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current)) setInteractionResponseComplete(complete);
        } catch {
          if (interactionResponseValidation.current === validation && isPracticeResponseOwnerCurrent(currentResponseOwner, interactionResponseOwner.current)) setInteractionResponseComplete(false);
        }
      }}
      responseEditable={allowsPracticeResponseEditing(phase) && !frozenPracticeResponse}
      retryLabel={completionFailure ? completionFailure.kind === "retry_completion" ? "Finish session" : completionFailure.kind === "recover_completion" ? "Restore session result" : completionFailure.kind === "retry_final_checkpoint" ? "Retry saving time" : "Restore session time" : "error" in projection.operation && projection.operation.error.allowedAction === "recover" ? "Restore session" : undefined}
      retryVariant={completionFailure || ("error" in projection.operation && projection.operation.error.allowedAction === "recover") ? "primary" : "secondary"}
      runtimeIdentity={{
        itemId: projection.item.questionId,
        actualLength: projection.session.actualLength,
        feedbackTiming: feedbackTiming(projection.session.configurationSnapshot.feedbackMode),
        modeId: projection.session.modeId,
        ordinal: projection.position.current,
        roadmapNodeId: projection.roadmapNodeId,
        sessionId: projection.session.id,
        trackId: projection.session.trackId,
      }}
      timer={{ accessibilityLabel: `${t("Active foreground time")} ${formatElapsed(projection.elapsedForegroundMs)}`, label: formatElapsed(projection.elapsedForegroundMs) }}
    />
  );
}

function practiceResponseOwner(projection: AlgorithmsPracticeProjection): string {
  return [projection.session.id, projection.occurrenceId, projection.item.trackId, projection.item.contentVersion, projection.item.artifactSha256, projection.item.questionId].join("\0");
}

function practiceResponseEventOwner(projection: AlgorithmsPracticeProjection): string {
  return `${practiceResponseOwner(projection)}\0${projection.operation.kind}`;
}

async function loadOrStartAlgorithmsPractice(params: PracticeSessionRouteParams, modeId: Exclude<typeof ALGORITHM_MODE_IDS[keyof typeof ALGORITHM_MODE_IDS], typeof ALGORITHM_MODE_IDS.interviewSimulation>) {
  const active = await loadActiveTrainingSession();
  if (active) {
    if (active.trackId !== CODING_INTERVIEW_TRACK_ID || active.modeId !== modeId) throw new ActiveAlgorithmsSessionConflict(active);
    return getAlgorithmsPracticeProjection();
  }
  try {
    await startAlgorithmsSession({
      feedbackMode: params.feedbackMode,
      modeId,
      requestedLength: params.sessionLength as 10 | 20 | 40,
      reviewItemRefs: params.reviewItemRefs,
      reviewSource: params.reviewSource,
      scope: resolveScope(params, modeId),
      source: params.source,
    });
  } catch (error) {
    if (!(error instanceof TrainingApplicationFailure) || error.code !== "active_session_conflict") throw error;
    const conflicting = await loadActiveTrainingSession();
    if (conflicting) throw new ActiveAlgorithmsSessionConflict(conflicting);
    throw error;
  }
  const projection = await getAlgorithmsPracticeProjection();
  if (projection.session.modeId !== modeId) throw new Error("A different active Algorithms session must be resumed or abandoned before starting this mode.");
  return projection;
}

class ActiveAlgorithmsSessionConflict extends Error {
  constructor(readonly session: TrainingSession) {
    super(`Active session ${session.id} must be resumed or abandoned first.`);
  }
}

function resolveScope(params: PracticeSessionRouteParams, modeId: string) {
  if (modeId === ALGORITHM_MODE_IDS.learnApproach || modeId === ALGORITHM_MODE_IDS.guidedPractice || modeId === ALGORITHM_MODE_IDS.customPractice) return { roadmapNodeId: params.topicId };
  if (modeId === ALGORITHM_MODE_IDS.weakAreaReview) return undefined;
  if (!params.algorithmScope) throw new Error("This Algorithms mode requires its declared content scope before a session can be prepared.");
  return params.algorithmScope;
}

function toggleChoice(current: PracticeLocalResponse, optionId: string, selectionMode: "single" | "multiple"): PracticeLocalResponse {
  const selected = current?.kind === "choice" ? current.selectedOptionIds : [];
  if (selectionMode === "single") return { kind: "choice", selectedOptionIds: selected[0] === optionId ? [] : [optionId] };
  return { kind: "choice", selectedOptionIds: selected.includes(optionId) ? selected.filter((id) => id !== optionId) : [...selected, optionId] };
}

function setComplexityValue(current: PracticeLocalResponse, dimensionId: string, value: string): PracticeLocalResponse {
  const selected = current?.kind === "complexity" ? current.selectedValuesByDimension : {};
  return { kind: "complexity", selectedValuesByDimension: toggleDimensionSelection(selected, dimensionId, value) };
}

function moveOrderingElement(current: PracticeLocalResponse, elementId: string, direction: "up" | "down", control: ReturnType<typeof buildPracticeResponseControl>): PracticeLocalResponse {
  const currentOrder = practiceOrderingElementIds(control);
  if (!currentOrder) return current;
  const order = current?.kind === "ordering" ? [...current.orderedSubgoalIds] : [...currentOrder];
  const index = order.indexOf(elementId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= order.length) return { kind: "ordering", orderedSubgoalIds: order };
  [order[index], order[target]] = [order[target]!, order[index]!];
  return { kind: "ordering", orderedSubgoalIds: order };
}

function toPracticeSurfacePhase(kind: AlgorithmsPracticeProjection["operation"]["kind"]): PracticeSurfacePhase {
  return kind;
}

function describePreparationFailure(error: unknown, t: TFunction<"common">): string {
  return describeSessionPreparationFailure(error, (message) => t(message), t("The session could not be prepared."));
}

function describePracticeSubmissionFailure(error: unknown, t: TFunction<"common">): string {
  return describeOperationalFailure(error, t("We couldn't save your answer. Choose an answer and try again."));
}

function formatElapsed(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

function feedbackTiming(value: unknown): "afterEachAnswer" | "atSessionEnd" {
  if (value === "afterEachAnswer" || value === "atSessionEnd") return value;
  throw new Error("Algorithms practice session is missing its canonical feedback timing.");
}

function noop() {}

const createStyles = (palette: AppColors) => StyleSheet.create({
  conflictScreen: { gap: spacing.md },
  conflictTitle: { ...typography.statusTitle, color: palette.textPrimary, paddingVertical: spacing.lg, textAlign: "center" },
  conflictDangerLabel: { color: palette.danger },
});
