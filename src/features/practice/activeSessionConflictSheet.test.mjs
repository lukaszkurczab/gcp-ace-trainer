import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

// W11 (owner, 11.12.2026): the conflict is asked in the app's bottom sheet, not the platform Alert.
// Portion F (11.12): one mechanism — the shared sheet dialog from UI-55 (#69), same buttons and order.
test("Practice hub, setup and session ask about a conflicting session through the shared sheet dialog", () => {
  for (const path of ["./PracticeHubScreen.tsx", "./PracticeSetupScreen.tsx"]) {
    const screen = source(path);
    assert.match(screen, /import \{ showSheetDialog \} from "\.\.\/\.\.\/components\/SheetDialog";/u, path);
    assert.match(screen, /alert: showSheetDialog,/u, path);
    assert.doesNotMatch(screen, /conflictSheet|useActiveSessionConflictSheet|Alert\.alert\(/u, path);
  }
  assert.match(source("./PracticeSessionScreen.tsx"), /showSheetDialog\(/u);
  assert.equal(existsSync(new URL("./ActiveSessionConflictSheet.tsx", import.meta.url)), false);
  assert.match(source("./activeSessionConflict.ts"), /t\("Session in progress"\),/u);
});
