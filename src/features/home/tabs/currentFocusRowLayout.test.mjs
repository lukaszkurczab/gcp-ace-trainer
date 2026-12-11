import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('./HomeTab.tsx', import.meta.url), 'utf8');
const block = (name) => source.match(new RegExp(`\\n  ${name}: \\{[^}]*\\}`))?.[0] ?? '';

test('Current focus link stays on one line next to a wrapping title', () => {
  assert.match(source, /labelNumberOfLines=\{1\}\s+labelStyle=\{styles\.focusActionLabel\}/);
  assert.match(source, /styles\.actionWidthWrapper, styles\.focusActionWrapper/);
  assert.match(block('focusActionWrapper'), /flexShrink: 0/);
  const title = block('currentFocusTitle');
  assert.match(title, /flex: 1/);
  assert.match(title, /minWidth: 0/);
  assert.match(block('focusRow'), /alignItems: "center"/);
});

test("Guided Practice recommendation on Today uses translated plain copy, not 'mental units' jargon (W6)", () => {
  const source = readFileSync(new URL("../../../application/coding-interview/codingHomeRecommendation.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /mental units/u);
  assert.match(source, /detail: "Practice questions from this topic\.",/u);
});
