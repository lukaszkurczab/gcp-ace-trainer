import assert from "node:assert/strict";
import test from "node:test";
import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";
import { contentPackageRuntimeOwner } from "../contentPackageRuntimeOwner";
import { installMemoryStorage } from "../../testing/journalTestSupport";
import { installKeyValueStorageForTests } from "../../infrastructure/storage/mmkvClient";
import { commitTrainingSessionStart } from "../learningMutations";
import { composeTrainingLifecycleUseCases } from "../bootstrap/trainingLifecycleComposition";
import { getForegroundSessionTimerFacade, getTrainingLifecycleUseCases } from "../trainingLifecycle";
import { getDesignInterviewPracticeProjection, submitDesignInterviewPracticeResponse, type DesignInterviewPracticeProjection } from "../design-interview/designInterviewSessionFacade";
import { getCertificationPracticeProjection, submitCertificationPracticeResponse, type CertificationPracticeProjection } from "../certification/certificationSessionFacade";
import { scoreCanonicalQuestion } from "../../content/canonical/questionScoring";
import { getTrainingAttempts } from "../../storage/repositories";
import { projectCanonicalQuestionInSessionOrder } from "./canonicalOptionOrder";
import { productionTrackAdmissionContext } from "../tracks/trackAdmissionContext";


const NOW = "2026-10-05T12:00:00.000Z";
const CASES = [
  { trackId: "object-oriented-design-interview", modeId: "design-interview-learn-framework", projection: getDesignInterviewPracticeProjection, submit: submitDesignInterviewPracticeResponse },
  { trackId: "google-cloud-associate-cloud-engineer", modeId: "certification-focus-practice", projection: getCertificationPracticeProjection, submit: submitCertificationPracticeResponse },
] as const;

for (const config of CASES) test(`${config.trackId} actual practice facade presents persisted choice order across submit and memory rebind`, async () => {
  const familyId = config.trackId === "google-cloud-associate-cloud-engineer" ? "certification" : "design_interview";
  const resolved = await contentPackageRuntimeOwner.resolveForDiscovery(config.trackId, familyId);
  assert.ok(resolved.planningPolicyIdentity, "planning policy uses its own exact successor pin");
  const { runtime } = resolved;
  const track = (await loadCanonicalRuntimeCatalog()).getTrack(config.trackId);
  for (const correct of [false, true]) {
    const storage = installMemoryStorage();
    // The session id seeds both the plan and option order; use the first id whose opening
    // single-choice occurrence shows a non-source order (the precondition asserted below).
    let sessionId = "", session: Awaited<ReturnType<typeof runtime.prepare>>["session"] | undefined;
    for (let attempt = 0; attempt < 20 && !session; attempt += 1) {
      const candidateId = `bizq24-ui-order:${config.trackId}:${attempt}`;
      const candidate = (await runtime.prepare({ trackId: config.trackId, modeId: config.modeId, request: { sessionId: candidateId, requestedLength: 10 }, attempts: [], reviews: [], now: NOW })).session;
      const opening = track.getQuestion(candidate.itemOrder[0]!.item.questionId)!;
      if (opening.interaction.type === "choice_single" && JSON.stringify(candidate.optionOrderByOccurrence[candidate.itemOrder[0]!.occurrenceId]) !== JSON.stringify(opening.interaction.options.map(o => o.optionId))) { sessionId = candidateId; session = candidate; }
    }
    assert.ok(session, "a seeded session with a non-source opening choice order exists");
    await runtime.validateResume({ session, draft: null });
    const occurrence = session.itemOrder[0]!;
    const question = track.getQuestion(occurrence.item.questionId)!;
    assert.equal(question.interaction.type, "choice_single");
    assert.equal(question.answer.type, "choice_single");
    if (question.interaction.type !== "choice_single" || question.answer.type !== "choice_single") throw new Error("Expected actual single-choice fixture");
    const sourceSnapshot = JSON.stringify(question);
    const savedOrder = session.optionOrderByOccurrence[occurrence.occurrenceId]!;
    assert.notDeepEqual(savedOrder, question.interaction.options.map(o => o.optionId), "Fixture must distinguish saved and source order");
    await commitTrainingSessionStart({ session, draft: null, createdAt: NOW });
    const dependencies = {
      wallClock: { now: () => NOW },
      sessionIds: { create: async () => sessionId },
      // Memory-only application tests: no account, provider, device or Premium proof.
      premiumSessionAdmission: { authorize: async () => "allowed" as const },
    };
    composeTrainingLifecycleUseCases(dependencies);
    await getForegroundSessionTimerFacade().initialize(session);
    const before = await config.projection();
    assert.equal(before.feedback, null);
    const visibleIds = (projection: CertificationPracticeProjection | DesignInterviewPracticeProjection) => {
      if (!("interaction" in projection)) {
        assert.equal(projection.question.interaction.type, "choice_single");
        return projection.question.interaction.options.map((option) => option.optionId);
      }
      assert.equal(projection.interaction.interactionType, "choice_single");
      const renderer = projection.interaction.model as { renderer: { options: readonly { id: string }[] } };
      return renderer.renderer.options.map((option) => option.id);
    };
    assert.deepEqual(visibleIds(before), savedOrder, "Actual facade and production UI adapter must consume saved occurrence order");
    assert.deepEqual(visibleIds(await config.projection()), savedOrder, "Rerender must not regenerate order");
    if (config.trackId === "google-cloud-associate-cloud-engineer") {
      assert.equal("answer" in before.question, false);
      assert.equal("feedback" in before.question, false);
      if (!("interaction" in before.question)) throw new Error("Certification projection must expose the safe choice shape.");
      assert.equal(before.question.interaction.type, "choice_single");
    }
    const acceptedOptionId = question.answer.optionId;
    const optionId = correct ? acceptedOptionId : question.interaction.options.find(o => o.optionId !== acceptedOptionId)!.optionId;
    const response = { type: "choice_single" as const, optionId };
    assert.equal(scoreCanonicalQuestion(question, response).kind, correct ? "correct" : "incorrect");
    await config.submit(response);
    const attempts = (await getTrainingAttempts(productionTrackAdmissionContext)).value;
    assert.equal(attempts.length, 1);
    assert.deepEqual(attempts[0]!.response, response);
    installKeyValueStorageForTests(storage);
    composeTrainingLifecycleUseCases(dependencies);
    await getTrainingLifecycleUseCases().resumeActiveSession();
    const after = await config.projection();
    assert.deepEqual(visibleIds(after), savedOrder);
    assert.equal(after.feedback?.result, correct ? "correct" : "incorrect");
    if (!correct) assert.equal(after.feedback?.messages?.some(m => m.targetId === optionId), true, "Authored feedback remains bound to selected stable ID");
    assert.deepEqual(after.session.optionOrderByOccurrence, session.optionOrderByOccurrence);
    assert.equal(JSON.stringify(question), sourceSnapshot, "Canonical source object remains unchanged");
  }
});

