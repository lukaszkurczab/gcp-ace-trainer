#!/usr/bin/env node
/**
 * UI-review toolkit: deterministic iOS Simulator states + light/dark screenshots.
 *
 * Usage (simulator "iPhone 17"; one agent at a time, hold the lock while you use it):
 *   node scripts/qa/uiReview/uiReview.mjs lock            # exit 3 if held (stale after 40 min)
 *   export PATTERNLY_SIM_LOCK=held                        # tell later commands you hold it
 *   node scripts/qa/uiReview/uiReview.mjs state guest-goal-plan   # reset + reach state
 *   node scripts/qa/uiReview/uiReview.mjs shot guest-goal-plan --theme both
 *   node scripts/qa/uiReview/uiReview.mjs unlock
 * One-liner with automatic lock/unlock:
 *   node scripts/qa/uiReview/uiReview.mjs with-lock state track:backend-system-design-interview --then shot bsd-today --theme both
 * Subcommands: lock | unlock | metro [--stop] | reset | state <name> [--no-reset] | shot <name> [--theme light|dark|both] [--hold <testID> [--hold-ms N]]
 *              | stack up|down | with-lock <subcommand ...> [--then <subcommand ...>] | states
 * States: guest-clean, guest-goal-plan, guest-session-open, guest-session-result (session ended early after one answer),
 *         guest-session-complete (DSA session answered to the end, "Session complete" result), guest-progress (goal + finished session, Progress tab),
 *         guest-progress-empty (Progress tab, no data), track:<trackId>, account-premium,
 *         guest-adoption-keep (guest + finished session registers the account, stops on "Keep your guest progress?"; needs stack),
 *         guest-adoption-active-session (guest + OPEN session registers, stops on "Account sync needs attention"; needs stack),
 *         guest-legal-complaint (Settings > Legal > Service complaint, footer UI-30),
 *         guest-backend-diagnostics (Settings > Developer verification > Backend diagnostics, footer UI-34; smoke profile)
 * shot --hold <testID> [--hold-ms 1500]: presses and holds the element (Maestro swipe with equal start/end, so the hold-to-confirm
 *   button does not confirm) and grabs the frame with simctl while the press is down. --hold-ms 300..2000 = time from press to frame.
 *   The element must be on screen (reach it with a state first). The saved PNG is the held frame, one per theme.
 * Stack states register the test account fresh on every run: before the flow the driver empties the local Auth emulator
 * (DELETE 127.0.0.1:19099/emulator/v1/projects/patternly-app-sandbox/accounts, local only), so "account exists" cannot happen.
 * `reset` refreshes the canonical content JSON inside the cached app bundle from src/content/generated (a stale bundle makes Today
 * show "Patternly is unavailable": content asset does not match the trust manifest). On a failed state a screenshot is left in $TMPDIR.
 * Screenshots: .agent/private/ui-review-2026-12-09/after/<name>-<theme>.png (git-ignored).
 * `state` runs `reset` first (reinstall of the cached dev-client app) unless --no-reset; Metro is started on demand.
 * account-premium needs `stack up` (exit 4 if ports 19099/18081/8080 are held by a foreign process).
 * account-premium LIMITATION: it is a backend-fixture entitlement, not an active store subscription. `stack up` starts dev:smoke with
 *   PATTERNLY_LOCAL_SMOKE_ENTITLEMENT_STATE=active: a local RevenueCat reader fixture (state active, one APP_STORE source, expiry +30 days,
 *   managementURL null) that marks the registered account Premium for the backend. The app has NO store purchase (no StoreKit/RevenueCat
 *   sandbox transaction), so the client's storeActive stays false. Premium screens therefore show the verified/active status and the
 *   "Manage subscription" button (from the backend entitlement), but "Manage" ends in "unavailable" (no management URL), Restore finds
 *   nothing, and renewal/cancellation/expiry details of a real store subscription (renewal date, billing issue, paused/on hold) are not
 *   shown. Do not use this state to judge renewal or store-management UI. Those need a StoreKit configuration file or a RevenueCat/App Store
 *   sandbox purchase on the simulator (a sandbox account and a real SDK key: external setup, not available in the local stack).
 * Credentials for the test account are read from .env.smoke.local and never printed.
 * Exit codes: 1 failure, 2 usage, 3 simulator lock held, 4 foreign process on a stack port.
 *
 * Review from a git worktree (global options, accepted anywhere on the command line; `help`, `--help` or `-h` prints this text):
 *   --metro-port <n>          Metro port (default 8081, or env PATTERNLY_METRO_PORT). The tool starts Metro from THIS checkout's directory
 *                             (the repository that contains this script) on that port and points the dev client at it: the deep link carries
 *                             the port and `RCT_jsLocation=localhost:<n>` is written to the app's defaults after every install.
 *                             The default (8081, main checkout) writes nothing extra. Use another port when 8081 belongs to another session.
 *   --allow-linked-node-modules   Only warn (instead of failing) when ./node_modules resolves outside this checkout.
 * A worktree needs its OWN node_modules (`npm ci` in the worktree) and its own .env.smoke.local (git-ignored, copy it from the main checkout).
 * With node_modules symlinked to another checkout Metro resolves `App` (expo/AppEntry.js -> ../../App) in THAT checkout, so the
 * screenshots would show the other checkout's code; `metro`/`reset`/`state` therefore stop with an error unless the flag above is given.
 * Run from the worktree, e.g.:
 *   node scripts/qa/uiReview/uiReview.mjs --metro-port 8082 with-lock state guest-clean --then shot guest-clean --theme both
 * Screenshots then land in the WORKTREE's .agent/private/ui-review-2026-12-09/after/.
 * First start: after a fresh install the app may show "Cannot open data on this device" (Keychain key outlives the uninstall);
 * reset.yaml holds the encrypted-storage hold button and continues, nothing to do by hand.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, "../../..");
export const FLOWS = path.join(HERE, "flows");
export const SIM = "197E6C9B-EC00-4789-A8E6-AFF53CFDD957";
export const BUNDLE_ID = "com.lkurczab.patternly";
export const LOCK_DIR = "/private/tmp/patternly-lock-simulator";
export const LOCK_TTL_MS = 40 * 60 * 1000;
export const STATE_FILE = "/private/tmp/patternly-uireview-state.json";
export const APP_CACHE = "/private/tmp/patternly-uireview-app/Patternly.app";
export const SHOT_ROOT = path.join(REPO, ".agent/private/ui-review-2026-12-09/after");
export const STACK_PORTS = [19099, 18081, 8080];
export const DEFAULT_METRO_PORT = 8081;
export function devClientUrl(port = DEFAULT_METRO_PORT) {
  return `com.lkurczab.patternly://expo-development-client/?url=${encodeURIComponent(`http://localhost:${port}`)}`;
}
export const DEV_CLIENT_URL = devClientUrl(DEFAULT_METRO_PORT);
export const JAVA_HOME = "/Library/Java/JavaVirtualMachines/temurin-23.jdk/Contents/Home";

export const TRACK_IDS = Object.freeze([
  "coding-interview-dsa-problem-solving",
  "backend-system-design-interview",
  "object-oriented-design-interview",
  "frontend-system-design-interview",
  "google-cloud-associate-cloud-engineer",
  "aws-certified-solutions-architect-associate",
  "microsoft-azure-administrator-associate-az-104",
  "microsoft-azure-ai-fundamentals-ai-901",
  "claude-certified-architect-professional-certification",
]);

export class UsageError extends Error {}
export class ExitError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

// ---------- pure helpers ----------

/** Registry of reachable states. `flow` is relative to flows/; `needsStack` requires backend. */
export const STATE_REGISTRY = Object.freeze({
  "guest-clean": { flow: "state-guest-clean.yaml", needsStack: false },
  "guest-goal-plan": { flow: "state-guest-goal-plan.yaml", needsStack: false },
  "guest-session-open": { flow: "state-guest-session-open.yaml", needsStack: false },
  "guest-session-result": { flow: "state-guest-session-result.yaml", needsStack: false },
  // Composite: opens the default DSA session and answers every question; stops on the full "Session complete" result.
  "guest-session-complete": { flow: "state-guest-session-complete.yaml", needsStack: false },
  // Composite: goal + accepted plan, one finished session, then the Progress tab (see PREREQUISITES).
  "guest-progress": { flow: "state-guest-progress-tab.yaml", needsStack: false },
  // Fresh guest, no goal and no session: Progress tab empty state.
  "guest-progress-empty": { flow: "state-guest-progress-tab.yaml", needsStack: false },
  "account-premium": { flow: "state-account-premium.yaml", needsStack: true },
  // Guest with a finished session registers an account and stops on "Keep your guest progress?" (account-entry-continue, hold button).
  "guest-adoption-keep": { flow: "state-guest-adoption-keep.yaml", needsStack: true },
  // Guest with an OPEN session registers an account and stops on "Account sync needs attention" (account-adoption-active-session).
  "guest-adoption-active-session": { flow: "state-guest-adoption-active-session.yaml", needsStack: true },
  // Guest -> Settings -> Legal -> Service complaint (footer, UI-30).
  "guest-legal-complaint": { flow: "state-guest-legal-complaint.yaml", needsStack: false },
  // Guest -> Settings -> Developer verification -> Backend diagnostics (footer, UI-34). Smoke profile only; without the stack the checks fail, which still shows the layout.
  "guest-backend-diagnostics": { flow: "state-guest-backend-diagnostics.yaml", needsStack: false },
});

