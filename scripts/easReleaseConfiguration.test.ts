import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createExpoConfig, updatesConfiguration } = require("../app.config.js") as { createExpoConfig: (environment: Record<string, string>) => { expo: Record<string, any> }; updatesConfiguration?: unknown };
const app = createExpoConfig({
  EXPO_PUBLIC_PATTERNLY_FIREBASE_PROJECT_ID: "demo-patternly-eas-config",
  EXPO_PUBLIC_PATTERNLY_FIREBASE_APP_ID: "1:1:ios:eas-config",
  EXPO_PUBLIC_PATTERNLY_FIREBASE_AUTH_DOMAIN: "demo-patternly-eas-config.firebaseapp.com",
  EXPO_PUBLIC_PATTERNLY_APPCHECK_ANDROID_PROVIDER: "debug", EXPO_PUBLIC_PATTERNLY_APPCHECK_APPLE_PROVIDER: "debug",
  EXPO_PUBLIC_PATTERNLY_BACKEND_E2E: "true", EXPO_PUBLIC_PATTERNLY_API_ORIGIN: "http://127.0.0.1:8080",
  EXPO_PUBLIC_PATTERNLY_FIREBASE_AUTH_EMULATOR_ORIGIN: "http://127.0.0.1:19099",
  EXPO_PUBLIC_PATTERNLY_PUBLIC_ENVIRONMENT: JSON.stringify({ apiOrigin: "http://127.0.0.1:8080", environment: "local", privacyUrl: "http://127.0.0.1:4173/privacy", publicWebOrigin: "http://127.0.0.1:4173", supportUrl: "mailto:support@patternly.test", termsUrl: "http://127.0.0.1:4173/terms" }),
  GOOGLE_SERVICE_INFO_PLIST: "/private/GoogleService-Info.plist", GOOGLE_SERVICES_JSON: "/private/google-services.json", PATTERNLY_RUNTIME_MODE: "smoke", EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE: "smoke",
}).expo as {
  version: string;
  runtimeVersion?: { policy?: string };
  ios?: { buildNumber?: string };
  android?: { versionCode?: number };
};
const eas = JSON.parse(readFileSync("eas.json", "utf8")) as {
  cli: { version: string; appVersionSource: string; requireCommit: boolean };
  build: Record<string, { distribution?: string; environment?: string; env?: { PATTERNLY_RUNTIME_MODE: string; EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE: string }; android?: { buildType?: string }; ios?: { simulator?: boolean }; channel?: string; autoIncrement?: boolean; extends?: string }>;
};
const easIgnore = readFileSync(".easignore", "utf8");

test("EAS release configuration has explicit version, runtime, and channel policy", () => {
  assert.equal(app.version, "0.1.1");
  assert.deepEqual(app.runtimeVersion, { policy: "appVersion" });
  assert.equal(app.ios?.buildNumber, "1");
  assert.equal(app.android?.versionCode, 13);
  assert.equal(eas.cli.appVersionSource, "local");
  assert.equal(eas.cli.requireCommit, true);
  assert.match(eas.cli.version, /^>= /u);

  assert.deepEqual(eas.build, {
    sandbox: { distribution: "internal", android: { buildType: "apk" }, channel: "sandbox", environment: "preview", env: { PATTERNLY_RUNTIME_MODE: "sandbox", EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE: "sandbox" }, node: "24.21.0" },
    "sandbox-ios-simulator": { extends: "sandbox", ios: { simulator: true } },
    "android-isolation-probe": {
      extends: "sandbox", channel: "android-isolation-probe",
      android: { gradleCommand: ":app:assembleRelease --stacktrace --max-workers=1 --no-parallel" },
      env: { EXPO_PUBLIC_PATTERNLY_PUBLIC_ENVIRONMENT: JSON.stringify({ ...JSON.parse(readFileSync("scripts/fixtures/androidIsolationPublicEnvironment.json", "utf8")), apiOrigin: "https://environment-isolation.invalid" }) },
    },
    "android-clock-probe": {
      extends: "sandbox", channel: "android-clock-probe-20261017",
      android: { gradleCommand: ":app:assembleRelease --stacktrace --max-workers=1 --no-parallel" },
      env: { EXPO_PUBLIC_PATTERNLY_ANDROID_CLOCK_PROBE_RUN_ID: "c84afbb2-a2c7-405e-91df-9fd124ace0af" },
    },
    release: { distribution: "store", channel: "production", autoIncrement: true, environment: "production", env: { PATTERNLY_RUNTIME_MODE: "release", EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE: "release" } },
  });
  // R2 (owner, 2026-11-11; T1.6): no OTA in any profile. expo-updates is not a dependency and the
  // config carries no updates section, so no build can contact EAS Update.
  assert.equal(updatesConfiguration, undefined);
  assert.equal((app as Record<string, unknown>).updates, undefined);
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string>; devDependencies?: Record<string, string> };
  assert.equal(packageJson.dependencies["expo-updates"], undefined);
  assert.equal(packageJson.devDependencies?.["expo-updates"], undefined);
});

test("EAS source archives exclude generated native output, artifacts, and credentials", () => {
  for (const entry of ["node_modules/", ".expo/", "dist/", "web-build/", "android/", "ios/", "artifacts/"]) {
    assert.match(easIgnore, new RegExp(`^${entry.replace(/[./]/g, "\\$&")}$`, "mu"));
  }
  for (const pattern of ["*.jks", "*.p8", "*.p12", "*.key", "*.mobileprovision", "credentials.json", ".env", ".env.*"]) {
    assert.match(easIgnore, new RegExp(`^${pattern.replace(/[.*]/g, "\\$&")}$`, "mu"));
  }
  assert.doesNotMatch(easIgnore, /PATTERNLY_[A-Z0-9_]+=|BEGIN (?:PRIVATE|OPENSSH) KEY/u);
});

test("Android isolation probe changes only API identity and retains the sandbox build contract", () => {
  const config = JSON.parse(readFileSync("eas.json", "utf8"));
  const probe = config.build["android-isolation-probe"];
  assert.equal(probe.extends, "sandbox");
  assert.equal(probe.channel, "android-isolation-probe");
  assert.deepEqual(Object.keys(probe).sort(), ["android", "channel", "env", "extends"]);
  assert.deepEqual(probe.android, { gradleCommand: ":app:assembleRelease --stacktrace --max-workers=1 --no-parallel" });
  assert.deepEqual(Object.keys(probe.env), ["EXPO_PUBLIC_PATTERNLY_PUBLIC_ENVIRONMENT"]);
  const baseline = JSON.parse(readFileSync("scripts/fixtures/androidIsolationPublicEnvironment.json", "utf8"));
  const publicB = JSON.parse(probe.env.EXPO_PUBLIC_PATTERNLY_PUBLIC_ENVIRONMENT);
  assert.equal(baseline.environment, "sandbox");
  assert.notEqual(baseline.apiOrigin, publicB.apiOrigin);
  assert.deepEqual(publicB, { ...baseline, apiOrigin: "https://environment-isolation.invalid" });
  const effective = { ...config.build.sandbox.env, ...probe.env };
  assert.equal(effective.PATTERNLY_RUNTIME_MODE, "sandbox");
  assert.equal(effective.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE, "sandbox");
});
