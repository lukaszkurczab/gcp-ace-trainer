import { isEpochFromThisLaunch, markFirstUsableFrame, markStartup, markVisible, markVisibleThenInteractive, startupTraceEnabled } from "../../infrastructure/diagnostics/startupTrace";

// SLA markers (Plan §1 S1a/S1b/S4) are recorded only where the startup trace is on.
const SLA_TRACE = startupTraceEnabled();
let homeFreshCommitMarked = false;
import Constants from "expo-constants";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { showSheetDialog } from "../../components/SheetDialog";
import { createCooperativeSlice } from "../../infrastructure/scheduling/cooperativeSlice";
import { hasStartupFirstUsableFrame, notifyStartupFirstUsableFrame, onActorBoundary, whenStartupBackgroundWorkAllowed } from "../../application/bootstrap/parallelBoot";
import { captureFirstScreenInputEpoch, writeFirstScreenToday, type FirstScreenTodayView } from "../../application/bootstrap/firstScreenRecord";
import { handOverFirstScreenToToday, type FirstScreenTodayAction } from "../../application/bootstrap/firstScreenHandover";
import { invalidateTodaySnapshot, readTodayStoreRevision, readTodaySnapshot, todaySnapshotAppBuildKey, writeTodaySnapshot, type TodaySnapshotOwner, type TodaySnapshotStorage } from "../../application/home/todaySnapshot";
import contentTrustManifest from "../../content/generated/content-trust-manifest.json";

import {
  AppShellHeader,
  Button,
  ErrorState,
  InfoBlock,
  Screen,
} from "../../components";
import { usePatternlyAccount } from "../../application/account/AccountSessionProvider";
import { useAccountSyncActivity } from "../../application/account/accountSyncSchedule";
import { isPremiumAccessOutdated, readPremiumAccessRevision, usePremiumAccessRevision, type PremiumAccessRead } from "../../application/premiumAccessRevision";
import { ROUTES } from "../../constants/routes";
import {
  CODING_INTERVIEW_TRACK_ID,
  getTrackDisplay,
  type TrackId,
} from "../../domain";
import type { RootStackParamList } from "../../navigation";
import {
  loadLocalActiveTrackId as getActiveTrackId,
  loadActiveTrainingSession,
  loadCodingInterviewDashboard,
  loadGoal,
  loadGoalOnboardingDismissed,
  loadReviewQueueItems as getReviewQueueItems,
  loadTrainingAttempts as getTrainingAttempts,
  persistGoalOnboardingDismissal,
  readActiveTrackId,
  readLearningPlanStorageScope,
  selectActiveTrack,
} from "../../application/learningReadModels";
import { loadOtherGoalsToday, type OtherGoalToday } from "../../application/goalsOverview";
import {
  homePlanSnapshotReader,
  type HomePlanSnapshot,
} from "../../application/homePlanSnapshotReader";
import {
  learningPlanEditorCoordinator,
  learningPlanProposalCoordinator,
  type GuidanceAction,
} from "../../application/learningPlan";
import { loadActivitySessionRecords, type ActivitySessionRecord } from "../../application/activityReadModels";
import { captureHomeShellEpochFence, captureHomeShellReadFence, HomeShellSourcesChangedError } from "../../application/homeShellReadFence";
import { useRouteLifetime } from "./routeLifetime";
import { captureProfileReadFence } from "../../application/profileReadFence";
import { type GoalRecord, type TrainingSession } from "../../domain";
import type { CodingInterviewDashboard } from "../../application/coding-interview";
import { getApplicationCurrentTime, resumeActiveTrainingSession } from "../../application/trainingLifecycle";
import { TrainingApplicationFailure } from "../../application/trainingLifecycle/contracts";
import { describeOperationalFailure } from "../../application/operationalDiagnostics";
import { AppBottomNavigation } from "../navigation/AppBottomNavigation";
import { SelectTrackScreen } from "./SelectTrackScreen";
import { isHomeSnapshotOwnerCurrent, type HomeSnapshotOwner } from "./homeSnapshotOwner";
import {
  buildPracticeSessionConfig,
  buildCertificationPracticeResumeRoute,
  buildCodingInterviewSimulationResumeRoute,
  buildDesignInterviewPracticeResumeRoute,
  buildDesignInterviewSimulationResumeRoute,
} from "../practice/sessionConfig";
import { resolveCertificationExamAccess } from "../practice/certificationExamAccess";
import { UsageCountsInvitation } from "./UsageCountsConsent";
import { HomeLoadingSkeleton, HomeTab } from "./tabs/HomeTab";
import { ShellTabErrorBoundary } from "./ShellTabErrorBoundary";
import { recommendationTopicId, type HomeRecommendationAction } from "./tabs/homeTabModel";
import { dueReviewModeId } from "./tabs/todayNextSteps";
import { projectHomeHistorySummary, type HomeHistorySummary } from "./tabs/homeHistorySummary";
import { ProgressLoadingSkeleton, ProgressTab } from "./tabs/ProgressTab";
import { SettingsLoadingSkeleton, SettingsTab } from "./tabs/SettingsTab";
import { getSettingsAccountPresentation } from "./tabs/settingsAccountPresentation";
import type { ShellTab } from "./types";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { feedbackTimingFromDurableSession } from "./resumeFeedbackTiming";
import { navigateToActivityResult } from "./activityNavigation";
import { buildHomePlanPracticeSetupParams } from "./homePlanUiContract";
import { projectHomePractice, type HomePracticeProjection } from "../../application/homePracticeProjection";
import { projectProgressEvidence, type ProgressEvidenceModel } from "../../application/learningPlan/progressReadProjection";
import { isLocalLearningProjectionFailure, requireHomePlanReadIntegrity } from "../../application/learningProjectionFailure";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { captureTodaySnapshotStore, useHomeResumeUnavailable } from "../../content/application/ContentPreparationGate";


type HomeScreenProps = NativeStackScreenProps<
  RootStackParamList,
  typeof ROUTES.HOME
>;

type ShellData = {
  activityRecords: readonly ActivitySessionRecord[];
  algorithmsDashboard: CodingInterviewDashboard | null;
  algorithmsDashboardError: string | null;
  activeSession: TrainingSession | null;
  homePractice: HomePracticeProjection | null;
  capturedAt: string | null;
  progressEvidence: ProgressEvidenceModel | null;
  progressEvidenceError: string | null;
  goal: GoalRecord | null;
  goalOnboardingDismissed: boolean;
  /** T27: what Today shows from the attempts and review queue (Home keeps no raw history). */
  homeHistory: HomeHistorySummary | null;
  homePlan: HomePlanSnapshot | null;
  otherGoalsToday: readonly OtherGoalToday[];
};