/** Lower states a composite state runs (in order) after reset and before its own flow. */
export const PREREQUISITES = Object.freeze({
  "guest-session-result": ["guest-session-open"],
  "guest-session-complete": ["guest-session-open"],
  "guest-progress": ["guest-goal-plan", "guest-session-open", "guest-session-result"],
  "guest-adoption-keep": ["guest-session-open", "guest-session-result"],
  "guest-adoption-active-session": ["guest-session-open"],
});

/** Hold shots: the hold-to-confirm button confirms after 3 s, so a held press must end before that. */
export const HOLD_MS_DEFAULT = 1500;
export const HOLD_MS_MAX = 2000;
export const HOLD_PRESS_MARGIN_MS = 700;
export const EMULATOR_PROJECT = "patternly-app-sandbox";
/** Local Auth emulator endpoint that deletes every account (never anything but 127.0.0.1:19099). */
export function authEmulatorClearUrl(project = EMULATOR_PROJECT) {
  return `http://127.0.0.1:19099/emulator/v1/projects/${project}/accounts`;
}

/** Env a state's flow needs, derived from the state name (credentials are added by the driver). */
export function flowEnv(name, now = new Date()) {
  if (name === "guest-goal-plan") { const t = targetDate(now); return { TARGET_DATE: t.date, TARGET_NEXT_MONTH: t.nextMonth ? "1" : "0" }; }
  return {};
}