test("saved-order projection preserves ID scoring and feedback for actual single/multiple choices and rejects invalid plans", async () => {
  const catalog = await loadCanonicalRuntimeCatalog();
  const questions = catalog.tracks.flatMap(id => catalog.getTrack(id).questions);
  for (const type of ["choice_single", "choice_multiple"] as const) {
    const question = questions.find(q => q.interaction.type === type)!;
    assert(question);
    if (question.interaction.type !== "choice_single" && question.interaction.type !== "choice_multiple") throw new Error("Expected actual choice");
    const source = JSON.stringify(question);
    const order = question.interaction.options.map(o => o.optionId).reverse();
    const projected = projectCanonicalQuestionInSessionOrder(question, order);
    assert(projected.interaction.type === "choice_single" || projected.interaction.type === "choice_multiple");
    assert.deepEqual(projected.interaction.options.map(o => o.optionId), order);
    assert.equal(Object.isFrozen(projected), true);
    assert.equal(Object.isFrozen(projected.interaction.options), true);
    assert.equal(projected.answer, question.answer);
    assert.equal(projected.feedback, question.feedback);
    const response = question.answer.type === "choice_single" ? { type: "choice_single" as const, optionId: question.answer.optionId } : question.answer.type === "choice_multiple" ? { type: "choice_multiple" as const, optionIds: question.answer.optionIds } : null;
    assert(response);
    assert.deepEqual(scoreCanonicalQuestion(projected, response), scoreCanonicalQuestion(question, response));
    for (const invalid of [undefined, [], [...order, "foreign"], order.map(() => order[0]), order.map((id, i) => i ? id : "foreign"), new Array(order.length)]) assert.throws(() => projectCanonicalQuestionInSessionOrder(question, invalid), /Saved control order is unavailable/);
    assert.equal(JSON.stringify(question), source);
  }
});

test("non-choice projection retains the exact declared order and source object", async () => {
  const catalog = await loadCanonicalRuntimeCatalog();
  const questions = catalog.tracks.flatMap(id => catalog.getTrack(id).questions);
  for (const type of ["ordering", "complexity", "decision_matrix"] as const) {
    const question = questions.find(q => q.interaction.type === type)!;
    assert(question, `Actual ${type} question exists`);
    const interaction = question.interaction;
    if (interaction.type === "choice_single" || interaction.type === "choice_multiple") throw new Error("Expected non-choice fixture");
    const order = interaction.type === "ordering" ? interaction.elements.map(e => e.elementId) : interaction.dimensions.map(d => d.dimensionId);
    assert.equal(projectCanonicalQuestionInSessionOrder(question, order), question);
    assert.throws(() => projectCanonicalQuestionInSessionOrder(question, [...order, "foreign"]), /Saved control order is unavailable/);
  }
});
