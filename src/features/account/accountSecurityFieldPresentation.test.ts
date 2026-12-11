import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("password-change field errors use the localized field-specific copy", () => {
  const screen = readFileSync("src/features/account/AccountSecurityScreen.tsx", "utf8");
  const accountLocales = ["en", "pl"].map((locale) => JSON.parse(readFileSync(`src/locales/${locale}/account.json`, "utf8")) as Record<string, string>);
  const settingsLocales = ["en", "pl"].map((locale) => JSON.parse(readFileSync(`src/locales/${locale}/settings.json`, "utf8")) as Record<string, string>);

  assert.match(screen, /failure === "passwordMismatch"\s*\? ta\("passwordMismatch"\)/u);
  assert.match(screen, /failure === "weakPassword"\s*\? ta\("weakPassword"\)/u);
  assert.match(screen, /failure === "emailUnavailable"\s*\? "emailChangeAddressUnavailable"\s*:\s*"emailChangeAddressError"/u);
  assert.match(screen, /t\("emailChangePasswordError"\)/u);
  assert.match(screen, /testID=\{`\$\{id\}-error`\}/u);
  assert.deepEqual(accountLocales.map((locale) => locale.passwordMismatch), ["Passwords do not match.", "Hasła nie są takie same."]);
  assert.deepEqual(accountLocales.map((locale) => locale.weakPassword), ["Use at least 8 characters for your password.", "Hasło musi mieć co najmniej 8 znaków."]);
  assert.deepEqual(accountLocales.map((locale) => locale.invalidCredential), ["We couldn’t verify your sign-in details.", "Nie udało się potwierdzić danych logowania."]);
  assert.deepEqual(accountLocales.map((locale) => locale.emailUnavailable), ["This email address can't be used. Try a different address.", "Tego adresu e-mail nie można użyć. Spróbuj innego adresu."]);
  assert.deepEqual(settingsLocales.map((locale) => locale.emailChangeAddressUnavailable), ["This email address can't be used. Try a different address.", "Tego adresu e-mail nie można użyć. Spróbuj innego adresu."]);
  assert.ok(settingsLocales.every((locale) => !/already|exists|account|zaję|istnie/u.test(locale.emailChangeAddressUnavailable ?? "")));
  assert.deepEqual(settingsLocales.map((locale) => locale.emailChangePasswordError), ["We couldn't verify your password. Check it and try again.", "Nie udało się potwierdzić hasła. Sprawdź je i spróbuj ponownie."]);
});

test("security forms follow the account entry conventions: current password first, visibility toggle, named actions, sticky footer (UI-47)", () => {
  const screen = readFileSync("src/features/account/AccountSecurityScreen.tsx", "utf8");
  const locales = ["en", "pl", "de", "fr", "es", "it", "et"].map((locale) => JSON.parse(readFileSync(`src/locales/${locale}/settings.json`, "utf8")) as Record<string, string>);

  // Change password: the current password is rendered before the new password and its confirmation.
  const currentAt = screen.indexOf('field(t("currentPassword"), password, setPassword, "security-password", true)');
  const newAt = screen.indexOf('field(t("newPassword")');
  const confirmAt = screen.indexOf('field(t("confirmNewPassword")');
  assert.ok(currentAt > 0 && newAt > currentAt && confirmAt > newAt);
  // Change email: the current password is rendered before the new address, as in Change password.
  const emailPasswordAt = screen.indexOf('mode === "email" && usesPassword && !prepared ? field(t("currentPassword")');
  const newEmailAt = screen.indexOf('field(t("newEmail")');
  assert.ok(emailPasswordAt > 0 && newEmailAt > emailPasswordAt);
  // Every password field carries the shared visibility toggle.
  assert.match(screen, /secureTextEntry=\{secret && !visible\}/u);
  assert.match(screen, /<PasswordVisibilityButton[^\n]*testID=\{`\$\{id\}-visibility`\}/u);
  // The primary action is in the sticky footer and named after the action; deletion is destructive.
  assert.match(screen, /footer=\{footer\} footerVariant="sticky"/u);
  assert.match(screen, /mode === "email" \? "changeEmail" : "changePassword"/u);
  assert.match(screen, /"deleteMyAccount"/u);
  assert.match(screen, /const actionVariant = mode === "delete" \? "destructive" : "primary"/u);
  assert.match(screen, /<Button dimmedWhenDisabled disabled=\{blocked \|\| \(usesPassword && password\.length === 0\)\}/u);
  assert.match(screen, /placeholderTextColor=\{styles\.placeholder\.color as string\}/u);
  assert.doesNotMatch(screen, /<ScrollView/u);
  // One-sentence intros.
  for (const locale of locales) {
    for (const key of ["emailChangeIntro", "passwordChangeIntro"]) {
      const sentence = locale[key] ?? "";
      assert.ok(sentence.length > 0 && sentence.length < 120, `${key} stays one short sentence`);
      assert.equal((sentence.match(/[.!?](\s|$)/gu) ?? []).length, 1, `${key} is a single sentence`);
    }
    assert.ok(locale.deleteMyAccount);
  }
});

test("the 8-character requirement is visible under new-password fields before any attempt (UI-47)", () => {
  const security = readFileSync("src/features/account/AccountSecurityScreen.tsx", "utf8");
  const entry = readFileSync("src/features/account/AccountEntryScreen.tsx", "utf8");
  assert.match(security, /hint=\{id === "security-new-password" \? ta\("weakPassword"\) : undefined\}/u);
  assert.match(security, /accessibilityHint=\{errorField === id \? errorMessage : hint\}/u);
  assert.match(security, /hint: \{ \.\.\.typography\.caption, color: palette\.textMuted \}/u);
  assert.match(entry, /hint=\{text\.weakPassword\}/u);
  assert.match(entry, /errorTestID="account-reset-password-error" hint=\{text\.weakPassword\}/u);
  assert.match(entry, /accessibilityHint=\{error \? undefined : hint\}/u);
  for (const locale of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const account = JSON.parse(readFileSync(`src/locales/${locale}/account.json`, "utf8")) as Record<string, string>;
    assert.match(account.weakPassword ?? "", /8/u, `${locale} weakPassword names the 8-character minimum`);
  }
});
