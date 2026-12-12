import { hasClaudeDueReview } from "../../../application/homePracticeProjection";
import assert from "node:assert/strict";
import test, { before } from "node:test";

import { getTrackDisplay } from "../../../domain";
import { contentPackageRuntimeOwner } from "../../../application/contentPackageRuntimeOwner";
import { buildPracticeSessionConfig } from "../../practice/sessionConfig";
import { homePlanPlacement, buildHomeTabModel, recommendationTopicId, type HomeRecommendationModel } from "./homeTabModel";

const trackId = "coding-interview-dsa-problem-solving" as const;
const base = {
  activeTrack: getTrackDisplay(trackId),
  dashboardError: null,
  hasTrackAttempts: false,
};

before(async () => {
  await contentPackageRuntimeOwner.verifyBundledPackages();
});

test("Coding Interview Home uses the canonical dashboard projection for guided practice", () => {
  const model = buildHomeTabModel({ ...base, algorithmsDashboard: { trackId, attemptCount: 0, dueReviewCount: 0, manualReviewCount: 0 } });
  assert.deepEqual(model.recommendations[0]?.action, { kind: "start_supported_mode", trackId, modeId: "coding-interview-guided-practice", nodeId: model.topicId });
  assert.equal(model.recommendations[0]?.enabled, true);
});

test("Coding Interview Home recommends due review from canonical counts", () => {
  const model = buildHomeTabModel({ ...base, algorithmsDashboard: { trackId, attemptCount: 2, dueReviewCount: 1, manualReviewCount: 0 } });
  assert.deepEqual(model.recommendations[0]?.action, { kind: "start_supported_mode", trackId, modeId: "coding-interview-weak-area-review", evidenceSources: ["due_queue"] });
  assert.equal(model.recommendations[0]?.enabled, true);
});

test("the due review recommended without a plan opens a valid Coding Interview session", () => {
  const model = buildHomeTabModel({ ...base, algorithmsDashboard: { trackId, attemptCount: 2, dueReviewCount: 1, manualReviewCount: 0 } });
  const action = model.recommendations[0]!.action;
  if (action.kind !== "start_supported_mode") throw new Error("fixture requires a review recommendation");
  const config = buildPracticeSessionConfig({ mode: action.modeId, reviewSource: "due_queue", source: "home", topicId: recommendationTopicId(action), trackId: action.trackId });
  assert.equal(config.mode, "coding-interview-weak-area-review");
  assert.equal(config.reviewSource, "due_queue");
});

test("Coding Interview Home routes an immediate manual request only when automatic work is not due", () => {
  const model = buildHomeTabModel({ ...base, algorithmsDashboard: { trackId, attemptCount: 2, dueReviewCount: 0, manualReviewCount: 1 } });
  assert.deepEqual(model.recommendations[0]?.action, { kind: "start_supported_mode", trackId, modeId: "coding-interview-weak-area-review", evidenceSources: ["due_queue"], reviewSource: "manual_request" });
  const dueWins = buildHomeTabModel({ ...base, algorithmsDashboard: { trackId, attemptCount: 2, dueReviewCount: 1, manualReviewCount: 1 } });
  assert.deepEqual(dueWins.recommendations[0]?.action, { kind: "start_supported_mode", trackId, modeId: "coding-interview-weak-area-review", evidenceSources: ["due_queue"] });
});

test("a short case keeps ready and unavailable plans visible below it", () => {
  for (const planKind of ["ready", "unavailable"] as const) {
    assert.equal(homePlanPlacement({hasActiveSession:false,hasPracticeRecommendation:true,planKind}), "secondary");
    assert.equal(homePlanPlacement({hasActiveSession:false,hasPracticeRecommendation:false,planKind}), "primary");
    assert.equal(homePlanPlacement({hasActiveSession:true,hasPracticeRecommendation:true,planKind}), "hidden");
  }
});
test("a plan without a snapshot stays hidden unless it needs a content review", () => {
  assert.equal(homePlanPlacement({hasActiveSession:false,hasPracticeRecommendation:false,planKind:"none"}), "hidden");
  assert.equal(homePlanPlacement({hasActiveSession:false,hasPracticeRecommendation:false,planKind:"none",planNeedsReview:true}), "primary");
  assert.equal(homePlanPlacement({hasActiveSession:true,hasPracticeRecommendation:false,planKind:"none",planNeedsReview:true}), "hidden");
});
test("legal due review, including a contrast obligation, outranks whole-case work", () => {
  const common = {enabled:true,icon:"practice",label:"Start",primaryLabel:"Start",tone:"primary",detail:"",title:""} as const;
  const singleCaseRecommendation: HomeRecommendationModel = {...common,action:{kind:"start_single_case",caseId:"case",nodeId:"node",decisionCount:3}};
  const dueReviewRecommendation: HomeRecommendationModel = {...common,action:{kind:"start_certification_due_review",trackId:"claude-certified-architect-professional-certification"}};
  const model = buildHomeTabModel({...base,activeTrack:getTrackDisplay("claude-certified-architect-professional-certification"),algorithmsDashboard:null,singleCaseRecommendation,dueReviewRecommendation});
  assert.equal(model.recommendations[0]?.action.kind,"start_certification_due_review");
});


test("Claude Home due action recognizes historical pins and timestamp offsets", () => {
  const claude = "claude-certified-architect-professional-certification";
  const entry = {trackId:claude,status:"active",dueAt:"2026-10-14T10:00:00+02:00",sourceItem:{trackId:claude,contentVersion:"historical",artifactSha256:"a".repeat(64)}} as import("../../../domain").ReviewQueueEntry;
  assert.equal(hasClaudeDueReview([entry],"2026-10-14T08:01:00.000Z"),true);
  assert.equal(hasClaudeDueReview([entry],"2026-10-14T07:59:00.000Z"),false);
  assert.equal(hasClaudeDueReview([{...entry,status:"completed"}],"2026-10-14T08:01:00.000Z"),false);
  assert.equal(hasClaudeDueReview([{...entry,trackId}],"2026-10-14T08:01:00.000Z"),false);
});
