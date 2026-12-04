declare const require: (path: string) => unknown;

const RESTART_REASON = "Patternly render error recovery";
/** A reload that resolved without restarting (no Expo host) frees the action again after this delay. */
const RESTART_RELEASE_MS = 3000;

let restartPending = false;

/**
 * ERR-01: reloads the JS bundle from a crash screen. Repeated taps start one
 * reload; a rejected reload calls `onUnavailable` so the caller can render
 * again instead of leaving a dead button. Saves, deletes and reports nothing.
 */
export function restartApplication(onUnavailable: () => void): void {
  if (restartPending) return;
  restartPending = true;
  const release = () => { restartPending = false; };
  void Promise.resolve()
    .then(() => (require("expo") as { reloadAppAsync: (reason: string) => Promise<void> }).reloadAppAsync(RESTART_REASON))
    .then(
      () => { setTimeout(release, RESTART_RELEASE_MS); },
      () => { release(); onUnavailable(); },
    );
}