export function resolveState(name) {
  if (STATE_REGISTRY[name]) return { name, ...STATE_REGISTRY[name], env: {} };
  const m = /^track:(.+)$/.exec(name ?? "");
  if (m) {
    if (!TRACK_IDS.includes(m[1])) throw new UsageError(`unknown track "${m[1]}"; known: ${TRACK_IDS.join(", ")}`);
    return { name, flow: "state-track.yaml", needsStack: false, env: { TRACK_ID: m[1] } };
  }
  throw new UsageError(`unknown state "${name}"; known: ${[...Object.keys(STATE_REGISTRY), "track:<trackId>"].join(", ")}`);
}

/** Parses a Metro port: integer 1024..65535. */
export function parseMetroPort(v) {
  if (!/^\d+$/.test(v ?? "") || Number(v) < 1024 || Number(v) > 65535) throw new UsageError("--metro-port must be an integer 1024..65535");
  return Number(v);
}

/**
 * Global options (valid before or after the subcommand, also inside with-lock/--then): --metro-port <n>, --allow-linked-node-modules.
 * Returns the remaining argv. The port falls back to env PATTERNLY_METRO_PORT, then 8081.
 */
export function extractGlobalOptions(argv, env = process.env) {
  const rest = []; let metroPort = null; let allowLinkedNodeModules = false;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--metro-port") metroPort = parseMetroPort(argv[++i]);
    else if (a.startsWith("--metro-port=")) metroPort = parseMetroPort(a.slice("--metro-port=".length));
    else if (a === "--allow-linked-node-modules") allowLinkedNodeModules = true;
    else rest.push(a);
  }
  if (metroPort === null) metroPort = env.PATTERNLY_METRO_PORT ? parseMetroPort(env.PATTERNLY_METRO_PORT) : DEFAULT_METRO_PORT;
  return { argv: rest, metroPort, allowLinkedNodeModules };
}

/** Where `node_modules` really lives. `linked` = it resolves outside `repo` (Metro would then bundle the other checkout's `App`). */
export function nodeModulesStatus(repo = REPO) {
  const nm = path.join(repo, "node_modules");
  if (!fs.existsSync(nm)) return { exists: false, linked: false, real: null };
  const real = fs.realpathSync(nm);
  const root = fs.realpathSync(repo);
  return { exists: true, linked: !(real === path.join(root, "node_modules")), real };
}

export function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = { command, positional: [], theme: "both", noReset: false, stop: false, then: null, hold: null, holdMs: null };
  if (!command) throw new UsageError("missing subcommand");
  if (command === "with-lock") {
    const idx = rest.indexOf("--then");
    opts.positional = idx < 0 ? rest : rest.slice(0, idx);
    opts.then = idx < 0 ? null : rest.slice(idx + 1);
    if (!opts.positional.length) throw new UsageError("with-lock <subcommand ...> [--then <subcommand ...>]");
    return opts;
  }
  for (let i = 0; i < rest.length; i += 1) {
    const a = rest[i];
    if (a === "--theme") {
      const v = rest[++i];
      if (!["light", "dark", "both"].includes(v)) throw new UsageError("--theme must be light, dark or both");
      opts.theme = v;
    } else if (a === "--no-reset") opts.noReset = true;
    else if (a === "--stop") opts.stop = true;
    else if (a === "--hold") {
      const v = rest[++i];
      if (!/^[A-Za-z0-9][A-Za-z0-9:._-]*$/.test(v ?? "")) throw new UsageError("--hold needs an element testID ([A-Za-z0-9:._-])");
      opts.hold = v;
    } else if (a === "--hold-ms") {
      const v = rest[++i];
      if (!/^\d+$/.test(v ?? "") || Number(v) < 300 || Number(v) > HOLD_MS_MAX) throw new UsageError(`--hold-ms must be an integer 300..${HOLD_MS_MAX} (the button confirms at 3000 ms)`);
      opts.holdMs = Number(v);
    }
    else if (a.startsWith("--")) throw new UsageError(`unknown option ${a}`);
    else opts.positional.push(a);
  }
  if (opts.holdMs !== null && opts.hold === null) throw new UsageError("--hold-ms needs --hold <testID>");
  if (opts.hold !== null && command !== "shot") throw new UsageError("--hold applies to the shot subcommand only");
  return opts;
}

export function themesFor(theme) { return theme === "both" ? ["light", "dark"] : [theme]; }

export function shotPath(name, theme, root = SHOT_ROOT) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name ?? "")) throw new UsageError("shot name must match [A-Za-z0-9][A-Za-z0-9._-]*");
  if (!["light", "dark"].includes(theme)) throw new UsageError("theme must be light or dark");
  return path.join(root, `${name}-${theme}.png`);
}

