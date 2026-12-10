import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { ROUTES } from "../../constants/routes";
import { getBackDestinationTranslation } from "../../navigation/backDestination";

// UI-29: guest privacy request is split into "new request" and "open an existing request" (Request ID -> code -> status).
const read = (file: string) => readFileSync(file, "utf8");
const form = read("src/features/home/GuestPrivacyRequestsScreen.tsx");
const open = read("src/features/home/GuestPrivacyRequestOpenScreen.tsx");
const navigator = read("src/navigation/RootNavigator.tsx");
const types = read("src/navigation/types.ts");
const locales = ["en", "pl", "de", "fr", "es", "it", "et"];
const newKeys = ["guestPrivacyHaveRequestId", "guestPrivacyHaveCode", "guestPrivacyRightLabel"];

test("open-request route is registered with params and a back destination", () => {
  assert.equal(ROUTES.PRIVACY_REQUEST_OPEN, "PrivacyRequestOpen");
  assert.match(navigator, /name=\{ROUTES\.PRIVACY_REQUEST_OPEN\}[\s\S]*?component=\{GuestPrivacyRequestOpenScreen\}/);
  assert.match(types, /\[ROUTES\.PRIVACY_REQUEST_OPEN\]: \{ justSubmitted\?: boolean \} \| undefined/);
  assert.deepEqual(getBackDestinationTranslation({ name: ROUTES.PRIVACY_REQUEST_OPEN }), { namespace: "data", key: "guestPrivacy.existingRequest" });
});

test("the new-request screen no longer holds code entry and links to the open-request screen", () => {
  for (const id of ["guest-privacy-code", "guest-privacy-verify", "guest-privacy-resend", "guest-privacy-request-id", "guest-privacy-refresh"]) assert.doesNotMatch(form, new RegExp(id), id);
  for (const id of ["guest-privacy-email", "guest-privacy-submit", "guest-privacy-have-request"]) assert.match(form, new RegExp(id), id);
  assert.match(form, /onOpenRequest\(true\)/);
  assert.match(read("src/features/home/PrivacyRequestsScreen.tsx"), /navigation\.navigate\(ROUTES\.PRIVACY_REQUEST_OPEN, justSubmitted \? \{ justSubmitted: true \} : undefined\)/);
});

test("the open-request screen walks request ID, code and status with the unchanged backend calls and a sticky footer", () => {
  assert.match(open, /useState<Step>\(justSubmitted \? "code" : "request"\)/);
  for (const call of ["resendGuestPrivacyCode(requestId.trim(), email.trim())", "verifyGuestPrivacyCode(code.trim())", "readGuestPrivacyResponse(id, token)", "clearGuestPrivacyDraft()"]) assert.ok(open.includes(call), call);
  assert.match(open, /footer=\{footer\}\s+footerVariant="sticky"/);
  assert.match(open, /textContentType="oneTimeCode"/);
});

test("new layout labels exist in all seven languages and legal copy keys stay untouched", () => {
  for (const locale of locales) {
    const settings = JSON.parse(read(`src/locales/${locale}/settings.json`)) as Record<string, string>;
    for (const key of newKeys) assert.ok(settings[key]?.trim(), `${locale}.${key}`);
    const data = JSON.parse(read(`src/locales/${locale}/data.json`)) as { guestPrivacy: Record<string, string> };
    for (const key of ["intro", "pending", "existingRequest", "requestId", "code", "resend", "verify", "refresh", "statusTitle"]) assert.ok(data.guestPrivacy[key], `${locale}.guestPrivacy.${key}`);
  }
});
