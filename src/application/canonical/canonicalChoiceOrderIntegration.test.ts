import type { TrainingAttempt } from "../../domain";
import assert from "node:assert/strict";
import test from "node:test";
import { createCanonicalTrainingFamilyRuntime } from "../canonicalTrainingFamilyComposition";
import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";
import { advanceTrainingSession, createTrainingSession, type TrainingSession } from "../../domain";
import { createContentSessionPlanFingerprint } from "../../content/application/contentSessionIdentity";
import { buildCanonicalInteractionViewModel } from "./canonicalInteractionPresentation";
import { installMemoryStorage } from "../../testing/journalTestSupport";
import { installKeyValueStorageForTests } from "../../infrastructure/storage/mmkvClient";
import { commitSessionCompletion, commitTrainingOutcome, commitTrainingSessionAdvance, commitTrainingSessionStart } from "../learningMutations";
import { getReviewQueueItems, getTrainingAttempts, getTrainingSessions } from "../../storage";
import { isCanonicalOptionOrder, prepareCanonicalOptionOrder } from "./canonicalOptionOrder";
import { scoreCanonicalQuestion } from "../../content/canonical/questionScoring";
import { productionTrackAdmissionContext } from "../tracks/trackAdmissionContext";
import { canonicalInteractionRegistry } from "../../content/canonical/interactions/registry";


import { correctCanonicalResponse } from "../../testing/sessionPlanTestSupport";

const NOW = "2026-10-02T12:00:00.000Z";
const catalogPromise = loadCanonicalRuntimeCatalog();

test("actual GCP practice choice orders vary between session identities and survive durable resume unchanged", async () => {
  const storage = installMemoryStorage();
  const track = (await catalogPromise).getTrack("google-cloud-associate-cloud-engineer");
  const runtime = createCanonicalTrainingFamilyRuntime(track);
  const prepare = (sessionId: string) => runtime.prepare({ trackId: track.trackId, modeId: "certification-focus-practice", request: { sessionId, requestedLength: 10 }, attempts: [], reviews: [], now: NOW });
  const first = await prepare("bizq01-choice-order:first");
  const second = await prepare("bizq01-choice-order:second");
  for (const session of [first.session, second.session]) for (const [index, occurrence] of session.itemOrder.entries()) assert.equal(occurrence.occurrenceId, `${session.id}:occurrence:${index}`);
  // SEL-HYBRID-01: the session id also seeds question selection, so different sessions get different plans.
  assert.notDeepEqual(first.session.itemOrder.map((entry) => entry.item), second.session.itemOrder.map((entry) => entry.item));
  const orders = (session: typeof first.session) => session.itemOrder.map((entry) => session.optionOrderByOccurrence[entry.occurrenceId]);
  assert.notDeepEqual(orders(first.session), orders(second.session), "different session seeds must not always expose source option order");
  assert.deepEqual((await prepare(first.session.id)).session, first.session);
  await commitTrainingSessionStart({ session: first.session, draft: null, createdAt: NOW });
  installKeyValueStorageForTests(storage);
  const resumed = (await getTrainingSessions(productionTrackAdmissionContext)).value.find((session) => session.id === first.session.id)!;
  assert.deepEqual(resumed, first.session);
  await runtime.validateResume({ session: resumed, draft: null });
  const occurrence = resumed.itemOrder[0]!;
  const question = track.getQuestion(occurrence.item.questionId)!;
  const vm = buildCanonicalInteractionViewModel(question, null, resumed.optionOrderByOccurrence[occurrence.occurrenceId]);
  const model = vm.model as { renderer: { kind: string; options: readonly { id: string }[] } };
  assert.equal(model.renderer.kind, "choice");
  assert.deepEqual(model.renderer.options.map((option) => option.id), resumed.optionOrderByOccurrence[occurrence.occurrenceId]);
});

