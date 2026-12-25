import { buildPracticeGlossaryInput } from "../glossary/glossaryPolicy";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { usePreventRemove, type NavigationAction } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import {
  abandonDesignInterviewSession,
  advanceDesignInterviewPracticeSession,
  completeDesignInterviewPracticeSession,
  enterDesignInterviewPracticeForeground,
  getDesignInterviewPracticeProjection,
  leaveDesignInterviewPracticeForeground,
  openDesignInterviewPracticeSession,
  recoverDesignInterviewAbandonment,
  recoverDesignInterviewPracticeCompletion,
  recoverDesignInterviewPracticeCompletionCheckpoint,
  recoverDesignInterviewPracticeOperation,
  reconcileDesignInterviewPracticeResponse,
  reconcileDesignInterviewAbandonment,
  recoverDesignInterviewPreAbandonmentCheckpoint,
  retryDesignInterviewAbandonmentAfterCheckpointFailure,
  retryDesignInterviewAbandonmentCommand,
  retryDesignInterviewPracticeCompletionCheckpoint,
  retryDesignInterviewPracticeResponse,
  subscribeDesignInterviewPracticeOperation,
  subscribeDesignInterviewPracticeProjectionRefresh,
  submitDesignInterviewPracticeResponse,
  type DesignInterviewPracticeProjection,
} from "../../application/design-interview";
import { describeOperationalFailure } from "../../application/operationalDiagnostics";
import type { PracticeDurableOperationState } from "../../application/trainingLifecycle";
import { Button, EmptyState, ErrorState, Screen } from "../../components";
import type { TrainingSession } from "../../domain";
import { ROUTES } from "../../constants";
import type { RootStackParamList } from "../../navigation";
import { getDesignModeTitle, isDesignInterviewModeId, type DesignInterviewModeId } from "../../tracks/design-interview";
import type { DesignResponse } from "../../tracks/design-interview";
import { selectActiveTrack } from "../../application/learningReadModels";
import { conflictSessionLabel, resumeConflictingSession } from "./activeSessionConflict";
import { PracticeSessionLoadingSkeleton, PracticeSessionSurface } from "./PracticeSessionSurface";
import { canonicalResponseToPracticeLocalResponse } from "./canonicalQuestionViewModel";
import {
  allowsPracticeResponseEditing,
  buildPracticeResponseControl,
  describeSessionPreparationFailure,
  getPracticePrimaryAction,
  noticeForPracticeCompletionCheckpoint,
  noticeForPracticeOperation,
  reconcilePracticeLocalResponse,
  resolvePracticeLocalResponse,
  toggleDimensionSelection,
  type PracticeInteractionRenderer,
  type PracticeLocalResponse,
  type PracticeLocalResponseState,
  type PracticeSurfacePhase,
} from "./practiceSessionPresentation";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.PRACTICE_SESSION>;
type CompletionFailure = Exclude<Awaited<ReturnType<typeof completeDesignInterviewPracticeSession>>, { kind: "verified" }>;
type ExitFailure = "pause" | "retry_abandon" | "retry_checkpoint" | "recover_abandon" | "recover_operation" | "reconcile_abandon";

