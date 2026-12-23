import assert from "node:assert/strict";
import test, { before } from "node:test";

import { contentPackageRuntimeOwner } from "./contentPackageRuntimeOwner";
import type { ReviewQueueEntry } from "../domain";
import { loadPracticeReadData, type PracticeReadPorts } from "./practiceReadModels";

const TRACK_ID = "coding-interview-dsa-problem-solving" as const;

/** Attribution saved with an answer to a question that is in the current bank. */
function currentUnitRefs() {
  const question = contentPackageRuntimeOwner.getPreparedDiscovery(TRACK_ID).track.questions[0]!;
  return [
    { axisId: "node", nodeId: question.nodeId, role: "primary" as const },
    { axisId: "mental_unit", nodeId: question.mentalUnitId, role: "primary" as const },
  ];
}

before(async () => {
  await contentPackageRuntimeOwner.verifyBundledPackages();
});

test("explicit practice routes skip the stored-track read and do not load reviews for roadmap/setup", async () => {
  let activeTrackReads = 0;
  let trainingAttemptReads = 0;
  let reviewReads = 0;
  const ports: PracticeReadPorts = {
    getActiveTrackId: async () => {
      activeTrackReads += 1;
      return "google-cloud-associate-cloud-engineer";
    },
    getReviewQueueItems: async () => {
      reviewReads += 1;
      return { ok: true, value: [] };
    },
    getTrainingAttempts: async () => {
      trainingAttemptReads += 1;
      return { ok: true, value: [] };
    },
  };

  const data = await loadPracticeReadData({ requestedTrackId: TRACK_ID }, ports);

  assert.equal(data.activeTrackId, TRACK_ID);
  assert.deepEqual(data.trainingAttempts, []);
  assert.equal(data.hasReviewEvidence, false);
  assert.equal(activeTrackReads, 0);
  assert.equal(trainingAttemptReads, 1);
  assert.equal(reviewReads, 0);
});

test("Hub review evidence is limited to due entries of the active track whose unit is still in the bank", async () => {
  const resolution = contentPackageRuntimeOwner.getPreparedDiscovery(TRACK_ID);
  const item = {
    contentVersion: resolution.track.contentVersion,
    questionId: "practice-item",
    artifactSha256: resolution.track.artifactSha256,
    trackId: TRACK_ID,
  } as const;
  const dueReview: ReviewQueueEntry = {
    consecutiveAfterDueSuccesses: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    dueAt: "2026-01-01T00:00:00.000Z",
    id: "review-due",
    persistent: true,
    reasons: ["incorrect"],
    sourceAttemptId: "attempt-1",
    sourceItem: item,
    sourceSessionId: "session-1",
    taxonomyOrSkillRefs: currentUnitRefs(),
    trackId: TRACK_ID,
  };
  const futureReview: ReviewQueueEntry = { ...dueReview, dueAt: "2099-01-01T00:00:00.000Z", id: "review-future" };
  const previousBank = { ...item, contentVersion: "previous-bank", artifactSha256: "e".repeat(64) };
  const staleReview: ReviewQueueEntry = {
    ...dueReview,
    id: "review-stale",
    sourceItem: previousBank,
    taxonomyOrSkillRefs: [{ axisId: "node", nodeId: "retired", role: "primary" }, { axisId: "mental_unit", nodeId: "retired-unit", role: "primary" }],
  };
  const wrongTrackReview: ReviewQueueEntry = {
    ...dueReview,
    id: "review-wrong-track",
    trackId: "google-cloud-associate-cloud-engineer",
  };
  const ports: PracticeReadPorts = {
    getActiveTrackId: async () => TRACK_ID,
    getReviewQueueItems: async () => ({ ok: true, value: [futureReview, staleReview, dueReview] }),
    getTrainingAttempts: async () => ({ ok: true, value: [] }),
  };

  const excludedData = await loadPracticeReadData({ includeReviews: true, now: Date.parse("2026-01-02T00:00:00.000Z") }, {
    ...ports,
    getReviewQueueItems: async () => ({ ok: true, value: [futureReview, staleReview, wrongTrackReview] }),
  });
  assert.equal(excludedData.hasReviewEvidence, false);

  const data = await loadPracticeReadData({ includeReviews: true, now: Date.parse("2026-01-02T00:00:00.000Z") }, ports);

  assert.equal(data.hasReviewEvidence, true);
  assert.equal(data.reviewSource, "due_queue");

  // UI-56: after a bank update the saved review still belongs to a unit of the new bank.
  const afterBankUpdate = await loadPracticeReadData({ includeReviews: true, now: Date.parse("2026-01-02T00:00:00.000Z") }, {
    ...ports,
    getReviewQueueItems: async () => ({ ok: true, value: [staleReview, { ...dueReview, sourceItem: previousBank }] }),
  });
  assert.equal(afterBankUpdate.reviewSource, "due_queue");
});

