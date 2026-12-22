import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as guardModule from "./environmentGuard";
import type { EnvironmentIdentity } from "./environmentIdentity";

type Element = { type: unknown; props: Record<string, unknown> };
const jsx = (type: unknown, props: Record<string, unknown>): Element => ({ type, props });
const identity: EnvironmentIdentity = { fingerprint: "a".repeat(64), mode: "smoke", apiOrigin: "http://127.0.0.1:8080", firebaseProjectId: "demo-a" };
const compile = (path: URL, require: (name: string) => unknown) => {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require, process: { env: {} }, __DEV__: true });
  return module.exports as { default: (props: Record<string, unknown>) => Element };
};

/** Real App/Gate code with synthetic React scheduler and native marker port.
 * Exercises the provider load boundary; does not establish native Keychain durability. */
function entry(rawMarker: string | null, configMatches = true) {
  let raw = rawMarker, writes = 0, rootLoads = 0, hookIndex = 0;
  const hooks: unknown[] = [];
  let effect: (() => unknown) | null = null;
  const alerts: Array<{ onPress?: () => void }[]> = [];
  const react = {
    useState(initial: unknown) {
      const index = hookIndex++;
      if (!(index in hooks)) hooks[index] = initial;
      return [hooks[index], (value: unknown) => { hooks[index] = typeof value === "function" ? value(hooks[index]) : value; }];
    },
    useEffect(callback: () => unknown, dependencies: unknown[]) {
      const index = hookIndex++;
      if (JSON.stringify(hooks[index]) !== JSON.stringify(dependencies)) { hooks[index] = dependencies; effect = callback; }
    },
  };
  const gate = compile(new URL("./EnvironmentGate.tsx", import.meta.url), (name) => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "react-native") return { ActivityIndicator: "spinner", SafeAreaView: "safe", Text: "text", View: "view", Pressable: "button", Alert: { alert: (_title: string, _body: string, buttons: Array<{ onPress?: () => void }>) => alerts.push(buttons) } };
    if (name === "./environmentGuard") return { ...guardModule, createNativeEnvironmentMarkerStore: () => ({ get: async () => raw, set: async (value: string) => { writes++; raw = value; } }) };
    if (name === "./environmentIdentity") return { readEnvironmentIdentity: () => identity };
    if (name === "expo-constants") return { default: { expoConfig: { extra: { patternlyEnvironmentFingerprint: configMatches ? identity.fingerprint : "b".repeat(64) } } } };
    // T2.5: the native first-screen port only calls Nitro; it opens no durable state.
    if (name === "./firstScreenNative") return { reportFirstScreenReady: () => undefined };
    // Presentation only; its imports are fenced in startupLoadingSurface.test.ts.
    if (name === "./EnvironmentLoadingSurface") return { EnvironmentLoadingSurface: "environment-loading-surface" };
    return assert.fail(`Unexpected pre-gate dependency: ${name}`);
  }).default;
  const appModule = compile(new URL("../../../App.tsx", import.meta.url), (name) => {
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    // Fixture entries added to App.tsx in 475b1e5b/4357860d resolve to the regular path without their flags.
    if (name === "react-native") return { NativeModules: {} };
    if (name === "./src/application/runtimeAuditability/acmNativeFixtureProtocol") return { resolveACMNativeFixtureEntry: () => ({ kind: "regular" }) };
    if (name === "./src/testing/startupPreparationPreview") return { resolveStartupPreviewEntry: () => ({ kind: "regular" }) };
    if (name === "./src/testing/perf06Entry") return { resolvePerf06Entry: () => ({ kind: "regular" }) };
    if (name === "./src/application/runtimeAuditability/persist13Entry") return { resolvePersist13Entry: () => ({ kind: "regular" }) };
    if (name === "./src/infrastructure/diagnostics/startupTrace") return { markStartup() {}, markRnStartupEnd() {} };
    // B0 native core (T1.1) installs before the gate; Node has no native core.
    if (name === "./src/infrastructure/identity/installNativeCore") return { installNativeCore() {} };
    if (name === "./src/infrastructure/runtime/EnvironmentGate") return { default: gate };
    if (name === "./src/RegularApplicationRoot") { rootLoads++; return { default: "regular" }; }
    // ERR-01: the global render boundary wraps the entry; its crash screen loads only on failure.
    if (name === "./src/components/RenderErrorBoundary") return { RenderErrorBoundary: "render-error-boundary" };
    return assert.fail(`Unexpected app dependency: ${name}`);
  }) as unknown as { default: (props: Record<string, unknown>) => Element; ApplicationEntry: (props: Record<string, unknown>) => Element };
  const root = appModule.default({});
  assert.equal(root.type, "render-error-boundary");
  assert.equal((root.props.children as Element).type, appModule.ApplicationEntry);
  const app = appModule.ApplicationEntry({});
  assert.equal(rootLoads, 0);
  const render = () => { hookIndex = 0; return gate(app.props); };
  const settle = async () => { const callback = effect; effect = null; callback?.(); for (let index = 0; index < 10; index++) await Promise.resolve(); return render(); };
  return { render, settle, writes: () => writes, rootLoads: () => rootLoads, alerts };
}

test("actual App/Gate never require regular providers for mismatch, corrupt or config mismatch", async () => {
  for (const [marker, configMatches] of [[JSON.stringify({ version: 1, fingerprint: "b".repeat(64) }), true], ["corrupt", true], [JSON.stringify({ version: 1, fingerprint: identity.fingerprint }), false]] as const) {
    const state = entry(marker, configMatches);
    state.render(); await state.settle();
    assert.equal(state.rootLoads(), 0);
    assert.equal(state.writes(), 0);
  }
});

test("clean installation (no marker) is enrolled automatically with one verified write, then reinspected before the regular require", async () => {
  const state = entry(null);
  state.render();
  assert.equal(state.rootLoads(), 0);
  await state.settle();
  assert.equal(state.writes(), 1); assert.equal(state.alerts.length, 0);
  assert.equal(state.rootLoads(), 0);
  await state.settle();
  assert.equal(state.rootLoads(), 1); assert.equal(state.writes(), 1);
});

test("while inspecting, the gate renders only the shared loading surface; a failure then gets its own screen", async () => {
  const state = entry("corrupt");
  assert.equal(state.render().type, "environment-loading-surface");
  await state.settle();
  assert.equal(state.render().type, "safe");
});

test("matching stored fingerprint opens regular providers after inspection without rewriting data", async () => {
  const state = entry(JSON.stringify({ version: 1, fingerprint: identity.fingerprint }));
  state.render(); await state.settle();
  assert.equal(state.rootLoads(), 1); assert.equal(state.writes(), 0);
});