/** Design Interview runner. The renderer handles all authored interaction types through the shared durable session surface. */
export function DesignInterviewPracticeScreen({ navigation, route }: Props) {
  const { t } = useTranslation("common");
  const [projection, setProjection] = useState<DesignInterviewPracticeProjection | null>(null);
  const [localResponse, setLocalResponse] = useState<PracticeLocalResponseState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<TrainingSession | null>(null);
  const [completionFailure, setCompletionFailure] = useState<CompletionFailure | null>(null);
  const [completionOperation, setCompletionOperation] = useState<Extract<PracticeDurableOperationState, { kind: "completing" | "completion_failed" | "completed" }> | null>(null);
  const [exit, setExit] = useState<"none" | "leave">("none");
  const [exitFailure, setExitFailure] = useState<ExitFailure | null>(null);
  const [responseError, setResponseError] = useState<string | null>(null);
  const permitRouteExit = useRef(false);
  const pendingRouteAction = useRef<NavigationAction | null>(null);
  const actionPending = useRef(false);
  const pendingActionProjection = useRef<DesignInterviewPracticeProjection | null>(null);
  const mode = isDesignInterviewModeId(route.params.mode) ? route.params.mode : null;

  usePreventRemove(!permitRouteExit.current && projection !== null, ({ data }) => {
    if (permitRouteExit.current) {
      navigation.dispatch(data.action);
      return;
    }
    pendingRouteAction.current = data.action;
    setExit("leave");
  });

  const applyProjection = (next: DesignInterviewPracticeProjection) => {
    setProjection(next);
    setLocalResponse((current) => reconcilePracticeLocalResponse({
      current,
      durableResponse: canonicalResponseToPracticeLocalResponse(next.response?.value ?? null),
      editable: allowsPracticeResponseEditing(next.operation.kind),
      occurrenceId: next.occurrenceId,
      sessionId: next.session.id,
    }));
    setResponseError(null);
  };
  const refresh = async () => applyProjection(await getDesignInterviewPracticeProjection());
  useEffect(() => {
    if (!projection || pendingActionProjection.current !== projection) return;
    pendingActionProjection.current = null;
    actionPending.current = false;
  }, [projection]);

  useEffect(() => {
    if (!mode) return;
    let live = true;
    let foregroundEntered = false;
    setProjection(null);
    setConflict(null);
    setError(null);
    setCompletionFailure(null);
    setCompletionOperation(null);
    void (async () => {
      try {
        const opened = await openDesignInterviewPracticeSession({
          expectedSessionId: route.params.expectedSessionId,
          modeId: mode,
          nodeId: route.params.nodeId,
          requestedLength: route.params.sessionLength,
          source: route.params.source,
          trackId: route.params.trackId,
        });
        if (opened.kind === "active_session_conflict") {
          if (live) setConflict(opened.session);
          return;
        }
        await enterDesignInterviewPracticeForeground();
        foregroundEntered = true;
        if (live) applyProjection(opened.projection);
      } catch (cause) {
        if (live) setError(describeSessionPreparationFailure(cause, (message) => t(message), t("Design Interview practice is unavailable.")));
      }
    })();
    return () => {
      live = false;
      if (foregroundEntered && !permitRouteExit.current) void leaveDesignInterviewPracticeForeground().catch(() => undefined);
    };
  }, [mode, route.params]);

  useEffect(() => {
    if (!projection) return;
    const listener = AppState.addEventListener("change", (state) => {
      void (state === "active" ? enterDesignInterviewPracticeForeground() : leaveDesignInterviewPracticeForeground("app_background"))
        .then(refresh)
        .catch((cause: unknown) => setError(describeOperationalFailure(cause, t("Design Interview timer is unavailable."))));
    });
    return () => listener.remove();
  }, [projection?.session.id]);

  useEffect(() => {
    if (!projection) return;
    return subscribeDesignInterviewPracticeProjectionRefresh((event) => {
      if (event.sessionId === projection.session.id) void refresh().catch((cause: unknown) => setError(describeOperationalFailure(cause, t("Design Interview timer is unavailable."))));
    });
  }, [projection?.session.id]);

  useEffect(() => {
    if (!projection) return;
    return subscribeDesignInterviewPracticeOperation(projection.session.id, (operation) => {
      setCompletionOperation(operation.kind === "completing" || operation.kind === "completion_failed" || operation.kind === "completed" ? operation : null);
    });
  }, [projection?.session.id]);

  if (!mode) return <Unavailable navigation={navigation} title="Design Interview practice unavailable" description="This route is not available for Design Interview practice." />;
  if (conflict) {
    return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}>

      <EmptyState
        title={t("Another session is active")}
        description={t("Resume your active session, or return to Practice.")}
        actionLabel={t("Resume {{mode}}", { mode: conflictSessionLabel(conflict, t, route.params.trackId) })}
        onActionPress={() => { void resumeConflictingSession({ navigation, params: route.params, replace: true, selectTrack: selectActiveTrack, session: conflict }); }}
      />
      <Button onPress={() => navigation.navigate(ROUTES.PRACTICE_HUB)} variant="secondary">{t("Back to practice")}</Button>
    </Screen>;
  }
  if (error) return <Unavailable navigation={navigation} title="Design Interview practice unavailable" description={error} />;
  if (!projection) return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}><PracticeSessionLoadingSkeleton /></Screen>;

  const renderer = designRenderer(projection);
  const responseForProjection = localResponse?.sessionId === projection.session.id && localResponse.occurrenceId === projection.occurrenceId
    ? localResponse.response
    : null;
  const responseControl = buildPracticeResponseControl({
    choiceSelectionMode: projection.interaction.interactionType === "choice_multiple" ? "multiple" : "single",
    feedbackControls: projection.feedback?.controls,
    localResponse: responseForProjection,
    renderer,
  });
  const effectiveResponse = resolvePracticeLocalResponse(responseForProjection, responseControl);
  const renderedCompletionOperation = completionFailure?.kind === "retry_completion" || completionFailure?.kind === "recover_completion" ? completionFailure.operation : completionOperation;
  const uncertainResponse = projection.operation.kind === "submit_journal_failed" && projection.operation.error.allowedAction === "reconcile";
  const retryFrozenResponse = projection.operation.kind === "submit_journal_failed" && projection.operation.error.allowedAction === "retry_same_command";
  const frozenPracticeResponse = projection.operation.kind === "submit_journal_failed" && projection.operation.error.allowedAction !== "submit_again";
  const phase: PracticeSurfacePhase = exitFailure === "retry_abandon" || exitFailure === "retry_checkpoint"
    ? "abandonment_failed_before_journal"
    : exitFailure === "recover_abandon" || exitFailure === "recover_operation"
      ? "abandonment_recovery_required"
      : uncertainResponse ? "submit_outcome_unknown" : renderedCompletionOperation?.kind ?? projection.operation.kind;
  const editable = !exitFailure && !completionFailure && !frozenPracticeResponse && allowsPracticeResponseEditing(phase);
  const canSubmit = (editable || retryFrozenResponse) && hasCompleteDesignResponse(projection, effectiveResponse);
  const canRecover = !exitFailure && !completionFailure && "error" in projection.operation && projection.operation.error.allowedAction === "recover";
  const canAdvance = !exitFailure && !completionFailure && (projection.operation.kind === "feedback" || projection.operation.kind === "advance_failed");
  const operationNotice = noticeForPracticeOperation(renderedCompletionOperation ?? projection.operation);
  const notice = responseError
    ? { message: responseError, tone: "error" as const }
    : exitFailure === "pause"
      ? { message: t("The session could not be paused. It remains active; try leaving again."), tone: "error" as const }
      : exitFailure === "retry_abandon" || exitFailure === "retry_checkpoint"
        ? { message: t(exitFailure === "retry_checkpoint" ? "We couldn't save the session time. Try again to end the session." : "We couldn't end the session. Try again."), tone: "error" as const }
      : exitFailure === "recover_abandon"
          ? { message: t("We couldn't end the session yet. Restore the session to continue."), tone: "error" as const }
          : exitFailure === "reconcile_abandon"
            ? { message: t("The session ending is not confirmed. Check its status before continuing."), tone: "error" as const }
          : exitFailure === "recover_operation"
            ? { message: t("We couldn't finish updating the session time. Restore it before ending the session."), tone: "error" as const }
            : completionFailure?.kind === "retry_final_checkpoint"
              ? noticeForPracticeCompletionCheckpoint("retry")
              : completionFailure?.kind === "recover_final_checkpoint"
                ? noticeForPracticeCompletionCheckpoint("recover")
                : operationNotice;

  const submit = async () => {
    if (actionPending.current || !canSubmit || !effectiveResponse) return;
    actionPending.current = true;
    try {
      try {
        if (retryFrozenResponse) await retryDesignInterviewPracticeResponse();
        else await submitDesignInterviewPracticeResponse(toDesignResponse(effectiveResponse));
      }
      catch (cause) { setResponseError(describeOperationalFailure(cause, t("We couldn't save your answer. Try again."))); }
      await refreshAfterCommand("We couldn't display your answer. Try again.");
    } catch {
      pendingActionProjection.current = null;
      actionPending.current = false;
    }
  };
  const next = async () => {
    if (actionPending.current || !canAdvance) return;
    actionPending.current = true;
    try {
      if (projection.operation.kind === "advance_failed") {
        try { await advanceDesignInterviewPracticeSession(); } catch { /* Refresh shows the exact durable state. */ }
        await refreshAfterCommand("We couldn't open the next question. Try again.");
        return;
      }
      if (projection.ordinal === projection.total) {
        try {
          const result = await completeDesignInterviewPracticeSession();
          await applyCompletionResult(result);
          if (result.kind !== "verified") actionPending.current = false;
        }
        catch (cause) { actionPending.current = false; setResponseError(describeOperationalFailure(cause, t("We couldn't finish the session. Try again."))); }
        return;
      }
      try { await advanceDesignInterviewPracticeSession(); } catch { /* Refresh shows the exact durable state. */ }
      await refreshAfterCommand("We couldn't open the next question. Try again.");
    } catch {
      pendingActionProjection.current = null;
      actionPending.current = false;
    }
  };
  const recover = async () => {
    if (!canRecover) return;
    try { await recoverDesignInterviewPracticeOperation(); } catch { /* Refresh shows the exact durable state. */ }
    await refreshAfterCommand("We couldn't restore the session. Try again.");
  };
  const reconcileResponse = async () => {
    try {
      const result = await reconcileDesignInterviewPracticeResponse();
      if (result !== "verified") { setResponseError(t("The saved response could not be confirmed.")); return; }
      await refresh();
      setResponseError(null);
    } catch (cause) { setResponseError(describeOperationalFailure(cause, t("The saved response could not be confirmed."))); }
  };
  const applyCompletionResult = async (result: Awaited<ReturnType<typeof completeDesignInterviewPracticeSession>>) => {
    if (result.kind !== "verified") { setCompletionFailure(result); return; }
    permitRouteExit.current = true;
    navigation.replace(ROUTES.RESULT, { sessionId: result.value.session.id });
  };
  const retryOrRecoverCompletion = async () => {
    if (!completionFailure) return;
    try {
      if (completionFailure.kind === "retry_final_checkpoint") { applyProjection(await retryDesignInterviewPracticeCompletionCheckpoint(completionFailure.expectedSessionId)); setCompletionFailure(null); return; }
      if (completionFailure.kind === "recover_final_checkpoint") { applyProjection(await recoverDesignInterviewPracticeCompletionCheckpoint(completionFailure.expectedSessionId)); setCompletionFailure(null); return; }
      if (completionFailure.kind === "recover_completion") { const result = await recoverDesignInterviewPracticeCompletion(completionFailure.expectedSessionId); permitRouteExit.current = true; navigation.replace(ROUTES.RESULT, { sessionId: result.session.id }); return; }
      await applyCompletionResult(await completeDesignInterviewPracticeSession());
    } catch (cause) { setResponseError(describeOperationalFailure(cause, t("We couldn't finish the session. Try again."))); }
  };
  const pause = async () => {
    setExit("none");
    setExitFailure(null);
    try { await leaveDesignInterviewPracticeForeground(); } catch { setExitFailure("pause"); return; }
    leaveRunner();
  };
  const leaveRunner = () => {
    permitRouteExit.current = true;
    const action = pendingRouteAction.current;
    pendingRouteAction.current = null;
    if (action) navigation.dispatch(action);
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate(ROUTES.PRACTICE_HUB);
  };
  const endSession = async () => {
    setExit("none");
    setExitFailure(null);
    try {
      const result = await abandonDesignInterviewSession(projection.session.id);
      if (result.kind === "retry_same_command") { setExitFailure(result.retry === "foreground_checkpoint" ? "retry_checkpoint" : "retry_abandon"); return; }
      if (result.kind === "recovery_required") { setExitFailure(result.recovery === "abandonment" ? "recover_abandon" : "recover_operation"); return; }
      if (result.kind === "reconcile_required") { setExitFailure("reconcile_abandon"); return; }
      permitRouteExit.current = true;
      navigation.replace(ROUTES.PRACTICE_HUB);
    } catch (cause) { setError(describeOperationalFailure(cause, t("We couldn't end the session. Try again."))); }
  };
  const recoverAbandonment = async () => {
    try { await recoverDesignInterviewAbandonment(projection.session.id); } catch { setExitFailure("recover_abandon"); return; }
    permitRouteExit.current = true;
    navigation.replace(ROUTES.PRACTICE_HUB);
  };
  const recoverOperationBeforeAbandonment = async () => {
    try { await recoverDesignInterviewPreAbandonmentCheckpoint(projection.session.id); } catch { setExitFailure("recover_operation"); return; }
    setExitFailure(null);
    await refreshAfterCommand("We couldn't display the updated session time. Try again.");
  };
  const reconcileAbandonment = async () => {
    try {
      const result = await reconcileDesignInterviewAbandonment(projection.session.id);
      if (result === "verified") {
        permitRouteExit.current = true;
        navigation.replace(ROUTES.PRACTICE_HUB);
        return;
      }
      setExitFailure("reconcile_abandon");
      await refreshAfterCommand("The session ending is not confirmed. Check its status before continuing.");
    } catch {
      setExitFailure("reconcile_abandon");
    }
  };
  const retryCheckpointAndEnd = async () => {
    try {
      const result = await retryDesignInterviewAbandonmentAfterCheckpointFailure(projection.session.id);
      if (result.kind === "retry_same_command") { setExitFailure(result.retry === "foreground_checkpoint" ? "retry_checkpoint" : "retry_abandon"); return; }
      if (result.kind === "recovery_required") { setExitFailure(result.recovery === "abandonment" ? "recover_abandon" : "recover_operation"); return; }
      if (result.kind === "reconcile_required") { setExitFailure("reconcile_abandon"); return; }
      permitRouteExit.current = true;
      navigation.replace(ROUTES.PRACTICE_HUB);
    } catch (cause) { setError(describeOperationalFailure(cause, t("We couldn't save the session time. Try again."))); }
  };
  const retryFrozenAbandonment = async () => {
    try {
      const result = await retryDesignInterviewAbandonmentCommand(projection.session.id);
      if (result.kind === "retry_same_command") { setExitFailure(result.retry === "foreground_checkpoint" ? "retry_checkpoint" : "retry_abandon"); return; }
      if (result.kind === "recovery_required") { setExitFailure(result.recovery === "abandonment" ? "recover_abandon" : "recover_operation"); return; }
      if (result.kind === "reconcile_required") { setExitFailure("reconcile_abandon"); return; }
      permitRouteExit.current = true;
      navigation.replace(ROUTES.PRACTICE_HUB);
    } catch (cause) {
      setExitFailure(null);
      setError(describeOperationalFailure(cause, t("We couldn't end the session. Try again.")));
    }
  };
  const retry = exitFailure === "retry_abandon" ? retryFrozenAbandonment : exitFailure === "retry_checkpoint" ? retryCheckpointAndEnd : exitFailure === "recover_abandon" ? recoverAbandonment : exitFailure === "recover_operation" ? recoverOperationBeforeAbandonment : exitFailure === "reconcile_abandon" ? reconcileAbandonment : completionFailure ? retryOrRecoverCompletion : uncertainResponse ? reconcileResponse : canRecover ? recover : undefined;
  const primaryAction = completionFailure ? undefined
    : getPracticePrimaryAction({ feedbackTiming: "afterEachAnswer", hasLocalResponse: editable || retryFrozenResponse ? canSubmit : false, isFinalPosition: projection.ordinal === projection.total, phase }) ?? undefined;

  return <PracticeSessionSurface
    allowLeave={!completionFailure}
    exit={{ kind: exit }}
    feedback={projection.feedback ? { details: projection.feedback.details, messages: projection.feedback.messages, reason: projection.feedback.reason, result: projection.feedback.result, sources: projection.feedback.sources } : undefined}
    feedbackItem={projection.session.itemOrder[projection.session.currentItemIndex]?.item}
    isFinalPosition={projection.ordinal === projection.total}
    modeLabel={t(getDesignModeTitle(mode))}
    notice={notice}
    onAbandon={() => void endSession()}
    onChoicePress={(optionId) => {
      setResponseError(null);
      setLocalResponse((current) => Object.freeze({
        occurrenceId: projection.occurrenceId,
        response: toggleChoice(projection, current?.sessionId === projection.session.id && current.occurrenceId === projection.occurrenceId ? current.response : null, optionId),
        sessionId: projection.session.id,
      }));
    }}
    onComplexityValuePress={(dimensionId, value) => {
      setResponseError(null);
      setLocalResponse((current) => Object.freeze({
        occurrenceId: projection.occurrenceId,
        response: updateMatrix(current?.sessionId === projection.session.id && current.occurrenceId === projection.occurrenceId ? current.response : null, dimensionId, value),
        sessionId: projection.session.id,
      }));
    }}
    onConfirmLeave={() => void pause()}
    onDismissExit={() => { pendingRouteAction.current = null; setExit("none"); }}
    onOrderingMove={(elementId, direction) => {
      setResponseError(null);
      setLocalResponse((current) => Object.freeze({
        occurrenceId: projection.occurrenceId,
        response: moveOrdering(projection, current?.sessionId === projection.session.id && current.occurrenceId === projection.occurrenceId ? current.response : null, elementId, direction),
        sessionId: projection.session.id,
      }));
    }}
    onPrimaryAction={() => void (retryFrozenResponse ? submit() : frozenPracticeResponse ? undefined : editable ? submit() : next())}
    onRequestLeave={() => { pendingRouteAction.current = null; setExit("leave"); }}
    onRetry={retry ? () => void retry() : undefined}
    phase={phase}
    position={{ accessibilityLabel: `${t("Question")} ${projection.ordinal} ${t("of")} ${projection.total}`, label: `${projection.ordinal} ${t("of")} ${projection.total}` }}
    primaryAction={primaryAction}
    progress={projection.ordinal / projection.total}
    question={{ itemId: projection.question.questionId, prompt: projection.question.prompt, glossary: buildPracticeGlossaryInput({ trackId: projection.session.trackId, modeId: projection.session.modeId, termIds: projection.question.glossaryTermIds, occurrence: { sessionId: projection.session.id, occurrenceId: projection.occurrenceId } }), responseControl }}
    responseEditable={editable}
    retryLabel={exitFailure === "retry_abandon" ? "Try ending session again" : exitFailure === "retry_checkpoint" ? "Retry saving time" : exitFailure === "recover_abandon" ? "Restore session" : exitFailure === "recover_operation" ? "Restore session time" : exitFailure === "reconcile_abandon" ? "Check session status" : completionFailure ? completionFailure.kind === "retry_completion" ? "Finish session" : completionFailure.kind === "recover_completion" ? "Restore session result" : completionFailure.kind === "retry_final_checkpoint" ? "Retry saving time" : "Restore session time" : uncertainResponse ? "Check saved response" : canRecover ? "Restore session" : undefined}
    retryVariant={completionFailure || canRecover ? "primary" : "secondary"}
    runtimeIdentity={{ actualLength: projection.session.actualLength, feedbackTiming: "afterEachAnswer", itemId: projection.question.questionId, modeId: projection.session.modeId, ordinal: projection.ordinal, roadmapNodeId: projection.question.nodeId, sessionId: projection.session.id, trackId: projection.session.trackId }}
    timer={{ accessibilityLabel: `${t("Active foreground time")} ${formatElapsed(projection.elapsedForegroundMs)}`, label: formatElapsed(projection.elapsedForegroundMs) }}
  />;

  async function refreshAfterCommand(message: string) {
    try {
      const next = await getDesignInterviewPracticeProjection();
      pendingActionProjection.current = next;
      applyProjection(next);
    } catch (cause) {
      pendingActionProjection.current = null;
      actionPending.current = false;
      setError(describeOperationalFailure(cause, t(message)));
    }
  }
}