// GCP Diagnostic: a plan without reinsertion slots (Focus reinserts missed questions since 04.12.2026).
test("resume accepts a fingerprint-bound legal choice permutation without requiring regeneration", async () => {
  const track = (await catalogPromise).getTrack("google-cloud-associate-cloud-engineer");
  const runtime = createCanonicalTrainingFamilyRuntime(track);
  const { session } = await runtime.prepare({ trackId: track.trackId, modeId: "certification-diagnostic-baseline", request: { sessionId: "bizq01-choice-permutation", requestedLength: 40 }, attempts: [], reviews: [], now: NOW });
  const occurrence = session.itemOrder[0]!;
  const order = [...session.optionOrderByOccurrence[occurrence.occurrenceId]!].reverse();
  const optionOrderByOccurrence = { ...session.optionOrderByOccurrence, [occurrence.occurrenceId]: order };
  const base = createTrainingSession({ ...session, optionOrderByOccurrence, taxonomyVersion: undefined, planFingerprint: undefined });
  const permuted = createTrainingSession({ ...base, taxonomyVersion: "canonical-content-v1", planFingerprint: await createContentSessionPlanFingerprint({ ...base, taxonomyVersion: "canonical-content-v1" }) });
  await runtime.validateResume({ session: permuted, draft: null });
  assert.deepEqual(permuted.optionOrderByOccurrence[occurrence.occurrenceId], order);
});

async function refingerprint(session: TrainingSession): Promise<TrainingSession> {
  const base = createTrainingSession({ ...session, taxonomyVersion: undefined, planFingerprint: undefined });
  return createTrainingSession({ ...base, taxonomyVersion: "canonical-content-v1", planFingerprint: await createContentSessionPlanFingerprint({ ...base, taxonomyVersion: "canonical-content-v1" }) });
}

test("all current actual items preserve control membership, ID answers and non-choice order without exposing an answer to the ranker", async () => {
  const catalog = await catalogPromise;
  const interactionCounts = new Map<string, number>();
  let observedQuestionCount = 0;
  for (const trackId of catalog.tracks) {
    const track = catalog.getTrack(trackId);
    for (const question of track.questions) {
      observedQuestionCount += 1;
      const interactionType = question.interaction.type;
      interactionCounts.set(interactionType, (interactionCounts.get(interactionType) ?? 0) + 1);
      const seed = `actual:${trackId}:${question.questionId}`;
      const order = prepareCanonicalOptionOrder(question, seed, track);
      assert.equal(isCanonicalOptionOrder(question, order), true, question.questionId);
      assert.equal(Object.isFrozen(order), true);
      assert.deepEqual(prepareCanonicalOptionOrder(question, seed, track), order);
      assert.equal(isCanonicalOptionOrder(question, [...order, "foreign"]), false);
      assert.equal(isCanonicalOptionOrder(question, new Array(order.length)), false);
      if (question.interaction.type !== "choice_single" && question.interaction.type !== "choice_multiple") {
        const expected = question.interaction.type === "ordering"
          ? question.interaction.elements.map((element) => element.elementId)
          : question.interaction.dimensions.map((dimension) => dimension.dimensionId);
        assert.deepEqual(order, expected);
        if (order.length > 1) assert.equal(isCanonicalOptionOrder(question, [...order].reverse()), false);
        continue;
      }
      const sourceIds = question.interaction.options.map((option) => option.optionId);
      assert.deepEqual([...order].sort(), [...sourceIds].sort());
      assert.equal(isCanonicalOptionOrder(question, [...order].reverse()), true);
      assert.equal(isCanonicalOptionOrder(question, order.map((id, index) => index === 0 ? "foreign" : id)), false);
      assert.equal(isCanonicalOptionOrder(question, order.map((id, index) => index === 0 ? order[1]! : id)), false);
      assert.deepEqual(prepareCanonicalOptionOrder({ ...question, interaction: { ...question.interaction, options: [...question.interaction.options].reverse() }, answer: null } as unknown as typeof question, seed, track), order);
      const vm = buildCanonicalInteractionViewModel(question, question.answer, order);
      const model = vm.model as { renderer: { kind: string; options: readonly { id: string; selected: boolean }[] }; accessibility: { controls: readonly { id: string }[] } };
      assert.equal(model.renderer.kind, "choice");
      assert.deepEqual(model.renderer.options.map((option) => option.id), order);
      const selected = model.renderer.options.filter((option) => option.selected).map((option) => option.id);
      const response = question.interaction.type === "choice_single" ? { type: "choice_single", optionId: selected[0] } : { type: "choice_multiple", optionIds: selected };
      assert.equal(scoreCanonicalQuestion(question, response).kind, "correct");
      assert.deepEqual(model.accessibility.controls.map((control) => control.id), order);
    }
  }
  assert.deepEqual([...interactionCounts.keys()].sort(), ["choice_multiple", "choice_single", "complexity", "decision_matrix", "ordering"]);
  assert.equal(canonicalInteractionRegistry.has("approach_choice"), true, "paired approach challenges have a handler outside ordinary canonical pools");
  for (const [interactionType, count] of interactionCounts) assert.ok(count > 0, `${interactionType} has current items`);
  assert.equal(observedQuestionCount, catalog.tracks.reduce((total, trackId) => total + catalog.getTrack(trackId).questions.length, 0));
});

