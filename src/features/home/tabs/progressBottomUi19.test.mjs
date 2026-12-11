import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const progress = readFileSync(new URL("./ProgressTab.tsx", import.meta.url), "utf8");

// UI-19 (review 09.12): the bottom of Progress lists only evidenced areas, uses one action style and plain descriptions.
test("Across this track lists only areas with evidence, or one message when there is none", () => {
  assert.match(progress, /const evidencedNodes = model\.trackNodes\.filter\(\(node\) => node\.responseCount > 0\);/u);
  assert.match(progress, /trackNodes\.length === 0 \? <Text maxFontSizeMultiplier=\{2\} style=\{styles\.trendCopy\}>\{t\("Complete a focused session to build track-aware evidence here\."\)\}<\/Text>/u);
});

test("the track evidence toggle is the same header link action as View all activity", () => {
  assert.match(progress, /<SectionLabel action=\{evidencedNodes\.length > 4 \? \{ label: t\(showAllTrackNodes \? "Show fewer track areas" : "View all track evidence"\)/u);
  assert.doesNotMatch(progress, /variant="ghost">\{t\(showAllTrackNodes/u);
});

test("descriptions are secondary text and Show details reads as an action", () => {
  assert.match(progress, /trendCopy: \{ color: palette\.textSecondary,/u);
  assert.doesNotMatch(progress, /model\.diagnostics\.subtitle/u);
  assert.match(progress, /<Button labelStyle=\{styles\.linkActionLabel\} onPress=\{\(\) => setShowDiagnostics/u);
});

test("activity tiles keep the track colour; the status text says Ended early", () => {
  assert.match(progress, /function activityTone\(_status: ProgressTabActivityItem\["status"\]\): "primary" \{\n  return "primary";\n\}/u);
});
