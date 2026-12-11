import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  EMULATOR_PROJECT, FLOWS, HOLD_MS_DEFAULT, HOLD_MS_MAX, PREREQUISITES, STATE_REGISTRY, TRACK_IDS, authEmulatorClearUrl, failTail, flowEnv,
  holdFlowYaml, holdPoint, UsageError, DEFAULT_METRO_PORT, DEV_CLIENT_URL, devClientUrl, extractGlobalOptions, helpText, metroStateKey, nodeModulesStatus, parseMetroPort, acquireLock, lockHeld, parseArgs, releaseLock, resolveState, shotPath, targetDate, themesFor,
} from "./uiReview.mjs";

const tmpLock = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "uir-test-")), "lock");

test("parseArgs reads subcommand, positionals and options", () => {
  const o = parseArgs(["shot", "home", "--theme", "dark"]);
  assert.deepEqual([o.command, o.positional, o.theme], ["shot", ["home"], "dark"]);
  assert.equal(parseArgs(["shot", "home"]).theme, "both");
  assert.equal(parseArgs(["state", "guest-clean", "--no-reset"]).noReset, true);
  assert.equal(parseArgs(["metro", "--stop"]).stop, true);
});

test("parseArgs rejects bad input", () => {
  assert.throws(() => parseArgs([]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--theme", "blue"]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--bogus"]), UsageError);
});

test("with-lock splits the chained subcommand", () => {
  const o = parseArgs(["with-lock", "state", "guest-clean", "--then", "shot", "a", "--theme", "light"]);
  assert.deepEqual(o.positional, ["state", "guest-clean"]);
  assert.deepEqual(o.then, ["shot", "a", "--theme", "light"]);
  assert.equal(parseArgs(["with-lock", "reset"]).then, null);
});

test("state registry resolves fixed and track states", () => {
  for (const name of ["guest-clean", "guest-goal-plan", "guest-session-open", "guest-session-result", "guest-progress", "guest-progress-empty", "account-premium"]) {
    assert.ok(resolveState(name).flow.endsWith(".yaml"));
  }
  assert.equal(STATE_REGISTRY["account-premium"].needsStack, true);
  assert.equal(TRACK_IDS.length, 9);
  for (const id of TRACK_IDS) assert.deepEqual(resolveState(`track:${id}`).env, { TRACK_ID: id });
  assert.throws(() => resolveState("track:nope"), UsageError);
  assert.throws(() => resolveState("nope"), UsageError);
});

test("shot paths follow <name>-<theme>.png and reject unsafe names", () => {
  assert.equal(shotPath("today", "dark", "/x"), "/x/today-dark.png");
  assert.deepEqual(themesFor("both"), ["light", "dark"]);
  assert.deepEqual(themesFor("dark"), ["dark"]);
  assert.throws(() => shotPath("../evil", "light"), UsageError);
  assert.throws(() => shotPath("ok", "sepia"), UsageError);
});

test("target date is 15 days ahead and flags month rollover", () => {
  assert.deepEqual(targetDate(new Date(2026, 11, 9), 15), { date: "2026-12-24", nextMonth: false });
  assert.deepEqual(targetDate(new Date(2026, 11, 20), 15), { date: "2027-01-04", nextMonth: true });
});

test("lock is exclusive, stale after ttl, releasable", () => {
  const dir = tmpLock();
  assert.equal(acquireLock(dir, Date.now()).acquired, true);
  const second = acquireLock(dir, Date.now());
  assert.equal(second.acquired, false);
  const later = acquireLock(dir, Date.now() + 41 * 60 * 1000);
  assert.deepEqual([later.acquired, later.tookOver], [true, true]);
  assert.equal(releaseLock(dir), true);
  assert.equal(fs.existsSync(dir), false);
  assert.equal(releaseLock(dir), false);
});

test("lockHeld needs both the env flag and the lock directory", () => {
  const dir = tmpLock();
  assert.equal(lockHeld({ PATTERNLY_SIM_LOCK: "held" }, dir), false);
  acquireLock(dir);
  assert.equal(lockHeld({}, dir), false);
  assert.equal(lockHeld({ PATTERNLY_SIM_LOCK: "held" }, dir), true);
  releaseLock(dir);
});

test("waitPort sees a listener that is bound to ::1 only", async (t) => {
  const { createServer } = await import("node:net");
  const server = createServer();
  const bound = await new Promise((resolve) => { server.once("error", () => resolve(false)); server.listen(0, "::1", () => resolve(true)); });
  if (!bound) { t.skip("IPv6 loopback unavailable"); return; }
  try {
    const { waitPort } = await import("./uiReview.mjs");
    assert.equal(await waitPort(server.address().port, 3000), true);
  } finally { server.close(); }
});

