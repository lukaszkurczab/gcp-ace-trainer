import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { arrangeSheetDialogButtons, type SheetDialogButton } from "./sheetDialogButtons";

const layout = (buttons: readonly SheetDialogButton[]) => arrangeSheetDialogButtons(buttons).map(({ button, danger, variant }) => [button.text, variant, danger]);

test("UI-55 sheet dialog follows the Delete this goal? pattern: keep first, destructive secondary in red, quiet cancel last", () => {
  // End active session? / Abandon / account blocking session: Keep is the main action, the destructive one is red text.
  assert.deepEqual(layout([{ text: "Keep session", style: "cancel" }, { text: "End and start", style: "destructive" }]),
    [["Keep session", "primary", false], ["End and start", "secondary", true]]);
  // Algorithms conflict: the preferred Resume leads, End is red, Cancel is the quiet last button.
  assert.deepEqual(layout([{ text: "Resume", isPreferred: true }, { text: "End and start", style: "destructive" }, { text: "Cancel", style: "cancel" }]),
    [["Resume", "primary", false], ["End and start", "secondary", true], ["Cancel", "ghost", false]]);
  // Sign-out confirmation: the action leads, Cancel is quiet.
  assert.deepEqual(layout([{ text: "Cancel", style: "cancel" }, { text: "Sign out" }]), [["Sign out", "primary", false], ["Cancel", "ghost", false]]);
  // Store choice: first store primary, second secondary, Cancel quiet.
  assert.deepEqual(layout([{ text: "Apple App Store" }, { text: "Google Play" }, { text: "Cancel", style: "cancel" }]),
    [["Apple App Store", "primary", false], ["Google Play", "secondary", false], ["Cancel", "ghost", false]]);
  assert.deepEqual(layout([]), []);
});

test("UI-55 user paths use our sheet instead of the native alert; the host is mounted once in the application root", () => {
  for (const file of [
    "src/features/account/AccountEntryScreen.tsx", "src/features/home/HomeScreen.tsx", "src/features/home/tabs/SettingsTab.tsx",
    "src/features/practice/PracticeHubScreen.tsx", "src/features/practice/PracticeSessionScreen.tsx", "src/features/practice/PracticeSetupScreen.tsx",
    "src/features/premium/PremiumPurchaseScreen.tsx", "src/content/application/startupPreparationSurfaces.tsx", "src/components/SettingsBottomSheet.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /Alert\.alert|\bAlert,|, Alert\b/, `${file} has no native alert`);
  }
  const root = readFileSync("src/RegularApplicationRoot.tsx", "utf8");
  assert.equal((root.match(/<SheetDialogHost \/>/g) ?? []).length, 1);
  assert.ok(root.indexOf("<SheetDialogHost />") < root.indexOf("</AppPreferencesProvider>") && root.indexOf("<SheetDialogHost />") > root.indexOf("<AppPreferencesProvider>"), "inside the theme provider");
  const dialog = readFileSync("src/components/SheetDialog.tsx", "utf8");
  assert.match(dialog, /<SettingsBottomSheet /);
  assert.match(dialog, /if \(!publish\) \{\n\s+Alert\.alert\(title, message/, "without a host (fixture roots) the native alert still shows");
  assert.match(dialog, /labelStyle=\{danger \? styles\.dangerLabel : undefined\}/);
  assert.match(dialog, /onClose=\{\(\) => finish\(request, cancel\)\}/, "backdrop, drag and back act as the cancel button");
  const home = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
  assert.doesNotMatch(home, /showSheetDialog\("Recommendation unavailable"/, "the title is translated");
});
