import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";
import { endBlockingGuestSession } from "../../features/account/activeSessionAdoptionBlock";
import { installKeyValueStorageForTests, MemoryKeyValueStorage, setActiveProfileLeaseForTests } from "../../infrastructure/storage/mmkvClient";
import { getActiveTrainingSession, getTrainingAttempts, getTrainingSessions } from "../../storage/repositories";
import { composeTrainingLifecycleUseCases } from "../bootstrap/trainingLifecycleComposition";
import { productionTrackAdmissionContext } from "../tracks/trackAdmissionContext";

const PROFILE = Object.freeze({ id: "00000000-0000-4000-8000-000000000051", kind: "guest" as const, accountId: null });
const TRACK_ID = "coding-interview-dsa-problem-solving" as const;

afterEach(() => installKeyValueStorageForTests(new MemoryKeyValueStorage()));

test("End session on the adoption block keeps the guest attempts and the session record, only closing the active session", async () => {
  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  setActiveProfileLeaseForTests(PROFILE);
  const lifecycle = composeTrainingLifecycleUseCases({
    sessionIds: { async create() { return "adoption-block-end-session"; } },
    premiumSessionAdmission: { async authorize() { return "allowed"; } },
  });
  const prepared = await lifecycle.startSession({ trackId: TRACK_ID, modeId: "coding-interview-learn-approach", request: { requestedLength: 10 } });
  const track = (await loadCanonicalRuntimeCatalog()).getTrack(TRACK_ID);
  const question = track.getQuestion(prepared.session.itemOrder[0]!.item.questionId);
  assert.ok(question);
  await lifecycle.submitPracticeResponse(question.answer);
  const attemptsBefore = (await getTrainingAttempts(productionTrackAdmissionContext)).value;
  assert.equal(attemptsBefore.length, 1);

  let synced = 0;
  const outcome = await endBlockingGuestSession({
    abandon: () => lifecycle.abandonActiveSession({ sessionId: prepared.session.id }),
    retrySync: async () => { synced += 1; return "synced"; },
  });

  assert.equal(outcome.kind, "ended");
  assert.equal(synced, 1, "the sync is retried automatically once the session is closed");
  assert.equal(await getActiveTrainingSession(productionTrackAdmissionContext), null, "the guest session no longer blocks adoption");
  assert.deepEqual((await getTrainingAttempts(productionTrackAdmissionContext)).value, attemptsBefore, "answers stay in the guest history");
  const stored = (await getTrainingSessions(productionTrackAdmissionContext)).value.find((candidate) => candidate.id === prepared.session.id);
  assert.equal(stored?.status, "abandoned");
});

test("End session refuses to close a different session than the one the user was shown", async () => {
  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  setActiveProfileLeaseForTests(PROFILE);
  const lifecycle = composeTrainingLifecycleUseCases({
    sessionIds: { async create() { return "adoption-block-wrong-session"; } },
    premiumSessionAdmission: { async authorize() { return "allowed"; } },
  });
  const prepared = await lifecycle.startSession({ trackId: TRACK_ID, modeId: "coding-interview-learn-approach", request: { requestedLength: 10 } });
  const outcome = await endBlockingGuestSession({ abandon: () => lifecycle.abandonActiveSession({ sessionId: "some-other-session" }), retrySync: async () => "synced" });
  assert.equal(outcome.kind, "failed");
  assert.equal((await getActiveTrainingSession(productionTrackAdmissionContext))?.id, prepared.session.id);
});
