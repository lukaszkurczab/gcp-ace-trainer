import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

// W11 (owner, 11.12.2026): the conflict is asked in the app's bottom sheet, not the platform Alert.
test("Practice hub and setup ask about a conflicting session in the app's bottom sheet", () => {
  for (const path of ["./PracticeHubScreen.tsx", "./PracticeSetupScreen.tsx"]) {
    const screen = source(path);
    assert.match(screen, /const conflictSheet = useActiveSessionConflictSheet\(\);/u, path);
    assert.match(screen, /alert: conflictSheet\.alert,/u, path);
    assert.match(screen, /\{conflictSheet\.sheet\}/u, path);
    assert.doesNotMatch(screen, /Alert\.alert\(/u, path);
  }
  const sheet = source("./ActiveSessionConflictSheet.tsx");
  assert.match(sheet, /<SettingsBottomSheet /u);
  assert.match(sheet, /variant=\{button\.isPreferred \? "primary" : button\.style === "cancel" \? "ghost" : "secondary"\}/u);
  assert.match(sheet, /labelStyle=\{button\.style === "destructive" \? styles\.dangerLabel : undefined\}/u);
  assert.match(source("./activeSessionConflict.ts"), /t\("Session in progress"\),/u);
});