test("Hub exposes a future manual request immediately and prefers due_queue when both exist", async () => {
  const resolution = contentPackageRuntimeOwner.getPreparedDiscovery(TRACK_ID);
  const sourceItem = { trackId: TRACK_ID, questionId: "manual-question", contentVersion: resolution.track.contentVersion, artifactSha256: resolution.track.artifactSha256 };
  const manual: ReviewQueueEntry = {
    id: "review:manual", trackId: TRACK_ID, sourceAttemptId: "attempt:manual", sourceSessionId: "session:manual", sourceItem,
    taxonomyOrSkillRefs: currentUnitRefs(), reasons: ["scheduled_retrieval", "manual_mark"], manualRequestId: `manual:${"f".repeat(64)}`,
    dueAt: "2099-01-01T00:00:00.000Z", createdAt: "2026-01-01T00:00:00.000Z", consecutiveAfterDueSuccesses: 0,
    persistent: false, policyVersion: "bizq04-v1", stage: "retention7", status: "active",
  };
  const ports: PracticeReadPorts = {
    getActiveTrackId: async () => TRACK_ID,
    getReviewQueueItems: async () => ({ ok: true, value: [manual] }),
    getTrainingAttempts: async () => ({ ok: true, value: [] }),
  };
  const manualOnly = await loadPracticeReadData({ includeReviews: true, now: Date.parse("2026-01-02T00:00:00.000Z") }, ports);
  assert.equal(manualOnly.hasReviewEvidence, true);
  assert.equal(manualOnly.reviewSource, "manual_request");
  const dueWins = await loadPracticeReadData({ includeReviews: true, now: Date.parse("2100-01-02T00:00:00.000Z") }, ports);
  assert.equal(dueWins.reviewSource, "due_queue");
});

test("a missing stored track stays an explicit empty selection", async () => {
  const data = await loadPracticeReadData({}, {
    getActiveTrackId: async () => null,
    getReviewQueueItems: async () => ({ ok: true, value: [] }),
    getTrainingAttempts: async () => ({ ok: true, value: [] }),
  });

  assert.equal(data.activeTrackId, null);
  assert.equal(data.hasReviewEvidence, false);
  assert.deepEqual(data.trainingAttempts, []);
});

test("practice read surfaces storage issues instead of treating a partial read as empty", async () => {
  const ports: PracticeReadPorts = {
    getActiveTrackId: async () => TRACK_ID,
    getReviewQueueItems: async () => ({ ok: true, value: [] }),
    getTrainingAttempts: async () => ({
      ok: true,
      value: [],
      issues: [{ key: "training-attempts", message: "attempt index was incomplete", operation: "read" }],
    }),
  };

  await assert.rejects(
    loadPracticeReadData({ requestedTrackId: TRACK_ID }, ports),
    { name: "StorageReadError", message: "Unable to read training attempts." },
  );
});
