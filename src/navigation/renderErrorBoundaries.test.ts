import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

import { colors } from "../theme/tokens";

// ERR-01 (owner decision 02.12.2026): one global crash screen above the providers
// and local boundaries for the quiz/session screens, Home and Progress. These
// tests render the real boundary modules with react-test-renderer; native
// presentation (safe areas, VoiceOver focus) still needs simulator acceptance.

const require = createRequire(import.meta.url);
const React = require("react");
const { act, create } = require("react-test-renderer");
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Exports = Record<string, any>;
type Resolve = (name: string) => unknown;

function load(path: string, resolve: Resolve, globals: Record<string, unknown> = {}): Exports {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} as Exports };
  vm.runInNewContext(code, { module, exports: module.exports, require: resolve, process: { env: {} }, __DEV__: true, Promise, setTimeout, ...globals });
  return module.exports;
}

const reactOnly: Resolve = (name) => (name === "react" || name === "react/jsx-runtime" ? require(name) : assert.fail(`unexpected dependency ${name}`));
const boundaryModule = () => load("../components/RenderErrorBoundary.tsx", reactOnly);

const announcements: string[] = [];
const native = {
  AccessibilityInfo: { announceForAccessibility: (text: string) => { announcements.push(text); } },
  Pressable: "Pressable",
  Text: "Text",
  View: "View",
  StyleSheet: { create: <T,>(value: T) => value },
  useColorScheme: () => "light",
};

/** Silences React's own caught-error log so the test output stays readable. */
async function withQuietConsole<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error;
  console.error = () => undefined;
  try { return await run(); } finally { console.error = original; }
}

function Thrower({ fail }: Readonly<{ fail: { current: boolean } }>) {
  if (fail.current) throw new Error("render failure");
  return React.createElement("Text", null, "screen content");
}

/** Restart helper with a stub Expo reload and a manual release timer. */
function restartModule(reloadAppAsync: (reason: string) => Promise<void>, timers: Array<() => void> = []) {
  return load("../components/restartApplication.ts", (name) => (name === "expo" ? { reloadAppAsync } : assert.fail(`unexpected dependency ${name}`)), {
    setTimeout: (callback: () => void) => { timers.push(callback); return 0; },
  });
}

const hostByTestID = (tree: any, testID: string) => tree.root.find((node: any) => typeof node.type === "string" && node.props.testID === testID);
const textOf = (tree: any): string[] => tree.root.findAllByType("Text").map((node: any) => [node.props.children].flat().join(""));

test("a render exception below the boundary shows the fallback and reset renders the children again", async () => {
  const { RenderErrorBoundary } = boundaryModule();
  const fail = { current: true };
  let reset: (() => void) | undefined;
  let tree: any;
  await withQuietConsole(async () => {
    await act(async () => {
      tree = create(React.createElement(RenderErrorBoundary, {
        fallback: (onReset: () => void) => { reset = onReset; return React.createElement("Text", null, "fallback"); },
      }, React.createElement(Thrower, { fail })));
    });
  });
  assert.deepEqual(textOf(tree), ["fallback"]);
  fail.current = false;
  await act(async () => { reset!(); });
  assert.deepEqual(textOf(tree), ["screen content"]);
  await act(async () => { tree.unmount(); });
});

