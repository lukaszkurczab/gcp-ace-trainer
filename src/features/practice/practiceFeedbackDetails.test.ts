import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { approachChallengeDetailLines, detailItems, detailLines } from "./feedbackDetails";

test("structured Claude feedback renders explanatory text without leaking block metadata", () => {
  assert.deepEqual(detailLines({
    blocks: [
      { text: "First explanation.", type: "paragraph" },
      { text: "Second explanation.", type: "paragraph" },
    ],
  }), ["First explanation.", "Second explanation."]);
});

test("feedback detail projection keeps scalar and nested explanatory values", () => {
  assert.deepEqual(detailLines({ heading: "Why", notes: ["One", "Two"], score: 2 }), ["Why", "One", "Two", "2"]);
});

test("ACM details use authored Q1 teaching text, keep the selected reason outside and never render grade or option IDs", () => {
  assert.deepEqual(approachChallengeDetailLines({
    reason: "Chosen approach has unnecessary preprocessing.",
    details: {},
    approachExplanation: { reason: "Match work to reuse.", options: [{ text: "Scan once.", reason: "Every relevant value is visited." }] },
  }), ["Match work to reuse.", "Scan once.", "Every relevant value is visited."]);
  assert.deepEqual(approachChallengeDetailLines({
    reason: "Every relevant value is visited.", details: {},
    approachExplanation: { reason: "Match work to reuse.", options: [{ text: "Scan once.", reason: "Every relevant value is visited." }] },
  }), ["Match work to reuse.", "Scan once."], "Reason remains visible without repeating it inside Details");
});

test("ACM Q2 preserves the complete evaluated details", () => {
  assert.deepEqual(approachChallengeDetailLines({ reason: "Inspect the loop.", details: { time: "O(k)", additionalSpace: "O(1)" }, approachExplanation: null }), ["O(k)", "O(1)"]);
});

test("ACM authored Details retain string, array, structured lesson and ID-like prose instead of the legacy fallback", () => {
  const base = { reason: "Selected partial reason", approachExplanation: { reason: "Fallback reason", options: [{ text: "Fallback option", reason: "Fallback rationale" }] } };
  for (const [details, expected] of [
    ["Authored lesson acm-looks-like-id", ["Authored lesson acm-looks-like-id"]],
    [["First", "Second"], ["First", "Second"]],
    [{ blocks: [{ type: "paragraph", text: "Object lesson" }] }, ["Object lesson"]],
  ] as const) assert.deepEqual(approachChallengeDetailLines({ ...base, details }), expected);
  assert.deepEqual(approachChallengeDetailLines({ ...base, details: {} }), ["Fallback reason", "Fallback option", "Fallback rationale"]);
});

test("list, code and ordering blocks show their text and never the block type, code language or step identifiers", () => {
  assert.deepEqual(detailLines({ blocks: [{ items: ["One", "Two"], type: "bullet_list" }, { code: "open <a>", language: "pseudocode", type: "code" }] }), ["One", "Two", "open <a>"]);
  assert.deepEqual(detailLines({ causalRelations: [{ relation: "q1_find->q1_fix", why: "The fix depends on the finding." }] }), ["The fix depends on the finding."]);
});

test("no explanation line in the bundled banks is a bare identifier", () => {
  const directory = "src/content/generated/canonical-content";
  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    const feedback = (value as { feedback?: unknown }).feedback;
    if (feedback && typeof feedback === "object" && "details" in feedback) {
      for (const line of detailLines((feedback as { details: never }).details)) assert.doesNotMatch(line, /^[^\s:/]*(_|->)[^\s:/]*$/, `"${line}" is shown to the learner`);
    }
    Object.values(value).forEach(visit);
  };
  for (const file of readdirSync(directory)) if (file.endsWith(".json")) visit(JSON.parse(readFileSync(`${directory}/${file}`, "utf8")));
});

test("UI-62: an image block becomes an image with its alt text and never a raw path or the word image", () => {
  const image = { type: "image", assetId: "algorithms/x", alt: "Two rows." };
  const details = { blocks: [{ type: "paragraph", text: "Before." }, image, { type: "paragraph", text: "After." }] };
  assert.deepEqual(detailItems(details), ["Before.", image, "After."]);
  assert.deepEqual(detailItems([...detailItems(details)]), ["Before.", image, "After."], "projecting twice keeps the image");
  assert.deepEqual(detailLines(details), ["Before.", "After."]);
  assert.deepEqual(detailItems({ type: "image", assetId: "algorithms/x" }), [], "an image without alt text is not shown");
});

test("UI-62: every image block in the bundled banks has a shipped asset", () => {
  const directory = "src/content/generated/canonical-content";
  const registry = readFileSync("src/features/practice/FeedbackImage.tsx", "utf8");
  const assetIds = new Set<string>();
  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    if ((value as { type?: unknown }).type === "image") {
      const [item] = detailItems(value as never);
      assert.ok(item && typeof item !== "string", "image block carries an asset id and alt text");
      assetIds.add(item.assetId);
    }
    Object.values(value).forEach(visit);
  };
  for (const file of readdirSync(directory)) if (file.endsWith(".json")) visit(JSON.parse(readFileSync(`${directory}/${file}`, "utf8")));
  assert.ok(assetIds.size > 0);
  for (const id of assetIds) assert.ok(registry.includes(`"${id}": {`), `${id} is registered`);
});
