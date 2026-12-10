import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createHoldToConfirmController, HOLD_TO_CONFIRM_DURATION_MS } from "../../components/holdToConfirmGesture";

const screen = readFileSync("src/features/account/AccountEntryScreen.tsx", "utf8");
const adoption = screen.slice(screen.indexOf("function AccountAdoptionScreen"), screen.indexOf("function AccountRecoveryScreen"));

test("UI-44 the default primary action keeps guest progress through the former Continue path", () => {
  assert.match(adoption, /footer=\{\s*<Button[\s\S]*?onPress=\{executeEntry\}[\s\S]*?testID="account-entry-continue"[\s\S]*?variant="primary"/u);
  assert.match(adoption, /text\.keepMyProgress/u);
  assert.match(adoption, /footerVariant="sticky"/u);
  // Same effect as Continue with the switch on: confirmAdoption with the conflict resolutions, never discardGuestData.
  const execute = adoption.slice(adoption.indexOf("const executeEntry"), adoption.indexOf("const startFresh"));
  assert.match(execute, /account\.confirmAdoption\(resolutions, accountData\.preview!\.preview\.goalPlanConflictGroups\.map/u);
  assert.match(execute, /!hasGuestData \? account\.discardGuestData\(\)/u);
  assert.doesNotMatch(execute, /setGuestAdoptionChoice\("discard"\)/u);
  // A stale persisted "discard" is reset to the safe default instead of silently deleting on Keep.
  assert.match(adoption, /account\.setGuestAdoptionChoice\("transfer"\)/u);
  assert.match(adoption, /disabled=\{busyAction !== null \|\| \(hasGuestData && entryChoice !== "transfer"\)\}/u);
});

test("UI-44 Start fresh is only reachable through the completed hold", () => {
  const start = adoption.slice(adoption.indexOf("const startFresh"), adoption.indexOf("  return (\n    <Screen"));
  assert.match(start, /setGuestAdoptionChoice\("discard"\)[\s\S]*account\.discardGuestData\(\)/u);
  assert.equal(adoption.match(/account\.discardGuestData\(\)/gu)?.length, 2); // no-guest-data path + Start fresh
  assert.match(adoption, /<HoldToConfirmButton[\s\S]*?onConfirm=\{startFresh\}[\s\S]*?variant="secondary"/u);
  assert.doesNotMatch(adoption, /onPress=\{startFresh\}/u);

  let confirmed = 0;
  let time = 0;
  const controller = createHoldToConfirmController({
    clock: { now: () => time },
    onComplete: () => { confirmed += 1; },
    onStateChange: () => undefined,
    scheduler: { cancel: () => undefined, request: () => 1 },
  });
  controller.grant();
  time = 100;
  assert.equal(controller.release(), "cancelled");
  assert.equal(confirmed, 0);
  controller.grant();
  time = 100 + HOLD_TO_CONFIRM_DURATION_MS;
  assert.equal(controller.release(), "committed");
  assert.equal(confirmed, 1);
});

test("UI-44 the switch and its red warning are gone from the screen", () => {
  assert.doesNotMatch(screen, /<Switch\b|account-keep-progress-toggle|accountDiscardWarning|progressToggle/u);
  assert.doesNotMatch(screen, /^\s*Switch,$/mu);
});