function Unavailable({ navigation, title, description }: Readonly<{ navigation: Props["navigation"]; title: string; description: string }>) {
  const { t } = useTranslation("common");
  return <Screen backAction={{ destinationLabel: t("Practice"), onPress: () => navigation.navigate(ROUTES.PRACTICE_HUB) }} edges={["top", "bottom"]}><ErrorState title={t(title)} description={t(description)} actionLabel={t("Back to practice")} onActionPress={() => navigation.navigate(ROUTES.PRACTICE_HUB)} /></Screen>;
}

function designRenderer(projection: DesignInterviewPracticeProjection): PracticeInteractionRenderer {
  return projection.interaction;
}

function toDesignResponse(response: Exclude<PracticeLocalResponse, null>): import("../../content/canonical").CanonicalQuestionResponse {
  if (response.kind === "choice") return response.selectedOptionIds.length > 1 ? { type: "choice_multiple", optionIds: response.selectedOptionIds } : { type: "choice_single", optionId: response.selectedOptionIds[0]! };
  if (response.kind === "ordering") return { type: "ordering", orderedElementIds: response.orderedSubgoalIds };
  return { type: "decision_matrix", selectedValueIdsByDimension: Object.fromEntries(Object.entries(response.selectedValuesByDimension).map(([key, values]) => [key, [...values]])) };
}