test("global crash screen: localized, accessible, restarts JS once and never touches storage", async () => {
  const reloads: string[] = [];
  const releaseTimers: Array<() => void> = [];
  const restart = restartModule(async (reason: string) => { reloads.push(reason); }, releaseTimers);
  const i18next = { isInitialized: true, t: (key: string, options: { ns: string }) => `${options.ns}:${key}` };
  const { AppCrashScreen } = load("../components/AppCrashScreen.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return native;
    if (name === "i18next") return { __esModule: true, default: i18next };
    if (name === "../theme/tokens") return require("../theme/tokens.ts");
    if (name === "./restartApplication") return restart;
    return assert.fail(`unexpected dependency ${name}`);
  });
  announcements.length = 0;
  let fallbackResets = 0;
  let tree: any;
  await act(async () => { tree = create(React.createElement(AppCrashScreen, { onRestartUnavailable: () => { fallbackResets++; } })); });
  const root = hostByTestID(tree, "patternly:error:app");
  assert.equal(root.props.accessibilityRole, "alert");
  assert.deepEqual(textOf(tree), ["common:Something went wrong", "common:Patternly hit an unexpected problem. Your saved progress stays on this device. Restart the app to continue.", "common:Restart Patternly"]);
  assert.deepEqual(announcements, ["common:Something went wrong"], "screen readers hear the failure once");
  const restartButton = hostByTestID(tree, "patternly:error:app:restart");
  assert.equal(restartButton.props.accessibilityRole, "button");
  assert.equal(restartButton.props.accessibilityLabel, "common:Restart Patternly");
  assert.ok(restartButton.props.style.minHeight >= 48, "restart keeps a 48 pt touch target");
  await act(async () => { restartButton.props.onPress(); restartButton.props.onPress(); });
  assert.deepEqual(reloads, ["Patternly render error recovery"], "two taps start one JS reload");
  assert.equal(fallbackResets, 0);
  // A reload that resolved without restarting (no Expo host) must not leave a dead button.
  assert.equal(releaseTimers.length, 1);
  releaseTimers[0]!();
  await act(async () => { restartButton.props.onPress(); });
  assert.equal(reloads.length, 2);
  await act(async () => { tree.unmount(); });
});

test("global crash screen falls back to English before i18n starts and retries when reload is unavailable", async () => {
  const { AppCrashScreen } = load("../components/AppCrashScreen.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return { ...native, useColorScheme: () => "dark" };
    if (name === "i18next") return { __esModule: true, default: { isInitialized: false, t: () => assert.fail("t before init") } };
    if (name === "../theme/tokens") return require("../theme/tokens.ts");
    if (name === "./restartApplication") return restartModule(async () => { throw new Error("reload unavailable"); });
    return assert.fail(`unexpected dependency ${name}`);
  });
  let resets = 0;
  let tree: any;
  await act(async () => { tree = create(React.createElement(AppCrashScreen, { onRestartUnavailable: () => { resets++; } })); });
  assert.equal(textOf(tree)[0], "Something went wrong");
  assert.equal(hostByTestID(tree, "patternly:error:app").props.style[1].backgroundColor, colors.dark.background);
  await act(async () => { hostByTestID(tree, "patternly:error:app:restart").props.onPress(); });
  assert.equal(resets, 1, "an unavailable reload re-renders the application instead of leaving a dead button");
  await act(async () => { tree.unmount(); });
});

test("App.tsx wraps every entry, providers included, in the global boundary", async () => {
  const appCrashScreen = () => React.createElement("Text", { testID: "global-crash" }, "global crash screen");
  const app = load("../../App.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return { NativeModules: {} };
    if (name === "./src/components/RenderErrorBoundary") return boundaryModule();
    if (name === "./src/components/AppCrashScreen") return { AppCrashScreen: appCrashScreen };
    if (name === "./src/application/runtimeAuditability/acmNativeFixtureProtocol") return { resolveACMNativeFixtureEntry: () => ({ kind: "regular" }) };
    if (name === "./src/testing/startupPreparationPreview") return { resolveStartupPreviewEntry: () => ({ kind: "regular" }) };
    if (name === "./src/testing/perf06Entry") return { resolvePerf06Entry: () => ({ kind: "regular" }) };
    if (name === "./src/application/runtimeAuditability/persist13Entry") return { resolvePersist13Entry: () => ({ kind: "regular" }) };
    if (name === "./src/infrastructure/diagnostics/startupTrace") return { markStartup() {}, markRnStartupEnd() {} };
    if (name === "./src/infrastructure/identity/installNativeCore") return { installNativeCore() {} };
    if (name === "./src/infrastructure/runtime/EnvironmentGate") return { default: ({ loadApplication }: { loadApplication: () => unknown }) => loadApplication() };
    if (name === "./src/RegularApplicationRoot") return { default: () => { throw new Error("provider render failure"); } };
    return assert.fail(`unexpected dependency ${name}`);
  });
  let tree: any;
  await withQuietConsole(async () => { await act(async () => { tree = create(React.createElement(app.default)); }); });
  assert.deepEqual(textOf(tree), ["global crash screen"]);
  await act(async () => { tree.unmount(); });
});

