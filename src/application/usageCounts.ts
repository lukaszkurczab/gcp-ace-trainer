/**
 * Voluntary usage totals. Nothing is sent before an explicit yes, and a missing, unreadable or
 * outdated answer means no. The server only adds one to a daily total: no account, identifier,
 * answer or result leaves the device. What was already counted stays in a local file.
 */
export type UsageCount =
  | Readonly<{ event: "device_active" | "first_session_completed" | "returned_after_seven_days" | "premium_opened" }>
  | Readonly<{ event: "session_started" | "session_completed"; trackId: string; modeId: string }>;

export type UsageCountsConsent = "granted" | "denied" | "unanswered";

type OnceEvent = "device_active" | "first_session_completed" | "returned_after_seven_days";
type SessionIdentity = Readonly<{ id: string; trackId: string; modeId: string }>;

/** Raise when the consent wording or the list of counted events changes: everyone is asked again. */
const CONSENT_VERSION = 1;
const RETURN_AFTER_MS = 7 * 86_400_000;

type UsageCountsState = Readonly<{
  version: typeof CONSENT_VERSION;
  consent: "granted" | "denied";
  /** UTC days, the same clock the server uses for its totals. */
  firstActiveDay?: string;
  lastActiveDay?: string;
  firstSessionCounted?: true;
  returnCounted?: true;
}>;

export type UsageCountsFile = Readonly<{ read(): string | null; write(contents: string): void }>;

export function createUsageCounts(file: () => UsageCountsFile, now: () => number) {
  let send: ((count: UsageCount) => Promise<unknown>) | null = null;
  let lastCompletedSessionId: string | null = null;
  const sending = new Set<OnceEvent>();
  const today = () => new Date(now()).toISOString().slice(0, 10);

  function read(): UsageCountsState | null {
    try {
      const state = JSON.parse(file().read() ?? "null") as UsageCountsState | null;
      return state?.version === CONSENT_VERSION && (state.consent === "granted" || state.consent === "denied") ? state : null;
    } catch { return null; }
  }

  function granted(): UsageCountsState | null {
    const state = read();
    return state?.consent === "granted" ? state : null;
  }

  // shortcut: counts made offline are dropped, add a queue if the totals turn out too low.
  function count(value: UsageCount): void {
    if (!send || !granted()) return;
    void send(value).catch(() => undefined);
  }

  /** Marked as counted only after the server accepted it, so a failed send is tried again next time. */
  async function countOnce(event: OnceEvent, counted: () => Partial<UsageCountsState>): Promise<void> {
    if (!send || sending.has(event)) return;
    sending.add(event);
    try {
      const marks = counted();
      await send({ event });
      const state = granted();
      if (state) file().write(JSON.stringify({ ...state, ...marks }));
    } catch { /* Not counted; the next occasion tries again. */ }
    finally { sending.delete(event); }
  }

  async function noteDeviceActive(): Promise<void> {
    const state = granted();
    if (!state) return;
    const day = today();
    if (state.lastActiveDay !== day) {
      await countOnce("device_active", () => ({ lastActiveDay: day, firstActiveDay: state.firstActiveDay ?? day }));
    }
    if (!state.returnCounted && state.firstActiveDay && Date.parse(day) - Date.parse(state.firstActiveDay) >= RETURN_AFTER_MS) {
      await countOnce("returned_after_seven_days", () => ({ returnCounted: true }));
    }
  }

  return Object.freeze({
    readConsent(): UsageCountsConsent { return read()?.consent ?? "unanswered"; },
    /** A changed answer drops everything counted so far. Returns the answer that is now in force. */
    setConsent(consent: "granted" | "denied"): UsageCountsConsent {
      try { file().write(JSON.stringify({ version: CONSENT_VERSION, consent })); } catch { /* The stored answer below stays in force. */ }
      void noteDeviceActive();
      return read()?.consent ?? "unanswered";
    },
    registerTransport(transport: (count: UsageCount) => Promise<unknown>): () => void {
      send = transport;
      void noteDeviceActive();
      return () => { if (send === transport) send = null; };
    },
    noteDeviceActive,
    noteSessionStarted(session: SessionIdentity): void {
      count({ event: "session_started", trackId: session.trackId, modeId: session.modeId });
    },
    noteSessionCompleted(session: SessionIdentity): void {
      if (session.id === lastCompletedSessionId) return;
      lastCompletedSessionId = session.id;
      count({ event: "session_completed", trackId: session.trackId, modeId: session.modeId });
      const state = granted();
      if (state && !state.firstSessionCounted) void countOnce("first_session_completed", () => ({ firstSessionCounted: true }));
    },
    notePremiumOpened(): void { count({ event: "premium_opened" }); },
  });
}

/** Per device, outside the per-profile store: a guest and an account on one phone are one device. */
function deviceFile(): UsageCountsFile {
  const { File, Paths } = require("expo-file-system") as typeof import("expo-file-system");
  const target = new File(Paths.document, "patternly-usage-counts-v1.json");
  return { read: () => target.exists ? target.textSync() : null, write: (contents) => target.write(contents) };
}

export const usageCounts = createUsageCounts(deviceFile, Date.now);
