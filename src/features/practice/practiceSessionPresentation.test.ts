import { hasReachedPracticeActionProjection } from "./practiceSessionPresentation";
import assert from "node:assert/strict";
import test from "node:test";

import i18n from "../../i18n";
import { TrainingApplicationFailure } from "../../application/trainingLifecycle";
import {
  allowsPracticeFeedback,
  allowsPracticeResponseEditing,
  isPracticeResponseOwnerCurrent,
  acceptPracticePrimaryActionActivation,
  buildPracticePrimaryActionIdentity,
  buildPracticeResponseControl,
  describeSessionPreparationFailure,
  getPracticePrimaryAction,
  isPracticeActionPending,
  noticeForPracticeOperation,
  practiceOptionCorrectnessValue,
  reconcilePracticeLocalResponse,
  reconcilePracticeChoiceSelection,
  isPracticeLocalResponseComplete,
  resolvePracticeLocalResponse,
  toggleDimensionSelection,
} from "./practiceSessionPresentation";
import type { PracticeDurableOperationState } from "../../application/trainingLifecycle";

test("Practice presentation never discloses feedback before the durable feedback boundary", () => {
  for (const phase of ["preparing", "unanswered", "submitting_before_journal", "submit_journal_failed", "commit_pending", "commit_materialization_failed", "commit_verification_failed", "recovery_required", "completing", "abandoning"] as const) {
    assert.equal(allowsPracticeFeedback(phase), false, phase);
  }
  for (const phase of ["feedback", "advancing", "advance_failed", "completed"] as const) {
    assert.equal(allowsPracticeFeedback(phase), true, phase);
  }
});

test("Practice presentation permits response edits before a journal exists", () => {
  assert.equal(allowsPracticeResponseEditing("unanswered"), true);
  assert.equal(allowsPracticeResponseEditing("submit_journal_failed"), true);
  for (const phase of ["preparing", "submitting_before_journal", "commit_pending", "commit_materialization_failed", "commit_verification_failed", "recovery_required", "feedback", "advancing", "advance_failed", "completed", "abandoning"] as const) {
    assert.equal(allowsPracticeResponseEditing(phase), false, phase);
  }
});

test("a response event queued for the previous item is rejected before the next render", () => {
  const owner = { current: "session-a\u0000occurrence-a\u0000question-a" as string | null };
  const capturedByOldHandler = owner.current!;
  // refresh() synchronously advances the owner ref before scheduling state/render.
  owner.current = "session-b\u0000occurrence-b\u0000question-b";
  assert.equal(isPracticeResponseOwnerCurrent(capturedByOldHandler, owner.current), false);
  assert.equal(isPracticeResponseOwnerCurrent(owner.current, owner.current), true);
});

test("Practice action model separates final feedback from the durable Finish command", () => {
  const feedbackTiming = "afterEachAnswer" as const;
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: false, isFinalPosition: false, phase: "unanswered" }), { enabled: false, label: "Check answer", loading: false });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "submitting_before_journal" }), { enabled: false, label: "Checking answer…", loading: true });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "submit_journal_failed" }), { enabled: true, label: "Try again", loading: false });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "commit_pending" }), { enabled: false, label: "Saving your answer…", loading: true });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "feedback" }), { enabled: true, label: "Next", loading: false });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: true, phase: "feedback" }), { enabled: true, label: "Finish session", loading: false });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "advance_failed" }), { enabled: true, label: "Try again", loading: false });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: false, isFinalPosition: true, phase: "completing" }), { enabled: false, label: "Finishing session…", loading: true });
  assert.equal(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: false, isFinalPosition: true, phase: "completion_failed" }), null);
});

test("Deferred feedback keeps the submit CTA and saving status aligned", () => {
  const feedbackTiming = "atSessionEnd" as const;
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "unanswered" }), { enabled: true, label: "Submit answer", loading: false });
  assert.deepEqual(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "submitting_before_journal" }), { enabled: false, label: "Saving your answer…", loading: true });
  assert.equal(getPracticePrimaryAction({ feedbackTiming, hasLocalResponse: true, isFinalPosition: false, phase: "feedback" })?.label, "Next");
});

