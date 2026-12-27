const { IOSConfig, withAndroidManifest, withAppDelegate, withDangerousMod, withFinalizedMod, withXcodeProject } = require("expo/config-plugins");
const { default: plist } = require("@expo/plist");
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const REMOVED_ANDROID_PERMISSIONS = [
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
  "android.permission.VIBRATE",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.WAKE_LOCK",
  "com.google.android.c2dm.permission.RECEIVE",
  "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
  "com.sec.android.provider.badge.permission.READ",
  "com.sec.android.provider.badge.permission.WRITE",
  "com.htc.launcher.permission.READ_SETTINGS",
  "com.htc.launcher.permission.UPDATE_SHORTCUT",
  "com.sonyericsson.home.permission.BROADCAST_BADGE",
  "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
  "com.anddoes.launcher.permission.UPDATE_BADGE",
  "com.anddoes.launcher.permission.UPDATE_COUNT",
  "com.majeur.launcher.permission.UPDATE_BADGE",
  "com.huawei.android.launcher.permission.CHANGE_BADGE",
  "com.huawei.android.launcher.permission.READ_SETTINGS",
  "com.huawei.android.launcher.permission.WRITE_SETTINGS",
  "android.permission.READ_APP_BADGE",
  "com.oppo.launcher.permission.READ_SETTINGS",
  "com.oppo.launcher.permission.WRITE_SETTINGS",
  "me.everything.badger.permission.BADGE_COUNT_READ",
  "me.everything.badger.permission.BADGE_COUNT_WRITE",
];

const REQUIRED_ANDROID_PERMISSION = "android.permission.INTERNET";
// Android 11+ hides other apps unless the manifest asks for them. Without these two
// lookups Custom Tabs (Google sign-in) and Play Billing fail before opening anything.
const ALLOWED_ANDROID_QUERY_ACTIONS = Object.freeze([
  "android.support.customtabs.action.CustomTabsService",
  "com.android.vending.billing.InAppBillingService.BIND",
]);

// Keep credential-encrypted, device-protected and external app storage local.
// "root" alone does not cover the other Android backup domains.
const ANDROID_BACKUP_DOMAINS = Object.freeze([
  "root", "file", "database", "sharedpref", "external",
  "device_root", "device_file", "device_database", "device_sharedpref",
]);
function androidBackupExclusions(indent) {
  return ANDROID_BACKUP_DOMAINS.map((domain) => `${indent}<exclude domain="${domain}" path="."/>`).join("\n");
}
function androidBackupRules() {
  return {
    legacy: `<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n${androidBackupExclusions("  ")}\n</full-backup-content>\n`,
    extraction: `<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n  <cloud-backup>\n${androidBackupExclusions("    ")}\n  </cloud-backup>\n  <device-transfer>\n${androidBackupExclusions("    ")}\n  </device-transfer>\n</data-extraction-rules>\n`,
  };
}
const APP_FUNCTIONALITY_PURPOSE = "NSPrivacyCollectedDataTypePurposeAppFunctionality";
const ANALYTICS_PURPOSE = "NSPrivacyCollectedDataTypePurposeAnalytics";
const PRIVACY_INFO_XC_PRIVACY = Object.freeze({
  NSPrivacyAccessedAPITypes: [
    { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp", NSPrivacyAccessedAPITypeReasons: ["C617.1", "0A2A.1", "3B52.1"] },
    { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1", "1C8F.1", "C56D.1"] },
    { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace", NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"] },
    { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategorySystemBootTime", NSPrivacyAccessedAPITypeReasons: ["35F9.1"] },
  ],
  NSPrivacyCollectedDataTypes: [
    "Name",
    "EmailAddress",
    "UserID",
    "DeviceID",
    "OtherUserContent",
    "CustomerSupport",
    "OtherDiagnosticData",
  ].map((suffix) => ({
    NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${suffix}`,
    NSPrivacyCollectedDataTypeLinked: true,
    NSPrivacyCollectedDataTypeTracking: false,
    NSPrivacyCollectedDataTypePurposes: [APP_FUNCTIONALITY_PURPOSE],
  })).concat(["ProductInteraction", "PurchaseHistory"].map((suffix) => ({
    NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${suffix}`,
    NSPrivacyCollectedDataTypeLinked: true,
    NSPrivacyCollectedDataTypeTracking: false,
    NSPrivacyCollectedDataTypePurposes: [APP_FUNCTIONALITY_PURPOSE, ANALYTICS_PURPOSE],
  }))),
  NSPrivacyTracking: false,
});

function privacyInfoXcPrivacy() {
  return plist.build(PRIVACY_INFO_XC_PRIVACY);
}

function withoutRemoteNotificationEntitlement(entitlements) {
  const { ["aps-environment"]: _remoteNotification, ...remaining } = entitlements;
  return remaining;
}

function withoutRemoteNotificationBackgroundMode(infoPlist) {
  if (!Array.isArray(infoPlist.UIBackgroundModes)) return infoPlist;
  const modes = infoPlist.UIBackgroundModes.filter((mode) => mode !== "remote-notification");
  if (modes.length === 0) {
    const { UIBackgroundModes: _remoteNotification, ...remaining } = infoPlist;
    return remaining;
  }
  return { ...infoPlist, UIBackgroundModes: modes };
}

function parsePlist(path) {
  return plist.parse(readFileSync(path, "utf8"));
}

function writePlist(path, value) {
  writeFileSync(path, plist.build(value));
}

function withIosPrivacyManifestResource(config) {
  return withXcodeProject(config, (nextConfig) => {
    const projectName = nextConfig.modRequest.projectName;
    const privacyFilePath = join(projectName, "PrivacyInfo.xcprivacy");
    if (!nextConfig.modResults.hasFile(privacyFilePath)) {
      nextConfig.modResults = IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath: privacyFilePath,
        groupName: projectName,
        isBuildFile: true,
        project: nextConfig.modResults,
      });
    }
    return nextConfig;
  });
}