export function pad2(n) { return String(n).padStart(2, "0"); }
export function isoDate(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
/** Target date `days` ahead of `now`, plus whether it lies in the next calendar month. */
export function targetDate(now = new Date(), days = 15) {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12);
  const nextMonth = t.getFullYear() * 12 + t.getMonth() > now.getFullYear() * 12 + now.getMonth();
  return { date: isoDate(t), nextMonth };
}

/**
 * Centre of the element with the given testID in `maestro hierarchy` JSON, as screen percentages ("x%,y%").
 * Returns null when the element is not in the tree. Bounds look like "[x1,y1][x2,y2]" and the root node spans the screen.
 */
export function holdPoint(hierarchy, testId) {
  const parse = (b) => { const m = /^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/.exec(b ?? ""); return m ? m.slice(1).map(Number) : null; };
  let screen = null; let found = null;
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    const a = node.attributes ?? {};
    const b = parse(a.bounds);
    if (b && !screen && b[2] > b[0] && b[3] > b[1]) screen = b; // iOS root node is [0,0][0,0]: first positive-area node is the app window
    if (b && !found && (a["resource-id"] === testId)) found = b;
    for (const c of node.children ?? []) walk(c);
  };
  walk(hierarchy);
  if (!screen || !found) return null;
  const w = screen[2] - screen[0]; const h = screen[3] - screen[1];
  if (w <= 0 || h <= 0) return null;
  const pct = (v, total) => Math.min(99, Math.max(1, Math.round((v / total) * 100)));
  return `${pct((found[0] + found[2]) / 2 - screen[0], w)}%,${pct((found[1] + found[3]) / 2 - screen[1], h)}%`;
}

/** Atomic cross-process mutex on a directory. Returns {acquired, tookOver}. */
export function acquireLock(dir = LOCK_DIR, now = Date.now(), ttl = LOCK_TTL_MS) {
  try { fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, "owner"), `${process.pid} ${now}\n`); return { acquired: true, tookOver: false }; }
  catch (e) { if (e.code !== "EEXIST") throw e; }
  let ageMs;
  try { ageMs = now - fs.statSync(dir).mtimeMs; } catch { return acquireLock(dir, now, ttl); }
  if (ageMs <= ttl) return { acquired: false, tookOver: false, ageMs };
  fs.rmSync(path.join(dir, "owner"), { force: true });
  try { fs.rmdirSync(dir); } catch { /* someone else took it */ }
  try { fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, "owner"), `${process.pid} ${now}\n`); return { acquired: true, tookOver: true }; }
  catch { return { acquired: false, tookOver: false, ageMs }; }
}
export function releaseLock(dir = LOCK_DIR) {
  fs.rmSync(path.join(dir, "owner"), { force: true });
  try { fs.rmdirSync(dir); return true; } catch { return false; }
}
export function lockHeld(env = process.env, dir = LOCK_DIR) {
  return env.PATTERNLY_SIM_LOCK === "held" && fs.existsSync(dir);
}

// ---------- process helpers ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function log(...a) { console.log("[uiReview]", ...a); }
function sh(cmd, args, opts = {}) { return spawnSync(cmd, args, { encoding: "utf8", ...opts }); }

function portListener(port) {
  const r = sh("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]);
  return (r.stdout || "").split("\n").filter(Boolean).map(Number);
}
/** Metro started with `--localhost` may listen on ::1 only, so a port counts as open when either loopback accepts. */
export function waitPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const probe = (host) => new Promise((done) => {
    const s = net.connect(port, host);
    s.once("connect", () => { s.destroy(); done(true); });
    s.once("error", () => { s.destroy(); done(false); });
  });
  return new Promise((resolve) => {
    const tick = async () => {
      if ((await probe("127.0.0.1")) || (await probe("::1"))) return resolve(true);
      if (Date.now() > deadline) return resolve(false);
      setTimeout(tick, 1000);
    };
    void tick();
  });
}
/** Runtime settings from the global options (see extractGlobalOptions); set once in main(). */
const runtime = { metroPort: DEFAULT_METRO_PORT, allowLinkedNodeModules: false };
/** State-file key of the Metro this tool started: the legacy key for 8081, one key per port otherwise. */
export function metroStateKey(port) { return port === DEFAULT_METRO_PORT ? "metro" : `metro:${port}`; }
function ensureOwnNodeModules() {
  const nm = nodeModulesStatus();
  if (!nm.exists) throw new ExitError(`node_modules missing in ${REPO}: run \`npm ci\` in this checkout`, 1);
  if (!nm.linked) return;
  const msg = `node_modules of ${REPO} resolves to ${nm.real}, outside this checkout: Metro would bundle App from there, not from ${REPO}`;
  if (!runtime.allowLinkedNodeModules) throw new ExitError(`${msg}.\nRun \`npm ci\` in this checkout (own node_modules) or pass --allow-linked-node-modules to accept the other checkout's code.`, 1);
  log(`WARNING: ${msg} (--allow-linked-node-modules given)`);
}
function readState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch { return {}; } }
function writeState(s) { fs.writeFileSync(STATE_FILE, JSON.stringify(s)); }
function killTree(pid) {
  try { process.kill(-pid, "SIGTERM"); } catch { try { process.kill(pid, "SIGTERM"); } catch { /* gone */ } }
}
function startDetached(cmd, args, { cwd, env, logFile }) {
  const out = fs.openSync(logFile, "a");
  const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ["ignore", out, out] });
  child.unref();
  return child.pid;
}

