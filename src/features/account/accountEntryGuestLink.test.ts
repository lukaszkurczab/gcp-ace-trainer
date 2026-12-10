import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { shouldOfferContinueWithoutAccount } from "./accountEntryGuestLink";

test("the guest link is offered on the first-start entry only", () => {
  assert.equal(shouldOfferContinueWithoutAccount({ accountKind: "signedOut", returnToSettings: false }), true);
  assert.equal(shouldOfferContinueWithoutAccount({ accountKind: "guest", returnToSettings: false }), false);
  assert.equal(shouldOfferContinueWithoutAccount({ accountKind: "guest", returnToSettings: true }), false);
  assert.equal(shouldOfferContinueWithoutAccount({ accountKind: "signedOut", returnToSettings: true }), false);
  assert.equal(shouldOfferContinueWithoutAccount({ accountKind: "guestAccessBlocked", returnToSettings: false }), false);
});

test("sign-in renders the guest link only through the entry-point rule, in the content, not the footer", () => {
  const screen = readFileSync(new URL("./AccountEntryScreen.tsx", import.meta.url), "utf8");
  assert.match(screen, /shouldOfferContinueWithoutAccount\(\{ accountKind: account\.state\.kind, returnToSettings \}\)/u);
  assert.match(screen, /offerGuestLink \? [\s\S]*?testID="account-sign-in-guest"/u);
});