test("all real 34 practice modes and canonical simulation profiles prepare valid frozen orders with unchanged question selection", async () => {
  const catalog = await catalogPromise;
  let modes = 0, simulations = 0;
  for (const trackId of catalog.tracks) {
    const track = catalog.getTrack(trackId), runtime = createCanonicalTrainingFamilyRuntime(track);
    for (const mode of track.modes) {
      const question = track.getPool(mode.modeId)[0]!;
      const sourceItem = { trackId, questionId: question.questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 };
      const reviews = mode.selection.kind === "evidence_conditioned" ? [{ id: `review:${trackId}`, trackId, sourceAttemptId: "prior", sourceSessionId: "prior", sourceItem, taxonomyOrSkillRefs: [], reasons: ["incorrect" as const], dueAt: NOW, createdAt: NOW, consecutiveAfterDueSuccesses: 0, persistent: true }] : [];
      const prepared = await runtime.prepare({ trackId, modeId: mode.modeId, request: { sessionId: `modes:${trackId}:${mode.modeId}`, requestedLength: mode.defaultRequestedLength, ...(mode.selection.kind === "evidence_conditioned" ? { reviewSource: "due_queue" } : {}) }, attempts: practicedUnitAttempts(track, mode), reviews, now: NOW });
      await runtime.validateResume({ session: prepared.session, draft: null });
      for (const occurrence of prepared.session.itemOrder) assert.equal(isCanonicalOptionOrder(track.getQuestion(occurrence.item.questionId)!, prepared.session.optionOrderByOccurrence[occurrence.occurrenceId]), true);
      modes += 1;
    }
    for (const profile of track.simulationProfiles ?? []) {
      const input = { trackId, modeId: profile.modeId, request: { sessionId: `sim:first:${trackId}`, scope: { simulationProfileId: profile.profileId } }, attempts: [], reviews: [], now: NOW };
      const first = await runtime.prepare(input), second = await runtime.prepare({ ...input, request: { ...input.request, sessionId: `sim:second:${trackId}` } });
      await runtime.validateResume(first); await runtime.validateResume(second);
      assert.deepEqual(first.session.itemOrder.map((entry) => entry.item), second.session.itemOrder.map((entry) => entry.item));
      const choices = first.session.itemOrder.filter((entry) => "options" in track.getQuestion(entry.item.questionId)!.interaction);
      if (choices.length > 0) assert.notDeepEqual(choices.map((entry) => first.session.optionOrderByOccurrence[entry.occurrenceId]), second.session.itemOrder.filter((entry) => "options" in track.getQuestion(entry.item.questionId)!.interaction).map((entry) => second.session.optionOrderByOccurrence[entry.occurrenceId]));
      simulations += 1;
    }
  }
  assert.deepEqual({ modes, simulations }, { modes: 34, simulations: 6 });
});

