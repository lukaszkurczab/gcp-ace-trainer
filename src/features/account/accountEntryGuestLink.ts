import type { AccountState } from "../../application/account/AccountSessionProvider";

/**
 * UI-02: "Continue without an account" belongs to the first-start entry only.
 * A user who opened sign-in from Settings (or any screen while already a guest)
 * is a guest already, so the link would do nothing. A retained-data block keeps
 * its own explicit recovery actions instead of this link.
 */
export function shouldOfferContinueWithoutAccount(input: Readonly<{ accountKind: AccountState["kind"]; returnToSettings: boolean }>): boolean {
  if (input.returnToSettings) return false;
  return input.accountKind !== "guest" && input.accountKind !== "guestAccessBlocked";
}