/** ErrorState stand-in: the props ScreenErrorFallback passes, rendered in ErrorState's order (its own rendering is covered by errorState.test.ts). */
function errorStateStub({ title, description, reassurance, actionLabel, onActionPress, actionTestID, secondaryActionLabel, onSecondaryActionPress, secondaryActionTestID, testID }: Record<string, any>) {
  const button = (label: string, onPress: () => void, id: string) => React.createElement("Pressable", { accessibilityLabel: label, accessibilityRole: "button", onPress, testID: id }, React.createElement("Text", null, label));
  return React.createElement("View", { accessibilityRole: "alert", testID },
    React.createElement("Text", null, title),
    React.createElement("Text", null, description),
    reassurance ? React.createElement("Text", null, reassurance) : null,
    actionLabel && onActionPress ? button(actionLabel, onActionPress, actionTestID) : null,
    secondaryActionLabel && onSecondaryActionPress ? button(secondaryActionLabel, onSecondaryActionPress, secondaryActionTestID) : null);
}

function screenFallbackModule() {
  const translate = (key: string) => `common:${key}`;
  return load("../components/ScreenErrorFallback.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "react-native") return native;
    if (name === "react-i18next") return { useTranslation: (ns: string) => { assert.equal(ns, "common"); return { t: translate }; } };
    if (name === "./Screen") return { Screen: ({ children }: { children: unknown }) => React.createElement("Screen", null, children) };
    if (name === "./ErrorState") return { ErrorState: errorStateStub };
    return assert.fail(`unexpected dependency ${name}`);
  });
}

test("a quiz/session screen crash shows the local screen and returns to Today without any other navigation", async () => {
  const fallback = screenFallbackModule();
  const boundaries = load("./screenErrorBoundaries.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "../components/RenderErrorBoundary") return boundaryModule();
    if (name === "../components/ScreenErrorFallback") return fallback;
    if (name === "../components/restartApplication") return { restartApplication: () => assert.fail("session crash screens do not restart") };
    if (name === "../constants/routes") return require("../constants/routes.ts");
    return assert.fail(`unexpected dependency ${name}`);
  });
  const fail = { current: true };
  const SessionScreen = (_props: unknown) => React.createElement(Thrower, { fail });
  const Wrapped = boundaries.withSessionScreenErrorBoundary(SessionScreen);
  assert.equal(boundaries.withSessionScreenErrorBoundary(SessionScreen), Wrapped, "lazy getComponent keeps one component identity");
  const calls: unknown[] = [];
  const navigation = { reset: (state: unknown) => calls.push(["reset", state]), goBack: () => calls.push(["goBack"]), navigate: () => calls.push(["navigate"]) };
  let tree: any;
  await withQuietConsole(async () => { await act(async () => { tree = create(React.createElement(Wrapped, { navigation, route: { key: "s", name: "PracticeSession" } })); }); });
  assert.deepEqual(textOf(tree), [
    "common:Something went wrong",
    "common:We couldn’t show this screen.",
    "common:Your saved answers stay on this device. You can resume an unfinished session from Today.",
    "common:Back to Today",
  ]);
  assert.deepEqual(calls, [], "the crash screen itself starts no navigation");
  const back = hostByTestID(tree, "patternly:error:screen:session:action");
  assert.equal(back.props.accessibilityRole, "button");
  await act(async () => { back.props.onPress(); });
  // The reset state is built inside the module's VM context, so compare its JSON shape.
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [["reset", { index: 0, routes: [{ name: "Home", params: { initialTab: "home" } }] }]]);
  await act(async () => { tree.unmount(); });
});

