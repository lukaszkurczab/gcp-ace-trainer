import assert from "node:assert/strict";
import test from "node:test";

import { createUsageCounts, type UsageCount } from "./usageCounts";

const DAY = 86_400_000;
const settle = () => new Promise((resolve) => setImmediate(resolve));

function device(stored: string | null = null) {
  const box = { stored, now: Date.UTC(2027, 0, 1, 12), online: true, sent: [] as UsageCount[] };
  const counts = createUsageCounts(() => ({ read: () => box.stored, write: (value) => { box.stored = value; } }), () => box.now);
  const transport = async (count: UsageCount) => { if (!box.online) throw new Error("offline"); box.sent.push(count); };
  const events = () => box.sent.splice(0).map((count) => count.event);
  return { box, counts, transport, events };
}
const session = (id: string) => ({ id, trackId: "track-1", modeId: "practice", answers: ["secret"] });

test("nothing is sent without a readable yes to the current wording", async () => {
  for (const stored of [null, "{", "null", JSON.stringify({ version: 1, consent: "denied" }), JSON.stringify({ version: 0, consent: "granted" }), JSON.stringify({ version: 1 })]) {
    const { counts, transport, events } = device(stored);
    counts.registerTransport(transport);
    counts.noteSessionStarted(session("a"));
    counts.noteSessionCompleted(session("a"));
    counts.notePremiumOpened();
    await counts.noteDeviceActive();
    await settle();
    assert.deepEqual(events(), [], String(stored));
  }
});

test("a consenting device is counted once a day and its return once", async () => {
  const { box, counts, transport, events } = device();
  counts.registerTransport(transport);
  assert.equal(counts.setConsent("granted"), "granted");
  await settle();
  await counts.noteDeviceActive();
  assert.deepEqual(events(), ["device_active"]);
  box.now += 6 * DAY;
  await counts.noteDeviceActive();
  assert.deepEqual(events(), ["device_active"]);
  box.now += DAY;
  await counts.noteDeviceActive();
  assert.deepEqual(events(), ["device_active", "returned_after_seven_days"]);
  box.now += DAY;
  await counts.noteDeviceActive();
  assert.deepEqual(events(), ["device_active"]);
});

test("a failed send is not marked as counted", async () => {
  const { box, counts, transport, events } = device();
  counts.registerTransport(transport);
  box.online = false;
  counts.setConsent("granted");
  await settle();
  box.online = true;
  await counts.noteDeviceActive();
  assert.deepEqual(events(), ["device_active"]);
});

test("sessions carry only the track and mode, and one session is completed once", async () => {
  const { box, counts, transport, events } = device();
  counts.setConsent("granted");
  counts.registerTransport(transport);
  await settle();
  events();
  counts.noteSessionStarted(session("a"));
  assert.deepEqual(box.sent, [{ event: "session_started", trackId: "track-1", modeId: "practice" }]);
  counts.noteSessionCompleted(session("a"));
  counts.noteSessionCompleted(session("a"));
  await settle();
  counts.noteSessionCompleted(session("b"));
  await settle();
  assert.deepEqual(events(), ["session_started", "session_completed", "first_session_completed", "session_completed"]);
});

test("withdrawing stops the counts and forgets what was counted, also during a send", async () => {
  const { box, counts, events } = device();
  let finish!: () => void;
  counts.registerTransport((count) => { box.sent.push(count); return new Promise<void>((resolve) => { finish = resolve; }); });
  counts.setConsent("granted");
  assert.deepEqual(events(), ["device_active"]);
  assert.equal(counts.setConsent("denied"), "denied");
  finish();
  await settle();
  counts.noteSessionStarted(session("a"));
  assert.deepEqual(events(), []);
  assert.deepEqual(JSON.parse(box.stored!), { version: 1, consent: "denied" });
});

test("an answer that cannot be stored is not in force", () => {
  const counts = createUsageCounts(() => ({ read: () => null, write: () => { throw new Error("disk full"); } }), Date.now);
  assert.equal(counts.setConsent("granted"), "unanswered");
});