test("Practice pending phases retain a stable unsafe-action lock", () => {
  for (const phase of ["submitting_before_journal", "commit_pending", "advancing", "abandoning"] as const) {
    assert.equal(isPracticeActionPending(phase), true, phase);
  }
  assert.equal(isPracticeActionPending("feedback"), false);
});

test("primary action carry-over guard blocks only fast phase changes and permits same-phase retries", () => {
  const identity = (phase: "unanswered" | "feedback" | "submit_journal_failed", actionLabel: string) => buildPracticePrimaryActionIdentity({
    actionLabel,
    itemId: "question-1",
    phase,
    sessionId: "session-1",
  });
  const submit = identity("unanswered", "Check answer");
  const next = identity("feedback", "Next");
  const retry = identity("submit_journal_failed", "Try again");

  const first = acceptPracticePrimaryActionActivation(null, submit, 1_000);
  assert.equal(first.accepted, true);
  const carriedTap = acceptPracticePrimaryActionActivation(first.lastAccepted, next, 1_399);
  assert.equal(carriedTap.accepted, false);
  assert.equal(carriedTap.lastAccepted, first.lastAccepted, "ignored taps do not become the new baseline");
  assert.equal(acceptPracticePrimaryActionActivation(first.lastAccepted, next, 1_400).accepted, true, "the 400ms boundary allows a distinct action");

  const firstRetry = acceptPracticePrimaryActionActivation(first.lastAccepted, retry, 1_100);
  assert.equal(firstRetry.accepted, false, "a different phase is suppressed inside the carry-over window");
  const retryBaseline = acceptPracticePrimaryActionActivation(first.lastAccepted, retry, 1_400);
  assert.equal(retryBaseline.accepted, true);
  assert.equal(acceptPracticePrimaryActionActivation(retryBaseline.lastAccepted, retry, 1_410).accepted, true, "same-phase retries remain allowed");
});

test("Practice operation notice mapping remains one family-neutral interpretation", () => {
  const error = (allowedAction: "submit_again" | "recover" | "retry_same_command") => ({ operation: "practice_submit" as const, durableState: "journal_durable" as const, retrySafety: "recovery_only" as const, allowedAction, prohibitedFallback: "No fallback." });
  const cases: readonly [PracticeDurableOperationState, { tone: "neutral" | "error" | "success"; message: string } | undefined][] = [
    [{ family: "practice", kind: "submitting_before_journal" }, { tone: "neutral", message: "Saving your answer…" }],
    [{ family: "practice", kind: "submit_journal_failed", error: error("submit_again") }, { tone: "error", message: "We couldn't save your response. Your current answer is still here." }],
    [{ family: "practice", kind: "commit_materialization_failed", error: error("recover") }, { tone: "error", message: "Your answer is saved on this device. Restore this question to continue." }],
    [{ family: "practice", kind: "recovery_required", error: error("recover") }, { tone: "error", message: "Restore the session before submitting another answer." }],
    [{ family: "practice", kind: "advancing" }, { tone: "neutral", message: "Opening the next question…" }],
    [{ family: "practice", kind: "advance_failed", error: { ...error("retry_same_command"), operation: "practice_advance" } }, { tone: "error", message: "Your answer is saved. Try opening the next question again." }],
    [{ family: "practice", kind: "verified_pending_clear", error: error("recover") }, { tone: "error", message: "Your answer is saved on this device. Restore this question to continue." }],
    [{ family: "practice", kind: "feedback" }, undefined],
    [{ family: "practice", kind: "feedback", reviewConflict: true }, { tone: "error", message: "Your answer is saved, but no review credit was applied because the review cycle changed." }],
  ];
  for (const [operation, expected] of cases) assert.deepEqual(noticeForPracticeOperation(operation), expected, operation.kind);
});