test("Home route crash renders Home again or restarts JS, because Home is the stack root", async () => {
  const restarts: Array<() => void> = [];
  const boundaries = load("./screenErrorBoundaries.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "../components/RenderErrorBoundary") return boundaryModule();
    if (name === "../components/ScreenErrorFallback") return screenFallbackModule();
    if (name === "../components/restartApplication") return { restartApplication: (onUnavailable: () => void) => { restarts.push(onUnavailable); } };
    if (name === "../constants/routes") return require("../constants/routes.ts");
    return assert.fail(`unexpected dependency ${name}`);
  });
  const fail = { current: true };
  const Home = boundaries.withHomeScreenErrorBoundary((_props: unknown) => React.createElement(Thrower, { fail }));
  let tree: any;
  await withQuietConsole(async () => { await act(async () => { tree = create(React.createElement(Home, { navigation: {}, route: { key: "h", name: "Home" } })); }); });
  assert.deepEqual(textOf(tree), ["common:Something went wrong", "common:We couldn’t show this screen.", "common:Your saved progress is safe on this device.", "common:Try again", "common:Restart Patternly"]);
  await withQuietConsole(async () => { await act(async () => { hostByTestID(tree, "patternly:error:screen:home:action").props.onPress(); }); });
  assert.equal(hostByTestID(tree, "patternly:error:screen:home:restart").props.accessibilityRole, "button", "a deterministic crash still offers the restart");
  await act(async () => { hostByTestID(tree, "patternly:error:screen:home:restart").props.onPress(); });
  assert.equal(restarts.length, 1);
  fail.current = false;
  await act(async () => { restarts[0]!(); });
  assert.deepEqual(textOf(tree), ["screen content"], "an unavailable restart renders Home again");
  await act(async () => { tree.unmount(); });
});

test("Today and Progress crashes keep the shell: Today rereads and renders again, Progress returns to Today", async () => {
  const { ShellTabErrorBoundary } = load("../features/home/ShellTabErrorBoundary.tsx", (name) => {
    if (name === "react" || name === "react/jsx-runtime") return require(name);
    if (name === "../../components/RenderErrorBoundary") return boundaryModule();
    if (name === "../../components/ScreenErrorFallback") return screenFallbackModule();
    return assert.fail(`unexpected dependency ${name}`);
  });

  // Today: the action asks the shell to read again; the fresh data (a new resetKey) clears the boundary
  // even when the immediate re-render with the old data fails again.
  const fail = { current: true };
  let rereads = 0;
  const today = (data: object) => React.createElement(ShellTabErrorBoundary, { tab: "home", resetKey: data, onRetry: () => { rereads++; } }, React.createElement(Thrower, { fail }));
  let tree: any;
  await withQuietConsole(async () => { await act(async () => { tree = create(today({ revision: 1 })); }); });
  const retry = hostByTestID(tree, "patternly:error:screen:home:action");
  assert.equal(retry.props.accessibilityLabel, "common:Try again");
  await withQuietConsole(async () => { await act(async () => { retry.props.onPress(); }); });
  assert.equal(rereads, 1, "Try again rereads Today");
  assert.equal(textOf(tree)[0], "common:Something went wrong", "old data still fails");
  fail.current = false;
  await act(async () => { tree.update(today({ revision: 2 })); });
  assert.deepEqual(textOf(tree), ["screen content"], "fresh data renders Today again");
  await act(async () => { tree.unmount(); });

  // Progress: back to Today.
  const progressFail = { current: true };
  let homeRequests = 0;
  await withQuietConsole(async () => {
    await act(async () => { tree = create(React.createElement(ShellTabErrorBoundary, { tab: "progress", onBackToHome: () => { homeRequests++; } }, React.createElement(Thrower, { fail: progressFail }))); });
  });
  const back = hostByTestID(tree, "patternly:error:screen:progress:action");
  assert.equal(back.props.accessibilityLabel, "common:Back to Today");
  await act(async () => { back.props.onPress(); });
  assert.equal(homeRequests, 1);
  await act(async () => { tree.unmount(); });
});

