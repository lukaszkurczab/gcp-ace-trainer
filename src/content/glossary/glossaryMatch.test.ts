import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { aliasPattern, findAliasOccurrence, MAX_GLOSSARY_HIGHLIGHTS, planGlossarySegments } from "./glossaryMatch";
import type { GlossaryTerm } from "./glossaryTypes";

const term = (termId: string, aliases: string[]): GlossaryTerm => ({ termId, term: termId, aliases, definition: "d", sourceRef: "https://example.com" });

// The same cases as CONTENT tests/glossary-contract.test.mjs ("alias matching is whole-word; acronyms are case-sensitive").
test("alias matching agrees with CONTENT aliasPattern on the shared cases", () => {
  assert.deepEqual(findAliasOccurrence("Which are SLIs here?", "SLIs"), { index: 10, length: 4 });
  assert.equal(findAliasOccurrence("Which are slis here?", "SLIs"), null);
  assert.equal(findAliasOccurrence("ASLI value", "SLI"), null);
  assert.equal(findAliasOccurrence("The Amortized cost", "amortized cost")?.index, 4);
  assert.equal(findAliasOccurrence("amortizedcost", "amortized cost"), null);
  assert.equal(findAliasOccurrence("SLI1", "SLI"), null);
  assert.equal(aliasPattern("SLI").flags, "u");
  assert.equal(aliasPattern("stack").flags, "iu");
});

test("parity with the CONTENT contract on every bundled DSA alias, when the CONTENT checkout has the contract", () => {
  const candidates = [process.env.PATTERNLY_CONTENT_ROOT, path.resolve("../patternly-content")].filter((value): value is string => Boolean(value));
  const file = candidates.map((root) => path.join(root, "scripts/content/glossary-contract.mjs")).find((candidate) => { try { readFileSync(candidate); return true; } catch { return false; } });
  if (!file) return; // G1 is not merged into CONTENT master yet; run with PATTERNLY_CONTENT_ROOT pointing at a checkout that has it.
  const glossary = JSON.parse(readFileSync(path.resolve("src/content/generated/glossaries/coding-interview-dsa-problem-solving.json"), "utf8")) as { terms: GlossaryTerm[] };
  return import(file).then((contract: { aliasPattern: (alias: string) => RegExp }) => {
    const samples = ["Use a Hash map; the SLI of a stack-based approach.", "amortized and Amortised, BFS/DFS (dfs) and DP.", "", "x".repeat(20)];
    for (const entry of glossary.terms) for (const alias of entry.aliases) for (const sample of [...samples, `before ${alias} after`, `${alias.toUpperCase()}`, alias.toLowerCase()]) {
      const content = contract.aliasPattern(alias).exec(sample);
      const app = findAliasOccurrence(sample, alias);
      assert.equal(app?.index ?? -1, content?.index ?? -1, `${alias} in "${sample}"`);
      assert.equal(app?.length ?? 0, content?.[0].length ?? 0, `${alias} length in "${sample}"`);
    }
  });
});

test("only the first occurrence of each term is underlined", () => {
  const [prompt] = planGlossarySegments(["A stack and another stack."], [term("stack", ["stack"])]);
  assert.deepEqual(prompt, [{ text: "A " }, { text: "stack", termId: "stack" }, { text: " and another stack." }]);
});

test("prompt first, then constraints; a term found in the prompt is not repeated in the constraints", () => {
  const plan = planGlossarySegments(["Uses a heap.", "The heap holds a queue."], [term("heap", ["heap"]), term("queue", ["queue"])]);
  assert.deepEqual(plan[0]?.map((segment) => segment.termId), [undefined, "heap", undefined]);
  assert.deepEqual(plan[1]?.filter((segment) => segment.termId).map((segment) => segment.text), ["queue"]);
});

test("at most three underlined terms per question, earliest first", () => {
  const terms = ["alpha", "beta", "gamma", "delta"].map((id) => term(id, [id]));
  const [segments] = planGlossarySegments(["delta alpha beta gamma"], terms);
  assert.equal(MAX_GLOSSARY_HIGHLIGHTS, 3);
  assert.deepEqual(segments?.filter((segment) => segment.termId).map((segment) => segment.text), ["delta", "alpha", "beta"]);
});

test("overlapping aliases keep the earlier, then the longer match; nothing matches inside a word", () => {
  const terms = [term("hash-map", ["hash map"]), term("map", ["map"])];
  const [segments] = planGlossarySegments(["Use a hash map, not a bitmap."], terms);
  assert.deepEqual(segments?.filter((segment) => segment.termId).map((segment) => [segment.termId, segment.text]), [["hash-map", "hash map"]]);
});

test("text without a match, or without terms, stays one plain segment", () => {
  assert.deepEqual(planGlossarySegments(["Nothing here."], [term("heap", ["heap"])]), [[{ text: "Nothing here." }]]);
  assert.deepEqual(planGlossarySegments(["Anything"], []), [[{ text: "Anything" }]]);
});
