import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

// UI-30 (D10): one main action + short content => sticky footer; several actions or a long list => actions in the content.
const srcRoot = path.resolve(__dirname, "..");

const stickyFooterScreens = [
  "features/exam/ExamIntro.tsx",
  "features/exam/ResultScreen.tsx", // O14 W7 / D10: session result actions sit in the sticky footer
  "features/home/LegalRequestsScreen.tsx",
  "features/home/PrivacyRequestsScreen.tsx",
  "features/home/GuestPrivacyRequestOpenScreen.tsx",
  "features/account/AccountSecurityScreen.tsx",
  "features/home/NotificationSettingsScreen.tsx",
  "features/home/LearningPlanEditorScreen.tsx",
  "features/home/LearningPlanProposalScreen.tsx",
];

// Screens that keep their actions in the content, each with the reason. New screens with one main action must join the list above.
const contentActionExceptions: Readonly<Record<string, string>> = {
  "features/home/GuestPrivacyRequestsScreen.tsx": "long form with seven rights, then submit and an open-existing-request row (UI-29)",
  "features/home/YourDataScreen.tsx": "action rows in a settings list, no single main action",
  "features/account/AccountEmailChangePendingScreen.tsx": "only a secondary 'return' action; the header already has back",
  "features/practice/PracticeHubScreen.tsx": "hub with many equal mode actions",
};

function read(relative: string): string {
  return readFileSync(path.join(srcRoot, relative), "utf8");
}

test("single-action screens use the sticky footer (UI-30)", () => {
  for (const file of stickyFooterScreens) {
    const source = read(file);
    assert.match(source, /footer=\{/, `${file} must pass its main action as footer`);
    assert.match(source, /footerVariant="sticky"/, `${file} must use footerVariant="sticky"`);
  }
});

test("content-action exceptions are documented and do not use a footer (UI-30)", () => {
  for (const [file, reason] of Object.entries(contentActionExceptions)) {
    assert.ok(reason.length > 0);
    if (!existsSync(path.join(srcRoot, file))) continue;
    assert.doesNotMatch(read(file), /\bfooter=\{/, `${file} is listed as a content-action exception`);
  }
});

test("legal and privacy request screens do not repeat the screen title in an InfoBlock (UI-30)", () => {
  const legal = read("features/home/LegalRequestsScreen.tsx");
  assert.doesNotMatch(legal, /<InfoBlock[^>]*title=\{title\}[^>]*\/>\s*\n\s*<Button/);
  assert.equal((legal.match(/<ScreenHeader title=\{title\} \/>/g) ?? []).length, 1);
  assert.doesNotMatch(legal, /<InfoBlock body=\{`\$\{t\(`legalRequests\.kinds/);
});
