import type { TFunction } from "i18next";

export type AbandonUnavailableSessionCopy = Readonly<{ abandonLabel: string; keepLabel: string; message: string; title: string }>;

/**
 * Copy of the confirmation before abandoning the unavailable session (W13: our bottom sheet, not the native
 * alert, same pattern as "Delete this goal?"). "Keep session" is the main, cancelling action; "Abandon session"
 * is the only destructive one. Abandoning archives the session with its answers and results into history, so
 * the consequence line is exact.
 */
export function abandonUnavailableSessionCopy(t: TFunction<"common">): AbandonUnavailableSessionCopy {
  return {
    abandonLabel: t("Abandon session"),
    keepLabel: t("Keep session"),
    message: t("Its answers stay in your history; you can’t resume it."),
    title: t("Abandon this session?"),
  };
}