test("Durable recovery notices stay learner-facing in English and Polish", () => {
  const durableNotice = noticeForPracticeOperation({
    family: "practice",
    kind: "commit_materialization_failed",
    error: { operation: "practice_submit", durableState: "journal_durable", retrySafety: "recovery_only", allowedAction: "recover", prohibitedFallback: "No fallback." },
  });
  assert.ok(durableNotice);
  assert.equal(i18n.t(durableNotice.message, { lng: "en" }), "Your answer is saved on this device. Restore this question to continue.");
  assert.equal(i18n.t(durableNotice.message, { lng: "pl" }), "Twoja odpowiedź jest zapisana na tym urządzeniu. Przywróć pytanie, aby kontynuować.");

  const failureMessage = "Your answer is still saved on this device. We couldn't restore this question yet. Try recovery again.";
  assert.equal(i18n.t(failureMessage, { lng: "en" }), failureMessage);
  assert.equal(i18n.t(failureMessage, { lng: "pl" }), "Twoja odpowiedź nadal jest zapisana na tym urządzeniu. Nie udało się jeszcze przywrócić tego pytania. Spróbuj ponownie je odzyskać.");
  for (const locale of ["en", "pl"] as const) {
    assert.doesNotMatch(i18n.t(durableNotice.message, { lng: locale }), /LOCAL_OPERATION_FAILED|JOURNAL_/);
    assert.doesNotMatch(i18n.t(failureMessage, { lng: locale }), /LOCAL_OPERATION_FAILED|JOURNAL_/);
  }
});

test("Premium session preparation failures map to localized next steps", () => {
  const cases = [
    [new TrainingApplicationFailure("premium_entitlement_denied", "denied"), "Choose a free topic to continue.", "Wybierz bezpłatny temat, aby kontynuować."],
    [new TrainingApplicationFailure("premium_entitlement_unavailable", "unavailable"), "Reconnect to verify Premium access, then try again.", "Połącz się ponownie, aby zweryfikować dostęp Premium, a następnie spróbuj jeszcze raz."],
  ] as const;
  for (const [error, english, polish] of cases) {
    assert.equal(describeSessionPreparationFailure(error, (message) => i18n.t(message, { lng: "en" }), "generic fallback"), english);
    assert.equal(describeSessionPreparationFailure(error, (message) => i18n.t(message, { lng: "pl" }), "generic fallback"), polish);
    assert.doesNotMatch(describeSessionPreparationFailure(error, (message) => i18n.t(message, { lng: "en" }), "generic fallback"), /LOCAL_OPERATION_FAILED/u);
  }
});

test("Practice local choice selection survives only the same editable occurrence", () => {
  const current = Object.freeze({ sessionId: "session-1", occurrenceId: "occurrence-1", selectedOptionIds: Object.freeze(["A"]) });
  const sameFailedOccurrence = reconcilePracticeChoiceSelection({
    current,
    durableSelectedOptionIds: null,
    editable: allowsPracticeResponseEditing("submit_journal_failed"),
    occurrenceId: "occurrence-1",
    sessionId: "session-1",
  });
  assert.equal(sameFailedOccurrence, current);
  assert.deepEqual(sameFailedOccurrence.selectedOptionIds, ["A"]);

  const nextUnansweredOccurrence = reconcilePracticeChoiceSelection({
    current,
    durableSelectedOptionIds: null,
    editable: allowsPracticeResponseEditing("unanswered"),
    occurrenceId: "occurrence-2",
    sessionId: "session-1",
  });
  assert.deepEqual(nextUnansweredOccurrence, { sessionId: "session-1", occurrenceId: "occurrence-2", selectedOptionIds: [] });
});

test("Scoped local response preserves all authored control types for the same editable occurrence", () => {
  const responses = [
    { kind: "choice", selectedOptionIds: ["A"] },
    { kind: "ordering", orderedSubgoalIds: ["first", "second"] },
    { kind: "complexity", selectedValuesByDimension: { latency: ["low", "medium"] } },
  ] as const;
  for (const response of responses) {
    const current = Object.freeze({ occurrenceId: "occurrence-1", response, sessionId: "session-1" });
    const reconciled = reconcilePracticeLocalResponse({ current, durableResponse: null, editable: true, occurrenceId: "occurrence-1", sessionId: "session-1" });
    assert.equal(reconciled, current);
    assert.deepEqual(reconciled?.response, response);
  }
});

