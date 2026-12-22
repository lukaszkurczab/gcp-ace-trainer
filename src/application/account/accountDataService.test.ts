import assert from "node:assert/strict";
import test from "node:test";

import { accountDataRecordFingerprint } from "../../storage/repositories/accountDataRepository";
import { goalPlanConflictGoals, toGuestMergePartitionRecords } from "./accountDataService";
import { CODING_INTERVIEW_TRACK_ID, GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID } from "../../domain";

function activeTrack(trackId: string) {
  const record = { fingerprint: "", recordId: "current", recordType: "active_track" as const, state: { trackId }, trackId, version: 1 };
  return { ...record, fingerprint: accountDataRecordFingerprint(record) };
}

const TRACKS = [CODING_INTERVIEW_TRACK_ID, GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID] as const;

test("guest-merge materialization keeps the device's active track current when the account brings another one", () => {
  for (const deviceTrack of TRACKS) {
    const newest = [...toGuestMergePartitionRecords(TRACKS.map(activeTrack), deviceTrack)].sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt)).at(-1);
    assert.equal(newest?.trackId, deviceTrack);
  }
  assert.throws(
    () => toGuestMergePartitionRecords(TRACKS.map(activeTrack), null),
    (error: unknown) => error instanceof Error && error.message === "account_data_track_invalid",
  );
});

test("a goal/plan conflict exposes the goal of each side", () => {
  const goal = (targetDate: string) => ({ fingerprint: "", recordId: CODING_INTERVIEW_TRACK_ID, recordType: "goal" as const, trackId: CODING_INTERVIEW_TRACK_ID, version: 1, state: { schemaVersion: 1, revision: 1, record: { goalType: "prepare_for_an_interview", preferredDays: ["mon"], status: "active", targetDate, trackId: CODING_INTERVIEW_TRACK_ID, weeklySessionTarget: 1 } } });
  const preview = { preview: { goalPlanConflictGroups: [{ trackId: CODING_INTERVIEW_TRACK_ID }] }, remoteRecords: [goal("2027-01-11")] } as unknown as Parameters<typeof goalPlanConflictGoals>[0];
  const sides = goalPlanConflictGoals(preview, [goal("2027-01-20")])[CODING_INTERVIEW_TRACK_ID];
  assert.deepEqual([sides?.guest?.targetDate, sides?.account?.targetDate], ["2027-01-20", "2027-01-11"]);
  assert.equal(goalPlanConflictGoals(preview, [])[CODING_INTERVIEW_TRACK_ID]?.guest, null);
});
