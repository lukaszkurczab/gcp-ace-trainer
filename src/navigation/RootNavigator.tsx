import { useEffect, useMemo, useState } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NavigationContainer, NavigationIndependentTree, useTheme } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Alert, Linking } from "react-native";

import { AppShellHeader } from "../components";
import { usePatternlyAccount } from "../application/account/AccountSessionProvider";
import { StartupLoadingSurface } from "../content/application/startupPreparationSurfaces";
import { ROUTES } from "../constants/routes";
import { withHomeScreenErrorBoundary, withSessionScreenErrorBoundary } from "./screenErrorBoundaries";
import { CertificationExamReviewFixtureNavigator } from "../features/exam/certificationExamReviewFixtureNavigator";
import { createCertificationExamReviewFixtureRuntime } from "../features/exam/certificationExamReviewFixtureRuntime";
import { nextCertificationExamReviewFixtureLaunch, parseCertificationExamReviewFixtureUrl, type CertificationExamReviewFixtureLaunch } from "../features/exam/certificationExamReviewFixtureCommand";
import { HomeScreen } from "../features/home/HomeScreen";
import { ActivityScreen } from "../features/home/ActivityScreen";
import { ProgressChapterScreen } from "../features/home/ProgressChapterScreen";
import { GoalsScreen } from "../features/home/GoalsScreen";
import { AppearanceSettingsScreen } from "../features/home/AppearanceSettingsScreen";
import { LanguageSettingsScreen } from "../features/home/LanguageSettingsScreen";
import { LegalInformationScreen } from "../features/home/LegalInformationScreen";
import { PrivacyPolicyScreen } from "../features/home/PrivacyPolicyScreen";
import { TermsOfServiceScreen } from "../features/home/TermsOfServiceScreen";
import { NotificationSettingsScreen } from "../features/home/NotificationSettingsScreen";
import { YourDataScreen } from "../features/home/YourDataScreen";
import { GuestPrivacyRequestOpenScreen } from "../features/home/GuestPrivacyRequestOpenScreen";
import { PrivacyRequestsScreen } from "../features/home/PrivacyRequestsScreen";
import { LegalRequestsScreen } from "../features/home/LegalRequestsScreen";
import { AccountSecurityScreen } from "../features/account/AccountSecurityScreen";
import { AccountEmailChangePendingScreen } from "../features/account/AccountEmailChangePendingScreen";
import { AccountEntryScreen } from "../features/account/AccountEntryScreen";
import { SelectTrackScreen } from "../features/home/SelectTrackScreen";
import { GoalCadenceScreen } from "../features/home/GoalCadenceScreen";
import { LearningPlanProposalScreen } from "../features/home/LearningPlanProposalScreen";
import { createLearningPlanProposalFixtureRuntime } from "../features/home/learningPlanProposalFixtureRuntime";
import { learningPlanProposalFixtureTrackId, nextLearningPlanProposalFixtureLaunch, parseLearningPlanProposalFixtureUrl, type LearningPlanProposalFixtureLaunch } from "../features/home/learningPlanProposalFixtureCommand";
import { LearningPlanEditorScreen } from "../features/home/LearningPlanEditorScreen";
import { MistakesReviewScreen } from "../features/review/MistakesReviewScreen";
import { PracticeHubScreen } from "../features/practice/PracticeHubScreen";
import { AlgorithmsScopeSelectionScreen } from "../features/practice/AlgorithmsScopeSelectionScreen";
import { PracticeSessionScreen } from "../features/practice/PracticeSessionScreen";
import { ApproachChallengeScreen } from "../features/practice/ApproachChallengeScreen";
import { ApproachChallengeAccessProvider } from "../features/practice/approachChallengeAccess";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ApproachChallengeAnswerListScreen } from "../features/practice/ApproachChallengeAnswerListScreen";
import { ApproachChallengeReviewScreen } from "../features/practice/ApproachChallengeReviewScreen";
import { AlgorithmsPracticeAnswerListScreen } from "../features/practice/AlgorithmsPracticeAnswerListScreen";
import { AlgorithmsPracticeReviewScreen } from "../features/practice/AlgorithmsPracticeReviewScreen";
import { AlgorithmsPracticeSummaryScreen } from "../features/practice/AlgorithmsPracticeSummaryScreen";
import { PracticeSetupScreen } from "../features/practice/PracticeSetupScreen";
import {
  AlgorithmsInterviewSimulationReviewScreen,
  AlgorithmsInterviewSimulationSummaryScreen,
} from "../features/simulation/AlgorithmsInterviewSimulationResultScreen";
import { AlgorithmsInterviewSimulationScreen } from "../features/simulation/AlgorithmsInterviewSimulationScreen";
import { TopicRoadmapScreen } from "../features/practice/TopicRoadmapScreen";
import { useAppPreferences } from "../preferences";
import type { RootStackParamList } from "./types";
import { getBackDestinationTranslation, getPreviousRoute } from "./backDestination";
import { isPatternlySmokeRuntime } from "../infrastructure/runtime/runtimeMode";
import { isLanguageSettingsAuditCommand } from "./languageSettingsAuditCommand";
import { handleCodingMockCountdownAuditUrl, isCodingMockCountdownAuditCommand } from "../application/runtimeAuditability/codingMockCountdownCommand";
import { clearGoalPlanAcceptanceInterruptionArm, DEVELOPMENT_INTERRUPT_GOAL_PLAN_ACCEPTANCE_URL, handleGoalPlanAcceptanceInterruptionUrl } from "../application/runtimeAuditability/goalPlanAcceptanceInterruptionCommand";
// T1.5: with Metro `inlineRequires` these modules would first evaluate on first use.
// Keep their module-level effects at startup: the foreground notification handler and
// the release legal-approval guard (fail fast instead of on the first legal screen).
import "../infrastructure/notifications/expoNotificationPlatform";
import "../legal/legalVariables";
import { isApplicationSessionReady } from "./applicationSessionReady";