function hasCompleteDesignResponse(projection: DesignInterviewPracticeProjection, response: PracticeLocalResponse): response is Exclude<PracticeLocalResponse, null> {
  if (!response) return false;
  const model = designControlModel(projection);
  if (model.kind === "choice") return response.kind === "choice" && response.selectedOptionIds.length > 0;
  if (model.kind === "ordering") return response.kind === "ordering" && response.orderedSubgoalIds.length === model.elements.length;
  return response.kind === "complexity" && model.dimensions.every((dimension) => (response.selectedValuesByDimension[dimension.id]?.length ?? 0) > 0);
}

function toggleChoice(projection: DesignInterviewPracticeProjection, current: PracticeLocalResponse, optionId: string): Exclude<PracticeLocalResponse, null> {
  const ids = current?.kind === "choice" ? current.selectedOptionIds : [];
  const next = projection.interaction.interactionType === "choice_multiple"
    ? ids.includes(optionId) ? ids.filter((id) => id !== optionId) : [...ids, optionId]
    : [optionId];
  return { kind: "choice", selectedOptionIds: Object.freeze(next) };
}

function moveOrdering(projection: DesignInterviewPracticeProjection, current: PracticeLocalResponse, elementId: string, direction: "up" | "down"): Exclude<PracticeLocalResponse, null> {
  const control = designControlModel(projection);
  const source = current?.kind === "ordering" ? [...current.orderedSubgoalIds] : control.kind === "ordering" ? control.elements.map((element) => element.id) : [];
  const index = source.indexOf(elementId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= source.length) return { kind: "ordering", orderedSubgoalIds: Object.freeze(source) };
  [source[index], source[target]] = [source[target]!, source[index]!];
  return { kind: "ordering", orderedSubgoalIds: Object.freeze(source) };
}

