import type { TFunction } from "i18next";

export type AlertButton = Readonly<{ text: string; style?: "default" | "cancel" | "destructive"; isPreferred?: boolean; onPress?: () => void }>;
export type AlertFn = (title: string, message: string, buttons: readonly AlertButton[]) => void;

/**
 * Confirmation before abandoning the unavailable session (same native dialog pattern as the active-session
 * conflict, UI-25). "Keep session" is the preferred, cancelling choice; "Abandon session" is destructive.
 * Abandoning archives the session with its answers and results into history, so the consequence line is exact.
 */
export function presentAbandonUnavailableSessionDialog({ alert, onConfirm, t }: Readonly<{ alert: AlertFn; onConfirm: () => void; t: TFunction<"common"> }>) {
  alert(t("Abandon this session?"), t("Its answers stay in your history; you can’t resume it."), [
    { text: t("Keep session"), style: "cancel", isPreferred: true },
    { text: t("Abandon session"), style: "destructive", onPress: onConfirm },
  ]);
}