// ---------- secrets ----------

function readTestCredentials() {
  const file = path.join(REPO, ".env.smoke.local");
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^(EXPO_PUBLIC_PATTERNLY_E2E_(?:EMAIL|PASSWORD))=(.*)$/.exec(line.trim());
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  if (!out.EXPO_PUBLIC_PATTERNLY_E2E_EMAIL || !out.EXPO_PUBLIC_PATTERNLY_E2E_PASSWORD) throw new ExitError("test credentials missing in .env.smoke.local", 1);
  return { E2E_EMAIL: out.EXPO_PUBLIC_PATTERNLY_E2E_EMAIL, E2E_PASSWORD: out.EXPO_PUBLIC_PATTERNLY_E2E_PASSWORD };
}
function redact(text, secrets) {
  let t = text;
  for (const s of secrets) if (s) t = t.split(s).join("***");
  return t;
}

// ---------- Maestro ----------

function runMaestro(flowFile, env = {}, { secrets = [] } = {}) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "patternly-uireview-run-"));
  const args = ["--device", SIM, "test"];
  for (const [k, v] of Object.entries(env)) args.push("-e", `${k}=${v}`);
  args.push("--test-output-dir", outDir, path.join(FLOWS, flowFile));
  const r = sh("maestro", args, { maxBuffer: 64 * 1024 * 1024 });
  const text = redact(`${r.stdout || ""}${r.stderr || ""}${r.error ? `\n${r.error.message}` : ""}`, secrets);
  return { ok: r.status === 0, text, outDir, secrets, status: r.status };
}
function cleanupRun(run) { fs.rmSync(run.outDir, { recursive: true, force: true }); }
/** Maestro's real cause: failing command lines and error text, falling back to the last output lines. */
export function failTail(run) {
  const lines = String(run.text ?? "").split("\n");
  const hits = lines.filter((l) => /FAILED|rror|Assert|not found|Unable|Timeout|Exception/i.test(l)).slice(-8);
  const tail = lines.filter((l) => l.trim()).slice(-6);
  const merged = hits.length ? [...hits, ...tail.filter((l) => !hits.includes(l))] : tail;
  return merged.join("\n") || `maestro exited with no output (exit ${run.status ?? "?"}); first run after reinstall is known to be flaky`;
}
function findFile(dir, name) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const f = findFile(p, name); if (f) return f; } else if (e.name === name) return p;
  }
  return null;
}

// ---------- subcommands ----------

function requireLock() {
  if (!lockHeld()) throw new ExitError("simulator lock not held: run `uiReview.mjs lock` and `export PATTERNLY_SIM_LOCK=held` (or use `with-lock`)", 3);
}

async function cmdLock() {
  const r = acquireLock();
  if (!r.acquired) throw new ExitError(`simulator lock held by another agent (age ${Math.round((r.ageMs ?? 0) / 1000)}s)`, 3);
  log(r.tookOver ? "took over stale lock" : "lock acquired", "- now `export PATTERNLY_SIM_LOCK=held`");
}
async function cmdUnlock() { log(releaseLock() ? "lock released" : "no lock to release"); }

async function cmdMetro(opts) {
  const port = runtime.metroPort; const key = metroStateKey(port);
  const st = readState();
  if (opts.stop) {
    if (st[key]) { killTree(st[key]); delete st[key]; writeState(st); log(`metro stopped (port ${port})`); } else log(`no metro started by this tool on port ${port}`);
    return;
  }
  if (portListener(port).length) { log(`metro already listening on ${port} (reusing)`); return; }
  const envFile = path.join(REPO, ".env.smoke.local");
  if (!fs.existsSync(envFile)) throw new ExitError(".env.smoke.local missing", 1);
  ensureOwnNodeModules();
  const logFile = port === DEFAULT_METRO_PORT ? "/private/tmp/patternly-uireview-metro.log" : `/private/tmp/patternly-uireview-metro-${port}.log`;
  const pid = startDetached("/bin/zsh", ["-c", `set -a; . ./.env.smoke.local; set +a; exec npx expo start --localhost --port ${port}`],
    { cwd: REPO, env: process.env, logFile });
  writeState({ ...readState(), [key]: pid });
  if (!(await waitPort(port, 90000))) throw new ExitError(`metro did not start (see ${logFile})`, 1);
  log(`metro started from ${REPO}, port ${port}, pid`, pid);
}

/** Non-default port: the dev client may ignore the deep link's url, so the same address goes into the app's defaults (RCT_jsLocation). */
function pointDevClientAtMetro(port) {
  if (port === DEFAULT_METRO_PORT) return;
  const r = sh("xcrun", ["simctl", "spawn", SIM, "defaults", "write", BUNDLE_ID, "RCT_jsLocation", `localhost:${port}`]);
  if (r.status !== 0) throw new ExitError("could not set RCT_jsLocation: " + (r.stderr || r.stdout), 1);
  log(`dev client pointed at localhost:${port}`);
}