test("the boundaries are wired to quiz/session screens, Home and the Today/Progress tabs", () => {
  const navigator = readFileSync(new URL("./RootNavigator.tsx", import.meta.url), "utf8");
  const flat = navigator.replace(/\s+/gu, " ");
  for (const route of ["PRACTICE_SESSION", "EXAM", "APPROACH_CHALLENGE", "ALGORITHMS_INTERVIEW_SIMULATION", "DESIGN_INTERVIEW_SIMULATION"]) {
    const screen = new RegExp(`name=\\{ROUTES\\.${route}\\} (?:component=\\{(\\w+)\\}|getComponent=\\{\\(\\) => withSessionScreenErrorBoundary\\(\\w+\\(\\)\\)\\})`, "u");
    const match = screen.exec(flat);
    assert.ok(match, `${route} is wrapped`);
    if (match[1]) assert.match(flat, new RegExp(`const ${match[1]} = withSessionScreenErrorBoundary\\(\\w+\\);`, "u"), `${route} component is a session boundary`);
  }
  assert.match(flat, /name=\{ROUTES\.HOME\} component=\{HomeRouteScreen\}/u);
  assert.match(flat, /const HomeRouteScreen = withHomeScreenErrorBoundary\(HomeScreen\);/u);
  const home = readFileSync(new URL("../features/home/HomeScreen.tsx", import.meta.url), "utf8").replace(/\s+/gu, " ");
  assert.match(home, /<ShellTabErrorBoundary tab="home" resetKey=\{data\} onRetry=\{\(\) => setShellReload\(\(reload\) => reload \+ 1\)\}> <HomeTab /u);
  assert.match(home, /<ShellTabErrorBoundary tab="progress" onBackToHome=\{[^}]*\}> <ProgressTab /u);
});

test("crash screens import no storage, account, learning or reporting module", () => {
  const files = ["../components/restartApplication.ts", "../components/RenderErrorBoundary.tsx", "../components/AppCrashScreen.tsx", "../components/ScreenErrorFallback.tsx", "./screenErrorBoundaries.tsx", "../features/home/ShellTabErrorBoundary.tsx"];
  for (const file of files) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    const imports = [...source.matchAll(/(?:from\s+|require\()\s*"([^"]+)"/gu)].map(([, name]) => name ?? "");
    for (const name of imports) {
      assert.match(name, /^(?:react|react\/jsx-runtime|react-native|react-i18next|i18next|expo|\.\.\/theme\/tokens|\.\/(?:Screen|EmptyState|ErrorState|Button)|\.\/restartApplication|\.\.\/(?:\.\.\/)?components\/(?:RenderErrorBoundary|ScreenErrorFallback|restartApplication)|\.\.\/constants\/routes)$/u, `${file} imports only presentation modules, not ${name}`);
    }
  }
});

test("global crash screen text and action keep normal-text contrast in both themes", () => {
  const ratio = (foreground: string, background: string) => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255).map((value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const [light, dark] = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
    return (light! + 0.05) / (dark! + 0.05);
  };
  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    assert.ok(ratio(palette.textPrimary, palette.background) >= 4.5, `${mode} title`);
    assert.ok(ratio(palette.textSecondary, palette.background) >= 4.5, `${mode} description`);
    assert.ok(ratio(palette.onPrimary, palette.primary) >= 4.5, `${mode} restart label`);
  }
});

test("all seven locales translate the crash screen copy", () => {
  const keys = ["Something went wrong", "Patternly hit an unexpected problem. Your saved progress stays on this device. Restart the app to continue.", "Restart Patternly", "We couldn’t show this screen.", "Your saved answers stay on this device. You can resume an unfinished session from Today.", "Your saved progress is safe on this device.", "Back to Today", "Try again"];
  for (const locale of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const common = JSON.parse(readFileSync(new URL(`../locales/${locale}/common.json`, import.meta.url), "utf8")) as Record<string, string>;
    for (const key of keys) {
      assert.equal(typeof common[key], "string", `${locale} ${key}`);
      if (locale !== "en") assert.notEqual(common[key], key, `${locale} translates ${key}`);
    }
  }
});