test("UI-64: each dimension holds one value and choosing another leaves the other dimensions alone", () => {
  const initial = Object.freeze({ time: Object.freeze(["O(1)"]), space: Object.freeze(["O(n)"]), updates: Object.freeze(["O(n)"]) });
  const replaced = toggleDimensionSelection(initial, "time", "O(log n)");
  assert.deepEqual(replaced, { time: ["O(log n)"], space: ["O(n)"], updates: ["O(n)"] });
  assert.deepEqual(toggleDimensionSelection(replaced, "time", "O(n)").time, ["O(n)"]);
  assert.deepEqual(toggleDimensionSelection(replaced, "time", "O(log n)"), { time: [], space: ["O(n)"], updates: ["O(n)"] });
  const savedWithSeveral = { time: ["O(1)", "O(log n)"] };
  assert.deepEqual(toggleDimensionSelection(savedWithSeveral, "time", "O(1)"), { time: ["O(1)"] });
});

test("UI-64: the answer can be checked only once every dimension has its value", () => {
  const values = [{ id: "a", text: "A" }, { id: "b", text: "B" }, { id: "c", text: "C" }, { id: "d", text: "D" }];
  const control = { interactionType: "complexity" as const, model: { kind: "complexity" as const, dimensions: ["time", "space", "updates"].map((id) => ({ id, values })) } };
  let selected = toggleDimensionSelection(toggleDimensionSelection({}, "time", "a"), "time", "b");
  selected = toggleDimensionSelection(selected, "space", "c");
  assert.equal(resolvePracticeLocalResponse({ kind: "complexity", selectedValuesByDimension: selected }, control), null);
  selected = toggleDimensionSelection(selected, "updates", "d");
  assert.deepEqual(resolvePracticeLocalResponse({ kind: "complexity", selectedValuesByDimension: selected }, control), { kind: "complexity", selectedValuesByDimension: { time: ["b"], space: ["c"], updates: ["d"] } });
});

test("Scoped local response resets when the session or occurrence identity changes", () => {
  const current = Object.freeze({ occurrenceId: "occurrence-1", response: { kind: "choice" as const, selectedOptionIds: ["A"] }, sessionId: "session-1" });
  assert.equal(reconcilePracticeLocalResponse({ current, durableResponse: null, editable: true, occurrenceId: "occurrence-2", sessionId: "session-1" }), null);
  assert.equal(reconcilePracticeLocalResponse({ current, durableResponse: null, editable: true, occurrenceId: "occurrence-1", sessionId: "session-2" }), null);
  assert.equal(reconcilePracticeLocalResponse({ current, durableResponse: null, editable: false, occurrenceId: "occurrence-1", sessionId: "session-1" }), null);
});

test("Scoped durable response is authoritative over an unsent local response", () => {
  const current = Object.freeze({ occurrenceId: "occurrence-1", response: { kind: "choice" as const, selectedOptionIds: ["A"] }, sessionId: "session-1" });
  const stored = { kind: "choice" as const, selectedOptionIds: ["B"] };
  assert.deepEqual(reconcilePracticeLocalResponse({ current, durableResponse: stored, editable: true, occurrenceId: "occurrence-1", sessionId: "session-1" }), {
    occurrenceId: "occurrence-1", response: stored, sessionId: "session-1",
  });
});

test("Practice durable choice response wins and response-less locked state clears", () => {
  const current = { sessionId: "session-1", occurrenceId: "occurrence-1", selectedOptionIds: ["A"] };
  assert.deepEqual(reconcilePracticeChoiceSelection({ current, durableSelectedOptionIds: ["B"], editable: false, occurrenceId: "occurrence-1", sessionId: "session-1" }), {
    sessionId: "session-1", occurrenceId: "occurrence-1", selectedOptionIds: ["B"],
  });
  assert.deepEqual(reconcilePracticeChoiceSelection({ current, durableSelectedOptionIds: null, editable: false, occurrenceId: "occurrence-1", sessionId: "session-1" }), {
    sessionId: "session-1", occurrenceId: "occurrence-1", selectedOptionIds: [],
  });
});