function ensureAppCache() {
  if (fs.existsSync(APP_CACHE)) return;
  const r = sh("xcrun", ["simctl", "get_app_container", SIM, BUNDLE_ID, "app"]);
  if (r.status !== 0) throw new ExitError("app not installed and no cached bundle at " + APP_CACHE, 1);
  fs.mkdirSync(path.dirname(APP_CACHE), { recursive: true });
  const c = sh("cp", ["-R", r.stdout.trim(), APP_CACHE]);
  if (c.status !== 0) throw new ExitError("could not cache app bundle", 1);
  log("cached app bundle");
}

/**
 * The cached app bundle carries the canonical content JSON of the build it was copied from, while the JS (trust manifest) always
 * comes from the current checkout via Metro. When main moves on, the bundle's content no longer matches the manifest and Today shows
 * "Patternly is unavailable" (diagnosed 10.12: "Canonical content asset ... does not match its trust manifest"). Refresh the
 * bundled files from src/content/generated before every install. Returns the names that were replaced.
 */
export function syncBundledContent(appDir = APP_CACHE, generated = path.join(REPO, "src/content/generated")) {
  const changed = [];
  for (const dir of ["canonical-content", "retained-content"]) {
    const from = path.join(generated, dir); const to = path.join(appDir, "patternly-content", dir);
    if (!fs.existsSync(from) || !fs.existsSync(to)) continue;
    for (const f of fs.readdirSync(from).filter((n) => n.endsWith(".json"))) {
      const src = path.join(from, f); const dst = path.join(to, f);
      if (fs.existsSync(dst) && fs.readFileSync(src).equals(fs.readFileSync(dst))) continue;
      fs.copyFileSync(src, dst); changed.push(`${dir}/${f}`);
    }
  }
  return changed;
}

async function cmdReset() {
  requireLock();
  await cmdMetro({});
  ensureAppCache();
  const synced = syncBundledContent();
  if (synced.length) log(`refreshed ${synced.length} bundled content file(s) from src/content/generated`);
  sh("xcrun", ["simctl", "boot", SIM]);
  sh("xcrun", ["simctl", "terminate", SIM, BUNDLE_ID]);
  // Uninstall wipes app data; keychain survives, so the recovery screen is expected and handled by reset.yaml.
  sh("xcrun", ["simctl", "uninstall", SIM, BUNDLE_ID]);
  const inst = sh("xcrun", ["simctl", "install", SIM, APP_CACHE]);
  if (inst.status !== 0) throw new ExitError("install failed: " + inst.stderr, 1);
  sh("xcrun", ["simctl", "ui", SIM, "appearance", "light"]);
  pointDevClientAtMetro(runtime.metroPort);
  const url = devClientUrl(runtime.metroPort);
  sh("xcrun", ["simctl", "openurl", SIM, url]);
  let run = runMaestro("reset.yaml");
  if (!run.ok) {
    // The first reset in a run is known to be flaky (often an empty error); retry the Maestro step once.
    log("reset step failed, retrying once. Cause:\n" + failTail(run));
    cleanupRun(run);
    sh("xcrun", ["simctl", "openurl", SIM, url]);
    run = runMaestro("reset.yaml");
  }
  const ok = run.ok; const tail = ok ? "" : failTail(run);
  cleanupRun(run);
  if (!ok) throw new ExitError("reset failed after retry:\n" + tail, 1);
  log("reset done (guest, DSA, Today)");
}

/**
 * Registering the same e-mail twice gives "account exists", so stack states start from an empty Auth emulator:
 * the account is created again on every run (deterministic, new uid, no remote data). Local emulator only; Firestore is untouched.
 */
async function clearAuthEmulator() {
  const url = authEmulatorClearUrl();
  let res;
  try { res = await fetch(url, { method: "DELETE" }); } catch (e) { throw new ExitError(`could not reach the Auth emulator (${e.message}); is \`stack up\` running?`, 1); }
  if (!res.ok) throw new ExitError(`Auth emulator clear failed (HTTP ${res.status})`, 1);
  log("auth emulator cleared (test account is registered fresh)");
}

/** Failure diagnosis: a screenshot of what the simulator shows when a flow gave up (git-ignored private dir). */
function saveFailureScreenshot(name) {
  const file = path.join(os.tmpdir(), `patternly-uireview-fail-${name.replace(/[^A-Za-z0-9._-]/g, "_")}.png`);
  const r = sh("xcrun", ["simctl", "io", SIM, "screenshot", "--type=png", file]);
  if (r.status === 0) log("failure screenshot:", file);
}