test("guest-progress builds on goal, session and result; empty variant has no prerequisites", () => {
  assert.deepEqual(PREREQUISITES["guest-progress"], ["guest-goal-plan", "guest-session-open", "guest-session-result"]);
  assert.equal(PREREQUISITES["guest-progress-empty"], undefined);
  for (const name of ["guest-progress", "guest-progress-empty"]) {
    const st = resolveState(name);
    assert.equal(st.flow, "state-guest-progress-tab.yaml");
    assert.equal(st.needsStack, false);
  }
  for (const pre of PREREQUISITES["guest-progress"]) assert.ok(STATE_REGISTRY[pre]);
  assert.deepEqual(flowEnv("guest-goal-plan", new Date(2026, 11, 9)), { TARGET_DATE: "2026-12-24", TARGET_NEXT_MONTH: "0" });
  assert.deepEqual(flowEnv("guest-progress"), {});
});

test("failTail surfaces Maestro's failing command and handles empty output", () => {
  const text = "Running flow\n> Tap on id: x... COMPLETED\n> Assert visible id: y... FAILED\nElement not found: id y\n";
  const tail = failTail({ text, status: 1 });
  assert.match(tail, /FAILED/);
  assert.match(tail, /not found/);
  assert.match(failTail({ text: "", status: 1 }), /no output \(exit 1\)/);
});

test("adoption and legal states are registered with their flows, stack needs and prerequisites", () => {
  for (const name of ["guest-adoption-keep", "guest-adoption-active-session"]) {
    const st = resolveState(name);
    assert.equal(st.needsStack, true);
    assert.ok(fs.existsSync(path.join(FLOWS, st.flow)), `${st.flow} exists`);
  }
  assert.deepEqual(PREREQUISITES["guest-adoption-keep"], ["guest-session-open", "guest-session-result"]);
  assert.deepEqual(PREREQUISITES["guest-adoption-active-session"], ["guest-session-open"]);
  const legal = resolveState("guest-legal-complaint");
  assert.equal(legal.needsStack, false);
  assert.ok(fs.existsSync(path.join(FLOWS, legal.flow)));
  const diagnostics = resolveState("guest-backend-diagnostics");
  assert.equal(diagnostics.needsStack, false);
  assert.ok(fs.existsSync(path.join(FLOWS, diagnostics.flow)));
  for (const lower of [...PREREQUISITES["guest-adoption-keep"], ...PREREQUISITES["guest-adoption-active-session"]]) assert.ok(STATE_REGISTRY[lower]);
});

test("every flow file the registry and helpers reference exists", () => {
  for (const st of Object.values(STATE_REGISTRY)) assert.ok(fs.existsSync(path.join(FLOWS, st.flow)), st.flow);
  for (const f of ["boot", "reset", "settle", "shot", "prepare-shot", "dismiss-toast", "sign-out-if-signed-in", "account-register", "type-password"]) assert.ok(fs.existsSync(path.join(FLOWS, `${f}.yaml`)), f);
});