test("Practice response renderer consumes application feedback states without scoring in UI", () => {
  const control = buildPracticeResponseControl({
    choiceSelectionMode: "multiple",
    feedbackControls: [
      { id: "a", state: "incorrect" },
      { id: "b", state: "omitted_correct" },
      { id: "c", state: "correct" },
    ],
    localResponse: { kind: "choice", selectedOptionIds: ["a", "c"] },
    renderer: {
      interactionType: "choice_multiple",
      model: { renderer: { kind: "choice", options: [
        { id: "a", selected: true, text: "A" },
        { id: "b", selected: false, text: "B" },
        { id: "c", selected: true, text: "C" },
      ] } },
    },
  });
  assert.deepEqual(control, {
    interactionType: "choice_multiple",
    model: { kind: "choice", interactionType: "choice_multiple", selectionMode: "multiple", options: [
      { id: "a", state: "incorrect", text: "A" },
      { id: "b", state: "omitted_correct", text: "B" },
      { id: "c", state: "correct", text: "C" },
    ] },
  });
});

test("dimension response controls preserve each selected stable value ID", () => {
  const control = buildPracticeResponseControl({
    localResponse: { kind: "complexity", selectedValuesByDimension: { time: ["linear", "quadratic"] } },
    renderer: { interactionType: "complexity", model: { renderer: { kind: "complexity", dimensions: [{ id: "time", label: "Time", values: [{ id: "linear", text: "O(n)" }, { id: "quadratic", text: "O(n²)" }] }] } } },
  });
  assert.deepEqual(control, { interactionType: "complexity", model: { kind: "complexity", interactionType: "complexity", dimensions: [{ id: "time", label: "Time", values: [{ id: "linear", text: "O(n)" }, { id: "quadratic", text: "O(n²)" }], selectedValues: ["linear", "quadratic"] }] } });
});

test("Single-select feedback projects selected-correct and every remaining disabled state", () => {
  const control = buildPracticeResponseControl({
    choiceSelectionMode: "single",
    feedbackControls: [
      { id: "a", state: "correct" },
      { id: "b", state: "neutral" },
      { id: "c", state: "neutral" },
    ],
    localResponse: { kind: "choice", selectedOptionIds: ["a"] },
    renderer: {
      interactionType: "choice_single",
      model: { renderer: { kind: "choice", options: [
        { id: "a", selected: true, text: "A" },
        { id: "b", selected: false, text: "B" },
        { id: "c", selected: false, text: "C" },
      ] } },
    },
  });
  assert.deepEqual(control, {
    interactionType: "choice_single",
    model: { kind: "choice", interactionType: "choice_single", selectionMode: "single", options: [
      { id: "a", state: "correct", text: "A" },
      { id: "b", state: "not_selected", text: "B" },
      { id: "c", state: "not_selected", text: "C" },
    ] },
  });
});

test("The visible ordering is a complete response before the learner moves an element", () => {
  const control = buildPracticeResponseControl({
    localResponse: null,
    renderer: {
      interactionType: "ordering",
      model: { renderer: { kind: "ordering", elements: [
        { id: "first", text: "First" },
        { id: "second", text: "Second" },
      ] } },
    },
  });

  assert.deepEqual(resolvePracticeLocalResponse(null, control), {
    kind: "ordering",
    orderedSubgoalIds: ["first", "second"],
  });
  assert.deepEqual(
    resolvePracticeLocalResponse({ kind: "ordering", orderedSubgoalIds: ["second", "first"] }, control),
    { kind: "ordering", orderedSubgoalIds: ["second", "first"] },
  );
});

