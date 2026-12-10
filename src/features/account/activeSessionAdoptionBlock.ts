import type { TFunction } from "i18next";

import { getTrackDisplay, type TrainingSession } from "../../domain";
import { getAlgorithmMode, isAlgorithmModeId } from "../../tracks/coding-interview";

/** UI-04: what the "account sync is blocked by a guest session" screen knows about the blocking session. */
export type BlockedSessionLookup =
  | Readonly<{ kind: "loading" }>
  | Readonly<{ kind: "none" }>
  | Readonly<{ kind: "unavailable" }>
  | Readonly<{ kind: "found"; session: TrainingSession; answered: number }>;

export type BlockedSessionSummary = Readonly<{ trackId: TrainingSession["trackId"]; modeId: string; answered: number; total: number }>;

export function summarizeBlockedSession(session: TrainingSession, attempts: readonly Readonly<{ sessionId: string }>[]): BlockedSessionSummary {
  const total = session.actualLength;
  const answered = Math.min(total, attempts.filter((attempt) => attempt.sessionId === session.id).length);
  return Object.freeze({ trackId: session.trackId, modeId: session.modeId, answered, total });
}

/** "DSA · Guided Practice" (the mode is named only when the track exposes a mode title; otherwise the track alone). */
export function blockedSessionLabel(summary: Pick<BlockedSessionSummary, "trackId" | "modeId">, tCommon: TFunction): string {
  const track = tCommon(getTrackDisplay(summary.trackId).shortTitle);
  if (!isAlgorithmModeId(summary.modeId)) return track;
  return `${track} · ${tCommon(getAlgorithmMode(summary.modeId).title)}`;
}

export type AdoptionBlockActions = Readonly<{ showRetry: boolean; showResume: boolean; showEndSession: boolean }>;

/**
 * Which actions the blocked screen offers. "Retry sync" cannot work while the guest session exists, so it is
 * hidden until the session is gone (or could not be read, so the user is never left without a way forward).
 */
export function getAdoptionBlockActions(lookup: BlockedSessionLookup, retryAllowed: boolean): AdoptionBlockActions {
  if (lookup.kind === "found") return Object.freeze({ showRetry: false, showResume: true, showEndSession: true });
  if (lookup.kind === "loading") return Object.freeze({ showRetry: false, showResume: false, showEndSession: false });
  return Object.freeze({ showRetry: retryAllowed, showResume: lookup.kind === "unavailable", showEndSession: false });
}

type AlertButton = Readonly<{ text: string; style?: "default" | "cancel" | "destructive"; isPreferred?: boolean; onPress?: () => void }>;
export type AdoptionAlert = (title: string, message: string, buttons: readonly AlertButton[]) => void;

/** Pattern of UI-25/UI-36: the safe choice is preferred, ending is destructive, and the dialog states the consequence. */
export function presentEndBlockingSessionDialog(input: Readonly<{ alert: AdoptionAlert; t: TFunction; onEnd: () => void }>): void {
  const { alert, t } = input;
  alert(t("adoptionEndDialogTitle"), t("adoptionEndDialogMessage"), [
    { text: t("adoptionKeepSession"), style: "cancel", isPreferred: true },
    { text: t("adoptionEndSession"), style: "destructive", onPress: input.onEnd },
  ]);
}

export type EndBlockingSessionResult<R> = Readonly<{ kind: "ended"; retry: R }> | Readonly<{ kind: "failed" }>;

/**
 * Ends the guest session that blocks adoption and then re-runs the sync. Ending only abandons the session:
 * attempts and results stay in the guest history that adoption then combines (semantics unchanged, UI-44/D11).
 */
export async function endBlockingGuestSession<R>(deps: Readonly<{ abandon: () => Promise<unknown>; retrySync: () => Promise<R> }>): Promise<EndBlockingSessionResult<R>> {
  try { await deps.abandon(); } catch { return { kind: "failed" }; }
  return { kind: "ended", retry: await deps.retrySync() };
}
