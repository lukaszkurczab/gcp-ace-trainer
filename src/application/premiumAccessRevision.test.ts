import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isPremiumAccessOutdated, readPremiumAccessRevision, subscribePremiumAccessRevision, type PremiumAccess } from "./premiumAccessRevision";
import { setPremiumTestingAccess } from "./premiumTesting";
import { MemoryKeyValueStorage, installKeyValueStorageForTests } from "../infrastructure/storage/mmkvClient";

const read = (access: PremiumAccess, revision = 0) => ({ access, revision });

test("shown Premium access is outdated after any gain and after a settled loss only", () => {
  assert.equal(isPremiumAccessOutdated(read("unavailable"), read("allowed")), true);
  assert.equal(isPremiumAccessOutdated(read("denied"), read("allowed")), true);
  assert.equal(isPremiumAccessOutdated(read("allowed"), read("denied")), true);
  assert.equal(isPremiumAccessOutdated(read("allowed"), read("unavailable")), false, "an identity proof in flight does not hide known access");
  assert.equal(isPremiumAccessOutdated(read("allowed"), read("unavailable", 1)), true, "the test switch turned off");
  assert.equal(isPremiumAccessOutdated(read("allowed"), read("allowed", 5)), false, "the same access never reloads");
});

test("the Premium testing switch announces each change after it is stored", () => {
  const previous = process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE;
  process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE = "sandbox";
  installKeyValueStorageForTests(new MemoryKeyValueStorage());
  const seen: number[] = [];
  const unsubscribe = subscribePremiumAccessRevision(() => seen.push(readPremiumAccessRevision()));
  try {
    const before = readPremiumAccessRevision();
    setPremiumTestingAccess(true);
    setPremiumTestingAccess(false);
    assert.deepEqual(seen, [before + 1, before + 2]);
    unsubscribe();
    setPremiumTestingAccess(true);
    assert.equal(seen.length, 2);
  } finally {
    unsubscribe();
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE; else process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE = previous;
  }
});

test("the account provider announces a verified entitlement and the end of an identity proof", () => {
  const provider = readFileSync("src/application/account/AccountSessionProvider.tsx", "utf8");
  assert.match(provider, /if \(!replacePremiumCacheFromFreshResponse\([^\n]*\n\s*notifyPremiumAccessChanged\(\);/, "after the cache is written");
  assert.match(provider, /accountIdentityProofInFlightRef\.current = null;\s*notifyPremiumAccessChanged\(\);/, "after the latch is cleared");
});