// T1.5: screens off the start path load on first navigation (explicit `require`, so this
// does not depend on the Metro flag). Exam, design interview, purchases, diagnostics.
type ExamScreenModule = typeof import("../features/exam/ExamScreen");
type ExamReviewScreenModule = typeof import("../features/exam/ExamReviewScreen");
type ResultScreenModule = typeof import("../features/exam/ResultScreen");
type PremiumPurchaseScreenModule = typeof import("../features/premium/PremiumPurchaseScreen");
type BackendDiagnosticsScreenModule = typeof import("../features/home/BackendDiagnosticsScreen");
type DesignInterviewScreensModule = typeof import("../features/simulation/DesignInterviewSimulationScreens");
const getExamScreen = () => (require("../features/exam/ExamScreen") as ExamScreenModule).ExamScreen;
const getExamReviewScreen = () => (require("../features/exam/ExamReviewScreen") as ExamReviewScreenModule).ExamReviewScreen;
const getResultScreen = () => (require("../features/exam/ResultScreen") as ResultScreenModule).ResultScreen;
const getPremiumPurchaseScreen = () => (require("../features/premium/PremiumPurchaseScreen") as PremiumPurchaseScreenModule).PremiumPurchaseScreen;
const getBackendDiagnosticsScreen = () => (require("../features/home/BackendDiagnosticsScreen") as BackendDiagnosticsScreenModule).BackendDiagnosticsScreen;
const getDesignInterviewScreens = () => require("../features/simulation/DesignInterviewSimulationScreens") as DesignInterviewScreensModule;
const getDesignInterviewSimulationScreen = () => getDesignInterviewScreens().DesignInterviewSimulationScreen;
const getDesignInterviewSimulationResultScreen = () => getDesignInterviewScreens().DesignInterviewSimulationResultScreen;
const getDesignInterviewSimulationReviewScreen = () => getDesignInterviewScreens().DesignInterviewSimulationReviewScreen;

const Stack = createNativeStackNavigator<RootStackParamList>();

// ERR-01: local crash screens for Home and every quiz/session route.
const HomeRouteScreen = withHomeScreenErrorBoundary(HomeScreen);
const PracticeSessionRouteScreen = withSessionScreenErrorBoundary(PracticeSessionScreen);
const AlgorithmsInterviewSimulationRouteScreen = withSessionScreenErrorBoundary(AlgorithmsInterviewSimulationScreen);
const ApproachChallengeRouteScreen = withSessionScreenErrorBoundary(AccountBackedApproachChallengeScreen);