function finalizeIosPrivacyBoundary(nextConfig) {
  const { modRequest } = nextConfig;
  const projectDirectory = join(modRequest.platformProjectRoot, modRequest.projectName);
  mkdirSync(projectDirectory, { recursive: true });
  writeFileSync(join(projectDirectory, "PrivacyInfo.xcprivacy"), privacyInfoXcPrivacy());

  const entitlementsPath = IOSConfig.Entitlements.getEntitlementsPath(modRequest.projectRoot);
  if (entitlementsPath && existsSync(entitlementsPath)) {
    const entitlements = parsePlist(entitlementsPath);
    const withoutRemoteNotification = withoutRemoteNotificationEntitlement(entitlements);
    if (entitlements["aps-environment"] !== undefined) writePlist(entitlementsPath, withoutRemoteNotification);
  }

  const infoPlistPath = IOSConfig.Paths.getInfoPlistPath(modRequest.projectRoot);
  if (existsSync(infoPlistPath)) {
    const infoPlist = parsePlist(infoPlistPath);
    const withoutRemoteNotification = withoutRemoteNotificationBackgroundMode(infoPlist);
    if (JSON.stringify(infoPlist) !== JSON.stringify(withoutRemoteNotification)) writePlist(infoPlistPath, withoutRemoteNotification);
  }
  return nextConfig;
}

function withAndroidBackupPolicy(config) {
  const fingerprint = config.extra?.patternlyEnvironmentFingerprint;
  if (typeof fingerprint !== "string" || !/^[a-f0-9]{64}$/.test(fingerprint)) {
    throw new Error("Patternly Android manifest requires its canonical environment fingerprint.");
  }
  const manifest = config.modResults.manifest;
  manifest.$ = { ...manifest.$, "xmlns:tools": "http://schemas.android.com/tools" };
  manifest["uses-permission"] = [
    { $: { "android:name": REQUIRED_ANDROID_PERMISSION, "tools:node": "replace" } },
    ...REMOVED_ANDROID_PERMISSIONS.map((name) => ({ $: { "android:name": name, "tools:node": "remove" } })),
  ];
  // "replace" drops every <queries> that libraries declare and keeps only this list.
  manifest.queries = [{
    $: { "tools:node": "replace" },
    intent: ALLOWED_ANDROID_QUERY_ACTIONS.map((name) => ({ action: [{ $: { "android:name": name } }] })),
  }];
  const application = manifest.application?.[0];
  if (!application) throw new Error("Patternly Android manifest has no application element.");
  const fingerprintName = "com.patternly.environmentFingerprint";
  application["meta-data"] = [
    ...(application["meta-data"] ?? []).filter((entry) => entry.$?.["android:name"] !== fingerprintName),
    { $: { "android:name": fingerprintName, "android:value": fingerprint } },
  ];
  application.$ = {
    ...application.$,
    "android:allowBackup": "false",
    "android:dataExtractionRules": "@xml/data_extraction_rules",
    "android:fullBackupContent": "@xml/backup_rules",
  };
  return config;
}

