import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");

const TABS = [
  ["src/features/home/tabs/HomeTab.tsx", 't("Today")'],
  ["src/features/practice/PracticeHubScreen.tsx", 't("Practice")'],
  ["src/features/home/tabs/ProgressTab.tsx", 'tCommon("Progress")'],
  ["src/features/home/tabs/SettingsTab.tsx", "text.appSettings"],
] as const;

test("main tabs drop the visible title but keep a name for screen readers (UI-61)", () => {
  for (const [path, name] of TABS) {
    const tab = source(path);
    assert.equal(tab.split(`<TabScreenName title={${name}} />`).length - 1, 1, path);
    assert.doesNotMatch(tab, /<ScreenHeader\b|styles\.(?:pageTitle|screenTitle)/, path);
  }
  assert.match(source("src/components/ScreenHeader.tsx"), /export function TabScreenName[\s\S]*?accessibilityLabel=\{title\} accessibilityRole="header" accessible/);
  // The native first screen must match the RN frame that replaces it.
  const native = source("native/first-screen/swift/FirstScreenView.swift");
  assert.match(native, /accessibilityElement\(\)\.accessibilityLabel\(view\.title\)\.accessibilityAddTraits\(\.isHeader\)/);
});

test("the active tab is marked by the shared accent on icon and label, with no top bar (UI-59)", () => {
  const bar = source("src/components/BottomTabBar.tsx");
  assert.match(bar, /accessibilityState=\{\{ selected: isActive \}\}/);
  assert.match(bar, /isActive \? palette\.navigation\.active : palette\.navigation\.textMuted/);
  assert.match(bar, /tabLabelActive: \{\s*color: palette\.navigation\.active,/);
  assert.doesNotMatch(bar, /activeIndicator/);
  assert.match(source("native/first-screen/swift/FirstScreenView.swift"), /navigationLabel, active \? p\.navigationActive : p\.navigationTextMuted/);
});

test("the resume card says where the session stopped, not the practice mode (UI-60)", () => {
  const today = source("src/features/home/tabs/HomeTab.tsx");
  assert.match(today, /const decisionDetail = hasActiveSession && pausedPosition\s*\? tPlan\(`todayNext\.paused\.\$\{pausedPosition\.unit\}`/);
  assert.doesNotMatch(today, /modeLabel/);
});
