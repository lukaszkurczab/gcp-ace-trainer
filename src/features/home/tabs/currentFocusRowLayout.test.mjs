import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';


// The W3 Current focus row test is gone: D3 (owner 10.12) removed Current focus from Today.
test("Guided Practice recommendation on Today uses translated plain copy, not 'mental units' jargon (W6)", () => {
  const source = readFileSync(new URL("../../../application/coding-interview/codingHomeRecommendation.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /mental units/u);
  assert.match(source, /detail: "Practice questions from this topic\.",/u);
});
