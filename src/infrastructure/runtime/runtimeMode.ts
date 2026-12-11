export type PatternlyRuntimeMode = "sandbox" | "smoke" | "release";

export function parsePatternlyRuntimeMode(mode: unknown): PatternlyRuntimeMode | undefined {
  if (mode === "sandbox" || mode === "smoke" || mode === "release") return mode;
  return undefined;
}

/**
 * The runtime mode is compiled into the bundle; development never implies smoke.
 * Expo inlines only direct `process.env.EXPO_PUBLIC_*` member reads into release
 * bundles, so the default path must read the variable directly. An explicit
 * environment (scripts, tests) is read as given.
 */
export function readPatternlyRuntimeMode(environment?: NodeJS.ProcessEnv): PatternlyRuntimeMode | undefined {
  if (environment !== undefined && environment !== process.env) return parsePatternlyRuntimeMode(environment.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE);
  const mode = parsePatternlyRuntimeMode(process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE);
  if (mode !== undefined) return mode;
  return isPatternlyPerfBuild() ? "smoke" : undefined;
}

/**
 * Local Release "perf" build (Plan T0.1): Release JS against the local smoke
 * backend, with the trace written to a file. app.config.js accepts the flag only
 * for local, non-EAS, loopback smoke builds. Direct reads keep it compile-time.
 */
export function isPatternlyPerfBuild(): boolean {
  return process.env.EXPO_PUBLIC_PATTERNLY_PERF_BUILD === "1"
    && process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE === "smoke";
}

/** Local smoke integrations (local backend, Auth emulator, local App Check) run in development or in the perf build. */
export function isPatternlyLocalSmokeBuild(development: boolean = typeof __DEV__ !== "undefined" && __DEV__): boolean {
  return (development || isPatternlyPerfBuild()) && isPatternlySmokeRuntime();
}

export function isPatternlySmokeRuntime(): boolean {
  return readPatternlyRuntimeMode() === "smoke";
}

/**
 * Email/password verification is skipped only in the explicit local smoke
 * runtime. Every remotely configured, release, missing, or unknown runtime
 * keeps the identity requirement.
 */
export function requiresVerifiedPasswordIdentity(runtimeMode: PatternlyRuntimeMode | undefined): boolean {
  return runtimeMode !== "smoke";
}

/**
 * Sandbox and local development builds may expose controls that simulate an
 * account entitlement. Release builds must always use the account-backed
 * entitlement path instead.
 */
export function isPatternlyPremiumTestingRuntime(): boolean {
  const mode = readPatternlyRuntimeMode();
  return mode === "sandbox" || mode === "smoke";
}