type DesignControlModel =
  | Readonly<{ kind: "choice"; options: readonly Readonly<{ id: string; text: string; selected: boolean }>[] }>
  | Readonly<{ kind: "ordering"; elements: readonly Readonly<{ id: string; text: string }>[] }>
  | Readonly<{ kind: "complexity"; dimensions: readonly Readonly<{ id: string; label?: string; selectedValues?: readonly string[]; values: readonly Readonly<{ id: string; text: string }>[] }>[] }>;

function designControlModel(projection: DesignInterviewPracticeProjection): DesignControlModel {
  const model = projection.interaction.model;
  if (!isRecord(model) || !isRecord(model.renderer)) throw new Error("Design interaction controls are unavailable.");
  const value = model.renderer;
  if ((projection.interaction.interactionType === "choice_single" || projection.interaction.interactionType === "choice_multiple") && value.kind === "choice") {
    const options = readDesignChoiceOptions(value.options);
    if (options) return Object.freeze({ kind: "choice", options });
  }
  if (projection.interaction.interactionType === "ordering" && value.kind === "ordering") {
    const elements = readDesignOrderingElements(value.elements);
    if (elements) return Object.freeze({ kind: "ordering", elements });
  }
  if ((projection.interaction.interactionType === "complexity" || projection.interaction.interactionType === "decision_matrix") && value.kind === "complexity") {
    const dimensions = readDesignDimensions(value.dimensions);
    if (dimensions) return Object.freeze({ kind: "complexity", dimensions });
  }
  throw new Error("Design interaction controls do not match their exact owner type.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readDesignChoiceOptions(value: unknown): readonly Readonly<{ id: string; text: string; selected: boolean }>[] | null {
  if (!Array.isArray(value)) return null;
  const options: Readonly<{ id: string; text: string; selected: boolean }>[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.text !== "string" || typeof entry.selected !== "boolean") return null;
    options.push(Object.freeze({ id: entry.id, text: entry.text, selected: entry.selected }));
  }
  return Object.freeze(options);
}