type HomeShellTab = Exclude<ShellTab, "practice">;

/** T2.3: the projected part of the shell, reused while the learning store is unchanged. */
// T27: the active session is a Today input too (its writes drop the revision token), so a reused
// snapshot commits without reading any learning source.
type TodayProjectionData = Pick<ShellData, "activityRecords" | "activeSession" | "algorithmsDashboard" | "algorithmsDashboardError" | "homeHistory" | "homePractice" | "capturedAt" | "progressEvidence" | "progressEvidenceError" | "goal" | "goalOnboardingDismissed" | "homePlan" | "otherGoalsToday">;

// Sign-out, deletion or actor change drops the Today snapshot from the still-open profile store.
onActorBoundary((store) => invalidateTodaySnapshot(store));

const APP_BUILD_KEY = todaySnapshotAppBuildKey(Constants.expoConfig);
const CONTENT_BUILD_KEY = `${(contentTrustManifest as { lockSha?: unknown }).lockSha ?? ""}:${(contentTrustManifest as { ledgerSha?: unknown }).ledgerSha ?? ""}`;

/**
 * Revision and owner of the current Today inputs, or null when the active
 * profile cannot be read (the shell then computes as before).
 */
function readTodaySnapshotKey(trackId: string | null, premiumAccess: string, actor: string): Readonly<{ revision: string; owner: TodaySnapshotOwner; storage: TodaySnapshotStorage; profileId: string; firstScreenEpoch: number }> | null {
  // T27: the revision is a token dropped on every Today input write (O(1), not a hash of the history).
  try {
    const store = captureTodaySnapshotStore();
    if (!store) return null;
    const { profile, storage } = store;
    // T2.5: taken before the inputs are read, so a write during this read makes the view stale.
    const firstScreenEpoch = captureFirstScreenInputEpoch();
    return {
      firstScreenEpoch,
      profileId: profile.id,
      revision: readTodayStoreRevision(profile.id, storage),
      owner: { profileKey: `${actor}|${profile.kind}:${profile.id}:${profile.accountId ?? ""}|premium:${premiumAccess}|content:${CONTENT_BUILD_KEY}|app:${APP_BUILD_KEY}`, trackId },
      storage,
    };
  } catch {
    return null;
  }
}

let homeMountMarked = false;

