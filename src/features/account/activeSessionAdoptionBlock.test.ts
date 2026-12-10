import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { CODING_INTERVIEW_TRACK_ID, type TrainingSession } from "../../domain";
import { ALGORITHM_MODE_IDS } from "../../tracks/coding-interview/domain";
import {
  blockedSessionLabel,
  endBlockingGuestSession,
  getAdoptionBlockActions,
  presentEndBlockingSessionDialog,
  summarizeBlockedSession,
  type BlockedSessionLookup,
} from "./activeSessionAdoptionBlock";

const session = { id: "s1", trackId: CODING_INTERVIEW_TRACK_ID, modeId: ALGORITHM_MODE_IDS.guidedPractice, actualLength: 10 } as unknown as TrainingSession;
const t = ((key: string) => key) as never;

test("an active guest session hides Retry sync and offers Resume and End session", () => {
  const found: BlockedSessionLookup = { kind: "found", session, answered: 4 };
  assert.deepEqual(getAdoptionBlockActions(found, true), { showRetry: false, showResume: true, showEndSession: true });
});

test("while the session is being read no action is offered; once it is gone Retry sync returns", () => {
  assert.deepEqual(getAdoptionBlockActions({ kind: "loading" }, true), { showRetry: false, showResume: false, showEndSession: false });
  assert.deepEqual(getAdoptionBlockActions({ kind: "none" }, true), { showRetry: true, showResume: false, showEndSession: false });
  assert.equal(getAdoptionBlockActions({ kind: "none" }, false).showRetry, false, "a sync conflict still owns its own retry rule");
});

test("an unreadable session never leaves the user without a way forward", () => {
  assert.deepEqual(getAdoptionBlockActions({ kind: "unavailable" }, true), { showRetry: true, showResume: true, showEndSession: false });
});

test("the summary counts only the attempts of that session and never exceeds its length", () => {
  const attempts = [{ sessionId: "s1" }, { sessionId: "s1" }, { sessionId: "other" }];
  assert.deepEqual(summarizeBlockedSession(session, attempts), { trackId: CODING_INTERVIEW_TRACK_ID, modeId: ALGORITHM_MODE_IDS.guidedPractice, answered: 2, total: 10 });
  const many = Array.from({ length: 14 }, () => ({ sessionId: "s1" }));
  assert.equal(summarizeBlockedSession(session, many).answered, 10);
});

test("the label names the track and, for known modes, the mode", () => {
  const label = blockedSessionLabel(session, ((key: string) => `<${key}>`) as never);
  assert.match(label, /^<.+> · <.+>$/u);
  assert.equal(blockedSessionLabel({ trackId: CODING_INTERVIEW_TRACK_ID, modeId: "unknown-mode" }, ((key: string) => `<${key}>`) as never).includes("·"), false);
});

test("the confirmation keeps the session by default and marks ending as destructive", () => {
  const shown: { title: string; message: string; buttons: readonly { text: string; style?: string; isPreferred?: boolean; onPress?: () => void }[] }[] = [];
  const calls: string[] = [];
  presentEndBlockingSessionDialog({ alert: (title, message, buttons) => { shown.push({ title, message, buttons }); }, onEnd: () => calls.push("end"), t });
  const { buttons, message } = shown[0]!;
  assert.equal(buttons.length, 2);
  assert.deepEqual([buttons[0]!.text, buttons[0]!.style, buttons[0]!.isPreferred], ["adoptionKeepSession", "cancel", true]);
  assert.deepEqual([buttons[1]!.text, buttons[1]!.style], ["adoptionEndSession", "destructive"]);
  assert.equal(message, "adoptionEndDialogMessage");
  assert.equal(buttons[0]!.onPress, undefined, "keeping the session does nothing");
  assert.deepEqual(calls, []);
  buttons[1]!.onPress!();
  assert.deepEqual(calls, ["end"]);
});

test("ending the session retries the sync only after the session was closed", async () => {
  const order: string[] = [];
  const result = await endBlockingGuestSession({ abandon: async () => { order.push("abandon"); }, retrySync: async () => { order.push("retry"); return "synced"; } });
  assert.deepEqual(order, ["abandon", "retry"]);
  assert.deepEqual(result, { kind: "ended", retry: "synced" });
});

test("a failed abandonment does not retry the sync and reports the failure", async () => {
  let retried = false;
  const result = await endBlockingGuestSession({ abandon: async () => { throw new Error("no"); }, retrySync: async () => { retried = true; return 1; } });
  assert.deepEqual(result, { kind: "failed" });
  assert.equal(retried, false);
});

test("every locale carries the new copy and none keeps the old instruction", () => {
  const keys = ["adoptionSessionTitle", "adoptionSessionSummary", "adoptionSessionBody", "adoptionResumeSession", "adoptionEndSession", "adoptionEndDialogTitle", "adoptionEndDialogMessage", "adoptionKeepSession", "adoptionEndFailed"];
  for (const locale of ["en", "pl", "de", "fr", "es", "it", "et"]) {
    const copy = JSON.parse(readFileSync(new URL(`../../locales/${locale}/account.json`, import.meta.url), "utf8")) as Record<string, string>;
    for (const key of keys) assert.ok(copy[key]?.length, `${locale}:${key}`);
    assert.equal("activeSessionBlocked" in copy, false, `${locale}: old key removed`);
    assert.match(copy.adoptionSessionSummary!, /\{\{answered\}\}/u);
    assert.match(copy.adoptionSessionSummary!, /\{\{total\}\}/u);
    assert.match(copy.adoptionSessionSummary!, /\{\{session\}\}/u);
  }
});