// Also compiled by the native acceptance probe; this is the sole policy implementation.
function iosBackupPolicySwift() {
  return `  private func applyPatternlyStorageBackupPolicy(documents: URL, library: URL, bundleIdentifier: String) throws {
    // RC 5.87.1 uses either standard defaults (legacy) or its own suite. Exclude
    // their containing directory so atomic plist replacements remain contained.
    // All Patternly preferences intentionally stay local to this installation.
    let directories = [
      documents.appendingPathComponent("mmkv", isDirectory: true),
      documents.appendingPathComponent("patternly-content-node-packages-v1", isDirectory: true),
      library.appendingPathComponent("Preferences", isDirectory: true),
      library.appendingPathComponent("Application Support", isDirectory: true)
        .appendingPathComponent("\\(bundleIdentifier).revenuecat", isDirectory: true),
      // Pinned feature/ad event stores use the raw support base, without bundle suffix.
      library.appendingPathComponent("Application Support", isDirectory: true)
        .appendingPathComponent("revenuecat", isDirectory: true)
    ]
    for directory in directories {
      try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
      var target = directory
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try target.setResourceValues(values)
      target.removeAllCachedResourceValues()
      guard try target.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true else {
        throw NSError(domain: "PatternlyBackupPolicy", code: 1)
      }
    }
  }

`;
}