async function cmdState(opts) {
  requireLock();
  const st = resolveState(opts.positional[0]);
  if (st.needsStack) {
    const s = readState();
    if (!s.stack || !portListener(8080).length) throw new ExitError("state needs the local stack: run `uiReview.mjs stack up` first", 1);
  }
  if (!opts.noReset) await cmdReset();
  // Composite states build on lower states.
  for (const pre of PREREQUISITES[st.name] ?? []) {
    const lower = resolveState(pre);
    const run = runMaestro(lower.flow, { ...lower.env, ...flowEnv(pre) });
    const ok = run.ok; const tail = ok ? "" : failTail(run);
    cleanupRun(run);
    if (!ok) saveFailureScreenshot(pre);
    if (!ok) throw new ExitError(`prerequisite state ${pre} (for ${st.name}) failed:\n${tail}`, 1);
    log(`prerequisite ${pre} reached`);
  }
  const env = { ...st.env, ...flowEnv(st.name) };
  let secrets = [];
  if (st.needsStack) {
    const c = readTestCredentials(); Object.assign(env, c); secrets = Object.values(c);
    await clearAuthEmulator();
  }
  const t0 = Date.now();
  const run = runMaestro(st.flow, env, { secrets });
  const ok = run.ok; const tail = ok ? "" : failTail(run);
  if (!ok) saveFailureScreenshot(st.name);
  if (!ok && opts.keepOnFail) log("run output kept at", run.outDir); else cleanupRun(run);
  if (!ok) throw new ExitError(`state ${st.name} failed:\n${tail}`, 1);
  log(`state ${st.name} reached in ${Math.round((Date.now() - t0) / 1000)}s (flow only)`);
}

/**
 * Flow for a held press: Maestro swipe with identical start and end (longPressOn lasts exactly the 3 s a hold-to-confirm button
 * needs, so it would confirm). The duration must be a literal, so the flow is generated. The leading assert is the sync marker.
 */
export function holdFlowYaml(testId, point, pressMs) {
  return `appId: ${BUNDLE_ID}
---
- assertVisible:
    id: "${testId}"
- swipe:
    start: "${point}"
    end: "${point}"
    duration: ${Number(pressMs)}
`;
}

/**
 * Screenshot while an element is held down (hold-to-confirm progress, UI-01). Looks up the element in the Maestro hierarchy, starts a
 * Maestro swipe with identical start and end (a press that lasts holdMs + margin, shorter than the 3 s the button needs to confirm),
 * waits until Maestro reports it is swiping, waits holdMs and grabs the frame with simctl.
 */
async function holdShot(testId, holdMs, file) {
  const h = sh("maestro", ["--device", SIM, "hierarchy"], { maxBuffer: 64 * 1024 * 1024 });
  const jsonStart = (h.stdout || "").indexOf("{");
  let point = null;
  try { point = holdPoint(JSON.parse((h.stdout || "").slice(jsonStart)), testId); } catch { /* handled below */ }
  if (!point) throw new ExitError(`--hold: element "${testId}" not found on screen (scroll it into view first, e.g. with a flow)`, 1);
  const pressMs = holdMs + HOLD_PRESS_MARGIN_MS;
  const flowFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "patternly-uireview-hold-")), "hold.yaml");
  fs.writeFileSync(flowFile, holdFlowYaml(testId, point, pressMs));
  let child; let out; let pressedAt = null; let exited;
  // A Maestro process that dies before the marker never pressed anything (known silent start failure): start it once more.
  for (let attempt = 1; attempt <= 2 && pressedAt === null; attempt += 1) {
    child = spawn("maestro", ["--device", SIM, "test", flowFile], { stdio: ["ignore", "pipe", "pipe"] });
    out = "";
    // Maestro prints a command only when it finishes, so the press starts right after the marker assert completes.
    const onData = (d) => { out += d; if (pressedAt === null && /is visible\.\.\. COMPLETED/.test(out)) pressedAt = Date.now(); };
    child.stdout.on("data", onData); child.stderr.on("data", onData);
    exited = new Promise((resolve) => child.once("close", (code) => resolve(code)));
    const deadline = Date.now() + 120000;
    while (pressedAt === null && Date.now() < deadline) { if (child.exitCode !== null) break; await sleep(25); }
    if (pressedAt === null) { child.kill("SIGTERM"); await exited; if (attempt === 2) throw new ExitError("hold shot: Maestro never started the press:\n" + failTail({ text: out, status: child.exitCode }), 1); }
  }
  await sleep(Math.max(0, holdMs - (Date.now() - pressedAt)));
  const shot = sh("xcrun", ["simctl", "io", SIM, "screenshot", "--type=png", file]);
  const code = await exited;
  if (shot.status !== 0) throw new ExitError("hold shot: simctl screenshot failed: " + shot.stderr, 1);
  if (code !== 0) log(`note: hold press ended with Maestro exit ${code}; the frame was still captured`);
}

