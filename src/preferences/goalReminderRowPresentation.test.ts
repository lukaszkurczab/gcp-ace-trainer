import assert from "node:assert/strict";
import test from "node:test";

import { getGoalReminderRowPresentation } from "./notificationSettingsPresentation";

const base = {
  acceptedPlan: true,
  busy: false,
  error: null,
  goalPaused: false,
  loading: false,
  matchesTrack: true,
  pending: false,
  permission: "granted",
  planReady: true,
  status: "disabled",
} as const;

test("goal edit path: an accepted plan with reminders off offers an enabled switch that is off", () => {
  assert.deepEqual({ ...getGoalReminderRowPresentation(base) }, { visible: true, value: false, enabled: true, captionKey: null, showSettingsLink: false });
});

test("goal edit path: synced reminders show the switch on and let it turn them off", () => {
  assert.deepEqual({ ...getGoalReminderRowPresentation({ ...base, status: "synced" }) }, { visible: true, value: true, enabled: true, captionKey: null, showSettingsLink: false });
});

test("goal edit path: without an accepted plan the switch stays visible, disabled, with the reason", () => {
  const row = getGoalReminderRowPresentation({ ...base, acceptedPlan: false, planReady: false, status: "missing_plan", error: "missing_plan" });
  assert.equal(row.visible, true);
  assert.equal(row.enabled, false);
  assert.equal(row.value, false);
  assert.equal(row.captionKey, "missingPlanDetail");
});

test("goal edit path: a paused goal explains that reminders need the goal resumed", () => {
  const row = getGoalReminderRowPresentation({ ...base, goalPaused: true });
  assert.equal(row.enabled, false);
  assert.equal(row.captionKey, "goalPausedDetail");
});

test("goal edit path: denied permission cannot be fixed by the switch and links to Reminder settings", () => {
  const row = getGoalReminderRowPresentation({ ...base, permission: "denied" });
  assert.equal(row.enabled, false);
  assert.equal(row.captionKey, "permissionDeniedDetail");
  assert.equal(row.showSettingsLink, true);
  const failed = getGoalReminderRowPresentation({ ...base, error: "permission_denied", status: "permission_denied", pending: true });
  assert.equal(failed.showSettingsLink, true);
  assert.equal(failed.captionKey, "permissionDeniedDetail");
});

test("goal edit path: a pending request stays on and can be cancelled with the switch", () => {
  const row = getGoalReminderRowPresentation({ ...base, pending: true, status: "scheduler_failure", error: "scheduler_failure" });
  assert.equal(row.value, true);
  assert.equal(row.enabled, true);
  assert.equal(row.captionKey, "schedulerFailureDetail");
  assert.equal(row.showSettingsLink, true);
  assert.equal(getGoalReminderRowPresentation({ ...base, pending: true, status: "scheduler_failure", error: "scheduler_failure", busy: true }).enabled, false);
});

test("goal edit path: loading and busy states never accept a second toggle", () => {
  assert.equal(getGoalReminderRowPresentation({ ...base, loading: true }).enabled, false);
  assert.equal(getGoalReminderRowPresentation({ ...base, busy: true }).enabled, false);
});

test("goal edit path: reminder state of another track is not shown on this goal", () => {
  assert.equal(getGoalReminderRowPresentation({ ...base, matchesTrack: false }).visible, false);
});

test("goal edit path: every caption key exists in all seven notification locales", async () => {
  const keys = ["missingPlanDetail", "goalPausedDetail", "planPausedDetail", "planCompletedDetail", "noSlotsDetail", "timezoneMismatchDetail", "identityMismatchDetail", "permissionDeniedDetail", "schedulerFailureDetail", "concurrentChangeDetail", "pendingDetail"];
  const { readFileSync } = await import("node:fs");
  for (const locale of ["en", "pl", "de", "es", "fr", "it", "et"]) {
    const copy = JSON.parse(readFileSync(new URL(`../locales/${locale}/notifications.json`, import.meta.url), "utf8")) as Record<string, string>;
    for (const key of keys) assert.ok(copy[key]?.trim(), `${locale}: ${key}`);
  }
});