// GCP Diagnostic: a plan without reinsertion slots (Focus reinserts missed questions since 04.12.2026).
test("legacy source orders remain valid; malformed orders, stale pins and unstored permutation changes fail resume", async () => {
  const track = (await catalogPromise).getTrack("google-cloud-associate-cloud-engineer"), runtime = createCanonicalTrainingFamilyRuntime(track);
  const { session } = await runtime.prepare({ trackId: track.trackId, modeId: "certification-diagnostic-baseline", request: { sessionId: "choice-guards", requestedLength: 40 }, attempts: [], reviews: [], now: NOW });
  const legacyOrders = Object.fromEntries(session.itemOrder.map((entry) => [entry.occurrenceId, (track.getQuestion(entry.item.questionId)!.interaction as { options: readonly { optionId: string }[] }).options.map((option) => option.optionId)]));
  await runtime.validateResume({ session: await refingerprint({ ...session, optionOrderByOccurrence: legacyOrders }), draft: null });
  const occurrence = session.itemOrder[0]!, original = session.optionOrderByOccurrence[occurrence.occurrenceId]!;
  await assert.rejects(runtime.validateResume({ session: { ...session, optionOrderByOccurrence: { ...session.optionOrderByOccurrence, [occurrence.occurrenceId]: [...original].reverse() } }, draft: null }), /fingerprint/);
  for (const order of [original.slice(1), original.map((id, index) => index === 0 ? "foreign" : id)]) {
    await assert.rejects(runtime.validateResume({ session: await refingerprint({ ...session, optionOrderByOccurrence: { ...session.optionOrderByOccurrence, [occurrence.occurrenceId]: order } }), draft: null }), /option-order|option order/);
  }
  const missing = { ...session.optionOrderByOccurrence }; delete missing[occurrence.occurrenceId];
  for (const orders of [missing, { ...session.optionOrderByOccurrence, foreign: original }]) await assert.rejects(runtime.validateResume({ session: { ...session, optionOrderByOccurrence: orders }, draft: null }), /option-order|option order/);
  await assert.rejects(runtime.validateResume({ session: { ...session, artifactSha256: "f".repeat(64) }, draft: null }));
});

test("actual Coding conditional repeat retains the source prepared order after three durable intervening answers and rebind", async () => {
  const storage = installMemoryStorage();
  const track = (await catalogPromise).getTrack("coding-interview-dsa-problem-solving"), runtime = createCanonicalTrainingFamilyRuntime(track);
  let { session } = await runtime.prepare({ trackId: track.trackId, modeId: "coding-interview-custom-practice", request: { sessionId: "choice-repeat", requestedLength: 10 }, attempts: [], reviews: [], now: NOW });
  const slot = session.conditionalReinsertSlots![0]!, source = session.itemOrder[0]!;
  const sourceOrder = session.optionOrderByOccurrence[source.occurrenceId]!;
  assert.ok(slot.exactSourceBranch);
  assert.deepEqual(slot.exactSourceBranch.optionOrder, sourceOrder);
  const branchBad = { ...slot, exactSourceBranch: { ...slot.exactSourceBranch, optionOrder: slot.exactSourceBranch.optionOrder.map((id, index) => index === 0 ? "foreign" : id) } };
  await assert.rejects(runtime.validateResume({ session: await refingerprint({ ...session, conditionalReinsertSlots: [branchBad, ...session.conditionalReinsertSlots!.slice(1)] }), draft: null }), /option-order|reinsertion branch/);
  const ordinaryBad = { ...slot, ordinaryBranch: { ...slot.ordinaryBranch, optionOrder: [...slot.ordinaryBranch.optionOrder].reverse() } };
  await assert.rejects(async () => runtime.validateResume({ session: await refingerprint({ ...session, conditionalReinsertSlots: [ordinaryBad, ...session.conditionalReinsertSlots!.slice(1)] }), draft: null }), /option-order|option order|exactly match/);
  await commitTrainingSessionStart({ session, draft: null, createdAt: NOW });
  for (let index = 0; index < 4; index += 1) {
    const question = track.getQuestion(session.itemOrder[index]!.item.questionId)!;
    // Only the missed source must be a choice; the seeded plan mixes the intervening types.
    if (index === 0) assert.equal(question.interaction.type, "choice_single");
    const correct = (question.answer as { optionId: string }).optionId;
    const wrong = index === 0 ? (question.interaction as { options: readonly { optionId: string }[] }).options.find((option) => option.optionId !== correct)!.optionId : "";
    const outcome = await runtime.submitPractice({ session, response: index === 0 ? { type: "choice_single", optionId: wrong } : correctCanonicalResponse(question), attempts: (await getTrainingAttempts(productionTrackAdmissionContext)).value, reviews: (await getReviewQueueItems(productionTrackAdmissionContext)).value, now: NOW });
    await commitTrainingOutcome({ attempt: outcome.attempt, session: outcome.session, reviews: outcome.reviewMutations.filter((mutation) => mutation.kind === "upsert").map((mutation) => mutation.entry), createdAt: NOW });
    session = advanceTrainingSession(outcome.session);
    await commitTrainingSessionAdvance(session, NOW);
  }
  assert.equal(session.itemOrder[4]!.occurrenceId, slot.exactSourceBranch.occurrence.occurrenceId);
  assert.deepEqual(session.optionOrderByOccurrence[session.itemOrder[4]!.occurrenceId], sourceOrder);
  installKeyValueStorageForTests(storage);
  const resumed = (await getTrainingSessions(productionTrackAdmissionContext)).value.find((entry) => entry.id === session.id)!;
  await runtime.validateResume({ session: resumed, draft: null });
  assert.deepEqual(resumed, session);
  assert.equal((await getTrainingAttempts(productionTrackAdmissionContext)).value.length, 4);
});