test("shot --hold and --hold-ms parse and validate", () => {
  const o = parseArgs(["shot", "x", "--hold", "account-start-fresh-hold", "--hold-ms", "1200", "--theme", "dark"]);
  assert.deepEqual([o.hold, o.holdMs, o.theme], ["account-start-fresh-hold", 1200, "dark"]);
  assert.deepEqual([parseArgs(["shot", "x", "--hold", "a:b"]).holdMs, HOLD_MS_DEFAULT], [null, 1500]);
  assert.equal(parseArgs(["shot", "x"]).hold, null);
  assert.throws(() => parseArgs(["shot", "x", "--hold"]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--hold", "bad id"]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--hold-ms", "1000"]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--hold", "a", "--hold-ms", "100"]), UsageError);
  assert.throws(() => parseArgs(["shot", "x", "--hold", "a", "--hold-ms", String(HOLD_MS_MAX + 1)]), UsageError);
  assert.throws(() => parseArgs(["state", "guest-clean", "--hold", "a"]), UsageError);
  const w = parseArgs(["with-lock", "state", "guest-adoption-keep", "--then", "shot", "k", "--hold", "account-start-fresh-hold"]);
  assert.equal(parseArgs(w.then).hold, "account-start-fresh-hold");
});

test("holdPoint finds the centre of an element as screen percentages", () => {
  const tree = { attributes: { bounds: "[0,0][0,0]" }, children: [{ attributes: { bounds: "[0,0][400,800]" }, children: [
    { attributes: { bounds: "[0,0][400,800]", "resource-id": "other" }, children: [] },
    { attributes: { bounds: "[20,600][380,648]", "resource-id": "account-start-fresh-hold" }, children: [] },
  ] }] };
  assert.equal(holdPoint(tree, "account-start-fresh-hold"), "50%,78%");
  assert.equal(holdPoint(tree, "missing"), null);
  assert.equal(holdPoint({}, "x"), null);
});

test("auth emulator clear only targets the local emulator", () => {
  assert.equal(authEmulatorClearUrl(), `http://127.0.0.1:19099/emulator/v1/projects/${EMULATOR_PROJECT}/accounts`);
  assert.match(authEmulatorClearUrl("p"), /^http:\/\/127\.0\.0\.1:19099\//);
});

test("hold flow is a literal swipe with equal start and end, preceded by a marker assert", () => {
  const y = holdFlowYaml("account-start-fresh-hold", "50%,60%", 2200);
  assert.match(y, /assertVisible:\n {4}id: "account-start-fresh-hold"/);
  assert.match(y, /start: "50%,60%"\n {4}end: "50%,60%"\n {4}duration: 2200\n$/);
  assert.ok(y.indexOf("assertVisible") < y.indexOf("swipe"));
});

test("guest-session-complete opens the DSA session and answers it to the full result", () => {
  const st = resolveState("guest-session-complete");
  assert.equal(st.flow, "state-guest-session-complete.yaml");
  assert.equal(st.needsStack, false);
  assert.deepEqual(PREREQUISITES["guest-session-complete"], ["guest-session-open"]);
  const flow = fs.readFileSync(path.join(FLOWS, st.flow), "utf8");
  assert.match(flow, /repeat:[\s\S]*?notVisible:[\s\S]*?patternly:summary:root/);
  assert.match(flow, /patternly:session:continue/);
  assert.doesNotMatch(flow, /End and view summary|session:leave/, "the session completes in full, it is never ended early");
  assert.match(flow, /extendedWaitUntil:[\s\S]*?patternly:summary:root/);
});

test("global options: --metro-port and --allow-linked-node-modules are stripped from anywhere in argv", () => {
  const g = extractGlobalOptions(["--metro-port", "8082", "with-lock", "state", "guest-clean", "--then", "shot", "a", "--allow-linked-node-modules"], {});
  assert.equal(g.metroPort, 8082);
  assert.equal(g.allowLinkedNodeModules, true);
  assert.deepEqual(g.argv, ["with-lock", "state", "guest-clean", "--then", "shot", "a"]);
  assert.equal(extractGlobalOptions(["shot", "a", "--metro-port=8090"], {}).metroPort, 8090);
});

test("global options: default port 8081, env PATTERNLY_METRO_PORT, flag wins, bad values rejected", () => {
  assert.equal(extractGlobalOptions(["reset"], {}).metroPort, DEFAULT_METRO_PORT);
  assert.equal(DEFAULT_METRO_PORT, 8081);
  assert.equal(extractGlobalOptions(["reset"], { PATTERNLY_METRO_PORT: "8083" }).metroPort, 8083);
  assert.equal(extractGlobalOptions(["reset", "--metro-port", "8084"], { PATTERNLY_METRO_PORT: "8083" }).metroPort, 8084);
  for (const bad of ["abc", "80", "70000", "", undefined]) assert.throws(() => parseMetroPort(bad), UsageError);
  assert.throws(() => extractGlobalOptions(["reset", "--metro-port"], {}), UsageError);
  assert.throws(() => extractGlobalOptions(["reset"], { PATTERNLY_METRO_PORT: "x" }), UsageError);
});

test("dev client URL carries the Metro port; the default is unchanged", () => {
  assert.equal(DEV_CLIENT_URL, "com.lkurczab.patternly://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081");
  assert.equal(devClientUrl(8082), "com.lkurczab.patternly://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8082");
  assert.equal(metroStateKey(8081), "metro");
  assert.equal(metroStateKey(8082), "metro:8082");
});

test("nodeModulesStatus detects a node_modules symlinked outside the checkout", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "uir-nm-"));
  const own = path.join(tmp, "own"); const other = path.join(tmp, "other"); const linked = path.join(tmp, "linked"); const none = path.join(tmp, "none");
  for (const d of [own, other, linked, none]) fs.mkdirSync(d);
  fs.mkdirSync(path.join(own, "node_modules")); fs.mkdirSync(path.join(other, "node_modules"));
  fs.symlinkSync(path.join(other, "node_modules"), path.join(linked, "node_modules"));
  assert.equal(nodeModulesStatus(own).linked, false);
  assert.equal(nodeModulesStatus(linked).linked, true);
  assert.equal(nodeModulesStatus(linked).real, fs.realpathSync(path.join(other, "node_modules")));
  assert.deepEqual([nodeModulesStatus(none).exists, nodeModulesStatus(none).linked], [false, false]);
});

test("help text documents the worktree options and the first-start screen", () => {
  const h = helpText();
  assert.match(h, /--metro-port <n>/);
  assert.match(h, /--allow-linked-node-modules/);
  assert.match(h, /node_modules/);
  assert.match(h, /Cannot open data on this device/);
  assert.doesNotMatch(h, /^#!/);
  assert.ok(h.startsWith("UI-review toolkit"));
});

test("register flows close the iOS Strong Password sheet before typing the password", () => {
  for (const f of ["account-register.yaml", "state-account-premium.yaml"]) {
    const y = fs.readFileSync(path.join(FLOWS, f), "utf8");
    assert.ok(y.indexOf("dismiss-strong-password.yaml") > y.indexOf("E2E_EMAIL"), `${f}: dismiss after the email`);
    assert.ok(y.indexOf("dismiss-strong-password.yaml") < y.indexOf("type-password.yaml"), `${f}: dismiss before type-password`);
  }
  const d = fs.readFileSync(path.join(FLOWS, "dismiss-strong-password.yaml"), "utf8");
  assert.match(d, /point: "91%,58%"/);
  assert.match(d, /assertVisible:\s+id: "account-register-terms-checkbox"/);
});
