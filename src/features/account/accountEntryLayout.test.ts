import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const screen = readFileSync(new URL("./AccountEntryScreen.tsx", import.meta.url), "utf8");

test("sign-in, registration, recovery and reset share one layout with the primary action in the sticky footer (UI-43)", () => {
  const layout = screen.slice(screen.indexOf("function AuthLayout"), screen.indexOf("function AuthLink"));
  assert.match(layout, /ambientVariant="auth"/u);
  assert.match(layout, /footer=\{footer\}\s*footerVariant="sticky"/u);
  assert.match(layout, /KeyboardAvoidingView/u);
  assert.match(layout, /<AuthText style=\{styles\.authTitle\}>\{title\}<\/AuthText>/u);
  assert.equal((screen.match(/<AuthLayout\b/gu) ?? []).length, 2, "sign-in and the recovery/register/reset branch");
  for (const id of ["account-sign-in-submit", "account-register-submit", "account-recovery-submit", "account-reset-submit"]) {
    assert.match(screen, new RegExp(`testID="${id}"[\\s\\S]{0,80}variant="primary"`, "u"), `${id} is a primary button`);
  }
  // The forms no longer carry their own submit button.
  const forms = screen.slice(screen.indexOf("function SignInForm"), screen.indexOf("function Divider")) + screen.slice(screen.indexOf("function CredentialsForm"), screen.indexOf("function renderFeedback"));
  assert.doesNotMatch(forms, /<Button\b/u);
  // W10 (owner 11.12.2026) replaces the UI-43 "title on top": the block is centred between the header and the sticky action.
  assert.match(screen, /authScreen: \{ justifyContent: "center" \}/u);
});

test("registration button keeps its primary style when disabled (UI-43)", () => {
  assert.match(screen, /<Button\s+dimmedWhenDisabled\s+disabled=\{acceptedTerms === false\}/u);
  const button = readFileSync(new URL("../../components/Button.tsx", import.meta.url), "utf8");
  assert.match(button, /dimmedDisabled: \{\s*opacity: 0\.45,/u);
});

test("every secondary link on the account entry screens uses the one AuthLink style (UI-43)", () => {
  const link = screen.slice(screen.indexOf("function AuthLink"), screen.indexOf("function DeletionContinuationScreen"));
  assert.match(link, /labelStyle=\{styles\.authLinkLabel\} onPress=\{onPress\} testID=\{testID\} variant="ghost"/u);
  for (const id of ["account-forgot-password", "account-entry-register", "account-sign-in-guest", "account-register-back-to-sign-in"]) {
    assert.match(screen, new RegExp(`<AuthLink [^\\n]*testID="${id}"`, "u"), `${id} is an AuthLink`);
  }
  assert.doesNotMatch(screen, /textActionLabel|guestActionLabel|registrationSignInLink/u);
  assert.match(screen, /authLinkLabel: \{[^}]*color: palette\.primary[^}]*\}/u);
  assert.doesNotMatch(screen.slice(screen.indexOf("authLinkLabel: {"), screen.indexOf("authLinkLabel: {") + 200), /underline/u);
});

test("sign-in always offers a way back: the previous screen, else the first-start welcome (W9)", () => {
  assert.doesNotMatch(screen, /backAction=\{undefined\}/u);
  assert.match(screen, /const signInBackAction: BackAction = backAction \?\? \(initialMode === "signIn" \? undefined : \{[\s\S]{0,120}setMode\("entry"\)/u);
  assert.match(screen, /<AuthLayout\s+backAction=\{signInBackAction\}/u);
});