function readDesignOrderingElements(value: unknown): readonly Readonly<{ id: string; text: string }>[] | null {
  if (!Array.isArray(value)) return null;
  const elements: Readonly<{ id: string; text: string }>[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.text !== "string") return null;
    elements.push(Object.freeze({ id: entry.id, text: entry.text }));
  }
  return Object.freeze(elements);
}

function readDesignDimensions(value: unknown): readonly Readonly<{ id: string; label?: string; selectedValues?: readonly string[]; values: readonly Readonly<{ id: string; text: string }>[] }>[] | null {
  if (!Array.isArray(value)) return null;
  const dimensions: Readonly<{ id: string; label?: string; selectedValues?: readonly string[]; values: readonly Readonly<{ id: string; text: string }>[] }>[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string") return null;
    if (entry.label !== undefined && typeof entry.label !== "string") return null;
    const selectedValues = entry.selectedValues;
    if (selectedValues !== undefined && (!Array.isArray(selectedValues) || selectedValues.some((selected) => typeof selected !== "string"))) return null;
    const values = readDesignOrderingElements(entry.values);
    if (!values) return null;
    dimensions.push(Object.freeze({
      id: entry.id,
      ...(typeof entry.label === "string" ? { label: entry.label } : {}),
      ...(Array.isArray(selectedValues) ? { selectedValues: Object.freeze([...selectedValues]) } : {}),
      values,
    }));
  }
  return Object.freeze(dimensions);
}

function updateMatrix(current: PracticeLocalResponse, dimensionId: string, value: string): Exclude<PracticeLocalResponse, null> {
  const selected = current?.kind === "complexity" ? current.selectedValuesByDimension : {};
  return { kind: "complexity", selectedValuesByDimension: toggleDimensionSelection(selected, dimensionId, value) };
}

function getDesignMode(value: string): DesignInterviewModeId | null { return isDesignInterviewModeId(value) ? value : null; }
function formatElapsed(milliseconds: number): string { const seconds = Math.max(0, Math.floor(milliseconds / 1_000)); return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
