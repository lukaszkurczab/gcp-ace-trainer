import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
const files = (root: string): string[] => readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
  const path = join(root, entry.name);
  return entry.isDirectory() ? files(path) : /\.tsx$/.test(entry.name) ? [path] : [];
});

test("EmptyState fill variant centres in the available height with a full-width action (UI-33)", () => {
  const state = source("src/components/EmptyState.tsx");
  assert.match(state, /fill\?: boolean/);
  assert.match(state, /containerFill:\s*\{[^}]*flex:\s*1[^}]*paddingHorizontal:\s*0/);
  assert.match(state, /containerCentred:\s*\{[^}]*justifyContent:\s*"center"/);
  assert.match(state, /fontScale < EMPTY_STATE_FILL_MAX_FONT_SCALE/);
  assert.match(state, /action:\s*\{\s*width:\s*"100%"/);
});

test("EmptyState embedded in a card or list stays compact", () => {
  const review = source("src/features/review/MistakesReviewView.tsx");
  const progress = source("src/features/home/tabs/ProgressTab.tsx");
  assert.doesNotMatch(review, /<EmptyState fill/);
  assert.doesNotMatch(progress, /<EmptyState fill/);
});

test("a fill EmptyState is never used next to sibling buttons in the same screen", () => {
  for (const path of files("src")) {
    for (const match of source(path).matchAll(/<Screen[^>]*>[\s\S]{0,400}?<EmptyState fill[\s\S]*?<\/Screen>/g)) {
      assert.doesNotMatch(match[0], /<\/EmptyState>|\/>\s*<Button/, `${path} pairs a fill EmptyState with another button`);
    }
  }
});

test("a full-screen ErrorState (fill by default) is never used next to sibling buttons in the same screen (UI-35)", () => {
  for (const path of files("src")) {
    for (const match of source(path).matchAll(/<Screen[^>]*>[\s\S]{0,400}?<ErrorState(?![^>]*fill=\{false\})[\s\S]*?<\/Screen>/g)) {
      assert.doesNotMatch(match[0], /<\/ErrorState>|\/>\s*<Button/, `${path} pairs a full-screen ErrorState with another button`);
    }
  }
});
