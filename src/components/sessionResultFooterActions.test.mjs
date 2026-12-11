import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// W7 (owner, 11.12.2026): the result's main action sits where every other screen keeps it — pinned at the bottom (D10).
test("every session result screen pins its actions in the sticky footer instead of under the card", () => {
  for (const path of [
    "src/features/exam/ResultScreen.tsx",
    "src/features/practice/AlgorithmsPracticeSummaryScreen.tsx",
    "src/features/simulation/AlgorithmsInterviewSimulationResultScreen.tsx",
    "src/features/practice/ApproachChallengeScreen.tsx",
  ]) {
    const screen = source(path);
    assert.match(screen, /footer=\{<SessionResultActions \{\.\.\.resultProps\} actionsPlacement="footer" \/>\} footerVariant="sticky"/u, path);
    assert.match(screen, /<SessionResultOverview (?:key=\{[^}]+\} )?\{\.\.\.resultProps\} actionsPlacement="footer" \/>/u, path);
  }
});

test("the overview leaves its actions out when the screen renders them in the footer", () => {
  const overview = source("src/components/SessionResultOverview.tsx");
  assert.match(overview, /\{actionsPlacement === "footer" \? null : <SessionResultActions \{\.\.\.props\} \/>\}/u);
});
