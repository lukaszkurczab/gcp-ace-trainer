import { useSyncExternalStore } from "react";

/**
 * Premium access is read synchronously from refs and device storage, so a change is
 * invisible to React. Each settled change bumps this revision: the test switch, a
 * verified entitlement response, and the end of an account identity proof (access
 * reads "unavailable" while one is in flight).
 */
export type PremiumAccess = "allowed" | "denied" | "unavailable";
export type PremiumAccessRead = Readonly<{ access: PremiumAccess; revision: number }>;

let revision = 0;
const listeners = new Set<() => void>();

export function notifyPremiumAccessChanged(): void {
  revision += 1;
  for (const listener of [...listeners]) listener();
}

export function readPremiumAccessRevision(): number {
  return revision;
}

export function subscribePremiumAccessRevision(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePremiumAccessRevision(): number {
  return useSyncExternalStore(subscribePremiumAccessRevision, readPremiumAccessRevision, readPremiumAccessRevision);
}

/**
 * Whether a projection built with `shown` must be rebuilt. "unavailable" without a
 * settled change is a transient proof in flight and must not hide known access.
 */
export function isPremiumAccessOutdated(shown: PremiumAccessRead, current: PremiumAccessRead): boolean {
  if (shown.access === current.access) return false;
  return current.access !== "unavailable" || shown.revision !== current.revision;
}