test("MC becomes reachable through completed canonical sessions and real persisted history without changing selection policy", async () => {
  const catalog = await catalogPromise;
  for (const [trackId, modeId] of [["coding-interview-dsa-problem-solving", "coding-interview-learn-approach"], ["claude-certified-architect-professional-certification", "certification-focus-practice"]]) {
    const storage = installMemoryStorage();
    const track = catalog.getTrack(trackId!), runtime = createCanonicalTrainingFamilyRuntime(track), mode = track.getMode(modeId!);
    let encountered = false;
    const bound = Math.ceil(track.getPool(mode.modeId).length / mode.defaultRequestedLength);
    for (let round = 1; round <= bound && !encountered; round += 1) {
      let { session } = await runtime.prepare({ trackId: track.trackId, modeId: mode.modeId, request: { sessionId: `mc-history:${trackId}:${round}`, requestedLength: mode.defaultRequestedLength }, attempts: (await getTrainingAttempts(productionTrackAdmissionContext)).value, reviews: (await getReviewQueueItems(productionTrackAdmissionContext)).value, now: NOW });
      encountered = session.itemOrder.some((entry) => track.getQuestion(entry.item.questionId)!.interaction.type === "choice_multiple");
      await commitTrainingSessionStart({ session, draft: null, createdAt: NOW });
      for (let index = 0; index < session.actualLength; index += 1) {
        const response = track.getQuestion(session.itemOrder[index]!.item.questionId)!.answer;
        const outcome = await runtime.submitPractice({ session, response, attempts: (await getTrainingAttempts(productionTrackAdmissionContext)).value, reviews: (await getReviewQueueItems(productionTrackAdmissionContext)).value, now: NOW });
        await commitTrainingOutcome({ attempt: outcome.attempt, session: outcome.session, reviews: outcome.reviewMutations.filter((mutation) => mutation.kind === "upsert").map((mutation) => mutation.entry), createdAt: NOW });
        session = outcome.session;
        if (index < session.actualLength - 1) { session = advanceTrainingSession(session); await commitTrainingSessionAdvance(session, NOW); }
      }
      const finalized = await runtime.finalizePractice({ session, attempts: (await getTrainingAttempts(productionTrackAdmissionContext)).value, now: NOW });
      await commitSessionCompletion(finalized.session, finalized.result, NOW);
      installKeyValueStorageForTests(storage);
      if (encountered) console.log(`MC_REACHABLE ${trackId} completedRound=${round}`);
    }
    assert.equal(encountered, true, `${trackId} must not exclude MC from its actual eligible pool`);
  }
});

/** Mixed Practice (practiced units) needs prior attempts in three units of its pool. */
function practicedUnitAttempts(track: { trackId: string; contentVersion: string; artifactSha256: string; getPool(modeId: string): readonly { questionId: string; mentalUnitId: string }[] }, mode: { modeId: string; selection: { kind: string } }): TrainingAttempt<unknown>[] {
  if (mode.selection.kind !== "practiced_units") return [];
  const pool = track.getPool(mode.modeId);
  const units = [...new Set(pool.map((question) => question.mentalUnitId))].slice(0, 3);
  return units.map((unit, index) => ({ trackId: track.trackId, modeId: "certification-focus-practice", item: { trackId: track.trackId, questionId: pool.find((question) => question.mentalUnitId === unit)!.questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 }, committedAt: `2025-12-0${index + 1}T00:00:00.000Z` }) as unknown as TrainingAttempt<unknown>);
}