test("a multi-dimension value response is submittable only with a value in every dimension", () => {
  const renderer = {
    interactionType: "complexity",
    model: { renderer: { kind: "complexity", dimensions: [
      { id: "time", label: "Time", values: [{ id: "o_n", text: "O(n)" }, { id: "o_n2", text: "O(n^2)" }] },
      { id: "extra_space", label: "Extra space", values: [{ id: "o_1", text: "O(1)" }, { id: "o_n", text: "O(n)" }] },
    ] } },
  };
  const control = (localResponse: Parameters<typeof buildPracticeResponseControl>[0]["localResponse"]) => buildPracticeResponseControl({ localResponse, renderer });
  const one = { kind: "complexity", selectedValuesByDimension: { time: ["o_n"] } } as const;
  assert.equal(resolvePracticeLocalResponse(one, control(one)), null, "one of two dimensions keeps submit disabled");
  assert.equal(isPracticeLocalResponseComplete(one, control(one)), false);
  const cleared = { kind: "complexity", selectedValuesByDimension: { time: ["o_n"], extra_space: [] } } as const;
  assert.equal(resolvePracticeLocalResponse(cleared, control(cleared)), null, "a deselected dimension counts as empty");
  const both = { kind: "complexity", selectedValuesByDimension: { time: ["o_n"], extra_space: ["o_1"] } } as const;
  assert.deepEqual(resolvePracticeLocalResponse(both, control(both)), both);
  assert.equal(getPracticePrimaryAction({ feedbackTiming: "afterEachAnswer", hasLocalResponse: resolvePracticeLocalResponse(one, control(one)) !== null, isFinalPosition: false, phase: "unanswered" })?.enabled, false);
  assert.equal(getPracticePrimaryAction({ feedbackTiming: "afterEachAnswer", hasLocalResponse: resolvePracticeLocalResponse(both, control(both)) !== null, isFinalPosition: false, phase: "unanswered" })?.enabled, true);
});

test("a choice response with every option deselected is not submittable", () => {
  const control = buildPracticeResponseControl({
    localResponse: null,
    renderer: { interactionType: "choice_single", model: { renderer: { kind: "choice", options: [{ id: "a", text: "A", selected: false }] } } },
  });
  assert.equal(resolvePracticeLocalResponse({ kind: "choice", selectedOptionIds: [] }, control), null);
  assert.deepEqual(resolvePracticeLocalResponse({ kind: "choice", selectedOptionIds: ["a"] }, control), { kind: "choice", selectedOptionIds: ["a"] });
});

test("Practice feedback labels distinguish selection from correctness", () => {
  assert.equal(practiceOptionCorrectnessValue("neutral"), undefined);
  assert.equal(practiceOptionCorrectnessValue("selected"), "Selected");
  assert.equal(practiceOptionCorrectnessValue("correct"), "Selected, correct");
  assert.equal(practiceOptionCorrectnessValue("incorrect"), "Selected, incorrect");
  assert.equal(practiceOptionCorrectnessValue("omitted_correct"), "Correct answer, not selected");
  assert.equal(practiceOptionCorrectnessValue("not_selected"), "Not selected");
});

test("Practice checked semantics include only answers the learner selected", async () => {
  const { practiceOptionIsSelected } = await import("./practiceSessionPresentation");
  assert.equal(practiceOptionIsSelected("neutral"), false);
  assert.equal(practiceOptionIsSelected("not_selected"), false);
  assert.equal(practiceOptionIsSelected("omitted_correct"), false);
  assert.equal(practiceOptionIsSelected("selected"), true);
  assert.equal(practiceOptionIsSelected("correct"), true);
  assert.equal(practiceOptionIsSelected("incorrect"), true);
});

test("an equivalent timer refresh releases the action lock without accepting a stale occurrence or response", () => {
  const pending = { session: { id: "case-1" }, occurrenceId: "step-b", operation: { kind: "feedback" }, response: { value: "b" } };
  assert.equal(hasReachedPracticeActionProjection(pending, structuredClone(pending)), true);
  assert.equal(hasReachedPracticeActionProjection(pending, { ...pending, occurrenceId: "step-a" }), false);
  assert.equal(hasReachedPracticeActionProjection(pending, { ...pending, response: null }), false);
  assert.equal(hasReachedPracticeActionProjection(pending, { ...pending, operation: { kind: "submitting" } }), false);
});