async function cmdShot(opts) {
  requireLock();
  const name = opts.positional[0];
  const themes = themesFor(opts.theme);
  const targets = themes.map((t) => shotPath(name, t));
  fs.mkdirSync(SHOT_ROOT, { recursive: true });
  try {
    for (const theme of themes) {
      sh("xcrun", ["simctl", "ui", SIM, "appearance", theme]);
      if (opts.hold) {
        // Settle first (toasts, animations), then hold.
        const pre = runMaestro("prepare-shot.yaml");
        const preOk = pre.ok; const preTail = preOk ? "" : failTail(pre);
        cleanupRun(pre);
        if (!preOk) throw new ExitError(`screenshot failed before hold:\n${preTail}`, 1);
        await holdShot(opts.hold, opts.holdMs ?? HOLD_MS_DEFAULT, shotPath(name, theme));
        log("saved (held)", shotPath(name, theme));
        continue;
      }
      const run = runMaestro("shot.yaml", { SHOT_NAME: `${name}-${theme}` });
      const png = run.ok ? findFile(run.outDir, `${name}-${theme}.png`) : null;
      if (!png) { const tail = failTail(run); cleanupRun(run); throw new ExitError(`screenshot failed:\n${tail}`, 1); }
      fs.copyFileSync(png, shotPath(name, theme));
      cleanupRun(run);
      log("saved", shotPath(name, theme));
    }
  } finally {
    sh("xcrun", ["simctl", "ui", SIM, "appearance", "light"]);
  }
  void targets;
}

async function cmdStack(opts) {
  const action = opts.positional[0];
  const st = readState();
  if (action === "down") {
    if (st.stack) { for (const pid of Object.values(st.stack)) killTree(pid); delete st.stack; writeState(st); log("stack stopped"); } else log("no stack started by this tool");
    return;
  }
  if (action !== "up") throw new UsageError("stack up|down");
  if (st.stack && portListener(8080).length) { log("stack already up"); return; }
  const taken = STACK_PORTS.filter((p) => portListener(p).length);
  if (taken.length) throw new ExitError(`port(s) ${taken.join(", ")} are in use by a process this tool did not start (probably the owner's \`make patternly-backend\`); not touching it`, 4);
  const backend = path.resolve(REPO, "../patternly-backend");
  const env = { ...process.env, JAVA_HOME, PATH: `${JAVA_HOME}/bin:${process.env.PATH}` };
  const emu = startDetached("firebase", ["emulators:start", "--only", "auth,firestore", "--project", "patternly-app-sandbox"], { cwd: backend, env, logFile: "/private/tmp/patternly-uireview-emulators.log" });
  writeState({ ...readState(), stack: { emulators: emu } });
  if (!(await waitPort(19099, 120000)) || !(await waitPort(18081, 120000))) { await cmdStack({ positional: ["down"] }); throw new ExitError("emulators did not start (see /private/tmp/patternly-uireview-emulators.log)", 1); }
  const api = startDetached("npm", ["run", "dev:smoke"], {
    cwd: backend, logFile: "/private/tmp/patternly-uireview-backend.log",
    env: { ...process.env, FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:19099", FIRESTORE_EMULATOR_HOST: "127.0.0.1:18081", FIREBASE_PROJECT_ID: "patternly-app-sandbox", PATTERNLY_LOCAL_SMOKE_ENTITLEMENT_STATE: "active" },
  });
  writeState({ ...readState(), stack: { emulators: emu, backend: api } });
  if (!(await waitPort(8080, 120000))) { await cmdStack({ positional: ["down"] }); throw new ExitError("backend did not start (see /private/tmp/patternly-uireview-backend.log)", 1); }
  log("stack up (/ready returning 503 is expected in smoke)");
}

/** The header comment of this file is the help text. */
export function helpText(source = fs.readFileSync(fileURLToPath(import.meta.url), "utf8")) {
  const end = source.indexOf("*/");
  return source.slice(0, end).split("\n").filter((l) => !l.startsWith("#!")).map((l) => l.replace(/^\/?\*+ ?/, "").replace(/^ \* ?/, "")).join("\n").trim();
}

async function dispatch(opts) {
  switch (opts.command) {
    case "lock": return cmdLock();
    case "unlock": return cmdUnlock();
    case "metro": return cmdMetro(opts);
    case "reset": return cmdReset();
    case "state": if (!opts.positional[0]) throw new UsageError("state <name>"); return cmdState(opts);
    case "shot": if (!opts.positional[0]) throw new UsageError("shot <name>"); return cmdShot(opts);
    case "stack": return cmdStack(opts);
    case "help": case "--help": case "-h": console.log(helpText()); return undefined;
    case "states": console.log([...Object.keys(STATE_REGISTRY), ...TRACK_IDS.map((t) => `track:${t}`)].join("\n")); return undefined;
    case "with-lock": {
      const r = acquireLock();
      if (!r.acquired) throw new ExitError("simulator lock held by another agent", 3);
      process.env.PATTERNLY_SIM_LOCK = "held";
      try {
        await dispatch(parseArgs(opts.positional));
        if (opts.then) await dispatch(parseArgs(opts.then));
      } finally { releaseLock(); }
      return undefined;
    }
    default: throw new UsageError(`unknown subcommand ${opts.command}`);
  }
}

export async function main(argv) {
  try {
    const g = extractGlobalOptions(argv);
    runtime.metroPort = g.metroPort; runtime.allowLinkedNodeModules = g.allowLinkedNodeModules;
    await dispatch(parseArgs(g.argv)); return 0;
  }
  catch (e) {
    if (e instanceof UsageError) { console.error("usage error:", e.message, "\n(see header of uiReview.mjs)"); return 2; }
    if (e instanceof ExitError) { console.error(e.message); return e.code; }
    console.error(e); return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(await main(process.argv.slice(2)));
}
