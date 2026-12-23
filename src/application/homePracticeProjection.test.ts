import assert from "node:assert/strict";
import test, { before } from "node:test";

import type { ReviewQueueEntry, TrackId } from "../domain";
import { contentPackageRuntimeOwner } from "./contentPackageRuntimeOwner";
import type { HomePlanSnapshot } from "./homePlanSnapshotReader";
import { projectHomePractice } from "./homePracticeProjection";

const NOW = "2026-12-04T10:00:00.000Z";
const CERTIFICATION_TRACKS: readonly TrackId[] = [
  "google-cloud-associate-cloud-engineer",
  "aws-certified-solutions-architect-associate",
  "microsoft-azure-administrator-associate-az-104",
  "microsoft-azure-ai-fundamentals-ai-901",
];

before(async () => {
  await contentPackageRuntimeOwner.verifyBundledPackages();
});

function reviewEntries(trackId: TrackId, dueAts: readonly string[]): ReviewQueueEntry[] {
  const track = contentPackageRuntimeOwner.getPreparedDiscovery(trackId).track;
  return dueAts.map((dueAt, index) => {
    const question = track.questions[index]!;
    return {
      id: `review-${trackId}-${index}`,
      trackId,
      sourceAttemptId: `attempt-${index}`,
      sourceSessionId: "session-1",
      sourceItem: { trackId, questionId: question.questionId, contentVersion: track.contentVersion, artifactSha256: track.artifactSha256 },
      taxonomyOrSkillRefs: [{ axisId: "node", nodeId: question.nodeId }, { axisId: "mental_unit", nodeId: question.mentalUnitId! }],
      reasons: ["incorrect"],
      dueAt,
      createdAt: "2026-12-01T10:00:00.000Z",
      consecutiveAfterDueSuccesses: 0,
      persistent: true,
      policyVersion: "bizq04-v1",
      stage: "repair24",
      status: "active",
    } satisfies ReviewQueueEntry;
  });
}

function project(trackId: TrackId, reviews: readonly ReviewQueueEntry[], homePlan: HomePlanSnapshot | null = null) {
  return projectHomePractice({ trackId, attempts: [], reviews, now: NOW, activeSession: null, homePlan });
}

test("every certification track without a ready plan puts due reviews first on Today", () => {
  for (const trackId of CERTIFICATION_TRACKS) {
    const reviews = reviewEntries(trackId, ["2026-12-03T10:00:00.000Z", "2026-12-04T10:00:00.000Z", "2026-12-05T10:00:00.000Z"]);
    assert.deepEqual(project(trackId, reviews), { kind: "due", trackId, dueCount: 2 }, trackId);
  }
});

test("upcoming reviews alone do not replace new practice on Today", () => {
  for (const trackId of CERTIFICATION_TRACKS) {
    assert.deepEqual(project(trackId, reviewEntries(trackId, ["2026-12-05T10:00:00.000Z"])), { kind: "none" }, trackId);
    assert.deepEqual(project(trackId, []), { kind: "none" }, trackId);
  }
});

test("a ready learning plan keeps scheduling the due review itself", () => {
  const trackId = "aws-certified-solutions-architect-associate" as const;
  const reviews = reviewEntries(trackId, ["2026-12-03T10:00:00.000Z"]);
  const readyPlan = { kind: "ready", dueReviewCount: 1 } as unknown as HomePlanSnapshot;
  assert.deepEqual(project(trackId, reviews, readyPlan), { kind: "none" });
  const unavailablePlan = { kind: "unavailable" } as unknown as HomePlanSnapshot;
  assert.deepEqual(project(trackId, reviews, unavailablePlan), { kind: "due", trackId, dueCount: 1 });
});

test("an active session keeps priority over due reviews", () => {
  const trackId = "google-cloud-associate-cloud-engineer" as const;
  const reviews = reviewEntries(trackId, ["2026-12-03T10:00:00.000Z"]);
  const result = projectHomePractice({ trackId, attempts: [], reviews, now: NOW, activeSession: { status: "active" } as never, homePlan: null });
  assert.deepEqual(result, { kind: "none" });
});

test("completed review cycles are not due", () => {
  const trackId = "microsoft-azure-administrator-associate-az-104" as const;
  const [entry] = reviewEntries(trackId, ["2026-12-03T10:00:00.000Z"]);
  assert.deepEqual(project(trackId, [{ ...entry!, status: "completed", completedAt: "2026-12-03T11:00:00.000Z" }]), { kind: "none" });
});

test("Coding and Design tracks keep their own Today recommendation owners", () => {
  for (const trackId of ["coding-interview-dsa-problem-solving", "backend-system-design-interview"] as const) {
    assert.equal(project(trackId, []).kind, "none", trackId);
  }
});
