import assert from "node:assert/strict";
import { before, test } from "node:test";

import { contentPackageRuntimeOwner } from "../../application/contentPackageRuntimeOwner";
import { getTracks } from "../../domain";
import { buildCertificationPracticeResumeRoute, buildDesignInterviewPracticeResumeRoute, buildPracticeSessionConfig } from "./sessionConfig";

before(async () => { await contentPackageRuntimeOwner.verifyBundledPackages(); });

test("every node mode practises the chosen Premium topic of the bundled package and resumes on it", async () => {
  let checked = 0;
  for (const { id: trackId, familyId } of getTracks()) {
    const { track } = contentPackageRuntimeOwner.getPreparedDiscovery(trackId);
    for (const mode of track.modes) {
      if (mode.selection.kind !== "node") continue;
      const freeNodeId = mode.selection.nodeId;
      const nodeId = track.questions.find((question) => question.nodeId !== freeNodeId)!.nodeId;
      const feedbackMode = mode.feedbackTiming.kind === "learner_selectable" ? "afterEachAnswer" as const : undefined;
      const route = buildPracticeSessionConfig({ feedbackMode, mode: mode.modeId as never, topicId: nodeId, trackId });
      assert.equal(route.nodeId, nodeId, `${trackId}/${mode.modeId} names the topic`);
      assert.equal(buildPracticeSessionConfig({ feedbackMode, mode: mode.modeId as never, topicId: freeNodeId, trackId }).nodeId, undefined);

      const { runtime } = await contentPackageRuntimeOwner.resolveForPreparation({ trackId, familyId, modeId: mode.modeId, nodeId });
      const prepared = await runtime.prepare({ trackId, modeId: mode.modeId, request: { sessionId: "premium-topic-session", nodeId, requestedLength: route.sessionLength, feedbackMode: route.feedbackMode }, sessions: [], attempts: [], reviews: [], now: "2026-12-25T10:00:00.000Z" });
      assert.ok(prepared.session.itemOrder.length > 0);
      assert.ok(prepared.session.itemOrder.every(({ item }) => track.getQuestion(item.questionId)?.nodeId === nodeId), `${trackId}/${mode.modeId} stays in the topic`);
      await runtime.validateResume({ session: prepared.session, draft: null });
      if (familyId === "certification") assert.equal(buildCertificationPracticeResumeRoute(prepared.session).topicId, nodeId);
      if (familyId === "design_interview") assert.equal(buildDesignInterviewPracticeResumeRoute(prepared.session).topicId, nodeId);
      await assert.rejects(runtime.prepare({ trackId, modeId: mode.modeId, request: { sessionId: "premium-topic-session", nodeId: "no_such_topic", requestedLength: route.sessionLength }, sessions: [], attempts: [], reviews: [], now: "2026-12-25T10:00:00.000Z" }), /requested practice topic is unavailable/);
      checked += 1;
    }
  }
  assert.ok(checked >= getTracks().length);
});
