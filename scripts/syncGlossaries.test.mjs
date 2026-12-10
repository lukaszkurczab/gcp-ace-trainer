import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { run } from "./syncGlossaries.mjs";

const glossary = (trackId) => JSON.stringify({ schemaVersion: "patternly-glossary-v1", trackId, terms: [{ termId: "heap", term: "Heap", aliases: ["heap"], definition: "A tree-based structure.", sourceRef: "https://example.com/heap" }] });

function fixture(files) {
  const root = mkdtempSync(path.join(tmpdir(), "glossary-sync-"));
  const source = path.join(root, "content", "content", "glossaries");
  mkdirSync(source, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(source, name), text);
  return { contentRoot: path.join(root, "content"), targetDir: path.join(root, "target") };
}

test("sync copies validated glossaries and check then passes", () => {
  const options = fixture({ "track-a.json": glossary("track-a") });
  assert.deepEqual(run("sync", options).files, ["track-a.json"]);
  assert.equal(readFileSync(path.join(options.targetDir, "track-a.json"), "utf8"), glossary("track-a"));
  assert.equal(run("check", options).files.length, 1);
});

test("check fails when the bundle differs or has a file the source lacks", () => {
  const options = fixture({ "track-a.json": glossary("track-a") });
  run("sync", options);
  writeFileSync(path.join(options.targetDir, "track-a.json"), glossary("track-a") + " ");
  assert.throws(() => run("check", options), /differ from CONTENT: track-a\.json/u);
  run("sync", options);
  writeFileSync(path.join(options.targetDir, "stale.json"), glossary("stale"));
  assert.throws(() => run("check", options), /stale\.json \(not in source\)/u);
});

test("an invalid glossary is refused before anything is written", () => {
  const options = fixture({ "track-a.json": glossary("other-track") });
  assert.throws(() => run("sync", options), /trackId: must equal track-a/u);
});
