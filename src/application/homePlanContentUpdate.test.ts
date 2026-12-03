import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultGoal, normalizeLearningPlan } from "../domain";
import { requireGoalPolicy } from "../domain/tracks/trackGoalPolicies";
import { installMemoryStorage } from "../testing/journalTestSupport";
import { saveGoalSnapshot, saveLearningPlanAtomically } from "../storage/repositories";
import { ExactContentArtifactUnavailableError } from "./trainingLifecycle/contracts";
import { HomePlanSnapshotReader, type HomePlanSnapshotReaderDependencies } from "./homePlanSnapshotReader";
import { readLearningPlanInputSnapshot } from "../storage/repositories/learningPlanInputSnapshot";
import { productionTrackAdmissionContext } from "./tracks/trackAdmissionContext";

const TRACK = "coding-interview-dsa-problem-solving";
const OLD = { contentVersion: "coding-interview-dsa-problem-solving-0004", artifactSha256: "3".repeat(64) };
const CURRENT = { contentVersion: "coding-interview-dsa-problem-solving-0005", artifactSha256: "5".repeat(64) };
const request = { trackId: TRACK, now: "2026-12-03T12:00:00.000Z" } as const;

async function persistStalePlan(): Promise<void> {
  installMemoryStorage();
  const policy = requireGoalPolicy(TRACK);
  const goal = await saveGoalSnapshot(createDefaultGoal(policy), null, policy);
  const plan = normalizeLearningPlan({
    schemaVersion: 1, planId: "plan:proposal:1:1", trackId: TRACK, goalRevision: goal.revision, status: "accepted", timezone: "Europe/Warsaw",
    ...OLD, acceptedTarget: { meaning: "event", targetDate: "2026-12-31" },
    createdAt: "2026-10-01T15:51:25.993Z", updatedAt: "2026-10-01T15:51:25.993Z", planRevision: 1, commandId: "command-1",
    slots: [{ slotId: "proposal-slot:v1:mon:18-00", day: "mon", localTime: "18:00", sessionLength: 10 }],
  } as never);
  saveLearningPlanAtomically({ policy, plan, expectedGoalRevision: goal.revision, expectedPlanStorageRevision: null } as never);
}

function reader(overrides: Partial<HomePlanSnapshotReaderDependencies>): HomePlanSnapshotReader {
  return new HomePlanSnapshotReader({
    readInputs: (trackId, policy) => readLearningPlanInputSnapshot(trackId, policy, productionTrackAdmissionContext),
    resolveExactArtifact: async (identity) => { throw new ExactContentArtifactUnavailableError({ ...identity }); },
    resolveCurrentArtifact: async () => CURRENT,
    ...overrides,
  });
}

test("a plan pinned to content that the app no longer contains offers the updated-plan review", async () => {
  // P0.2-RECHECK 03.12.2026: an account plan pinned to an older bank showed a retryable
  // "learning package could not be checked" error instead of moving to the current bank.
  await persistStalePlan();
  const snapshot = await reader({}).read(request);
  assert.equal(snapshot.kind, "none");
  if (snapshot.kind === "none") {
    assert.equal(snapshot.guidance.home.primary.kind, "review_updated_plan");
    assert.equal(snapshot.goal?.record.trackId, TRACK);
  }
});

test("an unknown content failure or a missing current artifact stays a package error", async () => {
  await persistStalePlan();
  assert.deepEqual(await reader({ resolveExactArtifact: async () => { throw new Error("catalog read failed"); } }).read(request), { kind: "unavailable", trackId: TRACK, reason: "package_error" });
  assert.deepEqual(await reader({ resolveCurrentArtifact: async () => { throw new Error("no current bank"); } }).read(request), { kind: "unavailable", trackId: TRACK, reason: "package_error" });
  assert.deepEqual(await reader({ resolveCurrentArtifact: async () => OLD }).read(request), { kind: "unavailable", trackId: TRACK, reason: "package_error" });
});
