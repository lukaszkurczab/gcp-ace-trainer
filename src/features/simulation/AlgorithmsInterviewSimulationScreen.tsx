import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";

import {
  abandonAlgorithmsSession, enterAlgorithmsSimulationForeground, finalizeAlgorithmsSimulation,
  getAlgorithmsSimulationScreenProjection, leaveAlgorithmsSimulationForeground, openAlgorithmsSimulation,
  navigateAlgorithmsSimulationTo, recoverAlgorithmsSimulationOperation, recoverAlgorithmsSimulationSaveAndContinue, resumeAlgorithmsSimulationEditingAfterSaveFailure, resumeAlgorithmsSimulationEditingAfterStaleConflict, retryAlgorithmsSimulationSave, saveAlgorithmsSimulationResponse, saveAlgorithmsSimulationResponseAndContinue, saveAlgorithmsSimulationResponseAndNavigate,
  subscribeAlgorithmsSimulationProjectionRefresh, toggleAlgorithmsSimulationFlag, type AlgorithmsSimulationProjection,
  reconcileAlgorithmsSimulationSave, type AlgorithmsSimulationScreenProjection,
} from "../../application/coding-interview";
import { subscribeTrainingOperationProjection, TrainingApplicationFailure, type SimulationDurableOperationState } from "../../application/trainingLifecycle";
import { ROUTES } from "../../constants";
import type { RootStackParamList } from "../../navigation";
import { simulationPrimaryAction, simulationTimer, type SimulationAction, type SimulationOperationPresentation, type SimulationQuestionProjection, type SimulationResponseChange, type SimulationSurfaceProjection } from "./simulationProjection";
import { SimulationSessionSurface } from "./SimulationSessionSurface";
import { resolveLocalResponseDraft, runLocalResponseTransition, type LocalResponseDraft } from "./localResponseDraft";
import { toggleDimensionSelection } from "../practice/practiceSessionPresentation";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.ALGORITHMS_INTERVIEW_SIMULATION>;
type SimulationResponse = Parameters<typeof saveAlgorithmsSimulationResponse>[0]["response"];
type Overlay = "none" | "finish" | "pause_end";
const UNAVAILABLE_MESSAGE = "This session or its saved content is unavailable. Your saved answers have not been changed.";

