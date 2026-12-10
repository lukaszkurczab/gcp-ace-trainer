import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  SCREEN_NAVIGATION_TOTAL_GAP,
  STACK_HEADER_GAP,
  STACK_HEADER_TOTAL_GAP,
} from "./stackHeaderSpacing";

const source = (path: string) => readFileSync(path, "utf8");

test("UI-14d: gap between stack header and screen content is exactly 12 pt", () => {
  assert.equal(STACK_HEADER_GAP, 12);
  for (const gap of [STACK_HEADER_TOTAL_GAP, SCREEN_NAVIGATION_TOTAL_GAP]) {
    assert.equal(gap, STACK_HEADER_GAP);
  }
});

test("UI-14: AppShellHeader and Screen take their spacing from the shared constants", () => {
  assert.match(source("src/components/AppShellHeader.tsx"), /paddingBottom: STACK_HEADER_PADDING_BOTTOM/);
  const screen = source("src/components/Screen.tsx");
  assert.match(screen, /paddingBottom: SCREEN_NAVIGATION_PADDING_BOTTOM/);
  assert.match(screen, /contentUnderHeader: \{ paddingTop: SCREEN_UNDER_HEADER_PADDING_TOP/);
});

test("UI-01: HoldToConfirmButton has the same height as Button and keeps a 44 pt target", () => {
  const hold = source("src/components/HoldToConfirmButton.tsx");
  const button = source("src/components/Button.tsx");
  const buttonHeight = Number(/base: \{[\s\S]*?minHeight: (\d+)/.exec(button)?.[1]);
  assert.equal(buttonHeight, 48);
  assert.match(hold, new RegExp(`HOLD_TO_CONFIRM_MIN_HEIGHT = ${buttonHeight};`));
  assert.ok(buttonHeight >= 44);
  assert.doesNotMatch(hold, /minHeight: (56|64)/);
  assert.equal((hold.match(/minHeight: HOLD_TO_CONFIRM_MIN_HEIGHT/g) ?? []).length, 3);
  assert.equal((hold.match(/flexDirection: "row"/g) ?? []).length, 2);
});
