import {
  createForegroundTimerState,
  type ForegroundTimerState,
} from "../../domain";

const MEMORY_CHECKPOINT_INTERVAL_MS = 15_000;
const MEMORY_CHECKPOINT_DRIFT_MS = 1_000;

export type MemoryForegroundSessionTimerPort = Readonly<{
  save(timer: ForegroundTimerState, expectedPreviousCheckpointRevision: number | null): Promise<ForegroundTimerState>;
}>;

export type MonotonicClock = Readonly<{ now(): number }>;

/** A running foreground segment is observed at least every second by the
 * facade's periodic tick. A longer silence means the JS runtime was suspended
 * (app in background, event loop frozen) and the AppState "background" event
 * reached us only after resume; that gap is not foreground time. */
const MEMORY_SUSPENSION_GAP_MS = 5_000;
export type WallClock = Readonly<{ now(): string }>;

/** Explicit in-memory test clock. Production native storage cannot select it.
 * Kept for deterministic lifecycle/monotonic boundary models, not SDK evidence. */
export class MemoryForegroundSessionTimer {
  private segmentStartedAt: number | null = null;
  private lastObservedLiveAt: number | null = null;

  constructor(
    private state: ForegroundTimerState,
    private readonly port: MemoryForegroundSessionTimerPort,
    private readonly monotonicClock: MonotonicClock,
    private readonly wallClock: WallClock,
    /** Real device clock without audit advancement; detects runtime suspension. */
    private readonly liveClock?: MonotonicClock,
  ) {}

  static restore(input: Readonly<{
    state: ForegroundTimerState;
    port: MemoryForegroundSessionTimerPort;
    monotonicClock: MonotonicClock;
    wallClock: WallClock;
    liveClock?: MonotonicClock;
  }>): MemoryForegroundSessionTimer {
    // A persisted running marker is only diagnostic across process death. No
    // segment start survives, therefore no closed-app duration can be counted.
    return new MemoryForegroundSessionTimer(input.state, input.port, input.monotonicClock, input.wallClock, input.liveClock);
  }

  getState(): ForegroundTimerState { return this.state; }

  getAccumulatedForegroundMs(): number {
    return this.state.accumulatedForegroundMs + this.currentSegmentMs();
  }

  needsPeriodicCheckpoint(): boolean {
    return this.currentSegmentMs() >= MEMORY_CHECKPOINT_INTERVAL_MS - MEMORY_CHECKPOINT_DRIFT_MS;
  }

  async enterForeground(): Promise<ForegroundTimerState> {
    if (this.segmentStartedAt !== null) return this.state;
    this.segmentStartedAt = this.monotonicClock.now();
    this.lastObservedLiveAt = this.liveClock?.now() ?? null;
    return this.persist(true);
  }

  async checkpointIfDue(): Promise<ForegroundTimerState> {
    return this.needsPeriodicCheckpoint() ? this.persist(true) : this.state;
  }

  async checkpointForDraftSave(): Promise<ForegroundTimerState> { return this.persist(this.segmentStartedAt !== null); }
  async checkpointForFinalization(): Promise<ForegroundTimerState> { return this.persist(this.segmentStartedAt !== null); }
  async checkpointForPracticeCompletion(): Promise<ForegroundTimerState> { return this.persist(false); }
  async checkpointForExpiry(): Promise<ForegroundTimerState> { return this.persist(this.segmentStartedAt !== null); }

  async leaveForeground(_reason?: "session_exit" | "app_background"): Promise<ForegroundTimerState> {
    if (this.segmentStartedAt === null && !this.state.running) return this.state;
    return this.persist(false);
  }

  /** Removes a detected suspension gap from the running segment. */
  private excludeSuspension(): void {
    if (!this.liveClock) return;
    const live = this.liveClock.now();
    const previous = this.lastObservedLiveAt;
    this.lastObservedLiveAt = this.segmentStartedAt === null ? null : live;
    if (this.segmentStartedAt === null || previous === null) return;
    const gap = live - previous;
    if (Number.isFinite(gap) && gap > MEMORY_SUSPENSION_GAP_MS) this.segmentStartedAt += gap;
  }

  private currentSegmentMs(): number {
    if (this.segmentStartedAt === null) return 0;
    this.excludeSuspension();
    const elapsed = this.monotonicClock.now() - this.segmentStartedAt;
    if (!Number.isFinite(elapsed) || elapsed < 0) throw new Error("Monotonic foreground clock moved backwards.");
    return Math.floor(elapsed);
  }

  private async persist(running: boolean): Promise<ForegroundTimerState> {
    const elapsed = this.currentSegmentMs();
    const candidate = createForegroundTimerState({
      ...this.state,
      accumulatedForegroundMs: this.state.accumulatedForegroundMs + elapsed,
      lastCheckpointAt: this.wallClock.now(),
      running,
    });
    const durable = await this.port.save(candidate, this.state.checkpointRevision);
    this.state = durable;
    this.segmentStartedAt = running ? this.monotonicClock.now() : null;
    this.lastObservedLiveAt = running ? this.liveClock?.now() ?? null : null;
    return durable;
  }
}