function AccountBackedApproachChallengeScreen(props: NativeStackScreenProps<RootStackParamList, typeof ROUTES.APPROACH_CHALLENGE>) {
  const account = usePatternlyAccount();
  const access = useMemo(() => Object.freeze({ readCurrentPremiumAccess: account.readCurrentPremiumAccess }), [account.readCurrentPremiumAccess]);
  return <ApproachChallengeAccessProvider value={access}><ApproachChallengeScreen {...props} /></ApproachChallengeAccessProvider>;
}

export function RootNavigator() {
  const navigationTheme = useTheme();
  const { colors } = useAppPreferences();
  const { t } = useTranslation("common");
  const account = usePatternlyAccount();
  const { state, accountEntryMode } = account;
  const [auditLanguageSettings, setAuditLanguageSettings] = useState(false);
  const [auditExamReviewFixture, setAuditExamReviewFixture] = useState<CertificationExamReviewFixtureLaunch | null>(null);
  const [auditLearningPlanFixture, setAuditLearningPlanFixture] = useState<LearningPlanProposalFixtureLaunch | null>(null);
  const examReviewFixtureRuntime = useMemo(
    () => auditExamReviewFixture ? createCertificationExamReviewFixtureRuntime(auditExamReviewFixture.scenario, { openUrl: (url) => Linking.openURL(url) }) : null,
    [auditExamReviewFixture?.scenario, auditExamReviewFixture?.launchId],
  );
  const proposalFixtureRuntime = useMemo(
    () => auditLearningPlanFixture ? createLearningPlanProposalFixtureRuntime(auditLearningPlanFixture.scenario, () => setAuditLearningPlanFixture(null)) : null,
    [auditLearningPlanFixture?.scenario, auditLearningPlanFixture?.launchId],
  );

  useEffect(() => {
    if (!__DEV__ || !isPatternlySmokeRuntime()) return;
    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (isLanguageSettingsAuditCommand(url, { development: __DEV__, smoke: isPatternlySmokeRuntime() })) {
        setAuditLanguageSettings(true);
      }
    });
    return () => { subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!__DEV__ || !isPatternlySmokeRuntime()) {
      clearGoalPlanAcceptanceInterruptionArm();
      return;
    }
    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (!url.startsWith(DEVELOPMENT_INTERRUPT_GOAL_PLAN_ACCEPTANCE_URL)) {
        clearGoalPlanAcceptanceInterruptionArm();
        return;
      }
      const authenticatedState = state.kind === "authenticated" ? state : null;
      void handleGoalPlanAcceptanceInterruptionUrl(url, {
        development: __DEV__,
        smoke: isPatternlySmokeRuntime(),
        authenticated: authenticatedState !== null,
        accountSynced: authenticatedState?.accountData.status === "synced",
        firebaseUid: authenticatedState?.user.uid ?? null,
        accountId: authenticatedState?.backendUser.id ?? null,
        captureActorFence: account.captureCurrentAuthenticatedActorFence,
      }).then((result) => {
        Alert.alert(result === "armed" ? "Goal and plan interruption armed" : "Goal and plan interruption not armed",
          result === "armed" ? "Accept the exact prepared goal proposal to exercise recovery." : "The current account, proposal or storage state did not meet the safety checks.");
      }).catch(() => {
        Alert.alert("Goal and plan interruption not armed", "The current account, proposal or storage state did not meet the safety checks.");
      });
    });
    return () => {
      subscription.remove();
      clearGoalPlanAcceptanceInterruptionArm();
    };
  }, [account.captureCurrentAuthenticatedActorFence, state]);

  useEffect(() => {
    if (!__DEV__ || !isPatternlySmokeRuntime()) return;
    const acceptFixtureUrl = (url: string | null) => {
      const scenario = parseCertificationExamReviewFixtureUrl(url, __DEV__ && isPatternlySmokeRuntime());
      if (scenario) setAuditExamReviewFixture((previous) => nextCertificationExamReviewFixtureLaunch(previous, scenario));
    };
    void Linking.getInitialURL().then(acceptFixtureUrl).catch(() => undefined);
    const subscription = Linking.addEventListener("url", ({ url }) => acceptFixtureUrl(url));
    return () => { subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!__DEV__ || !isPatternlySmokeRuntime()) return;
    const acceptFixtureUrl = (url: string | null) => {
      const scenario = parseLearningPlanProposalFixtureUrl(url, __DEV__ && isPatternlySmokeRuntime());
      if (scenario) setAuditLearningPlanFixture((previous) => nextLearningPlanProposalFixtureLaunch(previous, scenario));
    };
    void Linking.getInitialURL().then(acceptFixtureUrl).catch(() => undefined);
    const subscription = Linking.addEventListener("url", ({ url }) => acceptFixtureUrl(url));
    return () => { subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!__DEV__ || !isPatternlySmokeRuntime()) return;
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const context = { development: __DEV__, smoke: isPatternlySmokeRuntime() };
      if (isCodingMockCountdownAuditCommand(url, context)) {
        void handleCodingMockCountdownAuditUrl(url, context).catch(() => undefined);
      }
    });
    return () => { subscription.remove(); };
  }, []);

  if (auditLanguageSettings) {
    return (
      <Stack.Navigator initialRouteName={ROUTES.LANGUAGE_SETTINGS}>
        <Stack.Screen
          name={ROUTES.LANGUAGE_SETTINGS}
          component={LanguageSettingsScreen}
          options={{ headerShown: false, title: t("Language") }}
        />
      </Stack.Navigator>
    );
  }

  const applicationSessionReady = isApplicationSessionReady(state);

  if (state.kind === "loading" || state.kind === "profilePreparing") {
    return (
      <StartupLoadingSurface testID="account-session-restore-loading" status={t(state.kind === "loading" ? "Checking saved sign-in." : "Opening local learning data…")} />
    );
  }

  if (auditExamReviewFixture && applicationSessionReady && examReviewFixtureRuntime) {
    return <CertificationExamReviewFixtureNavigator key={auditExamReviewFixture.launchId} launch={auditExamReviewFixture} navigationTheme={navigationTheme} onExit={() => setAuditExamReviewFixture(null)} runtime={examReviewFixtureRuntime} />;
  }

  if (auditLearningPlanFixture && applicationSessionReady && proposalFixtureRuntime) {
    return (
      <NavigationIndependentTree>
        <NavigationContainer key={auditLearningPlanFixture.launchId} theme={navigationTheme}>
          <Stack.Navigator initialRouteName={ROUTES.LEARNING_PLAN_PROPOSAL} screenOptions={{ contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Screen name={ROUTES.LEARNING_PLAN_PROPOSAL} initialParams={{ proposalId: "ui11-fixture-proposal", trackId: learningPlanProposalFixtureTrackId(auditLearningPlanFixture.scenario) }} options={{ headerShown: false, title: t("Learning plan") }}>
              {(screenProps) => <LearningPlanProposalScreen {...screenProps} runtime={proposalFixtureRuntime} />}
            </Stack.Screen>
            <Stack.Screen name={ROUTES.GOAL_CADENCE} component={GoalCadenceScreen} options={{ headerShown: false, title: t("Goal") }} />
            <Stack.Screen name={ROUTES.PRACTICE_HUB} component={PracticeHubScreen} options={{ headerShown: false, title: t("Practice Hub") }} />
          </Stack.Navigator>
        </NavigationContainer>
      </NavigationIndependentTree>
    );
  }

  return (
    <Stack.Navigator
      initialRouteName={applicationSessionReady ? ROUTES.HOME : ROUTES.ACCOUNT_ENTRY}
      key={applicationSessionReady ? "application" : "account"}
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        header: ({ back, navigation, options }) => {
          const state = navigation.getState();
          const previousRoute = getPreviousRoute(state.routes, state.index);
          const translatedDestination = getBackDestinationTranslation(previousRoute);
          const destinationLabel = translatedDestination ? t(translatedDestination.key, { ns: translatedDestination.namespace }) : undefined;
          return (
            <AppShellHeader
              backAction={back ? { destinationLabel, onPress: () => navigation.goBack() } : undefined}
              context={options.title}
              placement="stack"
              trailingAction={options.headerRight?.({ canGoBack: Boolean(back), tintColor: colors.textPrimary })}
            />
          );
        },
      }}
    >
      {applicationSessionReady ? (
        <Stack.Group>
          <Stack.Screen
            name={ROUTES.HOME}
            component={HomeRouteScreen}
            options={{ headerShown: false, title: "Patternly" }}
          />
          <Stack.Screen
            name={ROUTES.ACTIVITY}
            component={ActivityScreen}
            options={{ headerShown: false, title: t("Activity") }}
          />
          <Stack.Screen name={ROUTES.PROGRESS_CHAPTER} component={ProgressChapterScreen} options={{ headerShown: false }} />
          <Stack.Screen name={ROUTES.GOALS} component={GoalsScreen} options={{ headerShown: false }} />
          <Stack.Screen name={ROUTES.ACCOUNT_SECURITY} component={AccountSecurityScreen} options={{ headerShown: false }} />
          <Stack.Screen name={ROUTES.ACCOUNT_EMAIL_CHANGE_PENDING} component={AccountEmailChangePendingScreen} options={{ headerShown: false }} />
          <Stack.Screen
            name={ROUTES.APPEARANCE_SETTINGS}
            component={AppearanceSettingsScreen}
            options={{ headerShown: false, title: t("Appearance") }}
          />
          <Stack.Screen
            name={ROUTES.LANGUAGE_SETTINGS}
            component={LanguageSettingsScreen}
            options={{ headerShown: false, title: t("Language") }}
          />
          <Stack.Screen
            name={ROUTES.YOUR_DATA}
            component={YourDataScreen}
            options={{ headerShown: false, title: t("Your data") }}
          />
          <Stack.Screen name={ROUTES.PRIVACY_REQUESTS} component={PrivacyRequestsScreen} options={{ headerShown: false, title: t("Privacy requests") }} />
          <Stack.Screen name={ROUTES.PRIVACY_REQUEST_OPEN} component={GuestPrivacyRequestOpenScreen} options={{ headerShown: false, title: t("Privacy requests") }} />
          <Stack.Screen name={ROUTES.LEGAL_REQUESTS} component={LegalRequestsScreen} options={{ headerShown: false, title: t("Legal requests") }} />
          <Stack.Screen
            name={ROUTES.BACKEND_DIAGNOSTICS}
            getComponent={getBackendDiagnosticsScreen}
            options={{ title: "Backend diagnostics" }}
          />
          <Stack.Screen
            name={ROUTES.LEGAL_INFORMATION}
            component={LegalInformationScreen}
            options={{ headerShown: false, title: t("Legal information") }}
          />
          <Stack.Screen name={ROUTES.PREMIUM_PURCHASE} getComponent={getPremiumPurchaseScreen} options={{ headerShown: false, title: t("Premium") }} />
          <Stack.Screen
            name={ROUTES.NOTIFICATION_SETTINGS}
            component={NotificationSettingsScreen}
            options={{ headerShown: false, title: t("Reminders") }}
          />
          <Stack.Screen
            name={ROUTES.SELECT_TRACK}
            component={SelectTrackScreen}
            options={{ headerShown: false, title: t("Choose a track") }}
          />
          <Stack.Screen
            name={ROUTES.GOAL_CADENCE}
            component={GoalCadenceScreen}
            options={{ headerShown: false, title: t("Goal") }}
          />
          <Stack.Screen
            name={ROUTES.LEARNING_PLAN_PROPOSAL}
            component={LearningPlanProposalScreen}
            options={{ headerShown: false, title: t("Learning plan") }}
          />
          <Stack.Screen
            name={ROUTES.LEARNING_PLAN_EDITOR}
            component={LearningPlanEditorScreen}
            options={{ headerShown: false, title: t("Learning plan") }}
          />
          <Stack.Screen
            name={ROUTES.PRACTICE_HUB}
            component={PracticeHubScreen}
            options={{ headerShown: false, title: t("Practice Hub") }}
          />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_SCOPE_SELECTION}
            component={AlgorithmsScopeSelectionScreen}
            options={{ headerShown: false, title: t("Choose practice scope") }}
          />
          <Stack.Screen
            name={ROUTES.TOPIC_ROADMAP}
            component={TopicRoadmapScreen}
            options={{ headerShown: false, title: t("Choose topic") }}
          />
          <Stack.Screen
            name={ROUTES.EXAM}
            getComponent={() => withSessionScreenErrorBoundary(getExamScreen())}
            options={{ title: t("Exam") }}
          />
          <Stack.Screen
            name={ROUTES.EXAM_REVIEW}
            getComponent={getExamReviewScreen}
            options={{ headerShown: false, title: t("Exam Review") }}
          />
          <Stack.Screen
            name={ROUTES.RESULT}
            getComponent={getResultScreen}
            options={{ title: t("Result") }}
          />
          <Stack.Screen
            name={ROUTES.PRACTICE_SETUP}
            component={PracticeSetupScreen}
            options={{ headerShown: false, title: t("Practice setup") }}
          />
          <Stack.Screen
            name={ROUTES.PRACTICE_SESSION}
            component={PracticeSessionRouteScreen}
            options={{ headerShown: false, title: t("Practice Session") }}
          />
          <Stack.Screen name={ROUTES.APPROACH_CHALLENGE} component={ApproachChallengeRouteScreen} options={{ headerShown: false, title: t("Approach Challenge") }} />
          <Stack.Screen name={ROUTES.APPROACH_CHALLENGE_ANSWER_LIST} component={ApproachChallengeAnswerListScreen} options={{ headerShown: false, title: t("Answer review") }} />
          <Stack.Screen name={ROUTES.APPROACH_CHALLENGE_REVIEW} component={ApproachChallengeReviewScreen} options={{ headerShown: false, title: t("Answer review") }} />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_PRACTICE_ANSWER_LIST}
            component={AlgorithmsPracticeAnswerListScreen}
            options={{ headerShown: false, title: t("Answer review") }}
          />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_PRACTICE_REVIEW}
            component={AlgorithmsPracticeReviewScreen}
            options={{ headerShown: false, title: t("Answer review") }}
          />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_PRACTICE_SUMMARY}
            component={AlgorithmsPracticeSummaryScreen}
            options={{ headerShown: false, title: t("Session result") }}
          />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_INTERVIEW_SIMULATION}
            component={AlgorithmsInterviewSimulationRouteScreen}
            options={{ headerShown: false, title: t("Coding Mock Interview") }}
          />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_INTERVIEW_SIMULATION_SUMMARY}
            component={AlgorithmsInterviewSimulationSummaryScreen}
            options={{ title: t("Simulation result") }}
          />
          <Stack.Screen
            name={ROUTES.ALGORITHMS_INTERVIEW_SIMULATION_REVIEW}
            component={AlgorithmsInterviewSimulationReviewScreen}
            options={{ headerShown: false, title: t("Simulation review") }}
          />
          <Stack.Screen name={ROUTES.DESIGN_INTERVIEW_SIMULATION} getComponent={() => withSessionScreenErrorBoundary(getDesignInterviewSimulationScreen())} options={{ headerShown: false, title: t("Design Interview Simulation") }} />
          <Stack.Screen name={ROUTES.DESIGN_INTERVIEW_SIMULATION_RESULT} getComponent={getDesignInterviewSimulationResultScreen} options={{ headerShown: false, title: t("Simulation result") }} />
          <Stack.Screen name={ROUTES.DESIGN_INTERVIEW_SIMULATION_REVIEW} getComponent={getDesignInterviewSimulationReviewScreen} options={{ headerShown: false, title: t("Simulation review") }} />
          <Stack.Screen
            name={ROUTES.MISTAKES_REVIEW}
            component={MistakesReviewScreen}
            options={{ title: t("Review Mistakes") }}
          />
        </Stack.Group>
      ) : null}
      <Stack.Screen
        name={ROUTES.ACCOUNT_ENTRY}
        component={AccountEntryScreen}
        initialParams={{ initialMode: accountEntryMode === "login" ? "signIn" : "entry" }}
        options={{ headerBackButtonMenuEnabled: false, headerShown: false, title: t("Account") }}
      />
      <Stack.Screen
        name={ROUTES.TERMS_OF_SERVICE}
        component={TermsOfServiceScreen}
        options={{ headerShown: false, title: t("Terms of Service") }}
      />
      <Stack.Screen
        name={ROUTES.PRIVACY_POLICY}
        component={PrivacyPolicyScreen}
        options={{ headerShown: false, title: t("Privacy Policy") }}
      />
    </Stack.Navigator>
  );
}