/** This route owns only selection and confirmation overlays. Durable state comes from the application projection. */
export function AlgorithmsInterviewSimulationScreen({ navigation, route }: Props) {
  const [screen, setScreen] = useState<AlgorithmsSimulationScreenProjection | null>(null);
  const [localDraft, setLocalDraft] = useState<LocalResponseDraft<SimulationResponse> | null>(null);
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [pendingNavigationIndex, setPendingNavigationIndex] = useState<number | null>(null);
  const [refusal, setRefusal] = useState<Readonly<{ otherSessionOpen: boolean; startError: unknown }>>({ otherSessionOpen: false, startError: null });
  const load = useCallback(async () => setScreen(await getAlgorithmsSimulationScreenProjection()), []);

  useFocusEffect(useCallback(() => {
    void start();
    return () => { void leaveAlgorithmsSimulationForeground().catch(() => undefined); };
  // Start is intentionally owned by the validated application facade.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params.profileId]));
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      void (state === "active" ? enterAlgorithmsSimulationForeground() : leaveAlgorithmsSimulationForeground("app_background")).then(load).catch(load);
    });
    return () => listener.remove();
  }, [load]);
  useEffect(() => subscribeAlgorithmsSimulationProjectionRefresh((event) => {
    if (event.kind === "expired") navigation.replace(ROUTES.ALGORITHMS_INTERVIEW_SIMULATION_SUMMARY, { sessionId: event.sessionId });
    else void load();
  }), [load, navigation]);
  const sessionId = screen?.kind === "ready" ? screen.projection.session.id : null;
  useEffect(() => sessionId ? subscribeTrainingOperationProjection(sessionId, () => { void load(); }) : undefined, [load, sessionId]);
  const currentOccurrenceId = screen?.kind === "ready" ? screen.projection.session.itemOrder[screen.projection.position.current - 1]?.occurrenceId ?? null : null;
  const projectedResponse = screen?.kind === "ready" ? responseFromProjection(screen.projection) : null;
  const localResponse = resolveLocalResponseDraft(localDraft, currentOccurrenceId, projectedResponse);
  useEffect(() => {
    if (screen?.kind === "ready" && currentOccurrenceId && localDraft?.occurrenceId !== currentOccurrenceId) {
      setLocalDraft({ occurrenceId: currentOccurrenceId, response: projectedResponse });
    }
  }, [currentOccurrenceId, localDraft?.occurrenceId, projectedResponse, screen]);

  async function start() {
    const opened = await openAlgorithmsSimulation(route.params.profileId);
    setRefusal(opened);
    setScreen(opened.screen);
  }
  async function save() {
    if (screen?.kind !== "ready" || !currentOccurrenceId || !localResponse) return;
    try { await saveAlgorithmsSimulationResponse({ occurrenceId: currentOccurrenceId, response: localResponse }); } catch { /* Durable state is published by lifecycle. */ }
    await load();
  }
  async function saveAndContinue() {
    if (screen?.kind !== "ready" || !currentOccurrenceId || !localResponse) return;
    const draft = { occurrenceId: currentOccurrenceId, response: localResponse };
    try {
      await runLocalResponseTransition(draft, setLocalDraft, () => saveAlgorithmsSimulationResponseAndContinue({ occurrenceId: currentOccurrenceId, response: draft.response }));
    } catch { /* Durable state is published by lifecycle. */ }
    await load();
  }
  async function goTo(index: number): Promise<"navigated" | "incomplete_response" | "save_failed"> {
    if (screen?.kind !== "ready") return "save_failed";
    const projection = screen.projection;
    const occurrenceId = projection.session.itemOrder[projection.position.current - 1]?.occurrenceId;
    const response = resolveLocalResponseDraft(localDraft, occurrenceId ?? null, responseFromProjection(projection));
    if (!occurrenceId) return "save_failed";
    const changed = !sameResponse(response, responseFromProjection(projection));
    if (changed && !isComplete(response, projection)) return "incomplete_response";
    setPendingNavigationIndex(index);
    try {
      if (sameResponse(response, responseFromProjection(projection))) await navigateAlgorithmsSimulationTo(index);
      else {
        const draft = { occurrenceId, response };
        await runLocalResponseTransition(draft, setLocalDraft, () => saveAlgorithmsSimulationResponseAndNavigate({ occurrenceId, response, targetIndex: index }));
      }
      setLocalDraft(null);
      setPendingNavigationIndex(null);
    } catch {
      if (changed && occurrenceId) setLocalDraft({ occurrenceId, response });
      await load();
      return "save_failed";
    }
    await load();
    return "navigated";
  }
  async function finish() {
    if (screen?.kind !== "ready") return;
    try { await finalizeAlgorithmsSimulation(); navigation.replace(ROUTES.ALGORITHMS_INTERVIEW_SIMULATION_SUMMARY, { sessionId: screen.projection.session.id }); } catch { await load(); }
  }
  async function abandon() { try { await abandonAlgorithmsSession(); navigation.goBack(); } catch { await load(); } }
  async function resumeEditingAfterSaveFailure() { try { await resumeAlgorithmsSimulationEditingAfterSaveFailure(); } catch { /* The application keeps the operation state when resume-editing is invalid. */ } await load(); }
  async function retryExactSave() { try { await retryAlgorithmsSimulationSave(); } catch { /* Lifecycle retains the exact command and its durable state. */ } await load(); }
  async function useResponseAsNewSave() { try { await resumeAlgorithmsSimulationEditingAfterStaleConflict(); } catch { /* A stale command stays blocked until explicit conflict resolution. */ } await load(); }
  async function reconcileSave() { try { await reconcileAlgorithmsSimulationSave(); } catch { /* The application keeps unresolved state until exact bytes are confirmed. */ } await load(); }
  // Offered only for an unfinished finalization, so success completes the session and there is nothing left to load.
  async function recoverOperation() {
    if (screen?.kind !== "ready") return;
    try { await recoverAlgorithmsSimulationOperation(); navigation.replace(ROUTES.ALGORITHMS_INTERVIEW_SIMULATION_SUMMARY, { sessionId: screen.projection.session.id }); } catch { await load(); }
  }
  async function continueAfterNavigationFailure(operation: SimulationDurableOperationState) {
    if (screen?.kind !== "ready") return;
    const occurrenceId = screen.projection.session.itemOrder[screen.projection.position.current - 1]?.occurrenceId;
    try {
      if (operation.kind === "save_and_continue_advance_recovery" && occurrenceId) await recoverAlgorithmsSimulationSaveAndContinue({ occurrenceId });
      else if ("error" in operation && operation.error.allowedAction === "retry_same_command" && pendingNavigationIndex !== null) await goTo(pendingNavigationIndex);
      else await recoverAlgorithmsSimulationOperation();
    } catch { /* The application projection retains the exact recovery state. */ }
    await load();
  }

  const surface = useMemo<SimulationSurfaceProjection>(() => {
    if (!screen) return { state: "preparing", title: "Preparing Interview Simulation", notice: { tone: "neutral", message: "Loading canonical session state…" } };
    if (screen.kind === "unavailable") return unavailableSurface(screen.operation, refusal, () => navigation.goBack(), () => navigation.navigate(ROUTES.HOME));
    const projection = screen.projection;
    const operation = projection.operation;
    const occurrenceId = projection.session.itemOrder[projection.position.current - 1]?.occurrenceId ?? null;
    const response = resolveLocalResponseDraft(localDraft, occurrenceId, responseFromProjection(projection));
    if (overlay === "finish" && operation.kind === "editable") return confirmationSurface(projection, () => setOverlay("none"), () => { void finish(); });
    if (overlay === "pause_end" && operation.kind === "editable") return pauseEndConfirmationSurface(projection, () => setOverlay("none"), () => navigation.goBack(), () => { void abandon(); });
    if (operation.kind !== "editable") return operationSurface(projection, operation, {
      onClose: () => navigation.goBack(),
      onContinueNavigation: () => { void continueAfterNavigationFailure(operation); },
      onLeave: () => navigation.goBack(),
      onRecover: () => { void recoverOperation(); },
      onResumeEditing: () => { void resumeEditingAfterSaveFailure(); },
      onResolveStaleConflict: () => { void useResponseAsNewSave(); },
      onRetryFinalization: () => { void finish(); },
      onRetrySave: () => { void retryExactSave(); },
      onReconcileSave: () => { void reconcileSave(); },
    });
    const changed = !sameResponse(response, responseFromProjection(projection));
    return {
      state: "editable", title: "Coding Mock Interview", modeLabel: "Coding Mock Interview", position: simulationPosition(projection),
      progress: projection.position.current / projection.position.total, timer: simulationTimer(projection.remainingForegroundMs),
      notice: { tone: changed ? "neutral" : "success", message: changed ? "Not saved yet" : response ? "Saved" : "No saved response" },
      question: question(projection, response), navigator: navigator(projection), runtimeIdentity: { itemId: projection.item.questionId, sessionId: projection.session.id },
      flagged: projection.navigator[projection.position.current - 1]?.flagged ?? false,
      onToggleFlag: () => { void toggleAlgorithmsSimulationFlag(projection.navigator[projection.position.current - 1]!.occurrenceId).then(load).catch(load); },
      onOccurrencePress: async (occurrenceId) => {
        const target = projection.navigator.find((item) => item.occurrenceId === occurrenceId);
        return target ? goTo(target.index) : "save_failed";
      },
      onResponseChange: (change) => {
        const occurrenceId = projection.session.itemOrder[projection.position.current - 1]?.occurrenceId;
        if (occurrenceId) setLocalDraft({ occurrenceId, response: applyResponseChange(response, projection, change) });
      },
      actions: { primary: simulationPrimaryAction({ complete: isComplete(response, projection), finalOccurrence: projection.position.current === projection.position.total, responseChanged: changed, onSave: () => { void save(); }, onSaveAndContinue: () => { void saveAndContinue(); }, onFinish: () => setOverlay("finish") }), secondary: { accessibilityLabel: "Leave simulation. Opens pause or end actions.", id: "leave-session", label: "Leave simulation", onPress: () => setOverlay("pause_end"), variant: "ghost" } },
    };
  // UI callbacks intentionally refresh with the current application projection.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localDraft, overlay, pendingNavigationIndex, refusal, screen]);
  return <SimulationSessionSurface projection={surface} />;
}

function base(projection: AlgorithmsSimulationProjection) { return { title: "Coding Mock Interview", modeLabel: "Coding Mock Interview", position: simulationPosition(projection), progress: projection.position.current / projection.position.total, runtimeIdentity: { itemId: projection.item.questionId, sessionId: projection.session.id }, timer: simulationTimer(projection.remainingForegroundMs), navigator: frozenNavigator(projection) }; }
type SimulationActionHandlers = Readonly<{ onClose: () => void; onContinueNavigation: () => void; onLeave: () => void; onRecover: () => void; onResumeEditing: () => void; onResolveStaleConflict: () => void; onRetryFinalization: () => void; onRetrySave: () => void; onReconcileSave: () => void }>;
function operationSurface(projection: AlgorithmsSimulationProjection, operation: SimulationDurableOperationState, callbacks: SimulationActionHandlers): SimulationSurfaceProjection {
  const lockedLeave: SimulationAction = { id: "simulation-leave-resumable", label: "Leave and resume later", disabled: true, onPress: noop, variant: "secondary" };
  if (operation.kind === "saving") return operationProjection(projection, "saving", savingOperation(), { primary: { id: "simulation-save", label: "Saving response…", disabled: true, loading: true, onPress: noop }, secondary: lockedLeave });
  if (operation.kind === "navigating") return operationProjection(projection, "navigating", navigatingOperation(), { secondary: lockedLeave });
  if (operation.kind === "save_failed" && operation.error.allowedAction === "reconcile") return operationProjection(projection, "save_failed", uncertainSaveOperation(), { primary: { id: "simulation-reconcile-save", label: "Check saved response", onPress: callbacks.onReconcileSave } });
  if (operation.kind === "stale_revision") return operationProjection(projection, "stale_revision", staleDraftOperation(), { primary: { id: "simulation-keep-editing", label: "Keep editing", onPress: callbacks.onResolveStaleConflict }, secondary: { id: "simulation-leave-resumable", label: "Leave simulation", onPress: callbacks.onLeave, variant: "secondary" } });
  if (operation.kind === "save_failed" && operation.error.allowedAction === "retry_same_command") return operationProjection(projection, "save_failed", saveFailureOperation(), { primary: { id: "simulation-save", label: "Retry save", onPress: callbacks.onRetrySave }, secondary: { id: "simulation-keep-editing", label: "Keep editing", onPress: callbacks.onResumeEditing, variant: "secondary" }, tertiary: { id: "simulation-leave-resumable", label: "Leave simulation", onPress: callbacks.onLeave, variant: "ghost" } });
  if (operation.kind === "save_failed") return operationProjection(projection, "save_failed", unavailableSaveOperation(), { secondary: { id: "close", label: "Close", onPress: callbacks.onClose, variant: "secondary" } });
  if (operation.kind === "navigation_failed" || operation.kind === "save_and_continue_advance_recovery") return operationProjection(projection, "recovering", navigationFailureOperation(operation.error.allowedAction === "recover"), { primary: { id: operation.error.allowedAction === "recover" ? "simulation-recover" : "simulation-navigator-jump", label: "Continue", onPress: callbacks.onContinueNavigation }, secondary: { id: "simulation-leave-resumable", label: "Leave simulation", onPress: callbacks.onLeave, variant: "ghost" } });
  if (["frozen", "finalization_journal_pending", "materializing", "verifying", "verified_pending_clear"].includes(operation.kind)) return operationProjection(projection, operation.kind === "frozen" ? "frozen" : "finalizing", finalizingOperation(), { secondary: lockedLeave });
  if (operation.kind === "finalization_journal_failed" || operation.kind === "materialization_failed" || operation.kind === "verification_failed" || operation.kind === "recovery_required") {
    const retry = operation.error.allowedAction === "retry_same_command" ? callbacks.onRetryFinalization : callbacks.onRecover;
    return operationProjection(projection, "recovering", finalizationRecoveryOperation(), { primary: { id: operation.error.allowedAction === "retry_same_command" ? "simulation-finish" : "simulation-recover", label: "Resume finalization", onPress: retry }, secondary: { id: "close", label: "Close", onPress: callbacks.onClose, variant: "secondary" } });
  }
  const state = operation.kind === "abandoning" ? "abandoning" : operation.kind === "completed" ? "completed" : operation.kind === "timer_recovery_failed" ? "timer_recovery_failed" : operation.kind === "missing_draft" ? "missing_draft" : operation.kind === "version_mismatch" ? "version_mismatch" : "corrupt_state";
  return { ...base(projection), state, notice: { tone: "error", message: UNAVAILABLE_MESSAGE }, actions: { secondary: { id: "close", label: "Close", onPress: callbacks.onClose, variant: "secondary" } } };
}
function operationProjection(projection: AlgorithmsSimulationProjection, state: SimulationSurfaceProjection["state"], operation: SimulationOperationPresentation, actions: NonNullable<SimulationSurfaceProjection["actions"]>): SimulationSurfaceProjection { return { ...base(projection), state, operation, actions, question: question(projection, responseFromProjection(projection)) }; }
function savingOperation(): SimulationOperationPresentation { return { kind: "saving-response", title: "Saving response", description: "Please wait while your response is saved.", lockMessage: "Editing and navigation are locked until save completes." }; }
function navigatingOperation(): SimulationOperationPresentation { return { kind: "navigating", title: "Opening question", description: "Your saved response is safe. Opening the selected question.", lockMessage: "Answer editing and navigation are locked until the question opens." }; }
function saveFailureOperation(): SimulationOperationPresentation { return { kind: "save-failed", title: "Couldn't save this response.", description: "Your last saved response is unchanged.", lockMessage: "You can keep editing or save again.", noticeMessage: "Couldn't save this response. Your current answer is still here." }; }
function staleDraftOperation(): SimulationOperationPresentation { return { kind: "save-failed", title: "The saved response changed.", description: "Your answer is still here. Review it before saving it as a new response.", lockMessage: "This older save can't be retried over a newer response.", noticeMessage: "Review the saved response before continuing." }; }
function uncertainSaveOperation(): SimulationOperationPresentation { return { kind: "save-outcome-unknown", title: "Save not confirmed", description: "We couldn't confirm whether this response was saved.", lockMessage: "Editing, navigation, and finishing are locked until the saved response is checked.", noticeMessage: "Check the saved response before continuing." }; }
function unavailableSaveOperation(): SimulationOperationPresentation { return { kind: "save-failed", title: "This response could not be saved.", description: "The saved response state is unavailable.", lockMessage: "The response cannot be retried until its state is available.", noticeMessage: "Your current answer is still here." }; }
function navigationFailureOperation(recoveryRequired: boolean): SimulationOperationPresentation { return { kind: "response-saved-navigation-failed", title: "Response saved", description: recoveryRequired ? "Your response is safe. Resume the verified navigation." : "Your response is safe. Continue to open the next question.", lockMessage: "Answer editing is locked while navigation completes.", noticeMessage: "Navigation restored. Your saved response is ready to continue." }; }
function finalizingOperation(): SimulationOperationPresentation { return { kind: "finalizing", title: "Finalizing simulation", description: "Your saved responses are being processed. This may take a moment.", lockMessage: "You can't edit answers or navigate while finalization is in progress." }; }
function finalizationRecoveryOperation(): SimulationOperationPresentation { return { kind: "finalization-recovery-required", title: "Finalization incomplete", description: "Your session is frozen and saved responses are preserved.", lockMessage: "Resume finalization before any results are shown." }; }
function unavailableSurface(operation: Extract<SimulationDurableOperationState, { error: unknown }>, refusal: Readonly<{ otherSessionOpen: boolean; startError: unknown }>, close: () => void, goHome: () => void): SimulationSurfaceProjection {
  const closeAction: SimulationAction = { id: "close", label: "Close", onPress: close, variant: "secondary" };
  if (refusal.otherSessionOpen) return { state: "corrupt_state", title: "Another session is active", notice: { tone: "neutral", message: "Finish or resume your active session before starting Coding Mock Interview." }, actions: { primary: { id: "home", label: "Go to Home", onPress: goHome }, secondary: closeAction } };
  const offline = refusal.startError instanceof TrainingApplicationFailure && refusal.startError.code === "premium_entitlement_unavailable";
  return { state: operation.kind === "missing_draft" ? "missing_draft" : operation.kind === "version_mismatch" ? "version_mismatch" : operation.kind === "timer_recovery_failed" ? "timer_recovery_failed" : "corrupt_state", title: "Interview Simulation unavailable", notice: { tone: "error", message: offline ? "Reconnect to verify Premium access, then try again." : UNAVAILABLE_MESSAGE }, actions: { secondary: closeAction } };
}
function noop() {}
function confirmationSurface(projection: AlgorithmsSimulationProjection, cancel: () => void, confirm: () => void): SimulationSurfaceProjection { return { ...base(projection), state: "finish_confirmation", question: question(projection, responseFromProjection(projection)), confirmation: { title: "Action required", description: "Review this action before continuing.", secondary: { id: "cancel-confirmation", label: "Keep reviewing", onPress: cancel, variant: "secondary" }, primary: { id: "confirm:finish", label: "Finish simulation", onPress: confirm } } }; }
function pauseEndConfirmationSurface(projection: AlgorithmsSimulationProjection, keepWorking: () => void, leave: () => void, abandon: () => void): SimulationSurfaceProjection { return { ...base(projection), state: "pause_end_confirmation", question: question(projection, responseFromProjection(projection)), confirmation: { title: "Pause or end this session?", description: "Leave and resume later, or abandon it permanently. Answers already saved remain available.", dismiss: { id: "keep-working", label: "Keep working", onPress: keepWorking }, primary: { id: "keep-working", label: "Keep working", onPress: keepWorking }, secondary: { id: "leave-and-resume", label: "Leave and resume later", onPress: leave, variant: "secondary" }, destructive: { id: "end-simulation", label: "End simulation", onPress: abandon, variant: "destructive" } } }; }
function navigator(projection: AlgorithmsSimulationProjection) { return projection.navigator.map((item) => ({ occurrenceId: item.occurrenceId, answered: item.answered, flagged: item.flagged, state: item.current ? "current" as const : item.answered ? "answered" as const : "unanswered" as const })); }
function frozenNavigator(projection: AlgorithmsSimulationProjection) { return projection.navigator.map((item) => ({ occurrenceId: item.occurrenceId, answered: item.answered, state: "frozen" as const })); }
function question(projection: AlgorithmsSimulationProjection, response: SimulationResponse | null): SimulationQuestionProjection {
  const renderer = codingRenderer(projection);
  if (renderer.kind === "choice") {
    const selected = response?.kind === "choice" ? new Set(response.selectedOptionIds) : new Set<string>();
    return { prompt: projection.prompt, control: { kind: "choice", selectionMode: projection.interaction.interactionType === "choice_multiple" ? "multiple" : "single", options: renderer.options.map((option) => ({ id: option.id, label: option.text, selected: selected.has(option.id) })) } };
  }
  if (renderer.kind === "ordering") return { prompt: projection.prompt, control: { kind: "ordering", elements: renderer.elements.map((item) => ({ id: item.id, label: item.text })) } };
  const selected = response?.kind === "complexity" ? response.selectedValuesByDimension : {};
  return { prompt: projection.prompt, control: { kind: "complexity", dimensions: renderer.dimensions.map((item) => ({ id: item.id, label: item.id, selectedValues: selected[item.id], values: item.values.map((value) => ({ id: value.id, label: value.text })) })) } };
}

function responseFromProjection(projection: AlgorithmsSimulationProjection): SimulationResponse | null {
  const renderer = codingRenderer(projection);
  if (renderer.kind === "choice") return renderer.options.some((item) => item.selected) ? { kind: "choice", selectedOptionIds: renderer.options.filter((item) => item.selected).map((item) => item.id) } : null;
  if (renderer.kind === "ordering") return { kind: "ordering", orderedSubgoalIds: renderer.elements.map((item) => item.id) };
  const selected = Object.fromEntries(renderer.dimensions.flatMap((item) => item.selectedValues?.length ? [[item.id, [...item.selectedValues]]] : []));
  return Object.keys(selected).length ? { kind: "complexity", selectedValuesByDimension: selected } : null;
}

function applyResponseChange(current: SimulationResponse | null, projection: AlgorithmsSimulationProjection, change: SimulationResponseChange): SimulationResponse {
  const fallback = responseFromProjection(projection);
  if (change.kind === "choice") {
    const selected = new Set((current?.kind === "choice" ? current : fallback?.kind === "choice" ? fallback : { selectedOptionIds: [] }).selectedOptionIds);
    if (projection.interaction.interactionType === "choice_multiple") change.selected ? selected.add(change.optionId) : selected.delete(change.optionId);
    else { selected.clear(); if (change.selected) selected.add(change.optionId); }
    return { kind: "choice", selectedOptionIds: [...selected] };
  }
  if (change.kind === "ordering") {
    const values = [...(current?.kind === "ordering" ? current.orderedSubgoalIds : fallback?.kind === "ordering" ? fallback.orderedSubgoalIds : [])];
    const index = values.indexOf(change.elementId), target = index + (change.movement === "up" ? -1 : 1);
    if (index >= 0 && target >= 0 && target < values.length) [values[index], values[target]] = [values[target]!, values[index]!];
    return { kind: "ordering", orderedSubgoalIds: values };
  }
  const selectedValues = current?.kind === "complexity" ? current.selectedValuesByDimension : fallback?.kind === "complexity" ? fallback.selectedValuesByDimension : {};
  return { kind: "complexity", selectedValuesByDimension: toggleDimensionSelection(selectedValues, change.dimensionId, change.value) };
}

function isComplete(response: SimulationResponse | null, projection: AlgorithmsSimulationProjection): boolean {
  if (!response) return false;
  if (response.kind === "choice") return response.selectedOptionIds.length > 0;
  const renderer = codingRenderer(projection);
  if (response.kind === "ordering") return renderer.kind === "ordering" && response.orderedSubgoalIds.length === renderer.elements.length;
  return renderer.kind === "complexity" && renderer.dimensions.every((item) => (response.selectedValuesByDimension[item.id]?.length ?? 0) > 0);
}
type CodingRendererModel =
  | Readonly<{ kind: "choice"; options: readonly Readonly<{ id: string; text: string; selected: boolean }>[] }>
  | Readonly<{ kind: "ordering"; elements: readonly Readonly<{ id: string; text: string }>[] }>
  | Readonly<{ kind: "complexity"; dimensions: readonly Readonly<{ id: string; selectedValues?: readonly string[]; values: readonly Readonly<{ id: string; text: string }>[] }>[] }>;

function codingRenderer(projection: AlgorithmsSimulationProjection): CodingRendererModel {
  const model = projection.interaction.model;
  if (!model || typeof model !== "object" || !("renderer" in model)) throw new Error("Coding simulation interaction presentation is invalid.");
  const renderer = (model as { renderer?: unknown }).renderer;
  if (!renderer || typeof renderer !== "object" || !("kind" in renderer)) throw new Error("Coding simulation interaction presentation is invalid.");
  return renderer as CodingRendererModel;
}
function sameResponse(left: SimulationResponse | null, right: SimulationResponse | null) { return JSON.stringify(left) === JSON.stringify(right); }
function simulationPosition(projection: AlgorithmsSimulationProjection) { const label = `${projection.position.current} of ${projection.position.total}`; return { accessibilityLabel: `Question ${label}`, label }; }