export function HomeScreen({ navigation, route }: HomeScreenProps) {
  if (SLA_TRACE && !homeMountMarked) { homeMountMarked = true; markStartup("home_shell:mount"); }
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { t: tLearningPlan } = useTranslation("learningPlan");
  const lifetime = useRouteLifetime(route.key);
  useEffect(() => () => lifetime.remove(), [lifetime]);
  const { t: tAccount } = useTranslation("account");
  const account = usePatternlyAccount();
  // T1.3: Today renders from local state; a background account sync only adds this indicator.
  const accountSyncActive = useAccountSyncActivity();
  const homeResumeContext = useHomeResumeUnavailable();
  const accountRef = useRef(account);
  accountRef.current = account;
  const lastSuccessfulSyncAt = account.state.kind === "authenticated" ? account.state.accountData.lastSuccessfulSyncAt : null;
  const previousSuccessfulSyncAt = useRef(lastSuccessfulSyncAt);
  const settingsAccount = getSettingsAccountPresentation(account.state);
  const learningPlanRecovery = account.state.kind === "authenticated" || account.state.kind === "localOffline"
    ? account.state.accountData.learningPlanRecovery
    : undefined;
  const [activeTab, setActiveTab] = useState<HomeShellTab>(route.params?.initialTab ?? "home");
  const initialRouteTabRef = useRef<HomeShellTab | null>(route.params?.initialTab ?? null);
  const [activeTrackId, setActiveTrackId] = useState<TrackId | null>(null);
  const [loadedOwner, setLoadedOwner] = useState<HomeSnapshotOwner | null>(null);
  const [hasLoadedActiveTrack, setHasLoadedActiveTrack] = useState(false);
  const [shellReload, setShellReload] = useState(0);
  const sourceRereadsRef = useRef(0);
  const switchingTrackRef = useRef(false);
  const [shellReadError, setShellReadError] = useState<string | null>(null);
  // T2.5: the read behind the committed `data`, for the native first-screen record.
  const firstScreenSourceRef = useRef<Readonly<{ epoch: number; profileId: string; actor: string; revision: string; capturedAt: string }> | null>(null);
  const preferences = useAppPreferences();
  // T2.5: the action tapped on the native first screen (run by HomeTab), or the "Today changed" notice.
  const [firstScreenAction, setFirstScreenAction] = useState<Readonly<{ id: string; action: FirstScreenTodayAction }> | null>(null);
  const [firstScreenNotice, setFirstScreenNotice] = useState(false);
  const onFirstScreenView = useCallback((view: FirstScreenTodayView) => {
    const source = firstScreenSourceRef.current;
    if (!source) return;
    writeFirstScreenToday({ inputEpoch: source.epoch, profileId: source.profileId, actor: source.actor, revision: source.revision, capturedAt: source.capturedAt, locale: preferences.locale, appearance: preferences.appearance, view });
  }, [preferences.locale, preferences.appearance]);
  const shellReadReady = useRef(false);
  // T2.3: the next shell read recomputes projections instead of reusing a snapshot.
  const forceShellComputeRef = useRef(false);
  // The Premium access the committed `data` was projected with.
  const shownPremiumAccessRef = useRef<PremiumAccessRead | null>(null);
  const premiumAccessRevision = usePremiumAccessRevision();
  // SLA trace only: Today must be marked visible after this focus's own shell read.
  const slaTodayPending = useRef(false);
  // SLA trace only: this focus's shell read started after a backend sync of this launch.
  const slaShellReadFresh = useRef(false);
  const [data, setData] = useState<ShellData>({
    activityRecords: [],
    algorithmsDashboard: null,
    algorithmsDashboardError: null,
    activeSession: null,
    homePractice: null,
    capturedAt: null,
    progressEvidence: null,
    progressEvidenceError: null,
    goal: null,
    goalOnboardingDismissed: true,
    homeHistory: null,
    homePlan: null,
    otherGoalsToday: [],
  });

  useEffect(() => {
    initialRouteTabRef.current = route.params?.initialTab ?? null;
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  useEffect(() => {
    if (previousSuccessfulSyncAt.current === lastSuccessfulSyncAt) return;
    previousSuccessfulSyncAt.current = lastSuccessfulSyncAt;
    // Background sync can materialize newer progress or a different track.
    // Reload only on successful sync, never on failed/no-op account updates.
    if (lastSuccessfulSyncAt !== null) setShellReload((reload) => reload + 1);
  }, [lastSuccessfulSyncAt]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      let cancelBackgroundRecompute: (() => void) | null = null;
      shellReadReady.current = false;
      if (SLA_TRACE) {
        slaTodayPending.current = true;
        // Same tick as the shell read below: it starts after a backend sync of this launch or not.
        slaShellReadFresh.current = isFreshBackendAccountData(accountRef.current.state);
      }
      // Keep the last committed projection visible while this same mounted
      // profile refreshes. Profile/actor changes replace the authenticated
      // navigator, so this cache cannot cross an account boundary.
      setShellReadError(null);

      async function loadShellData() {
        try {
          const yieldToEventLoop = createCooperativeSlice();
          const assertCurrentProfile = captureProfileReadFence();
          const ownerScope = readLearningPlanStorageScope();
          const accountState = accountRef.current.state;
          const shouldRetryAccountSync = accountState.kind === "authenticated" && accountState.accountData.status === "resumeRequired";
          // A visible Today shows stale data until this read ends, so sync recovery must not block it.
          const recoverAfterPublish = shouldRetryAccountSync && shownPremiumAccessRef.current !== null;
          if (shouldRetryAccountSync && !recoverAfterPublish) {
            const activeSessionForSync = await loadActiveTrainingSession();
            if (!activeSessionForSync) {
              await accountRef.current.retryAccountSync();
            }
          }
          if (SLA_TRACE) markStartup("home_shell:start");
          const savedTrackId = await getActiveTrackId();
          if (SLA_TRACE) markStartup("home_shell:track");
          const readNow = getApplicationCurrentTime();
          // T2.3: projections are reused for an unchanged learning store (same
          // revision, profile, track, premium access and content build).
          // One read for the snapshot key and the plan: a change in between must not store a
          // projection under the wrong access.
          const premiumRead: PremiumAccessRead = { revision: readPremiumAccessRevision(), access: accountRef.current.readCurrentPremiumAccess() };
          const snapshotKey = readTodaySnapshotKey(savedTrackId ?? null, premiumRead.access, todaySnapshotActor(accountRef.current.state));
          if (SLA_TRACE) markStartup("home_shell:revision");
          const forceCompute = forceShellComputeRef.current;
          forceShellComputeRef.current = false;
          const reused = snapshotKey && !forceCompute
            ? readTodaySnapshot<TodayProjectionData>({ revision: snapshotKey.revision, owner: snapshotKey.owner, nowMs: Date.parse(readNow), storage: snapshotKey.storage })
            : null;
          // T27: a reused snapshot was computed under the full fence at this same revision token,
          // so only a write during this read can invalidate it (O(1) check). Computing reads and
          // validates every source twice (~100 ms each at 100 sessions), so it keeps the full fence.
          const assertCurrentSources = reused && snapshotKey
            ? captureHomeShellEpochFence(snapshotKey.firstScreenEpoch)
            : captureHomeShellReadFence(savedTrackId);
          if (SLA_TRACE) markStartup("home_shell:fence");
          if (SLA_TRACE && snapshotKey) markStartup(reused ? (reused.source === "memory" ? "home_projection:memory" : "home_projection:persisted") : "home_projection:computed");
          let projected: TodayProjectionData;
          if (reused) {
            // T27: no attempts, reviews or session reads before the first frame; a stale snapshot
            // is recomputed (with those reads) after it.
            projected = reused.snapshot.data;
          } else {
            const trainingAttemptsRead = getTrainingAttempts();
            const [
              activeSession,
              reviewQueueItemsResult,
              trainingAttemptsResult,
            ] = await Promise.all([
              loadActiveTrainingSession(),
              getReviewQueueItems(),
              trainingAttemptsRead,
            ]);
            if (SLA_TRACE) markStartup("home_shell:reads");
            const [activityRecords, homePlan] = await Promise.all([
              loadActivitySessionRecords({ getAttempts: () => trainingAttemptsRead }),
              savedTrackId ? homePlanSnapshotReader.read({ trackId: savedTrackId, now: readNow, premiumAccess: premiumRead.access }) : Promise.resolve(null),
            ]);
            if (homePlan?.kind === "unavailable" && homePlan.reason === "concurrent_change") throw new HomeShellSourcesChangedError();
            requireHomePlanReadIntegrity(homePlan);
            // T2.0: projections over a large history are split by event-loop
            // yields so no single stretch blocks the JS thread; the profile and
            // source fences below are re-checked before the result is committed.
            await yieldToEventLoop();
            const goal = savedTrackId ? await loadGoal(savedTrackId) : null;
            const otherGoalsToday = savedTrackId ? await loadOtherGoalsToday({ activeTrackId: savedTrackId, activityRecords, now: readNow }) : [];
            let goalOnboardingDismissed = true;
            if (savedTrackId) {
              try { goalOnboardingDismissed = loadGoalOnboardingDismissed(savedTrackId); }
              catch { goalOnboardingDismissed = true; }
            }
            let algorithmsDashboard: CodingInterviewDashboard | null = null;
            let algorithmsDashboardError: string | null = null;
            if (savedTrackId === CODING_INTERVIEW_TRACK_ID) {
              try { algorithmsDashboard = await loadCodingInterviewDashboard({ attempts: trainingAttemptsResult.value, reviews: reviewQueueItemsResult.value, activeSession, now: readNow }); }
              catch (error) {
                if (!isLocalLearningProjectionFailure(error)) throw error;
                algorithmsDashboardError = describeOperationalFailure(error, "Coding Interview recommendation is unavailable.");
              }
            }

            await yieldToEventLoop();
            let homePractice: HomePracticeProjection | null = null;
            if (savedTrackId) {
              try { homePractice = projectHomePractice({ trackId: savedTrackId, attempts: trainingAttemptsResult.value, reviews: reviewQueueItemsResult.value, activeSession, homePlan, now: readNow }); }
              catch (error) { if (!isLocalLearningProjectionFailure(error)) throw error; homePractice = { kind: "unavailable" }; }
            }
            await yieldToEventLoop();
            let progressEvidence: ProgressEvidenceModel | null = null;
            let progressEvidenceError: string | null = null;
            if (savedTrackId) {
              try { progressEvidence = projectProgressEvidence({ activeTrackId: savedTrackId, activityRecords, trainingAttempts: trainingAttemptsResult.value, reviewQueueItems: reviewQueueItemsResult.value, now: readNow }); }
              catch (error) {
                if (!isLocalLearningProjectionFailure(error)) throw error;
                progressEvidenceError = "Progress is unavailable";
              }
            }
            await yieldToEventLoop();
            // Same session id HomeTab gets from the plan (planned active session).
            const plannedSessionId = homePlan?.kind === "ready" ? homePlan.activeSession?.id : homePlan?.kind === "unavailable" ? undefined : activeSession?.id;
            const homeHistory = savedTrackId
              ? projectHomeHistorySummary({ trackId: savedTrackId, trainingAttempts: trainingAttemptsResult.value, reviewQueueItems: reviewQueueItemsResult.value, activeSessionId: plannedSessionId, now: readNow })
              : null;
            projected = { activityRecords, activeSession, algorithmsDashboard, algorithmsDashboardError, homeHistory, homePractice, capturedAt: readNow, progressEvidence, progressEvidenceError, goal, goalOnboardingDismissed, homePlan, otherGoalsToday };
          }
          const {
            activityRecords, activeSession, algorithmsDashboard, algorithmsDashboardError, homeHistory, homePractice,
            progressEvidence, progressEvidenceError, goal, goalOnboardingDismissed, homePlan, otherGoalsToday,
          } = projected;
          if (isActive) {
            if (SLA_TRACE) markStartup("home_shell:commit");
            assertCurrentProfile();
            assertCurrentSources();
            setActiveTrackId(savedTrackId ?? null);
            setLoadedOwner({ scope: ownerScope, trackId: savedTrackId ?? null });
            shownPremiumAccessRef.current = premiumRead;
            setData({
              activityRecords,
              algorithmsDashboard,
              algorithmsDashboardError,
              activeSession,
              homePractice,
              capturedAt: projected.capturedAt,
              progressEvidence,
              progressEvidenceError,
              goal,
              goalOnboardingDismissed,
              homeHistory,
              homePlan,
              otherGoalsToday,
            });
            setHasLoadedActiveTrack(true);
            firstScreenSourceRef.current = snapshotKey
              ? { epoch: snapshotKey.firstScreenEpoch, profileId: snapshotKey.profileId, actor: todaySnapshotActor(accountRef.current.state), revision: snapshotKey.revision, capturedAt: projected.capturedAt ?? readNow }
              : null;
            shellReadReady.current = true;
            sourceRereadsRef.current = 0;
            // A successful recovery moves lastSuccessfulSyncAt, which reads Today again.
            if (recoverAfterPublish && !activeSession) void accountRef.current.retryAccountSync().catch(() => undefined);
            if (snapshotKey && !reused) {
              const computed = projected;
              setTimeout(() => {
                if (!isActive) return;
                try { assertCurrentProfile(); assertCurrentSources(); } catch { return; }
                writeTodaySnapshot({ revision: snapshotKey.revision, owner: snapshotKey.owner, capturedAt: computed.capturedAt ?? readNow, data: computed, storage: snapshotKey.storage });
              }, 0);
            } else if (reused && !reused.fresh) {
              // Stale-while-revalidate: clock-dependent parts are recomputed
              // after this frame; the reused projection stays on screen meanwhile.
              // T27: on a start, only after the first usable frame (and the native
              // first-screen handover), so the recompute does not delay that frame.
              // Home-after-FUF (2026-11-17): and only after the startup revalidation
              // (account sync) has settled and the JS thread is idle, so its ~0.9 s of
              // JS (seed 100) holds neither the sync handling nor the first interaction.
              const backgroundWork = whenStartupBackgroundWorkAllowed();
              cancelBackgroundRecompute = backgroundWork.cancel;
              void backgroundWork.promise.then(() => {
                if (!isActive) return;
                // A successful sync already queued a reload of this focus; that reload
                // reads again and schedules its own recompute if Today is still stale.
                const live = accountRef.current.state;
                const liveSyncAt = live.kind === "authenticated" ? live.accountData.lastSuccessfulSyncAt : null;
                if (liveSyncAt !== previousSuccessfulSyncAt.current) return;
                forceShellComputeRef.current = true;
                setShellReload((reload) => reload + 1);
              });
            }
          }
        } catch (error) {
          if (isActive && error instanceof HomeShellSourcesChangedError && sourceRereadsRef.current < 3) {
            // A Today input was written during the read (e.g. account sync): read again instead of
            // showing an error. Bounded, so a source that never settles still ends in "Try again".
            sourceRereadsRef.current += 1;
            setShellReload((reload) => reload + 1);
            return;
          }
          if (isActive) {
            sourceRereadsRef.current = 0;
            setShellReadError("We couldn't load your Patternly data. Check your connection and try again.");
            setHasLoadedActiveTrack(true);
          }
        }
      }

      void loadShellData();

      return () => {
        isActive = false;
        cancelBackgroundRecompute?.();
        shellReadReady.current = false;
      };
    }, [shellReload]),
  );

  // Settings and Progress are tabs of this one screen, so a Premium change made here (or settled
  // in the background) brings no new focus: compare the shown access and read again when it is outdated.
  useEffect(() => {
    const shown = shownPremiumAccessRef.current;
    if (!shown || !isPremiumAccessOutdated(shown, { revision: premiumAccessRevision, access: accountRef.current.readCurrentPremiumAccess() })) return undefined;
    const backgroundWork = whenStartupBackgroundWorkAllowed();
    void backgroundWork.promise.then(() => setShellReload((reload) => reload + 1));
    return () => backgroundWork.cancel();
  }, [data, premiumAccessRevision, account.state]);

  useFocusEffect(
    useCallback(() => {
      // The active-track read shares the account operation lane with sync.
      // Start ordinary sync only after this focus's local shell has committed,
      // otherwise a slow network request holds Home behind that same lane.
      // T1.3: sync normally starts at session finalization or app background;
      // this idle-time attempt is the fallback and joins one already running
      // (per-account deduplication in the account data service).
      if (!shellReadReady.current || activeTab !== "home" || (initialRouteTabRef.current !== null && initialRouteTabRef.current !== "home")) return undefined;
      const accountState = accountRef.current.state;
      if (accountState.kind !== "authenticated" || accountState.accountData.status === "resumeRequired") return undefined;
      const idleTask = requestIdleCallback(() => {
        if (!shellReadReady.current) return;
        const accountState = accountRef.current.state;
        if (accountState.kind !== "authenticated" || accountState.accountData.status === "resumeRequired") return;
        void accountRef.current.retryPendingAccountSync();
      });
      return () => cancelIdleCallback(idleTask);
    }, [activeTab, data]),
  );

  useEffect(() => {
    if (hasLoadedActiveTrack && !shellReadError) markStartup("home_data_commit");
  }, [hasLoadedActiveTrack, shellReadError]);

  // T2.3: deferred start work (online revalidation, sync) waits for the first
  // committed Today (or its error/onboarding surface), whether or not tracing is on.
  useLayoutEffect(() => {
    if (!hasLoadedActiveTrack || hasStartupFirstUsableFrame()) return;
    const firstFrame = () => {
      // T2.5: hand over from the native first screen before deferred start work is released.
      const source = firstScreenSourceRef.current;
      const take = handOverFirstScreenToToday({ profileId: source?.profileId ?? "", revision: source?.revision ?? "" });
      if (take.kind === "run") {
        if (take.action === "open_tab:practice") navigation.navigate(ROUTES.PRACTICE_HUB);
        else if (take.action === "open_tab:progress") handleHomeTabChange("progress");
        else if (take.action === "open_tab:settings") handleHomeTabChange("settings");
        else setFirstScreenAction({ id: take.id, action: take.action });
      } else if (take.kind === "stale") setFirstScreenNotice(true);
      notifyStartupFirstUsableFrame();
    };
    try {
      globalThis.requestAnimationFrame(firstFrame);
    } catch { firstFrame(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLoadedActiveTrack]);

  // S1a/S1b/S4 (Plan §1): the frame that shows Today with this focus's committed shell read.
  useLayoutEffect(() => {
    if (!SLA_TRACE || !slaTodayPending.current || !shellReadReady.current || activeTab !== "home" || !hasLoadedActiveTrack || shellReadError || !activeTrackId || !loadedOwner) return;
    try {
      if (!isHomeSnapshotOwnerCurrent(loadedOwner, readLearningPlanStorageScope(), readActiveTrackId())) return;
    } catch { return; }
    slaTodayPending.current = false;
    markFirstUsableFrame();
    markVisibleThenInteractive("today_visible", "today_interactive");
    if (slaShellReadFresh.current && !homeFreshCommitMarked) {
      homeFreshCommitMarked = true;
      markVisible("home_fresh_commit");
    }
  }, [activeTab, activeTrackId, data, hasLoadedActiveTrack, loadedOwner, shellReadError]);

  useEffect(() => {
    const unavailable = homeResumeContext?.unavailable;
    if (!hasLoadedActiveTrack || !unavailable) return;
    if (data.activeSession?.id !== unavailable.sessionId) {
      homeResumeContext.clearIfSessionChanged(data.activeSession?.id ?? null);
    }
  }, [data.activeSession?.id, hasLoadedActiveTrack, homeResumeContext]);

  if (shellReadError) return <Screen edges={["top"]} scroll={false}><AppShellHeader /><ErrorState actionLabel={t("Try again")} description={t(shellReadError)} onActionPress={() => setShellReload((reload) => reload + 1)} reassurance={t("Your saved progress is safe on this device.")} title={t("Patternly is unavailable")} /></Screen>;

  let snapshotOwnerMatches = false;
  try {
    snapshotOwnerMatches = isHomeSnapshotOwnerCurrent(loadedOwner, readLearningPlanStorageScope(), readActiveTrackId());
  } catch {
    snapshotOwnerMatches = false;
  }

  if (!hasLoadedActiveTrack || !snapshotOwnerMatches) return (
    <View style={styles.shell}>
      <Screen
        edges={["top"]}
        key={`pending-${activeTab}`}
        style={[activeTab === "home" ? styles.homeScreenContent : null, activeTab === "progress" ? styles.progressScreenContent : null]}
      >
        {activeTab === "home" ? <HomeLoadingSkeleton /> : null}
        {activeTab === "progress" ? <ProgressLoadingSkeleton /> : null}
        {activeTab === "settings" ? <SettingsLoadingSkeleton /> : null}
      </Screen>
      <AppBottomNavigation activeId={activeTab} navigation={navigation} onHomeTabChange={handleHomeTabChange} />
    </View>
  );
  if (!activeTrackId) {
    return (
      <SelectTrackScreen
        navigation={navigation}
        onboarding
        onTrackSelected={(trackId) => {
          setActiveTrackId(trackId);
          setShellReload((reload) => reload + 1);
        }}
      />
    );
  }
  const activeTrack = getTrackDisplay(activeTrackId);
  const selectedTrackId: TrackId = activeTrackId;

  function handleHomeTabChange(tab: HomeShellTab) {
    initialRouteTabRef.current = null;
    setActiveTab(tab);
    navigation.setParams({ initialTab: tab });
  }

  async function handleRecommendationAction(action: HomeRecommendationAction) {
    if (action.kind === "unavailable") return;
    if (action.kind === "resume_certification_practice" || action.kind === "resume_design_interview" || action.kind === "resume_active_practice") markStartup("resume_action");
    try {
      if (action.kind === "start_certification_due_review") {
        navigation.navigate(ROUTES.PRACTICE_SESSION, buildPracticeSessionConfig({ mode: "certification-weak-area-review", reviewSource: "due_queue", source: "home", topicId: "", trackId: action.trackId }));
        return;
      }
      if (action.kind === "start_single_case") {
        if (!activeTrackId) throw new Error("Choose a track before starting a case.");
        navigation.navigate(ROUTES.PRACTICE_SESSION, { preset: "single_case", caseId: action.caseId, mode: "certification-focus-practice", feedbackMode: "afterEachAnswer", reviewBehaviorEnabled: false, sessionLength: action.decisionCount, source: "home", topicId: action.nodeId, nodeId: action.nodeId, trackId: activeTrackId });
        return;
      }
      if (action.kind === "resume_certification_practice") {
        const session = await resumeActiveTrainingSession();
        if (!action.trackId && (session.id !== action.sessionId || session.trackId !== "google-cloud-associate-cloud-engineer" || session.modeId !== action.modeId)) {
          throw new Error("The active Certification Practice session changed before it could be resumed.");
        }
        if (action.trackId && (session.id !== action.sessionId || session.trackId !== action.trackId || session.modeId !== action.modeId)) {
          throw new Error("The active Certification Practice session changed before it could be resumed.");
        }
        homeResumeContext?.clearAfterSuccessfulResume(session.id);
        navigation.navigate(ROUTES.PRACTICE_SESSION, buildCertificationPracticeResumeRoute(session));
        return;
      }
      if (action.kind === "resume_certification_exam") {
        navigation.navigate(ROUTES.EXAM, { trackId: action.trackId, expectedSessionId: action.sessionId });
        return;
      }
      if (action.kind === "resume_design_interview") {
        if (action.modeId === "design-interview-simulation") {
          if (homeResumeContext?.unavailable?.sessionId === action.sessionId) {
            const session = await resumeActiveTrainingSession();
            if (session.id !== action.sessionId || session.trackId !== activeTrackId || session.modeId !== action.modeId) {
              throw new Error("The active Design Interview Simulation changed before it could be resumed.");
            }
            const route = buildDesignInterviewSimulationResumeRoute(session);
            navigation.navigate(route.name, route.params);
            return;
          }
          const admission = await account.authorizePremiumSessionStart();
          const access = resolveCertificationExamAccess(admission);
          if (access === "purchasePremium") { navigation.navigate(ROUTES.PREMIUM_PURCHASE, { feature: "Design Interview Simulation" }); return; }
          if (access === "retryAdmission") throw new Error("Premium access could not be verified.");
          const session = await loadActiveTrainingSession();
          if (!session || session.id !== action.sessionId || session.trackId !== activeTrackId || session.modeId !== action.modeId) throw new Error("The active Design Interview Simulation changed before it could be resumed.");
          const route = buildDesignInterviewSimulationResumeRoute(session);
          navigation.navigate(route.name, route.params);
          return;
        }
        const session = await resumeActiveTrainingSession();
        if (session.id !== action.sessionId || session.trackId !== activeTrackId || session.modeId !== action.modeId) {
          throw new Error("The active Design Interview session changed before it could be resumed.");
        }
        homeResumeContext?.clearAfterSuccessfulResume(session.id);
        navigation.navigate(ROUTES.PRACTICE_SESSION, buildDesignInterviewPracticeResumeRoute(session));
        return;
      }
      if (action.kind === "resume_active_practice") {
        const session = await resumeActiveTrainingSession();
        if (session.id !== action.sessionId || session.trackId !== action.trackId || session.modeId !== action.modeId) {
          throw new Error("The active Coding Interview session changed before it could be resumed.");
        }
        homeResumeContext?.clearAfterSuccessfulResume(session.id);
        if (session.modeId === "coding-interview-simulation") {
          const route = buildCodingInterviewSimulationResumeRoute(session);
          navigation.navigate(route.name, route.params);
          return;
        }
        if (action.modeId === "coding-interview-approach-challenge") {
          navigation.navigate(ROUTES.APPROACH_CHALLENGE);
          return;
        }
        navigation.navigate(ROUTES.PRACTICE_SESSION, buildPracticeSessionConfig({ feedbackMode: feedbackTimingFromDurableSession(session), mode: action.modeId, source: "home", topicId: action.trackId === CODING_INTERVIEW_TRACK_ID ? "complexity_and_constraints" : "", trackId: action.trackId }));
        return;
      }
      navigation.navigate(
        ROUTES.PRACTICE_SESSION,
        buildPracticeSessionConfig({
          mode: action.modeId,
          reviewSource: action.kind === "start_supported_mode" ? action.reviewSource ?? (action.evidenceSources?.includes("due_queue") ? "due_queue" : undefined) : undefined,
          source: "home",
          topicId: recommendationTopicId(action),
          trackId: action.trackId,
        }),
      );
    } catch (error) {
      const isResumeAction = action.kind === "resume_certification_practice"
        || action.kind === "resume_design_interview"
        || action.kind === "resume_active_practice";
      if (isResumeAction && error instanceof TrainingApplicationFailure
        && (error.code === "premium_entitlement_denied" || error.code === "premium_entitlement_unavailable")) {
        const denied = error.code === "premium_entitlement_denied";
        showSheetDialog(
          tLearningPlan(denied ? "Premium access required" : "Premium access unavailable"),
          tLearningPlan(denied
            ? "Your session and saved answers are preserved. Premium access is required to resume."
            : "Your session and saved answers are preserved. Premium access could not be verified. Try again."),
        );
        return;
      }
      // The card can outlive its session: refresh instead of showing an error.
      if (isResumeAction && error instanceof TrainingApplicationFailure && error.code === "no_active_session") {
        setShellReload((reload) => reload + 1);
        return;
      }
      showSheetDialog(tLearningPlan("Recommendation unavailable"), describeOperationalFailure(error, "The recommended session could not be opened."));
    }
  }

  /** UI-74: "Also today" — the learner switches the track; the app never does it by itself. */
  async function switchTrack(trackId: TrackId): Promise<void> {
    if (switchingTrackRef.current) return;
    switchingTrackRef.current = true;
    try {
      await selectActiveTrack(trackId);
      if (lifetime.isCurrent()) setShellReload((reload) => reload + 1);
    } catch {
      if (lifetime.isCurrent()) showSheetDialog(t("Track selection unavailable"), tLearningPlan("todayNext.switchFailed"));
    } finally {
      switchingTrackRef.current = false;
    }
  }

  async function handleHomePlanAction(action: GuidanceAction, homePlan: HomePlanSnapshot, returnTo: "home" | "progress" = "home"): Promise<void> {
    if (action.kind === "access_premium") {
      navigation.navigate(ROUTES.PREMIUM_PURCHASE);
      return;
    }
    if (action.kind === "try_again") {
      setShellReload((reload) => reload + 1);
      return;
    }
    if (action.kind === "set_goal" || action.kind === "adjust_goal") {
      navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo, trackId: selectedTrackId });
      return;
    }
    // A pace warning opens the goal form itself: study days, minutes a day and the target date in one place (11.12.2026).
    if (action.kind === "adjust_schedule") {
      navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo, trackId: selectedTrackId, edit: true });
      return;
    }
    if (action.kind === "view_progress") {
      if (returnTo === "progress") return;
      handleHomeTabChange("progress");
      return;
    }
    if (action.kind === "start_next_session" || action.kind === "continue_plan") {
      if (homePlan.kind !== "ready") return;
      // Owner decision 04.12.2026: in the last 14 days before a dated goal the plan proposes a mock exam.
      if (homePlan.session.purpose === "exam_rehearsal") {
        navigation.navigate(ROUTES.EXAM, { trackId: selectedTrackId });
        return;
      }
      // Owner decision 04.12.2026: about every third plan session interleaves the units already practiced.
      navigation.navigate(ROUTES.PRACTICE_SETUP, buildHomePlanPracticeSetupParams(homePlan, selectedTrackId));
      return;
    }
    if (action.kind === "create_plan" || action.kind === "review_updated_plan") {
      try {
        const result = await learningPlanProposalCoordinator.create(selectedTrackId);
        if ("proposal" in result) {
          if (!lifetime.isCurrent()) {
            learningPlanProposalCoordinator.remove(result.proposal.proposalId);
            return;
          }
          navigation.navigate(ROUTES.LEARNING_PLAN_PROPOSAL, { proposalId: result.proposal.proposalId, trackId: selectedTrackId });
          return;
        }
        if (!lifetime.isCurrent()) return;
        // A plan from before study-day budgets (schema v1) needs the budget before a proposal exists.
        if (result.kind === "budget_required" || result.kind === "goal_paused") {
          navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo, trackId: selectedTrackId });
          return;
        }
        showSheetDialog(tLearningPlan("Recommendation unavailable"), tLearningPlan("The learning plan could not be opened. Try again."));
        return;
      } catch {
        if (lifetime.isCurrent()) showSheetDialog(tLearningPlan("Recommendation unavailable"), tLearningPlan("The learning plan could not be opened. Try again."));
        return;
      }
    }
    if (action.kind === "resume_plan") {
      try {
        const result = await learningPlanEditorCoordinator.startExistingEdit(selectedTrackId);
        if (result.kind === "ready") {
          if (!lifetime.isCurrent()) {
            learningPlanEditorCoordinator.discard(result.session.editorId);
            return;
          }
          navigation.navigate(ROUTES.LEARNING_PLAN_EDITOR, { editorId: result.session.editorId, trackId: selectedTrackId });
          return;
        }
        if (lifetime.isCurrent()) showSheetDialog(tLearningPlan("Recommendation unavailable"), tLearningPlan("The saved learning plan could not be opened. Try again."));
      } catch {
        if (lifetime.isCurrent()) showSheetDialog(tLearningPlan("Recommendation unavailable"), tLearningPlan("The saved learning plan could not be opened. Try again."));
      }
    }
  }

  function openAccount(): void {
    const returnIntent = activeTab === "settings" ? { returnToSettings: true } : undefined;
    if (settingsAccount.status === "guest" || settingsAccount.status === "signedOut") {
      navigation.navigate(ROUTES.ACCOUNT_ENTRY, { initialMode: "signIn", ...returnIntent });
      return;
    }
    navigation.navigate(ROUTES.ACCOUNT_ENTRY, returnIntent);
  }

  async function createRecoveredLearningPlan(): Promise<void> {
    if (!activeTrackId) return;
    try {
      const result = await learningPlanProposalCoordinator.create(activeTrackId);
      if ("proposal" in result) {
        if (!lifetime.isCurrent()) {
          learningPlanProposalCoordinator.remove(result.proposal.proposalId);
          return;
        }
        navigation.navigate(ROUTES.LEARNING_PLAN_PROPOSAL, { proposalId: result.proposal.proposalId, trackId: activeTrackId });
        return;
      }
      if (lifetime.isCurrent()) showSheetDialog(tLearningPlan("Recommendation unavailable"), tLearningPlan("The learning plan could not be opened. Try again."));
    } catch {
      if (lifetime.isCurrent()) showSheetDialog(tLearningPlan("Recommendation unavailable"), tLearningPlan("The learning plan could not be opened. Try again."));
    }
  }

  const plannedActiveSession = data.homePlan?.kind === "ready" ? data.homePlan.activeSession : data.homePlan?.kind === "unavailable" ? null : data.activeSession;
  const unavailableResumeSession = homeResumeContext?.unavailable?.sessionId === data.activeSession?.id ? data.activeSession : null;
  const homeActiveSession = unavailableResumeSession ?? plannedActiveSession;
  // A session the plan does not schedule stays open next to the plan card (12.12.2026: Today offered no way back to it).
  const pausedSession = homeActiveSession === null && data.homePlan?.kind === "ready" && data.activeSession?.status === "active" && data.activeSession.trackId === activeTrackId
    ? data.activeSession
    : null;
  const storedResumeUnavailableReason = homeResumeContext?.unavailable && homeResumeContext.unavailable.sessionId === homeActiveSession?.id
    ? homeResumeContext.unavailable.reason
    : undefined;
  // A denial recorded at startup goes stale once Premium is granted (for example after a purchase); then the card resumes again.
  const resumeUnavailableReason = storedResumeUnavailableReason === "premium_entitlement_denied" && account.readCurrentPremiumAccess() === "allowed"
    ? undefined
    : storedResumeUnavailableReason;

  return (
    <View style={styles.shell}>
      <Screen
        key={activeTab}
        edges={["top"]}
        style={[activeTab === "home" ? styles.homeScreenContent : null, activeTab === "progress" ? styles.progressScreenContent : null]}
      >
        {activeTab === "home" ? (
          <>
            {accountSyncActive ? (
              <View pointerEvents="none" style={styles.syncIndicator} testID="patternly:home:account-sync">
                <ActivityIndicator accessibilityLabel={tAccount("syncing")} size="small" />
              </View>
            ) : null}
            {learningPlanRecovery && !learningPlanRecovery.dismissed && learningPlanRecovery.trackId === activeTrackId ? (
              <View style={styles.recoveryNotice} testID={runtimeSelectors.home.learningPlanRecovery()}>
                <InfoBlock
                  accessibilityAlert
                  body={tAccount("learningPlanRecoveryDescription")}
                  title={tAccount("learningPlanRecoveryTitle")}
                  tone="warning"
                />
                <View style={styles.recoveryActions}>
                  <Button onPress={() => { void createRecoveredLearningPlan(); }} testID={runtimeSelectors.home.learningPlanRecoveryCreate()}>
                    {tAccount("learningPlanRecoveryCreate")}
                  </Button>
                  <Button onPress={() => account.dismissLearningPlanRecovery(learningPlanRecovery.incidentId)} testID={runtimeSelectors.home.learningPlanRecoveryDismiss()} variant="ghost">
                    {tAccount("learningPlanRecoveryDismiss")}
                  </Button>
                </View>
              </View>
            ) : null}
            <ShellTabErrorBoundary tab="home" resetKey={data} onRetry={() => setShellReload((reload) => reload + 1)}>
            <HomeTab
              activeSession={homeActiveSession}
              pausedSession={pausedSession}
              resumeUnavailableReason={resumeUnavailableReason}
              activeTrack={activeTrack}
              homePractice={data.homePractice}
              history={data.homeHistory!}
              currentNodeId={data.progressEvidence?.algorithmsProgress?.currentFocus.nodeId}
              algorithmsDashboard={data.algorithmsDashboard}
              dashboardError={data.algorithmsDashboardError}
              onDismissGoalOnboarding={async () => {
                persistGoalOnboardingDismissal(activeTrack.id);
                setData((current) => ({ ...current, goalOnboardingDismissed: true }));
              }}
              onChangeTrack={() => navigation.navigate(ROUTES.SELECT_TRACK)}
              onChooseTopic={() => navigation.navigate(ROUTES.TOPIC_ROADMAP, {
                trackId: activeTrack.id,
              })}
              onOpenSettings={() => handleHomeTabChange("settings")}
              onOpenGoals={() => navigation.navigate(ROUTES.GOALS)}
              onSwitchTrack={(trackId) => { void switchTrack(trackId); }}
              otherGoalsToday={data.otherGoalsToday}
              onSetGoal={() => navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo: "home", trackId: activeTrack.id })}
              onRecommendationAction={(action) => { void handleRecommendationAction(action); }}
              onHomePlanAction={(action) => { void handleHomePlanAction(action, data.homePlan!, "home"); }}
              onRetryHomePlan={() => setShellReload((reload) => reload + 1)}
              onReviewDue={() => navigation.navigate(ROUTES.PRACTICE_SETUP, {
                mode: dueReviewModeId(activeTrack), source: "home", trackId: activeTrack.id,
                ...(activeTrack.familyId === "design_interview" ? {} : { reviewSource: "due_queue" as const }),
              })}
              onStartLearning={(topicId) => navigation.navigate(ROUTES.PRACTICE_HUB, { topicId, trackId: activeTrack.id })}
              homePlan={data.homePlan}
              goalInvitationAudience={account.state.kind === "authenticated" ? "account" : "guest"}
              onFirstScreenView={onFirstScreenView}
              firstScreenAction={firstScreenAction}
              firstScreenNotice={firstScreenNotice}
              onFirstScreenActionSettled={(notice) => { setFirstScreenAction(null); if (notice) setFirstScreenNotice(true); }}
              showGoalInvitation={(account.state.kind === "guest" || (account.state.kind === "authenticated"
                && account.state.accountData.status === "synced"
                && account.state.accountData.pendingMutationCount === 0
                && account.state.accountData.blockingConflictCode === null
                && account.state.accountData.lastFailureCode === null))
                && homeActiveSession === null && data.goal === null && !data.goalOnboardingDismissed}
              />
            </ShellTabErrorBoundary>
            <UsageCountsInvitation />
          </>
        ) : null}
        {activeTab === "progress" ? (
          <ShellTabErrorBoundary tab="progress" onBackToHome={() => handleHomeTabChange("home")}>
          <ProgressTab
            activeTrack={activeTrack}
            activityRecords={data.activityRecords}
            evidence={data.progressEvidence}
            evidenceError={data.progressEvidenceError}
            onChangeTrack={() => navigation.navigate(ROUTES.SELECT_TRACK)}
            onOpenChapter={(nodeId) => navigation.navigate(ROUTES.PROGRESS_CHAPTER, { nodeId, trackId: activeTrack.id })}
            onPracticeChapter={(topicId) => navigation.navigate(ROUTES.PRACTICE_HUB, { topicId, trackId: activeTrack.id })}
            onOpenActivity={() => navigation.navigate(ROUTES.ACTIVITY)}
            onOpenActivityItem={(item) => item.interaction.kind === "open_result" ? navigateToActivityResult(navigation, item) : navigation.navigate(ROUTES.ACTIVITY)}
            onOpenGoals={() => navigation.navigate(ROUTES.GOALS)}
            onOpenPractice={() => navigation.navigate(ROUTES.PRACTICE_HUB)}
            onOpenGoal={() => navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo: "progress", trackId: activeTrack.id })}
            onHomePlanAction={(action) => { void handleHomePlanAction(action, data.homePlan!, "progress"); }}
            onRetryHomePlan={() => setShellReload((reload) => reload + 1)}
            homePlan={data.homePlan}
          />
          </ShellTabErrorBoundary>
        ) : null}
        {activeTab === "settings" ? (
          <SettingsTab
            account={settingsAccount}
            onOpenAccount={openAccount}
            onOpenSecurity={(screen) => navigation.navigate(ROUTES.ACCOUNT_SECURITY, { screen })}
            onOpenAppearance={() => navigation.navigate(ROUTES.APPEARANCE_SETTINGS)}
            onOpenBackendDiagnostics={() => navigation.navigate(ROUTES.BACKEND_DIAGNOSTICS)}
            onOpenGoal={() => navigation.navigate(ROUTES.GOAL_CADENCE, { returnTo: "settings", trackId: activeTrack.id })}
            onOpenLanguage={() => navigation.navigate(ROUTES.LANGUAGE_SETTINGS)}
            onOpenLegalInformation={() => navigation.navigate(ROUTES.LEGAL_INFORMATION)}
            onOpenNotifications={() => navigation.navigate(ROUTES.NOTIFICATION_SETTINGS, { source: "settings" })}
            onOpenPremium={() => navigation.navigate(ROUTES.PREMIUM_PURCHASE)}
            onOpenYourData={() => navigation.navigate(ROUTES.YOUR_DATA)}
            onSignOut={() => account.signOut()}
          />
        ) : null}
      </Screen>
      <AppBottomNavigation
        activeId={activeTab}
        navigation={navigation}
        onHomeTabChange={handleHomeTabChange}
      />
    </View>
  );
}


const createStyles = (palette: AppColors) => StyleSheet.create({
  shell: {
    backgroundColor: palette.background,
    flex: 1,
  },
  homeScreenContent: {
    gap: 18,
    paddingTop: 12,
  },
  progressScreenContent: {
    paddingTop: 16,
  },
  recoveryNotice: {
    gap: 8,
  },
  syncIndicator: {
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 1,
  },
  recoveryActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});

/** S1b (Plan §1): account data was synced with the backend during this launch, not restored from a previous one. */
/** The actor that owns a Today snapshot: the Firebase user of an account session, or the guest. */
function todaySnapshotActor(state: ReturnType<typeof usePatternlyAccount>["state"]): string {
  if (state.kind === "authenticated" || state.kind === "localOffline") return `uid:${state.user.uid}`;
  return state.kind === "guest" ? "guest" : `other:${state.kind}`;
}

function isFreshBackendAccountData(state: ReturnType<typeof usePatternlyAccount>["state"]): boolean {
  if (state.kind !== "authenticated" || state.accountData.status !== "synced" || !state.accountData.lastSuccessfulSyncAt) return false;
  return isEpochFromThisLaunch(Date.parse(state.accountData.lastSuccessfulSyncAt));
}
