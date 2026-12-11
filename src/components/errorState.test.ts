import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

import { colors } from "../theme/tokens";

// UI-35: one shared error pattern (ErrorState) on top of EmptyState.

const require = createRequire(import.meta.url);
const React = require("react");
const { act, create } = require("react-test-renderer");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

function load(path: string, resolve: (name: string) => unknown): Record<string, any> {
  const code = ts.transpileModule(source(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} as Record<string, any> };
  vm.runInNewContext(code, { module, exports: module.exports, require: resolve, process: { env: {} }, __DEV__: true });
  return module.exports;
}

const announcements: string[] = [];
const native = {
  AccessibilityInfo: { announceForAccessibility: (text: string) => { announcements.push(text); } },
  Pressable: "Pressable",
  StyleSheet: { create: <T,>(value: T) => value },
  Text: "Text",
  View: "View",
  useWindowDimensions: () => ({ fontScale: 1, height: 800, width: 400 }),
};
const tokens = require("../theme/tokens.ts");
const preferences = { useAppPreferences: () => ({ colors: colors.dark }), useThemedStyles: <T,>(factory: (palette: unknown) => T) => factory(colors.dark) };
const button = { Button: ({ children, onPress, testID, variant = "primary" }: { children: string; onPress: () => void; testID?: string; variant?: string }) => React.createElement("Pressable", { accessibilityLabel: children, accessibilityRole: "button", onPress, testID, variant }, React.createElement("Text", null, children)) };

function errorStateModule() {
  const emptyState = load("./EmptyState.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return native;
    if (name === "../theme") return tokens;
    if (name === "./Button") return button;
    if (name === "../preferences/appPreferencesContext") return preferences;
    return assert.fail(`unexpected EmptyState dependency ${name}`);
  });
  return load("./ErrorState.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return native;
    if (name === "../theme") return tokens;
    if (name === "./Button") return button;
    if (name === "./EmptyState") return emptyState;
    if (name === "./Icon") return { Icon: ({ name: icon, color }: { name: string; color: string }) => React.createElement("Icon", { color, name: icon }) };
    if (name === "../preferences/appPreferencesContext") return preferences;
    return assert.fail(`unexpected ErrorState dependency ${name}`);
  });
}

const textOf = (tree: any): string[] => tree.root.findAllByType("Text").map((node: any) => [node.props.children].flat().join(""));

test("ErrorState renders icon, title, description, reassurance, main action, secondary action and footnote in that order", async () => {
  const { ErrorState } = errorStateModule();
  const presses: string[] = [];
  announcements.length = 0;
  let tree: any;
  await act(async () => {
    tree = create(React.createElement(ErrorState, {
      actionLabel: "Try again",
      actionTestID: "main",
      description: "We couldn’t show this screen.",
      footnote: "Diagnostic code: X",
      onActionPress: () => presses.push("main"),
      onSecondaryActionPress: () => presses.push("secondary"),
      reassurance: "Your saved progress is safe on this device.",
      secondaryActionLabel: "Restart Patternly",
      secondaryActionTestID: "secondary",
      testID: "error",
      title: "Something went wrong",
    }));
  });
  assert.deepEqual(textOf(tree), ["Something went wrong", "We couldn’t show this screen.", "Your saved progress is safe on this device.", "Try again", "Restart Patternly", "Diagnostic code: X"]);
  const root = tree.root.find((node: any) => node.props.testID === "error" && typeof node.type === "string");
  assert.equal(root.props.accessibilityRole, "alert");
  const icon = tree.root.findByType("Icon");
  assert.equal(icon.props.name, "alert-triangle");
  assert.equal(icon.props.color, colors.dark.textSecondary, "the icon is neutral, not a danger or warning colour");
  const heading = tree.root.findAllByType("Text").find((node: any) => node.props.children === "Something went wrong");
  assert.equal(heading.props.accessibilityRole, "header");
  const main = tree.root.find((node: any) => node.props.testID === "main" && node.type === "Pressable");
  const secondary = tree.root.find((node: any) => node.props.testID === "secondary" && node.type === "Pressable");
  assert.equal(main.props.variant, "primary");
  assert.equal(secondary.props.variant, "ghost");
  await act(async () => { main.props.onPress(); secondary.props.onPress(); });
  assert.deepEqual(presses, ["main", "secondary"]);
  assert.deepEqual(announcements, ["Something went wrong"], "the failure is announced once");
  await act(async () => { tree.unmount(); });
});

test("ErrorState without optional parts shows only the title, description and main action; custom actions replace both buttons", async () => {
  const { ErrorState } = errorStateModule();
  let tree: any;
  await act(async () => { tree = create(React.createElement(ErrorState, { actionLabel: "Try again", description: "Reason.", onActionPress: () => undefined, title: "Title" })); });
  assert.deepEqual(textOf(tree), ["Title", "Reason.", "Try again"]);
  await act(async () => {
    tree.update(React.createElement(ErrorState, {
      actionLabel: "Try again",
      actions: React.createElement("Text", null, "custom action"),
      description: "Reason.",
      onActionPress: () => undefined,
      secondaryActionLabel: "Return",
      onSecondaryActionPress: () => undefined,
      title: "Title",
    }));
  });
  assert.deepEqual(textOf(tree), ["Title", "Reason.", "custom action"]);
  await act(async () => { tree.unmount(); });
});

test("ErrorState stays neutral and reuses the EmptyState fill and centring rules", () => {
  const state = source("./ErrorState.tsx");
  assert.doesNotMatch(state, /palette\.(?:danger|warning)|"destructive"|tone="(?:danger|warning)"/u, "no danger or warning colour in the error pattern");
  assert.match(state, /<EmptyState[\s\S]*fill=\{fill\}/u);
  assert.match(state, /fill = true/u, "an error state fills the screen by default");
  assert.match(state, /titleSize="heading"/u);
  const empty = source("./EmptyState.tsx");
  assert.match(empty, /\{icon\}\s*<Text[^>]*style=\{\[styles\.title/u, "icon sits above the title");
  assert.match(empty, /\{description\}<\/Text>\s*\{children\}\s*\{actionLabel && onActionPress \?/u, "children sit between the description and the action");
  assert.match(empty, /<\/Button> : null\}\s*\{footer\}/u, "footer sits after the action");
});

test("the saved-progress reassurance appears only on failure paths that remove nothing (UI-35)", () => {
  const { readdirSync } = require("node:fs") as typeof import("node:fs");
  const { join } = require("node:path") as typeof import("node:path");
  const root = new URL("../", import.meta.url).pathname;
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? (entry.name === "locales" ? [] : walk(path)) : /\.tsx$/u.test(entry.name) ? [path.slice(root.length)] : [];
  });
  const users = walk(root).filter((path) => readFileSync(join(root, path), "utf8").includes("Your saved progress is safe on this device.")).sort();
  // Render crash, profile/startup preparation, Home shell read and Activity read are read-only paths.
  // Data removal (EncryptedStorageRecoverySurface) must never carry this line.
  assert.deepEqual(users, [
    "application/account/ProfileStoragePreparationGate.tsx",
    "components/ScreenErrorFallback.tsx",
    "content/application/ContentPreparationGate.tsx",
    "features/home/ActivityView.tsx",
    "features/home/HomeScreen.tsx",
    "testing/StartupPreparationPreviewRoot.tsx",
  ]);
});