function injectIosBackupPolicy(source, { requireFirebaseGeneratedRegion = false } = {}) {
  // Replace our previous generated helper rather than silently retaining stale policy.
  let next = source.replace(/  private func configureCanonicalStorageBackupPolicy\(\) \{[\s\S]*?\n  \}\n\n/g, "")
    .replace(/  private func applyPatternlyStorageBackupPolicy\(documents: URL, library: URL, bundleIdentifier: String\) throws \{[\s\S]*?\n  \}\n\n/g, "")
    .replace(/  \/\/ @patternly-acm-native-fixture-helper-begin\n[\s\S]*?  \/\/ @patternly-acm-native-fixture-helper-end\n/g, "")
    .replace(/    if patternlyACMFixtureMarkerPresent\(\) \{\n#if DEBUG\n      RCTBundleURLProviderAllowPackagerServerAccess\(false\)\n#endif\n      preparePatternlyACMFixtureStorage\(\)\n    \} else \{\n      configureCanonicalStorageBackupPolicy\(\)\n    \}\n\n/g, "")
    .replace(/    if patternlyACMFixtureMarkerPresent\(\) \{\n      preparePatternlyACMFixtureStorage\(\)\n    \} else \{\n      configureCanonicalStorageBackupPolicy\(\)\n    \}\n\n/g, "")
    .replace(/    configureCanonicalStorageBackupPolicy\(\)\n\n/g, "");
  const firebaseGuardStart = "    // @patternly-acm-native-firebase-guard-begin\n";
  const firebaseGuardEnd = "    // @patternly-acm-native-firebase-guard-end\n";
  const oldGuardStart = next.indexOf(firebaseGuardStart);
  const oldGuardEnd = next.indexOf(firebaseGuardEnd);
  if (oldGuardStart >= 0 || oldGuardEnd >= 0) {
    if (oldGuardStart < 0 || oldGuardEnd < oldGuardStart) throw new Error("Patternly AppDelegate Firebase fixture guard is incomplete.");
    const guardedBlock = next.slice(oldGuardStart, oldGuardEnd);
    const innerStartText = "    if !patternlyACMFixtureMarkerPresent() {\n";
    const innerEndText = "    } // Patternly ACM native fixture Firebase guard\n";
    const innerStart = guardedBlock.indexOf(innerStartText);
    const innerEnd = guardedBlock.lastIndexOf(innerEndText);
    if (innerStart < 0 || innerEnd < innerStart) throw new Error("Patternly AppDelegate Firebase fixture guard is malformed.");
    const generatedRegion = guardedBlock.slice(innerStart + innerStartText.length, innerEnd).trim();
    const beforeGuard = next.slice(0, oldGuardStart).replace(/[ \t]*\n*$/, "\n");
    const afterGuard = next.slice(oldGuardEnd + firebaseGuardEnd.length).replace(/^\n(?:[ \t]*\n)*/, "\n");
    next = `${beforeGuard}${generatedRegion}\n${afterGuard}`;
  }
  if (next.includes("configureCanonicalStorageBackupPolicy") || next.includes("applyPatternlyStorageBackupPolicy")) {
    throw new Error("Patternly AppDelegate contains an unsupported backup policy helper.");
  }
  if (!next.includes("import Foundation")) next = `import Foundation\n${next}`;
  if (!next.includes("import CoreFoundation")) next = `import CoreFoundation\n${next}`;
  const launchStart = "  ) -> Bool {\n";
  const launchMethodIndex = next.indexOf("didFinishLaunchingWithOptions");
  const launchIndex = next.indexOf(launchStart, launchMethodIndex);
  if (launchMethodIndex < 0 || launchIndex < 0 || next.split("  // Linking API\n").length !== 2) {
    throw new Error("Patternly AppDelegate backup policy anchors were not found.");
  }
  const helper = `  // @patternly-acm-native-fixture-helper-begin
  private func patternlyACMFixtureMarkerPresent() -> Bool {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["PatternlyACMNativeFixture", "PatternlyACMNativeFixtureRunUUID", "PatternlyACMNativeFixtureOperation"]
      .contains { info[$0] != nil }
  }

  private func patternlyACMFixtureIsValid() -> Bool {
#if DEBUG
    guard let markerValue = Bundle.main.object(forInfoDictionaryKey: "PatternlyACMNativeFixture") as? NSNumber,
          CFGetTypeID(markerValue) == CFBooleanGetTypeID(), markerValue.boolValue,
          Bundle.main.object(forInfoDictionaryKey: "PatternlyRuntimeMode") as? String == "smoke",
          let runUUID = Bundle.main.object(forInfoDictionaryKey: "PatternlyACMNativeFixtureRunUUID") as? String,
          let operation = Bundle.main.object(forInfoDictionaryKey: "PatternlyACMNativeFixtureOperation") as? String,
          ["create", "resume"].contains(operation) else { return false }
    let pattern = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$"
    return UUID(uuidString: runUUID) != nil && runUUID.range(of: pattern, options: .regularExpression) != nil
#else
    return false
#endif
  }

  private func preparePatternlyACMFixtureStorage() {
    guard patternlyACMFixtureIsValid(),
          let runUUID = Bundle.main.object(forInfoDictionaryKey: "PatternlyACMNativeFixtureRunUUID") as? String,
          let library = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else { return }
    let directory = library.appendingPathComponent("Patternly", isDirectory: true)
      .appendingPathComponent("ACMNative", isDirectory: true)
      .appendingPathComponent(runUUID.lowercased(), isDirectory: true)
      .appendingPathComponent("mmkv", isDirectory: true)
    do {
      try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      var target = directory
      try target.setResourceValues(values)
      target.removeAllCachedResourceValues()
      guard try target.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true else { return }
    } catch { return }
  }

  private func configureCanonicalStorageBackupPolicy() {
    guard let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first,
          let library = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first,
          let bundleIdentifier = Bundle.main.bundleIdentifier else {
      fatalError("Patternly cannot locate its canonical storage directory.")
    }
    do {
      try applyPatternlyStorageBackupPolicy(documents: documents, library: library, bundleIdentifier: bundleIdentifier)
    } catch {
      fatalError("Patternly cannot establish its local-storage backup policy.")
    }
  }

` + iosBackupPolicySwift() + "  // @patternly-acm-native-fixture-helper-end\n";
  const withLaunchCall = `${next.slice(0, launchIndex + launchStart.length)}    if patternlyACMFixtureMarkerPresent() {
#if DEBUG
      RCTBundleURLProviderAllowPackagerServerAccess(false)
#endif
      preparePatternlyACMFixtureStorage()
    } else {
      configureCanonicalStorageBackupPolicy()
    }

${next.slice(launchIndex + launchStart.length)}`;
  let transformed = withLaunchCall.replace("  // Linking API\n", `${helper}  // Linking API\n`);
  const firebaseBegin = "// @generated begin @react-native-firebase/app-check - expo prebuild";
  const firebaseEnd = "// @generated end @react-native-firebase/app-check";
  const beginIndex = transformed.indexOf(firebaseBegin);
  const endIndex = transformed.indexOf(firebaseEnd);
  if (requireFirebaseGeneratedRegion && (beginIndex < 0 || endIndex < 0)) {
    throw new Error("Patternly AppDelegate Firebase generated region is missing for the ACM native fixture.");
  }
  if (beginIndex >= 0 || endIndex >= 0) {
    if (beginIndex < 0 || endIndex < beginIndex || transformed.indexOf(firebaseBegin, beginIndex + firebaseBegin.length) >= 0
      || transformed.indexOf(firebaseEnd, endIndex + firebaseEnd.length) >= 0) {
      throw new Error("Patternly AppDelegate Firebase generated region is ambiguous.");
    }
    const lineStart = transformed.lastIndexOf("\n", beginIndex) + 1;
    const indentation = transformed.slice(lineStart, beginIndex) || "    ";
    const generatedRegion = transformed.slice(beginIndex, endIndex + firebaseEnd.length);
    if (requireFirebaseGeneratedRegion
      && (!/\bRNFBAppCheckModule\.sharedInstance\(\)/u.test(generatedRegion)
        || !/\bFirebaseApp\.configure\(\)/u.test(generatedRegion))) {
      throw new Error("Patternly AppDelegate Firebase generated region has an unexpected ACM fixture shape.");
    }
    const guardOpen = `${indentation}// @patternly-acm-native-firebase-guard-begin\n${indentation}if !patternlyACMFixtureMarkerPresent() {\n`;
    const guardClose = `\n${indentation}} // Patternly ACM native fixture Firebase guard\n${indentation}// @patternly-acm-native-firebase-guard-end`;
    transformed = `${transformed.slice(0, lineStart)}${guardOpen}${generatedRegion}${guardClose}${transformed.slice(endIndex + firebaseEnd.length)}`;
  }
  return transformed;
}

function withPrivacyBoundary(config) {
  config = withAndroidManifest(config, withAndroidBackupPolicy);
  config = withDangerousMod(config, ["android", async (nextConfig) => {
    const xmlDirectory = join(nextConfig.modRequest.platformProjectRoot, "app", "src", "main", "res", "xml");
    mkdirSync(xmlDirectory, { recursive: true });
    const rules = androidBackupRules();
    writeFileSync(join(xmlDirectory, "backup_rules.xml"), rules.legacy);
    writeFileSync(join(xmlDirectory, "data_extraction_rules.xml"), rules.extraction);
    return nextConfig;
  }]);
  config = withAppDelegate(config, (nextConfig) => {
    const requireFirebaseGeneratedRegion = nextConfig.extra?.patternlyACMNativeFixture?.enabled === true;
    nextConfig.modResults.contents = injectIosBackupPolicy(nextConfig.modResults.contents, { requireFirebaseGeneratedRegion });
    return nextConfig;
  });
  config = withIosPrivacyManifestResource(config);
  return withFinalizedMod(config, ["ios", finalizeIosPrivacyBoundary]);
}

module.exports = withPrivacyBoundary;
module.exports.injectIosBackupPolicy = injectIosBackupPolicy;
module.exports.withAndroidBackupPolicy = withAndroidBackupPolicy;
module.exports.privacyInfoXcPrivacy = privacyInfoXcPrivacy;
module.exports.withoutRemoteNotificationEntitlement = withoutRemoteNotificationEntitlement;
module.exports.withoutRemoteNotificationBackgroundMode = withoutRemoteNotificationBackgroundMode;
module.exports.iosBackupPolicySwift = iosBackupPolicySwift;

module.exports.androidBackupRules = androidBackupRules;
