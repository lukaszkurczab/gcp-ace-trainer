import type { TrackId } from "../../domain";
import type {
  LearningPlanAcceptResult,
  LearningPlanEditorCommitResult,
  LearningPlanSnapshot,
} from "./LearningPlanEditorCoordinator";
import type { LearningPlanReminderResult } from "../notificationPreferences";
import type { GoalPlanAcceptanceInterruptionHook } from "../../storage/repositories/goalPlanAcceptanceRepository";

export type LearningPlanSavedReminderResult =
  | Readonly<{ kind: "plan_saved_reminders_synced"; snapshot: LearningPlanSnapshot; reminder: LearningPlanReminderResult }>
  | Readonly<{ kind: "plan_saved_reminders_pending"; snapshot: LearningPlanSnapshot; reminder: LearningPlanReminderResult }>
  | Readonly<{ kind: "plan_saved_reminders_cleared"; snapshot: LearningPlanSnapshot; reminder: LearningPlanReminderResult }>;

export type LearningPlanAcceptRuntimeResult = Exclude<LearningPlanAcceptResult, { kind: "accepted" }> | LearningPlanSavedReminderResult;
export type LearningPlanCommitRuntimeResult = Exclude<LearningPlanEditorCommitResult, { kind: "saved" }> | LearningPlanSavedReminderResult;

export type LearningPlanMutationRuntimeDependencies = Readonly<{
  acceptProposal(proposalId: string, trackId: TrackId, beforePlanWrite?: GoalPlanAcceptanceInterruptionHook): Promise<LearningPlanAcceptResult>;
  commit(editorId: string, trackId: TrackId): Promise<LearningPlanEditorCommitResult>;
  reconcile(): Promise<LearningPlanReminderResult>;
  retry(): Promise<LearningPlanReminderResult>;
}>;

export function pendingSchedulerFailure(): LearningPlanReminderResult {
  return Object.freeze({ kind: "scheduler_failure", status: "pending" });
}

/** Pure plan-save/reminder-result composition. Platform wiring lives in the thin runtime adapter. */
export class LearningPlanMutationRuntimeCore {
  constructor(private readonly dependencies: LearningPlanMutationRuntimeDependencies) {}

  async acceptProposal(proposalId: string, trackId: TrackId, beforePlanWrite?: GoalPlanAcceptanceInterruptionHook): Promise<LearningPlanAcceptRuntimeResult> {
    let result: LearningPlanAcceptResult;
    try { result = await this.dependencies.acceptProposal(proposalId, trackId, beforePlanWrite); }
    catch { return Object.freeze({ kind: "storage_error" as const }); }
    finally { beforePlanWrite?.dispose?.(); }
    if (result.kind !== "accepted") return result;
    return this.finishSavedPlan(result.snapshot);
  }

  async commit(editorId: string, trackId: TrackId): Promise<LearningPlanCommitRuntimeResult> {
    let result: LearningPlanEditorCommitResult;
    try { result = await this.dependencies.commit(editorId, trackId); } catch { return Object.freeze({ kind: "storage_error" as const }); }
    if (result.kind === "staged") return result;
    if (result.kind !== "saved") return result;
    return this.finishSavedPlan(result.snapshot);
  }

  async retryReminders(): Promise<LearningPlanReminderResult> {
    try { return await this.dependencies.retry(); } catch { return pendingSchedulerFailure(); }
  }

  private async finishSavedPlan(snapshot: LearningPlanSnapshot): Promise<LearningPlanSavedReminderResult> {
    let reminder: LearningPlanReminderResult;
    try { reminder = await this.dependencies.reconcile(); } catch { reminder = pendingSchedulerFailure(); }
    const kind = reminder.kind === "synced" || reminder.kind === "disabled"
      ? "plan_saved_reminders_synced"
      : reminder.status === "pending" ? "plan_saved_reminders_pending" : "plan_saved_reminders_cleared";
    return Object.freeze({ kind, snapshot, reminder });
  }
}
