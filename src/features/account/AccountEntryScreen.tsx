import { readAccountStartupFailureTestID } from "../../application/operationalDiagnostics";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useIsFocused, useNavigationState, usePreventRemove } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import accountCopy from "../../locales/en/account.json";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  AppState,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  useWindowDimensions,
} from "react-native";
import { showSheetDialog } from "../../components/SheetDialog";
import type { Edge } from "react-native-safe-area-context";
import * as Google from "expo-auth-session/providers/google";
import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";
import GoogleIcon from "../../assets/icons/google.svg";
import { getTrackDisplay, type GoalRecord, type TrackId } from "../../domain";

import {
  Button,
  HoldToConfirmButton,
  Icon,
  IconTile,
  InfoBlock,
  Screen,
  ScreenHeader,
} from "../../components";
import { PatternlyMark } from "../../components/PatternlyMark";
import { handOverFirstScreenToAccount } from "../../application/bootstrap/firstScreenHandover";
import { reportFirstScreenReady } from "../../infrastructure/runtime/firstScreenNative";
import { ROUTES } from "../../constants/routes";
import type { RootStackParamList } from "../../navigation";
import { parseProviderAuthFixtureUrl, type ProviderAuthFixtureCommand } from "../../infrastructure/firebase/providerAuthFixtureCommand";
import { createProviderAuthFixtureRuntime } from "../../infrastructure/firebase/providerAuthFixtureRuntime";
import type { ProviderAuthFixtureRuntime } from "../../infrastructure/firebase/providerAuthFixtureRuntime";
import type { AppleCredentialDependencies } from "../../infrastructure/firebase/firebaseAuthClient";
import {
  usePatternlyAccount,
  type AccountCommandResult,
} from "../../application/account/AccountSessionProvider";
import type { AccountDataSession, AccountSyncConflictPreview } from "../../application/account/accountDataService";
import {
  getFirebaseGoogleClientId,
  readFirebaseClientConfiguration,
  type FirebaseClientConfiguration,
} from "../../infrastructure/firebase/publicConfig";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import {
  spacing,
  typography,
  type AppColors,
} from "../../theme";
import { useAccountCommand } from "./useAccountCommand";
import { shouldOfferContinueWithoutAccount } from "./accountEntryGuestLink";
import { WEEKDAY_SHORT_LABEL_KEYS } from "../home/WeekdayPicker";
import { formatReviewDate } from "../home/learningPlanProposalReview";
import { PasswordVisibilityButton } from "./PasswordVisibilityButton";
import { accountSyncAutomaticRetryAllowed, getAccountSyncConflictPresentation } from "./accountSyncConflictPresentation";
import { useSettingsRecoveryReturn } from "./useSettingsRecoveryReturn";
import { loadActiveTrainingSession, loadTrainingAttempts, readLearningPlanStorageScope } from "../../application/learningReadModels";
import { abandonBlockingGuestSession } from "../../application/account/abandonBlockingGuestSession";
import { blockedSessionLabel, endBlockingGuestSession, getAdoptionBlockActions, presentEndBlockingSessionDialog, summarizeBlockedSession, type BlockedSessionLookup } from "./activeSessionAdoptionBlock";
import { markFirstUsableFrame, startupTraceEnabled } from "../../infrastructure/diagnostics/startupTrace";
import { writeFirstScreenWelcome } from "../../application/bootstrap/firstScreenRecord";

type AccountEntryProps = NativeStackScreenProps<
  RootStackParamList,
  typeof ROUTES.ACCOUNT_ENTRY
>;
type AccountMode = NonNullable<
  NonNullable<RootStackParamList[typeof ROUTES.ACCOUNT_ENTRY]>["initialMode"]
>;
type Feedback = AccountCommandResult;
type TermsPresentationState = "pristine" | "checked" | "uncheckedAfterInteraction";


type AccountCopy = Record<Exclude<keyof typeof accountCopy,
  | "privacyNoticePrefix"
  | "learningPlanRecoveryCreate"
  | "learningPlanRecoveryDismiss"
  | "learningPlanRecoveryDescription"
  | "learningPlanRecoveryTitle"
> | "invalidEmail", string>;
type AccountContext = ReturnType<typeof usePatternlyAccount>;
type AccountContextRef = Readonly<{ current: AccountContext }>;

// S1a-out (Plan §1): the signed-out entry is the first usable frame; recorded only where the startup trace is on.
const SLA_TRACE = startupTraceEnabled();

function AuthText({ maxFontSizeMultiplier = 2, ...props }: TextProps) {
  const { fontScale } = useWindowDimensions();
  return <Text key={fontScale} maxFontSizeMultiplier={maxFontSizeMultiplier} {...props} />;
}

export function AccountEntryScreen({ navigation, route }: AccountEntryProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.3;
  const { locale } = useAppPreferences();
  const legalLocale = locale === "pl" ? "pl" : "en";
  const navigationIndex = useNavigationState((state) => state.index);
  const previousRouteName = useNavigationState((state) => state.routes[state.index - 1]?.name);
  const isFocused = useIsFocused();
  const { t } = useTranslation("account");
  const text = {
  account: t("account"),
  accountDescription: t("accountDescription"),
  accountNotFound: t("accountNotFound"),
  accountSignedInAs: t("accountSignedInAs"),
  welcomeTitle: t("welcomeTitle"),
  welcomeDescription: t("welcomeDescription"),
  continueWithoutAccount: t("continueWithoutAccount"),
  emailFormatError: t("emailFormatError"),
  signInCredentialsError: t("signInCredentialsError"),
  signInProblem: t("signInProblem"),
  enterEmail: t("enterEmail"),
  enterPassword: t("enterPassword"),
  or: t("or"),
  unavailable: t("unavailable"),
  unavailableDescription: t("unavailableDescription"),
  authRestoreTimeout: t("authRestoreTimeout"),
  authRestoreTimeoutDescription: t("authRestoreTimeoutDescription"),
  register: t("register"),
  signIn: t("signIn"),
  email: t("email"),
  password: t("password"),
  confirmPassword: t("confirmPassword"),
  create: t("create"),
  continueWithGoogle: t("continueWithGoogle"),
  continueWithApple: t("continueWithApple"),
  forgotPassword: t("forgotPassword"),
  alreadyHaveAccount: t("alreadyHaveAccount"),
  needAccount: t("needAccount"),
  sendRecovery: t("sendRecovery"),
  recoveryDescription: t("recoveryDescription"),
  recoveryAccepted: t("recoveryAccepted"),
  recoveryAcceptedDescription: t("recoveryAcceptedDescription"),
  resetPasswordComplete: t("resetPasswordComplete"),
  resetPasswordCompleteDescription: t("resetPasswordCompleteDescription"),
  verification: t("verification"),
  verificationDescription: t("verificationDescription"),
  verificationEmailSent: t("verificationEmailSent"),
  resend: t("resend"),
  check: t("check"),
  signOut: t("signOut"),
  signOutPending: t("signOutPending"),
  signOutPendingDescription: t("signOutPendingDescription"),
  sessionRevocationExpired: t("sessionRevocationExpired"),
  sessionRevocationExpiredDescription: t("sessionRevocationExpiredDescription"),
  restartSessionRevocation: t("restartSessionRevocation"),
  deleteAccount: t("deleteAccount"),
  deleting: t("deleting"),
  deletionPending: t("deletionPending"),
  deletionPendingDescription: t("deletionPendingDescription"),
  localCleanupPending: t("localCleanupPending"),
  localCleanupPendingDescription: t("localCleanupPendingDescription"),
  remoteDeletionPending: t("remoteDeletionPending"),
  localCleanupFailure: t("localCleanupFailure"),
  sessionRevocationPending: t("sessionRevocationPending"),
  reauthenticationRequired: t("reauthenticationRequired"),
  accountReadyTitle: t("accountReadyTitle"),
  accountReadyDescription: t("accountReadyDescription"),
  accountEntryTitle: t("accountEntryTitle"),
  accountEntryDescription: t("accountEntryDescription"),
  keepMyProgress: t("keepMyProgress"),
  startFreshHold: t("startFreshHold"),
  startFreshHint: t("startFreshHint"),
  transferGuestDataDescription: t("transferGuestDataDescription"),
  discardGuestDataDescription: t("discardGuestDataDescription"),
  discardGuestDataExistingDescription: t("discardGuestDataExistingDescription"),
  conflictChoiceTitle: t("conflictChoiceTitle"),
  conflictChoiceDescription: t("conflictChoiceDescription"),
  goalPlanConflictTitle: t("goalPlanConflictTitle"),
  goalPlanConflictDescription: t("goalPlanConflictDescription"),
  keepGuestData: t("keepGuestData"),
  keepAccountData: t("keepAccountData"),
  accountEntryContinue: t("accountEntryContinue"),
  accountRecoveryTitle: t("accountRecoveryTitle"),
  accountBindingMismatch: t("accountBindingMismatch"),
  accountBindingMismatchDescription: t("accountBindingMismatchDescription"),
  accountBindingMismatchGuestDescription: t("accountBindingMismatchGuestDescription"),
  profileTransitionTitle: t("profileTransitionTitle"),
  profileTransitionDescription: t("profileTransitionDescription"),
  profileTransitionRetry: t("profileTransitionRetry"),
  accountRecoveryDescription: t("accountRecoveryDescription"),
  syncConflictReview: t("syncConflictReview"),
  syncConflictReviewDescription: t("syncConflictReviewDescription"),
  syncConflictDescription: t("syncConflictDescription"),
  syncConflictRebase: t("syncConflictRebase"),
  syncConflictKeepLocal: t("syncConflictKeepLocal"),
  syncConflictKeepAccount: t("syncConflictKeepAccount"),
  syncConflictUnsupported: t("syncConflictUnsupported"),
  syncConflictStale: t("syncConflictStale"),
  retrySync: t("retrySync"),
  syncing: t("syncing"),
  syncComplete: t("syncComplete"),
  syncCompleteDescription: t("syncCompleteDescription"),
  pending: t("pending"),
  pendingDescription: t("pendingDescription"),
  conflict: t("conflict"),
  conflictDescription: t("conflictDescription"),
  dataFailure: t("dataFailure"),
  dataFailureDescription: t("dataFailureDescription"),
  resumeRequired: t("resumeRequired"),
  resumeRequiredDescription: t("resumeRequiredDescription"),
  adoptionSessionTitle: t("adoptionSessionTitle"),
  adoptionSessionBody: t("adoptionSessionBody"),
  adoptionResumeSession: t("adoptionResumeSession"),
  adoptionEndSession: t("adoptionEndSession"),
  adoptionEndFailed: t("adoptionEndFailed"),
  adoptionEndDialogTitle: t("adoptionEndDialogTitle"),
  adoptionEndDialogMessage: t("adoptionEndDialogMessage"),
  adoptionKeepSession: t("adoptionKeepSession"),
  adoptionSessionSummary: t("adoptionSessionSummary"),
  journalBlocked: t("journalBlocked"),
  pendingSyncRequiresNetwork: t("pendingSyncRequiresNetwork"),
  journalRecoveryFailure: t("journalRecoveryFailure"),
  localDeletionFailure: t("localDeletionFailure"),
  remoteFailure: t("remoteFailure"),
  account_revision_conflict: t("account_revision_conflict"),
  version_conflict: t("version_conflict"),
  adoption_conflict: t("adoption_conflict"),
  journal_recovery_required: t("journal_recovery_required"),
  account_data_unavailable: t("account_data_unavailable"),
  backendUnavailable: t("backendUnavailable"),
  backendUnavailableDescription: t("backendUnavailableDescription"),
  backendUnavailableTitle: t("backendUnavailableTitle"),
  backendUnavailableRetry: t("backendUnavailableRetry"),
  revokedSession: t("revokedSession"),
  revokedSessionDescription: t("revokedSessionDescription"),
  resetPassword: t("resetPassword"),
  resetPasswordDescription: t("resetPasswordDescription"),
  reset: t("reset"),
  backToSignIn: t("backToSignIn"),
  acceptTermsPrefix: t("acceptTermsPrefix"),
  privacyAcknowledgementPrefix: t("privacyAcknowledgementPrefix"),
  termsOfService: t("termsOfService"),
  privacyPolicy: t("privacyPolicy"),
  providerRegistrationTitle: t("providerRegistrationTitle"),
  providerRegistrationDescription: t("providerRegistrationDescription"),
  acceptTermsStatement: t("acceptTermsStatement"),
  acknowledgePrivacyStatement: t("acknowledgePrivacyStatement"),
  providerDocumentsUnavailable: t("providerDocumentsUnavailable"),
  providerDocumentsUnavailableDescription: t("providerDocumentsUnavailableDescription"),
  providerCancel: t("providerCancel"),
  providerCreateAccount: t("providerCreateAccount"),
  and: t("and"),
  showPassword: t("showPassword"),
  hidePassword: t("hidePassword"),
  passwordMismatch: t("passwordMismatch"),
  termsRequired: t("termsRequired"),
  weakPassword: t("weakPassword"),
  invalid: t("invalid"),
  emailUnavailable: t("emailUnavailable"),
  invalidEmail: t("emailFormatError"),
  duplicate: t("duplicate"),
  rateLimited: t("rateLimited"),
  offline: t("offline"),
  expiredAction: t("expiredAction"),
  providerUnavailable: t("providerUnavailable"),
  guestChoiceRequired: t("guestChoiceRequired"),
  invalidCredential: t("invalidCredential"),
  unverifiedIdentity: t("unverifiedIdentity"),
  };
  const account = usePatternlyAccount();
  let accountStorageScope: object | null = null;
  try { accountStorageScope = readLearningPlanStorageScope(); } catch { accountStorageScope = null; }
  const healthyAccount = account.state.kind === "authenticated" && isHealthyAccountData(account.state.accountData);
  const returnAccount = account.state.kind === "authenticated" && accountStorageScope !== null
    ? { healthy: healthyAccount, scope: accountStorageScope, uid: account.state.user.uid }
    : null;
  const returnToSettings = route.params?.returnToSettings === true;
  const returnToSettingsHome = useCallback(() => navigation.goBack(), [navigation]);
  const markSettingsRecoveryRetry = useSettingsRecoveryReturn({ account: returnAccount, enabled: returnToSettings, focused: isFocused, goBack: returnToSettingsHome, previousRouteName });
  const accountRef = useRef(account);
  accountRef.current = account;
  const initialMode = route.params?.initialMode;
  const [mode, setMode] = useState<AccountMode>(
    initialMode === "entry" || initialMode === "register" || initialMode === "signIn" || initialMode === "recovery" || initialMode === "resetPassword" ? initialMode : "entry",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [providerPending, setProviderPending] = useState(false);
  const [providerAuthFixture, setProviderAuthFixture] = useState<ProviderAuthFixtureCommand | null>(null);
  const [providerAuthFixtureError, setProviderAuthFixtureError] = useState(false);
  const providerAuthFixtureRuntime = useMemo(() => createProviderAuthFixtureRuntime(), []);
  const [termsPresentationState, setTermsPresentationState] = useState<TermsPresentationState>("pristine");
  const [resetCode, setResetCode] = useState("");
  const [passwordResetCompleted, setPasswordResetCompleted] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [verificationResentFor, setVerificationResentFor] = useState<string | null>(null);
  const { busyAction: verificationBusyAction, runCommand: runVerificationCommand } = useAccountCommand();
  const verificationUid = account.state.kind === "verificationPending" ? account.state.user.uid : null;
  useEffect(() => { setVerificationResentFor(null); }, [verificationUid]);
  const backAction = mode === "register"
    ? { destinationLabel: text.signIn, onPress: () => { setFeedback(null); setMode("signIn"); } }
    : navigationIndex > 0
    ? {
        onPress: () => {
          if (navigation.canGoBack()) navigation.goBack();
        },
      }
    : undefined;
  const continueWithoutAccount = () => {
    if (account.state.kind === "guest" && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    setFeedback(null);
    void account.continueAsGuest().then((result) => {
      setFeedback(result.kind === "failure" ? result : null);
    });
  };
  const beginRegistration = () => {
    setPasswordResetCompleted(false);
    setFeedback(null);
    setAcceptedTerms(false);
    setTermsPresentationState("pristine");
    setMode("register");
  };
  usePreventRemove(mode === "register", () => {
    setFeedback(null);
    setMode("signIn");
  });
  const handleTermsChange = (accepted: boolean) => {
    setAcceptedTerms(accepted);
    setTermsPresentationState(accepted ? "checked" : "uncheckedAfterInteraction");
  };
  const { t: tSettings } = useTranslation("settings");
  const firebaseConfig = useMemo(() => readFirebaseClientConfiguration(), []);
  const isLocalAndroidApp = Platform.OS === "android"
    && Constants.expoConfig?.android?.package === "com.lkurczab.patternly.local"
    && Constants.expoConfig?.extra?.patternlyRuntime === "smoke";

  useEffect(() => {
    const consumeUrl = (url: string | null) => {
      if (!url) return;
      const fixture = parseProviderAuthFixtureUrl(url);
      if (fixture.kind === "armed") {
        setProviderAuthFixture(fixture.command);
        setProviderAuthFixtureError(false);
        setFeedback(null);
        setMode("signIn");
        return;
      }
      if (fixture.kind === "invalid") {
        setProviderAuthFixture(null);
        setProviderAuthFixtureError(true);
        setMode("signIn");
        setFeedback({ kind: "failure", failure: "providerUnavailable" });
        return;
      }
      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get("oobCode");
        const action = parsed.searchParams.get("mode");
        if (!code) return;
        if (action === "verifyEmail" || action === "verifyAndChangeEmail")
          void accountRef.current
            .applyVerificationCode(code)
            .then(setResult(setFeedback));
        if (action === "resetPassword") {
          setResetCode(code);
          setMode("resetPassword");
        }
        if (action !== "verifyEmail" && action !== "verifyAndChangeEmail" && action !== "resetPassword")
          setFeedback({ kind: "failure", failure: "invalid" });
      } catch {
        setFeedback({ kind: "failure", failure: "invalid" });
      }
    };
    void Linking.getInitialURL().then(consumeUrl);
    const subscription = Linking.addEventListener("url", (event) =>
      consumeUrl(event.url),
    );
    return () => subscription.remove();
  }, []);

  // The welcome and sign-in branches below render the usable signed-out entry.
  const slaUsableEntry = SLA_TRACE && ((account.state.kind === "signedOut" && (mode === "entry" || mode === "signIn"))
    || (account.state.kind === "guestAccessBlocked" && mode === "signIn"));
  useLayoutEffect(() => { if (slaUsableEntry) markFirstUsableFrame(); }, [slaUsableEntry]);
  // T2.5: any account surface is React Native's first usable frame for the native first screen.
  // The welcome branch reports first (child effect) and runs a tapped welcome action.
  useEffect(() => {
    const frame = globalThis.requestAnimationFrame?.(() => reportFirstScreenReady("account"));
    return () => { if (frame !== undefined) globalThis.cancelAnimationFrame?.(frame); };
  }, []);

  const screenEdges: Edge[] = ["top", "bottom"];
  if (account.state.kind === "providerRegistrationRequired") return (
    <ProviderRegistrationScreen
      account={account}
      documents={account.state.documents}
      locale={locale}
      navigation={navigation}
      text={text}
    />
  );
  if (account.state.kind === "unavailable") {
    const authRestoreTimedOut = account.state.reason === "auth_restore_timeout";
    return (
      <AuthStatusScreen
        action={authRestoreTimedOut
          ? { label: text.check, onPress: account.retrySessionRestore, testID: "account-retry-session-restore" }
          : { label: text.continueWithoutAccount, onPress: continueWithoutAccount, testID: "account-unavailable-guest" }}
        backAction={backAction}
        body={authRestoreTimedOut ? text.authRestoreTimeoutDescription : text.unavailableDescription}
        testID="account-unavailable"
        title={authRestoreTimedOut ? text.authRestoreTimeout : text.unavailable}
      >
        {authRestoreTimedOut ? (
          <Button onPress={continueWithoutAccount} testID="account-unavailable-guest" variant="ghost">
            {text.continueWithoutAccount}
          </Button>
        ) : null}
      </AuthStatusScreen>
    );
  }
  if (account.state.kind === "guestAccessBlocked" && mode === "entry")
    return (
      <AuthStatusScreen
        action={{ label: text.signIn, onPress: () => setMode("signIn"), testID: "account-binding-sign-in" }}
        backAction={backAction}
        body={text.accountBindingMismatchGuestDescription}
        footerAction={{ label: text.continueWithoutAccount, onPress: continueWithoutAccount, testID: "account-binding-guest" }}
        testID="account-guest-access-blocked"
        title={text.accountBindingMismatch}
      >
        {renderFeedback(feedback ?? account.guestTransitionFailure, text)}
      </AuthStatusScreen>
    );
  if (account.state.kind === "verificationPending")
    return (
      <AuthStatusScreen
        backAction={backAction}
        contentPlacement="top"
        textAlignment="center"
        footerAction={{
          label: text.signOut,
          onPress: () => runVerificationCommand("signOut", () => account.signOut(), setResult(setFeedback)),
          testID: "account-sign-out",
          disabled: verificationBusyAction !== null,
          loading: verificationBusyAction === "signOut",
        }}
        body={text.verificationDescription}
        detail={account.state.user.email ?? email}
        testID="account-verification-pending"
        title={text.verification}
      >
        {renderFeedback(feedback?.kind === "failure" ? feedback : null, text)}
        {verificationResentFor === verificationUid ? (
          <AuthText accessibilityLiveRegion="polite" style={[styles.authDescription, styles.centeredStatusText]} testID="account-verification-email-sent">
            {text.verificationEmailSent}
          </AuthText>
        ) : null}
        <Button
          disabled={verificationBusyAction !== null}
          loading={verificationBusyAction === "retry"}
          onPress={() => runVerificationCommand("retry", () => account.refreshVerification(), setResult(setFeedback))}
          testID="account-check-verification"
          variant="primary"
        >
          {text.check}
        </Button>
        <Button
          disabled={verificationBusyAction !== null}
          loading={verificationBusyAction === "continue"}
          onPress={() => runVerificationCommand("continue", () => account.resendVerification(), (result) => {
            setFeedback(result.kind === "failure" ? result : null);
            setVerificationResentFor(result.kind === "success" && result.next === "verificationPending" ? verificationUid : null);
          })}
          testID="account-resend-verification"
          variant="secondary"
        >
          {text.resend}
        </Button>
      </AuthStatusScreen>
    );
  if (account.state.kind === "deletionPending")
    return <DeletionContinuationScreen account={account} backAction={backAction} text={text} retryLabel={tSettings("retryDeletion")} />;
  if (account.state.kind === "authenticated")
    return isHealthyAccountData(account.state.accountData) ? (
      <Screen backAction={backAction} edges={screenEdges}>
        <ScreenHeader title={text.accountReadyTitle} />
        <Button onPress={() => navigation.navigate(ROUTES.HOME, { initialTab: "settings" })} testID="account-open-settings">{tSettings("appSettings")}</Button>
      </Screen>
    ) : account.state.accountData.status === "previewReady" ? (
      <AccountAdoptionScreen
        key={account.state.user.uid}
        account={account}
        accountData={account.state.accountData}
        backAction={backAction}
        text={text}
      />
    ) : (
      <AccountRecoveryScreen
        key={account.state.user.uid}
        account={account}
        accountData={account.state.accountData}
        backAction={backAction}
        onRetryRequested={markSettingsRecoveryRetry}
        text={text}
      />
    );
  if (account.state.kind === "signingOut")
    return (
      <Screen backAction={backAction} edges={screenEdges}>
        <ScreenHeader title={text.signOut} />
        <InfoBlock
          body={text.signOutPendingDescription}
          title={text.signOutPending}
          testID="account-sign-out-pending"
          tone="warning"
        />
      </Screen>
    );
  if (account.state.kind === "signOutPending")
    return (
      <AuthStatusScreen
        action={account.state.remoteRevokeExpired
          ? { label: text.restartSessionRevocation, onPress: () => void account.restartExpiredSessionRevocation(), testID: "account-revoke-restart" }
          : { label: text.signOut, onPress: () => void (account.state.kind === "signOutPending" && account.state.provisional ? account.cancelProviderRegistration() : account.signOut()), testID: "account-sign-out-retry" }}
        backAction={backAction}
        body={account.state.remoteRevokeExpired ? text.sessionRevocationExpiredDescription : text.signOutPendingDescription}
        testID="account-sign-out-pending"
        title={account.state.remoteRevokeExpired ? text.sessionRevocationExpired : text.signOutPending}
      />
    );
  if (account.state.kind === "deleting")
    return (
      <Screen backAction={backAction} edges={screenEdges}>
        <ScreenHeader title={text.deleteAccount} />
        <InfoBlock
          body={text.deletionPendingDescription}
          title={text.deleting}
          testID="account-deletion-pending"
          tone="warning"
        />
      </Screen>
    );
  if (account.state.kind === "backendUnavailable")
    return (
      <AuthStatusScreen
        backAction={backAction}
        body={text.backendUnavailableDescription}
        testID="account-backend-unavailable"
        title={text.backendUnavailableTitle}
      >
        <Button
          onPress={() =>
            void account.refreshVerification().then(setResult(setFeedback))
          }
          testID="account-retry-backend"
          variant="primary"
        >
          {text.backendUnavailableRetry}
        </Button>
        <Button
          onPress={() => void account.signOut()}
          testID="account-sign-out"
          variant="ghost"
        >
          {text.signOut}
        </Button>
      </AuthStatusScreen>
    );
  if (account.state.kind === "reauthenticationRequired")
    return (
      <AuthStatusScreen
        backAction={backAction}
        body={text.reauthenticationRequired}
        testID="account-reauthentication-required"
        title={text.reauthenticationRequired}
      >
        <Button onPress={() => void account.signOut()} testID="account-reauthentication-sign-out" variant="primary">
          {text.signOut}
        </Button>
      </AuthStatusScreen>
    );
  if (account.state.kind === "revokedSession")
    return (
      <AuthStatusScreen
        backAction={backAction}
        body={text.revokedSessionDescription}
        testID="account-revoked-session"
        title={text.revokedSession}
      >
        <Button
          onPress={() => void account.signOut()}
          testID="account-sign-out"
          variant="primary"
        >
          {text.signOut}
        </Button>
      </AuthStatusScreen>
    );

  if (mode === "entry") {
    return (
      <WelcomeScreen
        onContinueAsGuest={continueWithoutAccount}
        onRegister={beginRegistration}
        onSignIn={() => {
          setFeedback(null);
          setMode("signIn");
        }}
        text={text}
      />
    );
  }

  if (mode === "signIn") {
    const offerGuestLink = shouldOfferContinueWithoutAccount({ accountKind: account.state.kind, returnToSettings });
    const retainedDataNotice = account.state.kind === "guestAccessBlocked" ? (
      <AuthText style={styles.authDescription} testID="account-binding-sign-in-notice">
        {text.accountBindingMismatchGuestDescription}
      </AuthText>
    ) : null;
    // W9: sign-in always has a way out — back to the previous screen (e.g. Settings), else to the first-start welcome.
    const signInBackAction: BackAction = backAction ?? (initialMode === "signIn" ? undefined : {
      onPress: () => { setFeedback(null); setMode("entry"); },
    });
    return (
      <AuthLayout
        backAction={signInBackAction}
        footer={
          <Button
            labelStyle={styles.authPrimaryLabel}
            onPress={() => void account.signIn(email, password).then(setResult(setFeedback))}
            style={styles.authPrimaryButton}
            testID="account-sign-in-submit"
            variant="primary"
          >
            {text.signIn}
          </Button>
        }
        largeText={largeText}
        title={text.signIn}
      >
          {providerAuthFixture ? (
            <AuthText style={styles.authDescription} testID="provider-auth-fixture-active">
              LOCAL AUTH FIXTURE · {providerAuthFixture.provider} · {providerAuthFixture.scenario} · {providerAuthFixture.runId}
            </AuthText>
          ) : providerAuthFixtureError ? (
            <AuthText style={styles.authDescription} testID="provider-auth-fixture-error">
              Local provider fixture unavailable or invalid. Open a valid emulator fixture link while this sign-in screen is active.
            </AuthText>
          ) : null}
          {retainedDataNotice}
          {passwordResetCompleted ? <InfoBlock body={text.resetPasswordCompleteDescription} title={text.resetPasswordComplete} testID="account-reset-complete" tone="success" /> : null}
          <SignInForm
            email={email}
            feedback={feedback ?? account.guestTransitionFailure}
            inputStyle={styles.authInput}
            onEmailChange={(value) => {
              setPasswordResetCompleted(false);
              setFeedback(null);
              setEmail(value);
            }}
            onPasswordChange={(value) => {
              setFeedback(null);
              setPassword(value);
            }}
            password={password}
            placeholderTextColor={styles.authPlaceholder.color as string}
            text={text}
          />
          <AuthLink onPress={() => { setPasswordResetCompleted(false); setMode("recovery"); }} testID="account-forgot-password">{text.forgotPassword}</AuthLink>
          <Divider label={text.or} />
          {Platform.OS === "ios" ? (
            <ProviderButton
              icon="apple"
              onPress={() => {
                setProviderPending(true);
                let appleDependencies: AppleCredentialDependencies | undefined;
                try {
                  appleDependencies = providerAuthFixture?.provider === "apple"
                    ? providerAuthFixtureRuntime.createAppleCredentialDependencies(providerAuthFixture)
                    : undefined;
                } catch {
                  setProviderPending(false);
                  setFeedback({ kind: "failure", failure: "providerUnavailable" });
                  return;
                }
                void account.signInWithApple(locale, appleDependencies).then((result) => {
                  setProviderPending(false);
                  setFeedback(result.kind === "success" && result.next === "signedOut" ? null : result);
                }).catch(() => {
                  setProviderPending(false);
                  setFeedback({ kind: "failure", failure: "providerUnavailable" });
                });
              }}
              disabled={providerPending || Boolean(providerAuthFixture && providerAuthFixture.provider !== "apple")}
              text={text.continueWithApple}
            />
          ) : null}
          {isLocalAndroidApp ? (
            <InfoBlock body={text.providerUnavailable} title={text.continueWithGoogle} testID="account-google-provider-unavailable" tone="warning" />
          ) : firebaseConfig.kind === "configured" && getFirebaseGoogleClientId(firebaseConfig.value, Platform.OS) ? (
            <GoogleProviderButton
              accountRef={accountRef}
              configuration={firebaseConfig.value}
              locale={locale}
              onFeedback={setFeedback}
              onPendingChange={setProviderPending}
              disabled={providerPending || Boolean(providerAuthFixture && providerAuthFixture.provider !== "google")}
              fixtureCommand={providerAuthFixture?.provider === "google" ? providerAuthFixture : undefined}
              fixtureRuntime={providerAuthFixtureRuntime}
              text={text.continueWithGoogle}
            />
          ) : null}
          <View style={styles.authLinks}>
            <AuthLink onPress={beginRegistration} testID="account-entry-register">{text.register}</AuthLink>
            {offerGuestLink ? <AuthLink onPress={continueWithoutAccount} testID="account-sign-in-guest">{text.continueWithoutAccount}</AuthLink> : null}
          </View>
      </AuthLayout>
    );
  }

  const modeTitle = mode === "register"
    ? text.register
    : mode === "recovery"
      ? text.forgotPassword
      : mode === "resetPassword"
        ? text.resetPassword
        : text.account;
  const modeDescription = mode === "recovery"
    ? text.recoveryDescription
    : mode === "resetPassword"
      ? text.resetPasswordDescription
      : null;

  const authBackAction = mode === "register" ? undefined : {
    destinationLabel: text.signIn,
    onPress: () => { setFeedback(null); setMode("signIn"); },
    testID: "account-back-to-sign-in",
  };
  const authFooter = mode === "register" ? (
    <Button
      dimmedWhenDisabled
      disabled={acceptedTerms === false}
      labelStyle={styles.authPrimaryLabel}
      onPress={() => {
        if (password !== confirmation) {
          setFeedback({ kind: "failure", failure: "passwordMismatch" });
          return;
        }
        void account.register(email, password, acceptedTerms, legalLocale).then(setResult(setFeedback));
      }}
      style={styles.authPrimaryButton}
      testID="account-register-submit"
      variant="primary"
    >
      {text.create}
    </Button>
  ) : mode === "recovery" ? (
    <Button labelStyle={styles.authPrimaryLabel} onPress={() => void account.requestPasswordRecovery(email).then(setResult(setFeedback))} style={styles.authPrimaryButton} testID="account-recovery-submit" variant="primary">{text.sendRecovery}</Button>
  ) : (
    <Button
      labelStyle={styles.authPrimaryLabel}
      onPress={() => {
        if (password !== confirmation) {
          setFeedback({ kind: "failure", failure: "passwordMismatch" });
          return;
        }
        void account
          .confirmPasswordReset(resetCode, password)
          .then((result) => {
            if (result.kind === "success") {
              setFeedback(null);
              setPasswordResetCompleted(true);
              setMode("signIn");
              return;
            }
            setFeedback(result);
          });
      }}
      style={styles.authPrimaryButton}
      testID="account-reset-submit"
      variant="primary"
    >
      {text.reset}
    </Button>
  );

  return (
    <AuthLayout
      backAction={authBackAction}
      description={modeDescription}
      footer={authFooter}
      largeText={largeText}
      title={modeTitle}
    >
      {mode === "register" && isRegisterFieldFailure(feedback) ? null : isAuthFieldFailure(mode, feedback) ? null : renderFeedback(feedback, text)}
      {mode === "register" ? (
        <CredentialsForm
          acceptedTerms={acceptedTerms}
          confirmation={confirmation}
          email={email}
          feedback={feedback}
          inputStyle={styles.authInput}
          onAcceptedTermsChange={handleTermsChange}
          onOpenPrivacy={() => navigation.navigate(ROUTES.PRIVACY_POLICY, { returnDestinationLabel: modeTitle })}
          onOpenTerms={() => navigation.navigate(ROUTES.TERMS_OF_SERVICE, { returnDestinationLabel: modeTitle })}
          onConfirmationChange={(value) => { setFeedback(null); setConfirmation(value); }}
          onEmailChange={(value) => { setPasswordResetCompleted(false); setFeedback(null); setEmail(value); }}
          onPasswordChange={(value) => { setFeedback(null); setPassword(value); }}
          onSignIn={() => { setFeedback(null); setMode("signIn"); }}
          password={password}
          placeholderTextColor={styles.authPlaceholder.color as string}
          termsPresentationState={termsPresentationState}
          text={text}
        />
      ) : null}
      {mode === "recovery" ? (
        <View style={styles.authForm}>
          {feedback?.kind === "success" && feedback.next === "passwordResetEmailSent" ? <InfoBlock body={text.recoveryAcceptedDescription} title={text.recoveryAccepted} testID="account-recovery-accepted" tone="success" /> : null}
          <FormField error={feedback?.kind === "failure" && feedback.failure === "invalidEmail" ? text.invalidEmail : undefined} errorTestID="account-recovery-email-error" label={text.email}>
            <TextInput accessibilityLabel={text.email} autoCapitalize="none" autoComplete="email" keyboardType="email-address" maxFontSizeMultiplier={2} onChangeText={(value) => { setPasswordResetCompleted(false); setFeedback(null); setEmail(value); }} placeholder={text.enterEmail} placeholderTextColor={styles.authPlaceholder.color} style={[styles.authInput, styles.centeredInput, feedback?.kind === "failure" && feedback.failure === "invalidEmail" ? styles.authInputError : null]} testID="account-recovery-email" value={email} />
          </FormField>
        </View>
      ) : null}
      {mode === "resetPassword" ? (
        <ResetPasswordForm
          confirmation={confirmation}
          feedback={feedback}
          inputStyle={styles.authInput}
          onConfirmationChange={(value) => { setFeedback(null); setConfirmation(value); }}
          onPasswordChange={(value) => { setFeedback(null); setPassword(value); }}
          password={password}
          placeholderTextColor={styles.authPlaceholder.color as string}
          text={text}
        />
      ) : null}
    </AuthLayout>
  );
}

type BackAction = Readonly<{ destinationLabel?: string; onPress: () => void }> | undefined;
function AuthLayout({ backAction, children, description, footer, largeText, title }: Readonly<{ backAction: BackAction; children: ReactNode; description?: string | null; footer: ReactNode; largeText: boolean; title: string }>) {
  const styles = useThemedStyles(createStyles);
  // UI-43: sign-in, register, recovery and reset share one layout: title, fields, one primary action in the sticky footer.
  // W10: the block is centred vertically; with the keyboard open the screen scrolls to keep the field visible.
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.authKeyboardAvoiding}>
      <Screen
        ambient
        ambientVariant="auth"
        backAction={backAction}
        edges={["top", "bottom"]}
        footer={footer}
        footerVariant="sticky"
        style={[styles.authScreen, largeText ? styles.authScreenLargeText : null]}
      >
        <View style={[styles.authPanel, largeText ? styles.authPanelLargeText : null]}>
          <AuthText style={styles.authTitle}>{title}</AuthText>
          {description ? <AuthText style={styles.authDescription}>{description}</AuthText> : null}
          {children}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

/** UI-43: the one style of every secondary link on the account screens. */
function AuthLink({ children, onPress, role = "button", testID }: Readonly<{ children: string; onPress: () => void; role?: "button" | "link"; testID: string }>) {
  const styles = useThemedStyles(createStyles);
  return <Button accessibilityRole={role} labelStyle={styles.authLinkLabel} onPress={onPress} testID={testID} variant="ghost">{children}</Button>;
}

function DeletionContinuationScreen({ account, backAction, text, retryLabel }: Readonly<{ account: AccountContext; backAction: BackAction; text: AccountCopy; retryLabel: string }>) {
  const { busyAction, runCommand } = useAccountCommand();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  return <Screen backAction={backAction} edges={["top", "bottom"]}>
    <ScreenHeader title={text.deleting} />
    <InfoBlock body={text.deletionPendingDescription} title={text.deleteAccount} testID="account-deletion-recovery" tone="warning" />
    {feedback?.kind === "failure" ? renderFeedback(feedback, text, text.deleteAccount) : null}
    <Button disabled={busyAction !== null} loading={busyAction === "retry"} onPress={() => runCommand("retry", () => account.retryPendingDeletion(), setFeedback)} testID="account-deletion-retry">{retryLabel}</Button>
  </Screen>;
}

function AccountAdoptionScreen({
  account,
  accountData,
  backAction,
  text,
}: Readonly<{
  account: AccountContext;
  accountData: AccountDataSession;
  backAction: BackAction;
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t: tCommon } = useTranslation("common");
  const plan = accountData.preview?.plan;
  const { locale } = useAppPreferences();
  const describeGoal = (goal: GoalRecord | null | undefined) => goal
    ? [goal.targetDate ? formatReviewDate(goal.targetDate, locale) : null, goal.preferredDays.map((day) => tCommon(WEEKDAY_SHORT_LABEL_KEYS[day])).join(", ")].filter(Boolean).join(" · ")
    : "";
  const entryChoice = accountData.guestAdoptionChoice;
  const [conflictChoice, setConflictChoice] = useState<"guest" | "account" | null>(null);
  const [goalPlanChoices, setGoalPlanChoices] = useState<Readonly<Record<string, "guest" | "account">>>({});
  const [commandFeedback, setCommandFeedback] = useState<Feedback | null>(null);
  const { busyAction, runCommand } = useAccountCommand();
  const hasGuestDataOnMount = (plan?.localRecordCount ?? 0) > 0;
  // UI-44: keeping progress is the safe default; a stale persisted "discard" is reset once on entry.
  const choiceResetRef = useRef(false);
  useEffect(() => {
    if (choiceResetRef.current || !hasGuestDataOnMount || entryChoice === "transfer" || busyAction !== null) return;
    choiceResetRef.current = true;
    runCommand("choice", () => account.setGuestAdoptionChoice("transfer"), setCommandFeedback);
  });

  if (!plan) return null;
  const authenticated = account.state.kind === "authenticated" ? account.state : null;
  if (!authenticated) return null;
  const hasGuestData = plan.localRecordCount > 0;
  const effectiveChoice = hasGuestData ? entryChoice : "discard";
  const executeEntry = () => {
    if (effectiveChoice !== "transfer" && hasGuestData) return;
    if (plan.conflictRecordIds.length > 0 && !conflictChoice) return;
    if (accountData.preview!.preview.goalPlanConflictGroups.some((group) => !goalPlanChoices[group.groupId])) return;
    const resolutions = plan.conflictRecordIds.map((conflictId) => ({
      conflictId,
      resolution: conflictChoice === "guest" ? "keep_guest" : "keep_account",
    } as const));
    runCommand(
      "continue",
      () => !hasGuestData ? account.discardGuestData() : account.confirmAdoption(resolutions, accountData.preview!.preview.goalPlanConflictGroups.map((group) => ({ groupId: group.groupId, resolution: goalPlanChoices[group.groupId] === "guest" ? "keep_guest" as const : "keep_account" as const }))),
      setCommandFeedback,
    );
  };
  // UI-44: "Start fresh" runs the former switch-off + Continue sequence, only after the hold completes.
  const startFresh = () => {
    setConflictChoice(null);
    setGoalPlanChoices({});
    setCommandFeedback(null);
    runCommand("continue", async () => {
      const saved = await account.setGuestAdoptionChoice("discard");
      return saved.kind === "success" ? account.discardGuestData() : saved;
    }, setCommandFeedback);
  };
  return (
    <Screen backAction={backAction}
      edges={["top", "bottom"]}
      style={styles.accountAdoptionScreen}
      footer={
        <Button
          disabled={busyAction !== null || (hasGuestData && entryChoice !== "transfer")}
          loading={busyAction === "continue"}
          onPress={executeEntry}
          testID="account-entry-continue"
          variant="primary"
        >
          {hasGuestData ? text.keepMyProgress : text.accountEntryContinue}
        </Button>
      }
      footerVariant="sticky"
    >
      <ScreenHeader title={hasGuestData ? text.accountEntryTitle : text.accountReadyTitle} />
      <View style={styles.accountIntro}>
        <AuthText style={styles.accountBody}>{hasGuestData ? text.accountEntryDescription : text.accountReadyDescription}</AuthText>
      </View>
      {hasGuestData ? <View style={styles.accountSection} testID="account-entry-choice">
        <AuthText style={styles.accountBody} testID="account-progress-choice-description">{text.transferGuestDataDescription}</AuthText>
        {entryChoice === "transfer" && plan.conflictRecordIds.length > 0 ? (
          <View style={styles.accountActionGroup} testID="account-conflict-choice">
            <AuthText style={styles.accountHeading}>{text.conflictChoiceTitle}</AuthText>
            <AuthText style={styles.accountBody}>{text.conflictChoiceDescription}</AuthText>
            <RadioOption
              disabled={busyAction !== null}
              label={text.keepGuestData}
              onPress={() => setConflictChoice("guest")}
              selected={conflictChoice === "guest"}
              testID="account-conflicts-keep-guest"
            />
            <RadioOption
              disabled={busyAction !== null}
              label={text.keepAccountData}
              onPress={() => setConflictChoice("account")}
              selected={conflictChoice === "account"}
              testID="account-conflicts-keep-account"
            />
          </View>
        ) : null}
        {entryChoice === "transfer" ? accountData.preview.preview.goalPlanConflictGroups.map((group) => (
          <View key={group.groupId} style={styles.accountActionGroup} testID={`account-goal-plan-conflict-${group.trackId}`}>
            <AuthText style={styles.accountHeading}>{text.goalPlanConflictTitle}</AuthText>
            <AuthText style={styles.accountBody}>{tCommon(getTrackDisplay(group.trackId).shortTitle)}</AuthText>
            <AuthText style={styles.accountBody}>{text.goalPlanConflictDescription}</AuthText>
            <RadioOption description={describeGoal(accountData.conflictGoals?.[group.trackId]?.guest)} disabled={busyAction !== null} label={text.keepGuestData} onPress={() => setGoalPlanChoices((current) => ({ ...current, [group.groupId]: "guest" }))} selected={goalPlanChoices[group.groupId] === "guest"} testID={`account-goal-plan-${group.trackId}-keep-guest`} />
            <RadioOption description={describeGoal(accountData.conflictGoals?.[group.trackId]?.account)} disabled={busyAction !== null} label={text.keepAccountData} onPress={() => setGoalPlanChoices((current) => ({ ...current, [group.groupId]: "account" }))} selected={goalPlanChoices[group.groupId] === "account"} testID={`account-goal-plan-${group.trackId}-keep-account`} />
          </View>
        )) : null}
        <View style={styles.accountActionGroup} testID="account-start-fresh">
          <AuthText style={styles.accountBody} testID="account-start-fresh-description">{plan.remoteRecordCount > 0 ? text.discardGuestDataExistingDescription : text.discardGuestDataDescription}</AuthText>
          <HoldToConfirmButton
            accessibilityLabel={text.startFreshHold}
            disabled={busyAction !== null}
            hint={text.startFreshHint}
            loading={busyAction === "continue"}
            onConfirm={startFresh}
            testID="account-start-fresh-hold"
            variant="secondary"
          >
            {text.startFreshHold}
          </HoldToConfirmButton>
        </View>
      </View> : null}
      {commandFeedback?.kind === "failure" ? renderFeedback(commandFeedback, text, text.account) : null}
    </Screen>
  );
}

function AccountRecoveryScreen({
  account,
  accountData,
  backAction,
  onRetryRequested,
  text,
}: Readonly<{
  account: AccountContext;
  accountData: AccountDataSession;
  backAction: BackAction;
  onRetryRequested: () => void;
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.3;
  const { busyAction, runCommand } = useAccountCommand();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [feedbackAction, setFeedbackAction] = useState<"retry" | "signOut" | null>(null);
  const [conflictPreview, setConflictPreview] = useState<AccountSyncConflictPreview | null>(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  const { t: tCommon } = useTranslation("common");
  const previousStatusRef = useRef(accountData.status);
  useEffect(() => {
    if (previousStatusRef.current === accountData.status) return;
    previousStatusRef.current = accountData.status;
    if (feedbackAction === "retry") {
      setFeedback(null);
      setFeedbackAction(null);
    }
  }, [accountData.status, feedbackAction]);
  const [sessionLookup, setSessionLookup] = useState<BlockedSessionLookup>({ kind: "loading" });
  const [endFailed, setEndFailed] = useState(false);
  const blockedByActiveSession = accountData.activeSessionBlocked || accountData.lastFailureCode === "active_session_adoption_blocked";
  const { t: tAccount } = useTranslation("account");
  const loadBlockingSession = useCallback(async () => {
    try {
      const session = await loadActiveTrainingSession();
      if (!session) { setSessionLookup({ kind: "none" }); return; }
      const summary = summarizeBlockedSession(session, (await loadTrainingAttempts()).value);
      setSessionLookup({ kind: "found", session, answered: summary.answered });
    } catch { setSessionLookup({ kind: "unavailable" }); }
  }, []);
  useEffect(() => {
    if (blockedByActiveSession) void loadBlockingSession();
  }, [blockedByActiveSession, loadBlockingSession]);
  const endSession = () => {
    if (sessionLookup.kind !== "found") return;
    const { session } = sessionLookup;
    setEndFailed(false);
    setFeedback(null);
    setFeedbackAction("retry");
    runCommand("retry", async () => {
      const outcome = await endBlockingGuestSession({ abandon: () => abandonBlockingGuestSession(session), retrySync: () => account.retryAccountSync() });
      if (outcome.kind === "failed") { setEndFailed(true); return { kind: "success", next: "guest" } as const; }
      return outcome.retry;
    }, (result) => {
      void loadBlockingSession();
      if (result.kind === "failure") setFeedback(result);
      else setFeedbackAction(null);
    });
  };
  const confirmEndSession = () => presentEndBlockingSessionDialog({
    alert: (title, message, buttons) => showSheetDialog(title, message, buttons),
    onEnd: endSession,
    t: tAccount,
  });
  const retry = () => {
    onRetryRequested();
    setFeedback(null);
    setFeedbackAction("retry");
    runCommand("retry", () => account.retryAccountSync(), (result) => {
      if (result.kind === "failure") setFeedback(result);
      else setFeedbackAction(null);
    });
  };
  const signOut = () => {
    setFeedback(null);
    setFeedbackAction("signOut");
    runCommand("signOut", () => account.signOut(), (result) => {
      if (result.kind === "failure") setFeedback(result);
      else setFeedbackAction(null);
    });
  };
  const inspectConflict = async () => {
    setFeedback(null);
    setConflictBusy(true);
    try {
      const result = await account.inspectAccountSyncConflict();
      if (result.kind === "success") setConflictPreview(result.preview);
      else setFeedback({ kind: "failure", failure: result.failure });
    } finally { setConflictBusy(false); }
  };
  const resolveConflict = async (resolution: "rebase" | "keep_local" | "keep_account", trackId?: TrackId) => {
    if (!conflictPreview || !accountData.syncConflict) return;
    setConflictBusy(true);
    setFeedback(null);
    const result = await account.resolveAccountSyncConflict({ conflictId: conflictPreview.conflictId, resolution, ...(trackId ? { trackId } : {}) });
    if (result.kind === "failure") {
      setConflictPreview(null);
      setFeedback(result);
    }
    else setConflictPreview(null);
    setConflictBusy(false);
  };
  const status = getAccountRecoveryPresentation(accountData, text);
  const isSessionBlock = status.testID === "account-adoption-active-session";
  const blockActions = isSessionBlock ? getAdoptionBlockActions(sessionLookup, accountSyncAutomaticRetryAllowed(accountData)) : { showRetry: true, showResume: false, showEndSession: false };
  const conflictAction = getAccountSyncConflictPresentation(accountData, conflictPreview);
  const actionFailure = feedback?.kind === "failure" && !(feedbackAction === "retry" && isRetryFailureCoveredByStatus(accountData, feedback.failure))
    ? { body: text[feedback.failure], testID: `account-feedback-${feedback.failure}`, title: text.accountRecoveryTitle }
    : null;
  const presentation = actionFailure ?? status;
  const showCloudRecovery = status.cloudRecovery && feedbackAction !== "signOut";
  // UI-03: the blocked-by-active-guest-session state has no cloud icon but is centred like the other recovery states.
  const centerRecoveryBlock = (showCloudRecovery || status.testID === "account-adoption-active-session") && !largeText;
  return (
    <Screen backAction={backAction}
      edges={["top", "bottom"]}
      footer={
        <Button
          disabled={busyAction !== null}
          loading={busyAction === "signOut"}
          onPress={signOut}
          testID="account-sign-out"
          variant="ghost"
        >
          {text.signOut}
        </Button>
      }
      footerVariant="sticky"
    >
      <ScreenHeader title={text.account} />
      <View style={[styles.accountRecoveryContainer, centerRecoveryBlock ? styles.accountRecoveryCentered : null]} testID={status.testID}>
        <View style={[styles.accountRecoveryStatus, centerRecoveryBlock ? styles.accountRecoveryCenteredContent : null]} testID={actionFailure?.testID}>
          {showCloudRecovery ? <IconTile name="cloud" tone="primary" /> : null}
          <AuthText accessibilityRole="header" style={[styles.accountHeading, isSessionBlock && !actionFailure ? styles.accountSessionTitle : null, centerRecoveryBlock ? styles.accountRecoveryCenteredText : null]}>{presentation.title}</AuthText>
          {isSessionBlock && !actionFailure && sessionLookup.kind === "found" ? (
            <AuthText style={[styles.accountHeading, centerRecoveryBlock ? styles.accountRecoveryCenteredText : null]} testID="account-adoption-session-summary">
              {tAccount("adoptionSessionSummary", { answered: sessionLookup.answered, session: blockedSessionLabel(sessionLookup.session, tCommon), total: sessionLookup.session.actualLength })}
            </AuthText>
          ) : null}
          <AuthText style={[styles.accountBody, centerRecoveryBlock ? styles.accountRecoveryCenteredText : null]}>{presentation.body}</AuthText>
          {isSessionBlock && endFailed ? <AuthText accessibilityRole="alert" style={[styles.accountBody, centerRecoveryBlock ? styles.accountRecoveryCenteredText : null]} testID="account-adoption-end-failed">{text.adoptionEndFailed}</AuthText> : null}
        </View>
        {isSessionBlock && blockActions.showResume ? (
          <Button disabled={busyAction !== null} loading={busyAction === "signOut"} onPress={signOut} style={styles.accountRecoveryAction} testID="account-adoption-resume-session" variant="primary">
            {text.adoptionResumeSession}
          </Button>
        ) : null}
        {isSessionBlock && blockActions.showEndSession ? (
          <Button disabled={busyAction !== null} labelStyle={styles.accountDangerLabel} loading={busyAction === "retry"} onPress={confirmEndSession} style={styles.accountRecoveryAction} testID="account-adoption-end-session" variant="secondary">
            {text.adoptionEndSession}
          </Button>
        ) : null}
        {status.retry && accountSyncAutomaticRetryAllowed(accountData) && blockActions.showRetry ? (
          <Button
            disabled={busyAction !== null}
            loading={busyAction === "retry"}
            onPress={retry}
            style={styles.accountRecoveryAction}
            testID="account-sync-retry"
            variant="primary"
          >
            {text.retrySync}
          </Button>
        ) : null}
        {conflictAction.kind !== "none" ? (
          <View style={styles.conflictResolution} testID="account-sync-conflict-resolution">
            <AuthText accessibilityRole="header" style={styles.accountHeading}>{text.syncConflictReview}</AuthText>
            <AuthText style={styles.accountBody}>{text.syncConflictReviewDescription}</AuthText>
            {conflictAction.kind === "inspect" ? (
              <Button disabled={conflictBusy || busyAction !== null} loading={conflictBusy} onPress={() => { void inspectConflict(); }} testID="account-sync-conflict-inspect" variant="primary">
                {text.syncConflictReview}
              </Button>
            ) : conflictAction.kind === "rebase" ? (
              <Button disabled={conflictBusy || busyAction !== null} loading={conflictBusy} onPress={() => { void resolveConflict("rebase"); }} testID="account-sync-conflict-rebase" variant="primary">
                {text.syncConflictRebase}
              </Button>
            ) : conflictAction.kind === "unsupported" ? (
              <AuthText accessibilityRole="alert" style={styles.accountBody}>{text.syncConflictUnsupported}</AuthText>
            ) : (
              <View style={styles.conflictResolutionTracks}>
                {conflictAction.trackIds.map((trackId) => (
                  <View key={trackId} style={styles.conflictResolutionTrack} testID={`account-sync-conflict-track-${trackId}`}>
                    <AuthText accessibilityRole="header" style={styles.accountHeading}>{tCommon(getTrackDisplay(trackId).shortTitle)}</AuthText>
                    <Button disabled={conflictBusy || busyAction !== null} loading={conflictBusy} onPress={() => { void resolveConflict("keep_local", trackId); }} testID={`account-sync-conflict-local-${trackId}`} variant="secondary">{text.syncConflictKeepLocal}</Button>
                    <Button disabled={conflictBusy || busyAction !== null} loading={conflictBusy} onPress={() => { void resolveConflict("keep_account", trackId); }} testID={`account-sync-conflict-account-${trackId}`} variant="secondary">{text.syncConflictKeepAccount}</Button>
                  </View>
                ))}
              </View>
            )}
            {feedback?.kind === "failure" ? <AuthText accessibilityRole="alert" style={styles.accountBody}>{text[feedback.failure] ?? text.syncConflictStale}</AuthText> : null}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

type AccountRecoveryPresentation = Readonly<{
  body: string;
  cloudRecovery: boolean;
  retry: boolean;
  testID: string;
  title: string;
}>;

function getAccountRecoveryPresentation(accountData: AccountDataSession, text: AccountCopy): AccountRecoveryPresentation {
  if (accountData.syncConflict) return { body: text.syncConflictDescription, cloudRecovery: false, retry: false, testID: "account-sync-conflict", title: text.conflict };
  if (accountData.status === "resumeRequired") return { body: text.resumeRequiredDescription, cloudRecovery: true, retry: true, testID: "account-sync-resume-required", title: text.resumeRequired };
  if (accountData.status === "offlinePending") return { body: text.pendingDescription, cloudRecovery: true, retry: true, testID: "account-sync-pending", title: text.pending };
  if (accountData.status === "signOutPending") return { body: text.signOutPendingDescription, cloudRecovery: false, retry: false, testID: "account-sign-out-pending", title: text.signOutPending };
  if (accountData.status === "remoteDeletionPending") return { body: text.deletionPendingDescription, cloudRecovery: false, retry: false, testID: "account-deletion-pending", title: text.deletionPending };
  if (accountData.status === "localCleanupPending") return { body: text.localCleanupPendingDescription, cloudRecovery: false, retry: false, testID: "account-deletion-local-cleanup-pending", title: text.localCleanupPending };
  if (accountData.lastFailureCode === "journal_recovery_required") {
    return { body: text.journalBlocked, cloudRecovery: false, retry: true, testID: "account-adoption-journal", title: text.accountRecoveryTitle };
  }
  if (accountData.activeSessionBlocked || accountData.lastFailureCode === "active_session_adoption_blocked") {
    return { body: text.adoptionSessionBody, cloudRecovery: false, retry: true, testID: "account-adoption-active-session", title: text.adoptionSessionTitle };
  }
  if (accountData.lastFailureCode === "account_binding_mismatch") {
    return { body: text.accountBindingMismatchDescription, cloudRecovery: false, retry: false, testID: "account-sync-binding-mismatch", title: text.accountBindingMismatch };
  }
  if (accountData.pendingMutationCount > 0) return { body: text.pendingDescription, cloudRecovery: true, retry: true, testID: "account-sync-pending", title: text.pending };
  if (accountData.blockingConflictCode !== null) return { body: text.conflictDescription, cloudRecovery: true, retry: true, testID: "account-sync-conflict", title: text.conflict };
  if (accountData.lastFailureCode !== null) return { body: text.dataFailureDescription, cloudRecovery: true, retry: true, testID: "account-sync-failed", title: text.dataFailure };
  if (accountData.status === "conflict") return { body: text.conflictDescription, cloudRecovery: true, retry: true, testID: "account-sync-conflict", title: text.conflict };
  if (accountData.status === "failed") return { body: text.dataFailureDescription, cloudRecovery: true, retry: true, testID: "account-sync-failed", title: text.dataFailure };
  if (accountData.status === "initialSyncRequired") return { body: text.accountRecoveryDescription, cloudRecovery: true, retry: true, testID: "account-sync-initial-required", title: text.accountRecoveryTitle };
  return { body: text.syncing, cloudRecovery: false, retry: false, testID: "account-syncing", title: text.accountRecoveryTitle };
}

function isHealthyAccountData(accountData: AccountDataSession): boolean {
  return accountData.status === "synced"
    && accountData.pendingMutationCount === 0
    && accountData.blockingConflictCode === null
    && accountData.lastFailureCode === null;
}

function isRetryFailureCoveredByStatus(accountData: AccountDataSession, failure: string): boolean {
  return (accountData.status === "offlinePending" && failure === "offline")
    || (accountData.status === "conflict" && failure === "conflict")
    || (accountData.status === "failed" && failure === "remoteFailure");
}

function RadioOption({
  description,
  disabled,
  label,
  onPress,
  selected,
  testID,
}: Readonly<{
  description?: string;
  disabled: boolean;
  label: string;
  onPress: () => void;
  selected: boolean;
  testID: string;
}>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.radioOption, selected ? styles.radioOptionSelected : null]}
      testID={testID}
    >
      <View style={[styles.radioControl, selected ? styles.radioControlSelected : null]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={styles.radioCopy}>
        <AuthText style={styles.accountHeading}>{label}</AuthText>
        {description ? <AuthText style={styles.accountBody}>{description}</AuthText> : null}
      </View>
    </Pressable>
  );
}

function WelcomeScreen({
  onContinueAsGuest,
  onRegister,
  onSignIn,
  text,
}: Readonly<{
  onContinueAsGuest: () => void;
  onRegister: () => void;
  onSignIn: () => void;
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.3;
  const { appearance, colorMode, colors, locale } = useAppPreferences();
  const { t: tCommon } = useTranslation("common");
  // T2.5: the native first screen of the next signed-out launch draws these strings.
  useEffect(() => {
    writeFirstScreenWelcome({
      capturedAt: new Date().toISOString(),
      locale,
      appearance,
      view: {
        brand: "Patternly",
        title: text.welcomeTitle,
        detail: text.welcomeDescription,
        signIn: { label: text.signIn, action: "sign_in" },
        register: { label: text.register, action: "create_account" },
        guest: { label: text.continueWithoutAccount, action: "continue_guest" },
        loading: tCommon("Loading…"),
      },
    });
  }, [appearance, locale, tCommon, text]);
  // T2.5: hand over from the native welcome and run the button tapped on it, once.
  const handlers = useRef({ onContinueAsGuest, onRegister, onSignIn });
  handlers.current = { onContinueAsGuest, onRegister, onSignIn };
  useEffect(() => {
    const frame = globalThis.requestAnimationFrame?.(() => {
      const action = handOverFirstScreenToAccount();
      if (action === "sign_in") handlers.current.onSignIn();
      else if (action === "create_account") handlers.current.onRegister();
      else if (action === "continue_guest") handlers.current.onContinueAsGuest();
    });
    return () => { if (frame !== undefined) globalThis.cancelAnimationFrame?.(frame); };
  }, []);
  return (
    <Screen
      backgroundColor={colors.background}
      edges={["top", "bottom"]}
      style={[styles.welcomeScreen, largeText ? styles.welcomeScreenLargeText : null]}
    >
      <StatusBar style={colorMode === "dark" ? "light" : "dark"} />
      <View style={styles.welcomeHero}>
        <PatternlyMark size={96} treatment={colorMode === "dark" ? "mint" : "navy"} />
        <AuthText style={styles.welcomeBrand}>
          Patternly
        </AuthText>
        <AuthText style={styles.welcomeTitle}>
          {text.welcomeTitle}
        </AuthText>
        <AuthText style={styles.welcomeDescription}>
          {text.welcomeDescription}
        </AuthText>
      </View>
      <View style={styles.welcomeActions}>
        <EntryButton
          onPress={onSignIn}
          testID="account-sign-in"
          text={text.signIn}
          variant="primary"
        />
        <EntryButton
          onPress={onRegister}
          testID="account-register"
          text={text.register}
          variant="secondary"
        />
        <EntryButton
          onPress={onContinueAsGuest}
          testID="account-guest"
          text={text.continueWithoutAccount}
          variant="guest"
        />
      </View>
    </Screen>
  );
}

function AuthStatusScreen({
  action,
  backAction,
  body,
  children,
  contentPlacement = "center",
  detail,
  footerAction,
  testID,
  textAlignment = "left",
  title,
}: Readonly<{
  action?: Readonly<{ label: string; onPress: () => void; testID: string }>;
  backAction?: BackAction;
  body: string;
  children?: ReactNode;
  contentPlacement?: "center" | "top";
  detail?: string;
  footerAction?: Readonly<{ label: string; onPress: () => void; testID: string; disabled?: boolean; loading?: boolean }>;
  testID: string;
  textAlignment?: "left" | "center";
  title: string;
}>) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.3;
  const failureTestID = testID === "account-backend-unavailable" || testID === "account-sign-out-pending" ? readAccountStartupFailureTestID() : undefined;
  return (
    <Screen backAction={backAction}
      ambient
      ambientVariant="auth"
      edges={["top", "bottom"]}
      footer={footerAction ? <Button disabled={footerAction.disabled} loading={footerAction.loading} onPress={footerAction.onPress} testID={footerAction.testID} variant="ghost">{footerAction.label}</Button> : undefined}
      footerVariant={footerAction ? "sticky" : undefined}
      style={[styles.authScreen, largeText ? styles.authScreenLargeText : null, contentPlacement === "top" ? styles.statusScreenTop : null]}
    >

      <View style={[styles.authPanel, largeText ? styles.authPanelLargeText : null, contentPlacement === "top" ? styles.statusPanelTop : null]} testID={testID}>
        <View style={styles.statusCopy} testID={failureTestID}>
          <AuthText style={[styles.authTitle, textAlignment === "center" ? styles.centeredStatusText : null]}>{title}</AuthText>
          <AuthText style={[styles.authDescription, textAlignment === "center" ? styles.centeredStatusText : null]}>{body}</AuthText>
          {detail ? <AuthText style={[styles.statusDetail, textAlignment === "center" ? styles.centeredStatusText : null]}>{detail}</AuthText> : null}
        </View>
        {children}
        {action ? (
          <Button onPress={action.onPress} testID={action.testID} variant="primary">
            {action.label}
          </Button>
        ) : null}
      </View>
    </Screen>
  );
}

function EntryButton({
  onPress,
  testID,
  text,
  variant,
}: Readonly<{
  onPress: () => void;
  testID: string;
  text: string;
  variant: "primary" | "secondary" | "guest";
}>) {
  const styles = useThemedStyles(createStyles);
  const variantStyle =
    variant === "primary"
      ? styles.entryButtonPrimary
      : variant === "secondary"
        ? styles.entryButtonSecondary
        : styles.entryButtonGuest;
  const labelStyle =
    variant === "primary"
      ? styles.entryButtonPrimaryLabel
      : variant === "secondary"
        ? styles.entryButtonSecondaryLabel
        : styles.entryButtonGuestLabel;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.entryButton,
        variantStyle,
        pressed ? styles.entryButtonPressed : null,
      ]}
      testID={testID}
    >
      <AuthText style={[styles.entryButtonLabel, labelStyle]}>
        {text}
      </AuthText>
    </Pressable>
  );
}

function SignInForm({
  email,
  feedback,
  inputStyle,
  onEmailChange,
  onPasswordChange,
  password,
  placeholderTextColor,
  text,
}: Readonly<{
  email: string;
  feedback: Feedback | null;
  inputStyle: StyleProp<TextStyle>;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  password: string;
  placeholderTextColor: string;
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);
  const invalidEmail = feedback?.kind === "failure" && feedback.failure === "invalidEmail";
  const credentialsError = feedback?.kind === "failure" && (feedback.failure === "invalidCredential" || (feedback.failure === "invalid" && !invalidEmail));
  const showGlobalFeedback = feedback?.kind === "failure" && !invalidEmail && !credentialsError;
  return (
    <View style={styles.signInForm}>
      {showGlobalFeedback ? renderFeedback(feedback, text) : null}
      <View style={styles.fieldGroup}>
        <AuthText style={styles.fieldLabel}>
          {text.email}
        </AuthText>
        <TextInput
          accessibilityLabel={text.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          maxFontSizeMultiplier={2}
          onChangeText={onEmailChange}
          placeholder={text.enterEmail}
          placeholderTextColor={placeholderTextColor}
          style={[inputStyle, styles.centeredInput, invalidEmail ? styles.authInputError : null]}
          testID="account-email"
          value={email}
        />
        {invalidEmail ? <AuthText accessibilityLabel={`${text.email}. ${text.invalidEmail}`} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.fieldError} testID="account-email-error">{text.invalidEmail}</AuthText> : null}
      </View>
      <View style={styles.fieldGroup}>
        <AuthText style={styles.fieldLabel}>
          {text.password}
        </AuthText>
        <View style={styles.passwordField}>
          <TextInput
            accessibilityLabel={text.password}
            autoCapitalize="none"
            autoComplete="password"
            onChangeText={onPasswordChange}
            maxFontSizeMultiplier={2}
            placeholder={text.enterPassword}
            placeholderTextColor={placeholderTextColor}
            secureTextEntry={!visible}
            style={[inputStyle, styles.centeredInput, styles.passwordInput, credentialsError ? styles.authInputError : null]}
            testID="account-password"
            value={password}
          />
          <PasswordVisibilityButton hideLabel={text.hidePassword} onToggle={() => setVisible((current) => !current)} showLabel={text.showPassword} testID="account-password-visibility" visible={visible} />
        </View>
        {credentialsError ? <AuthText accessibilityLabel={`${text.password}. ${text.signInCredentialsError}`} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.fieldError} testID="account-password-error">{text.signInCredentialsError}</AuthText> : null}
      </View>
    </View>
  );
}

function Divider({ label }: Readonly<{ label: string }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <AuthText style={styles.dividerLabel}>
        {label}
      </AuthText>
      <View style={styles.dividerLine} />
    </View>
  );
}

function ProviderButton({
  disabled = false,
  icon,
  onPress,
  text,
}: Readonly<{ disabled?: boolean; icon: "apple" | "google"; onPress: () => void; text: string }>) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppPreferences();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      accessibilityLabel={text}
      style={({ pressed }) => [
        styles.providerButton,
        pressed ? styles.providerPressed : null,
      ]}
      testID={`account-provider-${icon}`}
    >
      <View style={styles.providerContent}>
        <View style={styles.providerIcon}>
          {icon === "apple" ? (
            <Icon color={colors.provider.appleIcon} name="apple" size={26} />
          ) : <GoogleIcon height={18} width={18} />}
        </View>
        <AuthText style={styles.providerLabel}>
          {text}
        </AuthText>
      </View>
    </Pressable>
  );
}

function ProviderRegistrationScreen({
  account,
  documents,
  locale,
  navigation,
  text,
}: Readonly<{
  account: AccountContext;
  documents: Extract<AccountContext["state"], { kind: "providerRegistrationRequired" }> ["documents"];
  locale: import("../../preferences/localeResolver").TargetLocale;
  navigation: AccountEntryProps["navigation"];
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const { t: tCommon } = useTranslation("common");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [termsViewed, setTermsViewed] = useState(false);
  const [privacyViewed, setPrivacyViewed] = useState(false);
  const documentsReady = documents.kind === "ready" && documents.documents.locale === locale;

  useEffect(() => {
    if (documents.kind !== "ready" || documents.documents.locale !== locale) {
      setTermsAccepted(false);
      setPrivacyAcknowledged(false);
      setTermsViewed(false);
      setPrivacyViewed(false);
    }
  }, [documents, locale]);

  const cancel = () => {
    setPending(true);
    setFeedback(null);
    void account.cancelProviderRegistration().then((result) => {
      setPending(false);
      setFeedback(result.kind === "failure" ? result : null);
    });
  };
  const submit = () => {
    if (!documentsReady || !termsViewed || !privacyViewed || !termsAccepted || !privacyAcknowledged || pending) return;
    setPending(true);
    setFeedback(null);
    void account.registerProviderIdentity(termsAccepted, privacyAcknowledged, locale).then((result) => {
      setPending(false);
      setFeedback(result.kind === "failure" ? result : null);
    });
  };

  return (
    <Screen backAction={{ destinationLabel: tCommon("Account"), onPress: cancel }} edges={["top", "bottom"]} footer={(
      <View style={styles.providerRegistrationActions}>
        {documentsReady ? <Button disabled={pending || !termsViewed || !privacyViewed || !termsAccepted || !privacyAcknowledged} loading={pending} onPress={submit} testID="provider-registration-create" variant="primary">{text.providerCreateAccount}</Button> : null}
        <Button disabled={pending} onPress={cancel} testID="provider-registration-cancel" variant="ghost">{text.providerCancel}</Button>
      </View>
    )} footerVariant="sticky">
      <ScreenHeader title={text.providerRegistrationTitle} />
      <View style={styles.authPanel} testID="provider-registration-review">
        <AuthText style={styles.authDescription}>{text.providerRegistrationDescription}</AuthText>
        {documentsReady ? (
          <>
            <DocumentConfirmation
              checked={termsAccepted}
              disabled={!termsViewed || pending}
              linkDisabled={pending}
              label={text.acceptTermsStatement}
              linkLabel={text.termsOfService}
              onChange={setTermsAccepted}
              onOpen={() => {
                setTermsViewed(true);
                navigation.navigate(ROUTES.TERMS_OF_SERVICE, { returnDestinationLabel: text.providerRegistrationTitle });
              }}
              testID="provider-registration-terms"
            />
            <DocumentConfirmation
              checked={privacyAcknowledged}
              disabled={!privacyViewed || pending}
              linkDisabled={pending}
              label={text.acknowledgePrivacyStatement}
              linkLabel={text.privacyPolicy}
              onChange={setPrivacyAcknowledged}
              onOpen={() => {
                setPrivacyViewed(true);
                navigation.navigate(ROUTES.PRIVACY_POLICY, { returnDestinationLabel: text.providerRegistrationTitle });
              }}
              testID="provider-registration-privacy"
            />
          </>
        ) : (
          <InfoBlock body={text.providerDocumentsUnavailableDescription} title={text.providerDocumentsUnavailable} testID="provider-registration-documents-unavailable" tone="warning" />
        )}
        {renderFeedback(feedback, text)}
      </View>
    </Screen>
  );
}

function DocumentConfirmation({
  checked,
  disabled,
  linkDisabled,
  label,
  linkLabel,
  onChange,
  onOpen,
  testID,
}: Readonly<{
  checked: boolean;
  disabled: boolean;
  linkDisabled: boolean;
  label: string;
  linkLabel: string;
  onChange: (value: boolean) => void;
  onOpen: () => void;
  testID: string;
}>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.providerDocumentConfirmation}>
      <Pressable accessibilityLabel={label} accessibilityRole="checkbox" accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => onChange(!checked)} style={styles.providerDocumentCheckRow} testID={`${testID}-checkbox`}>
        <View style={[styles.termsCheckbox, checked ? styles.termsAcceptanceCheckboxChecked : null]}>{checked ? <Icon color={styles.termsAcceptanceCheckboxIcon.color as string} name="check" size={16} /> : null}</View>
        <AuthText style={styles.termsCopy}>{label}</AuthText>
      </Pressable>
      <Button disabled={linkDisabled} onPress={onOpen} testID={`${testID}-link`} variant="ghost">{linkLabel}</Button>
    </View>
  );
}

function GoogleProviderButton({
  accountRef,
  configuration,
  locale,
  onFeedback,
  onPendingChange,
  fixtureCommand,
  fixtureRuntime,
  disabled = false,
  text,
}: Readonly<{
  accountRef: AccountContextRef;
  configuration: FirebaseClientConfiguration;
  locale: import("../../preferences/localeResolver").TargetLocale;
  onFeedback: (feedback: Feedback) => void;
  onPendingChange: (pending: boolean) => void;
  fixtureCommand?: ProviderAuthFixtureCommand;
  fixtureRuntime: ProviderAuthFixtureRuntime;
  disabled?: boolean;
  text: string;
}>) {
  const [googleRequest, googleResponse, promptGoogle] =
    Google.useIdTokenAuthRequest(
      {
        androidClientId: configuration.googleAndroidClientId,
        iosClientId: configuration.googleIosClientId,
        selectAccount: true,
        webClientId: configuration.googleWebClientId,
      },
      { scheme: "com.lkurczab.patternly" },
    );
  const feedbackRef = useRef(onFeedback);
  feedbackRef.current = onFeedback;

  useEffect(() => {
    if (!googleResponse) return;
    if (googleResponse.type !== "success") {
      onPendingChange(false);
      if (googleResponse.type === "error")
        feedbackRef.current({ kind: "failure", failure: "providerUnavailable" });
      return;
    }
    const idToken = googleResponse.params.id_token;
    void accountRef.current.signInWithGoogle(idToken ?? "", locale).then((result) => {
      onPendingChange(false);
      feedbackRef.current(result);
    }).catch(() => {
      onPendingChange(false);
      feedbackRef.current({ kind: "failure", failure: "providerUnavailable" });
    });
  }, [googleResponse, locale, onPendingChange]);

  const signInWithToken = (idToken: string) => {
    void accountRef.current.signInWithGoogle(idToken, locale).then((result) => {
      onPendingChange(false);
      feedbackRef.current(result);
    }).catch(() => {
      onPendingChange(false);
      feedbackRef.current({ kind: "failure", failure: "providerUnavailable" });
    });
  };

  return (
    <ProviderButton
      disabled={disabled || (!fixtureCommand && !googleRequest)}
      icon="google"
      onPress={() => {
        if (fixtureCommand) {
          onPendingChange(true);
          try {
            signInWithToken(fixtureRuntime.createGoogleIdToken(fixtureCommand));
          } catch {
            onPendingChange(false);
            feedbackRef.current({ kind: "failure", failure: "providerUnavailable" });
          }
          return;
        }
        if (!googleRequest) {
          feedbackRef.current({
            kind: "failure",
            failure: "providerUnavailable",
          });
          return;
        }
        onPendingChange(true);
        void promptGoogle().catch(() => {
          onPendingChange(false);
          feedbackRef.current({ kind: "failure", failure: "providerUnavailable" });
        });
      }}
      text={text}
    />
  );
}

function CredentialsForm({
  acceptedTerms,
  confirmation,
  email,
  feedback,
  inputStyle,
  onAcceptedTermsChange,
  onConfirmationChange,
  onEmailChange,
  onPasswordChange,
  onOpenPrivacy,
  onOpenTerms,
  onSignIn,
  password,
  placeholderTextColor,
  termsPresentationState,
  text,
}: Readonly<{
  acceptedTerms?: boolean;
  confirmation?: string;
  email: string;
  feedback: Feedback | null;
  inputStyle: StyleProp<TextStyle>;
  onAcceptedTermsChange?: (accepted: boolean) => void;
  onConfirmationChange?: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onSignIn: () => void;
  password: string;
  placeholderTextColor: string;
  termsPresentationState?: TermsPresentationState;
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const [emailFocused, setEmailFocused] = useState(false);
  const passwordMismatch = feedback?.kind === "failure" && feedback.failure === "passwordMismatch";
  const invalidEmail = feedback?.kind === "failure" && feedback.failure === "invalidEmail";
  const emailError = invalidEmail
    ? text.invalidEmail
    : feedback?.kind === "failure" && feedback.failure === "duplicate"
      ? text.duplicate
      : undefined;
  const passwordError = feedback?.kind === "failure" && feedback.failure === "weakPassword"
    ? text.weakPassword
    : feedback?.kind === "failure" && (feedback.failure === "invalidCredential" || (feedback.failure === "invalid" && !invalidEmail))
      ? text.invalid
    : undefined;
  return (
    <View style={styles.authForm}>
      <FormField error={emailError} errorTestID="account-register-email-error" label={text.email}>
        <TextInput
          accessibilityLabel={text.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          maxFontSizeMultiplier={2}
          onBlur={() => setEmailFocused(false)}
          onChangeText={onEmailChange}
          onFocus={() => setEmailFocused(true)}
          placeholder={text.enterEmail}
          placeholderTextColor={placeholderTextColor}
          returnKeyType="next"
          style={[inputStyle, styles.centeredInput, emailFocused ? styles.authInputFocused : null, emailError ? styles.authInputError : null]}
          testID="account-email"
          textContentType="emailAddress"
          value={email}
        />
      </FormField>
      <AuthPasswordInput
        accessibilityLabel={text.password}
        autoComplete="password-new"
        enableFocusHighlight
        error={passwordError}
        errorTestID="account-register-password-error"
        hint={text.weakPassword}
        inputStyle={inputStyle}
        onChangeText={onPasswordChange}
        placeholder={text.enterPassword}
        placeholderTextColor={placeholderTextColor}
        returnKeyType="next"
        testID="account-password"
        text={text}
        textContentType="newPassword"
        value={password}
      />
      {confirmation !== undefined && onConfirmationChange ? (
        <AuthPasswordInput
          accessibilityLabel={text.confirmPassword}
          autoComplete="password-new"
          enableFocusHighlight
          error={passwordMismatch ? text.passwordMismatch : undefined}
          errorTestID="account-password-confirmation-error"
          inputStyle={inputStyle}
          label={text.confirmPassword}
          onChangeText={onConfirmationChange}
          placeholder={text.confirmPassword}
          placeholderTextColor={placeholderTextColor}
          returnKeyType="done"
          testID="account-password-confirmation"
          text={text}
          textContentType="newPassword"
          value={confirmation}
        />
      ) : null}
      {acceptedTerms !== undefined && onAcceptedTermsChange && onOpenPrivacy && onOpenTerms ? <TermsAcceptance accepted={acceptedTerms} onChange={onAcceptedTermsChange} onOpenPrivacy={onOpenPrivacy} onOpenTerms={onOpenTerms} presentationState={termsPresentationState} text={text} /> : null}
      <AuthLink onPress={onSignIn} role="link" testID="account-register-back-to-sign-in">{text.alreadyHaveAccount}</AuthLink>
    </View>
  );
}

function TermsAcceptance({ accepted, onChange, onOpenPrivacy, onOpenTerms, presentationState = "pristine", text }: Readonly<{ accepted: boolean; onChange: (accepted: boolean) => void; onOpenPrivacy: () => void; onOpenTerms: () => void; presentationState?: TermsPresentationState; text: AccountCopy }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.termsAcceptance}>
      <View style={styles.termsCheckboxRow}>
        <Pressable accessibilityLabel={`${text.acceptTermsPrefix}${text.termsOfService}${text.privacyAcknowledgementPrefix}${text.privacyPolicy}.`} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} hitSlop={8} onPress={() => onChange(!accepted)} style={styles.termsCheckboxControl} testID="account-register-terms-checkbox">
          <View style={[styles.termsCheckbox, accepted ? styles.termsAcceptanceCheckboxChecked : null]}>{accepted ? <Icon color={styles.termsAcceptanceCheckboxIcon.color as string} name="check" size={16} /> : null}</View>
        </Pressable>
        <View style={styles.termsLinks}>
          <AuthText style={styles.termsCopy}>{text.acceptTermsPrefix}</AuthText>
          <Pressable accessibilityRole="link" onPress={onOpenTerms} style={styles.termsLinkPressable} testID="account-register-terms-link"><AuthText style={styles.termsLink}>{text.termsOfService}</AuthText></Pressable>
          <AuthText style={styles.termsCopy}>{text.privacyAcknowledgementPrefix}</AuthText>
          <Pressable accessibilityRole="link" onPress={onOpenPrivacy} style={styles.termsLinkPressable} testID="account-register-privacy-link"><AuthText style={styles.termsLink}>{text.privacyPolicy}</AuthText></Pressable>
          <AuthText style={styles.termsCopy}>.</AuthText>
        </View>
      </View>
      {presentationState === "uncheckedAfterInteraction" && !accepted ? <AuthText accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.termsRequired} testID="account-register-terms-error">{text.termsRequired}</AuthText> : null}
    </View>
  );
}

function FormField({
  children,
  error,
  errorTestID,
  hint,
  label,
}: Readonly<{ children: ReactNode; error?: string; errorTestID?: string; hint?: string; label: string }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.fieldGroup}>
      <AuthText style={styles.fieldLabel}>{label}</AuthText>
      {children}
      {hint && !error ? <AuthText style={styles.fieldHint} testID={errorTestID ? `${errorTestID.replace(/-error$/u, "")}-hint` : undefined}>{hint}</AuthText> : null}
      {error ? <AuthText accessibilityLabel={`${label}. ${error}`} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.fieldError} testID={errorTestID}>{error}</AuthText> : null}
    </View>
  );
}

function AuthPasswordInput({
  accessibilityLabel,
  autoComplete = "password",
  enableFocusHighlight = false,
  error,
  errorTestID,
  hint,
  inputStyle,
  label,
  onBlur,
  onChangeText,
  onFocus,
  placeholder,
  placeholderTextColor,
  returnKeyType,
  testID,
  text,
  textContentType,
  value,
}: Readonly<{
  accessibilityLabel?: string;
  autoComplete?: "password" | "password-new";
  enableFocusHighlight?: boolean;
  error?: string;
  errorTestID?: string;
  hint?: string;
  inputStyle: StyleProp<TextStyle>;
  label?: string;
  onBlur?: () => void;
  onChangeText: (value: string) => void;
  onFocus?: () => void;
  placeholder: string;
  placeholderTextColor: string;
  returnKeyType?: "next" | "done";
  testID: string;
  text: AccountCopy;
  textContentType?: "password" | "newPassword";
  value: string;
}>) {
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const handleFocus = () => {
    if (enableFocusHighlight) setFocused(true);
    onFocus?.();
  };
  const handleBlur = () => {
    if (enableFocusHighlight) setFocused(false);
    onBlur?.();
  };
  return (
    <FormField error={error} errorTestID={errorTestID} hint={hint} label={label ?? text.password}>
      <View style={styles.passwordField}>
        <TextInput accessibilityHint={error ? undefined : hint} accessibilityLabel={accessibilityLabel} autoCapitalize="none" autoComplete={autoComplete} maxFontSizeMultiplier={2} onBlur={enableFocusHighlight || onBlur ? handleBlur : undefined} onChangeText={onChangeText} onFocus={enableFocusHighlight || onFocus ? handleFocus : undefined} placeholder={placeholder} placeholderTextColor={placeholderTextColor} returnKeyType={returnKeyType} secureTextEntry={!visible} style={[inputStyle, styles.centeredInput, styles.passwordInput, enableFocusHighlight && focused ? styles.authInputFocused : null, error ? styles.authInputError : null]} testID={testID} textContentType={textContentType} value={value} />
        <PasswordVisibilityButton hideLabel={text.hidePassword} onToggle={() => setVisible((current) => !current)} showLabel={text.showPassword} testID={`${testID}-visibility`} visible={visible} />
      </View>
    </FormField>
  );
}

function ResetPasswordForm({
  confirmation,
  feedback,
  inputStyle,
  onConfirmationChange,
  onPasswordChange,
  password,
  placeholderTextColor,
  text,
}: Readonly<{
  confirmation: string;
  feedback: Feedback | null;
  inputStyle: StyleProp<TextStyle>;
  onConfirmationChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  password: string;
  placeholderTextColor: string;
  text: AccountCopy;
}>) {
  const styles = useThemedStyles(createStyles);
  const passwordMismatch = feedback?.kind === "failure" && feedback.failure === "passwordMismatch";
  const weakPassword = feedback?.kind === "failure" && feedback.failure === "weakPassword";
  return (
    <View style={styles.authForm}>
      <AuthPasswordInput autoComplete="password-new" error={weakPassword ? text.weakPassword : undefined} errorTestID="account-reset-password-error" hint={text.weakPassword} inputStyle={inputStyle} onChangeText={onPasswordChange} placeholder={text.password} placeholderTextColor={placeholderTextColor} testID="account-reset-password" text={text} value={password} />
      <AuthPasswordInput autoComplete="password-new" error={passwordMismatch ? text.passwordMismatch : undefined} errorTestID="account-reset-password-confirmation-error" inputStyle={inputStyle} label={text.confirmPassword} onChangeText={onConfirmationChange} placeholder={text.confirmPassword} placeholderTextColor={placeholderTextColor} testID="account-reset-password-confirmation" text={text} value={confirmation} />
    </View>
  );
}

function renderFeedback(
  feedback: Feedback | null,
  text: AccountCopy,
  title = text.signInProblem,
) {
  if (!feedback) return null;
  if (feedback.kind === "success")
    return (
      <InfoBlock
        body={text.accountDescription}
        title={text.account}
        tone="success"
      />
    );
  const message = text[feedback.failure];
  return (
    <InfoBlock
      body={message}
      title={title}
      testID={`account-feedback-${feedback.failure}`}
      tone="warning"
    />
  );
}

function setResult(setFeedback: (feedback: Feedback) => void) {
  return (result: AccountCommandResult) => setFeedback(result);
}

function isReauthenticationFailure(feedback: Feedback | null): boolean {
  return feedback?.kind === "failure" && (feedback.failure === "reauthenticationRequired" || feedback.failure === "invalidCredential");
}

function isRegisterFieldFailure(feedback: Feedback | null): boolean {
  return feedback?.kind === "failure" && (
    feedback.failure === "duplicate" ||
    feedback.failure === "invalidEmail" ||
    feedback.failure === "invalidCredential" ||
    feedback.failure === "passwordMismatch" ||
    feedback.failure === "weakPassword"
  );
}

function isAuthFieldFailure(
  mode: AccountMode,
  feedback: Feedback | null,
): boolean {
  if (feedback?.kind !== "failure") return false;
  if (mode === "recovery") return feedback.failure === "invalidEmail";
  if (mode === "resetPassword") {
    return feedback.failure === "passwordMismatch" || feedback.failure === "weakPassword";
  }
  return false;
}

  const createStyles = (palette: AppColors) =>
  StyleSheet.create({
    accountAdoptionScreen: { justifyContent: "center" },
    accountIntro: { gap: spacing.sm },
    accountSection: { gap: spacing.md },
    accountActionGroup: { gap: spacing.sm },
    accountRecoveryContainer: { flex: 1, gap: spacing.md },
    accountRecoveryCentered: { justifyContent: "center" },
    accountRecoveryStatus: { gap: spacing.md },
    conflictResolution: { gap: spacing.md, borderTopColor: palette.border, borderTopWidth: 1, paddingTop: spacing.md },
    conflictResolutionTracks: { gap: spacing.md },
    conflictResolutionTrack: { gap: spacing.sm, paddingVertical: spacing.sm },
    accountRecoveryCenteredContent: { alignItems: "center" },
    accountRecoveryCenteredText: { textAlign: "center" },
    accountRecoveryAction: { alignSelf: "stretch" },
    accountHeading: {
      ...typography.bodyStrong,
      color: palette.textPrimary,
    },
    accountSessionTitle: {
      ...typography.title,
      color: palette.textPrimary,
    },
    accountDangerLabel: { color: palette.danger },
    accountBody: {
      ...typography.small,
      color: palette.textSecondary,
    },
    accountIdentity: {
      ...typography.small,
      color: palette.textPrimary,
      fontWeight: "600",
    },
    radioOption: {
      alignItems: "flex-start",
      borderColor: palette.border,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: "row",
      gap: spacing.md,
      minHeight: 48,
      padding: spacing.md,
    },
    radioOptionSelected: {
      backgroundColor: palette.surfaceInput,
      borderColor: palette.primary,
    },
    radioControl: {
      alignItems: "center",
      borderColor: palette.borderStrong,
      borderRadius: 12,
      borderWidth: 2,
      height: 24,
      justifyContent: "center",
      marginTop: 1,
      width: 24,
    },
    radioControlSelected: { borderColor: palette.primary },
    radioDot: {
      backgroundColor: palette.primary,
      borderRadius: 6,
      height: 12,
      width: 12,
    },
    radioCopy: { flex: 1, gap: spacing.xs, minWidth: 0 },
    authKeyboardAvoiding: { flex: 1 },
    // W10 (owner 11.12.2026): the title and form sit centred in the height between the header and the sticky action.
    authScreen: { justifyContent: "center" },
    authScreenLargeText: { paddingTop: spacing.md },
    authPanel: { alignSelf: "stretch", gap: spacing.md, minWidth: 0 },
    authPanelLargeText: { gap: spacing.lg },
    authForm: { gap: spacing.md, minWidth: 0 },
    providerRegistrationActions: { gap: spacing.xs },
    providerDocumentConfirmation: { borderColor: palette.border, borderRadius: 12, borderWidth: 1, gap: spacing.xs, padding: spacing.md },
    providerDocumentCheckRow: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, minHeight: 44 },
    termsAcceptance: { gap: spacing.xs, minWidth: 0 },
    termsCheckboxRow: { alignItems: "center", flexDirection: "row", gap: spacing.sm, minWidth: 0 },
    termsCheckboxControl: { alignItems: "center", justifyContent: "center", minHeight: 44, minWidth: 44 },
    termsCheckbox: { alignItems: "center", borderColor: palette.borderStrong, borderRadius: 5, borderWidth: 1, height: 22, justifyContent: "center", width: 22 },
    termsCheckboxChecked: { backgroundColor: palette.primary, borderColor: palette.primary },
    termsCheckboxIcon: { color: palette.onPrimary },
    termsAcceptanceCheckboxChecked: { backgroundColor: palette.onPrimary, borderColor: palette.primary },
    termsAcceptanceCheckboxIcon: { color: palette.primary },
    termsCopy: { color: palette.textSecondary, flexShrink: 1, fontSize: 13, lineHeight: 20 },
    termsLinks: { flex: 1, flexDirection: "row", flexWrap: "wrap", minWidth: 0 },
    termsLinkPressable: { alignSelf: "flex-start", flexShrink: 1, maxWidth: "100%" },
    termsLink: { color: palette.primary, flexShrink: 1, fontSize: 13, lineHeight: 20, textDecorationLine: "underline" },
    termsRequired: { color: palette.danger, fontSize: 12, lineHeight: 17, marginLeft: 44 + spacing.sm },
    authTitle: {
      ...typography.display,
      color: palette.textPrimary,
      fontSize: 38,
      lineHeight: 44,
      letterSpacing: -0.8,
    },
    authDescription: {
      color: palette.textSecondary,
      flexShrink: 1,
      fontSize: 15,
      lineHeight: 22,
    },
    statusScreenTop: { justifyContent: "flex-start", gap: spacing.xxxl },
    statusPanelTop: { gap: spacing.xxl },
    centeredStatusText: { textAlign: "center" },
    statusCopy: { gap: spacing.md },
    statusDetail: {
      ...typography.bodyStrong,
      color: palette.textPrimary,
    },
    signInForm: { gap: spacing.md },
    fieldGroup: { gap: spacing.xs },
    fieldLabel: {
      color: palette.textSecondary,
      flexShrink: 1,
      fontSize: 14,
      fontWeight: "600",
      lineHeight: 20,
    },
    authInput: {
      backgroundColor: palette.surface,
      borderColor: palette.borderStrong,
      borderRadius: 16,
      borderWidth: 1,
      color: palette.textPrimary,
      fontSize: 16,
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    centeredInput: { textAlignVertical: "center" },
    authInputFocused: { borderColor: palette.primary },
    authInputError: { borderColor: palette.danger },
    fieldHint: { color: palette.textMuted, fontSize: 12, lineHeight: 16 },
    fieldError: {
      color: palette.danger,
      fontSize: 12,
      lineHeight: 16,
    },
    authPlaceholder: { color: palette.textMuted },
    authPrimaryButton: {
      backgroundColor: palette.primary,
      borderColor: palette.primary,
    },
    authPrimaryLabel: { color: palette.onPrimary },
    passwordInput: { paddingRight: 56 },
    passwordField: { minWidth: 0, position: "relative" },
    authLinks: { alignItems: "center", gap: spacing.xs },
    authLinkLabel: {
      color: palette.primary,
      fontSize: 15,
      fontWeight: "600",
      textAlign: "center",
    },
    divider: { alignItems: "center", flexDirection: "row", gap: spacing.lg },
    dividerLine: { backgroundColor: palette.borderStrong, flex: 1, height: 1 },
    dividerLabel: {
      color: palette.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    providerButton: {
      alignItems: "center",
      backgroundColor: palette.provider.brandedSurface,
      borderColor: palette.provider.brandedBorder,
      borderRadius: 16,
      borderWidth: 1,
      flexDirection: "row",
      justifyContent: "center",
      minHeight: 52,
      paddingHorizontal: spacing.xl,
    },
    providerContent: {
      alignItems: "center",
      flexDirection: "row",
      gap: spacing.sm,
      justifyContent: "center",
      maxWidth: "100%",
      minWidth: 0,
    },
    providerIcon: {
      alignItems: "center",
      flexShrink: 0,
      height: 32,
      justifyContent: "center",
      width: 32,
    },
    providerLabel: {
      color: palette.provider.brandedLabel,
      fontSize: 16,
      fontWeight: "600",
      lineHeight: 22,
      flexShrink: 1,
      textAlign: "center",
    },
    providerPressed: { opacity: 0.78 },
    welcomeScreen: {
      justifyContent: "space-between",
      paddingBottom: 34,
      paddingTop: 120,
    },
    welcomeScreenLargeText: {
      gap: spacing.xxxl,
      justifyContent: "flex-start",
      paddingBottom: spacing.lg,
      paddingTop: spacing.xl,
    },
    welcomeHero: { alignItems: "center", gap: spacing.lg },
    welcomeBrand: {
      color: palette.textPrimary,
      fontSize: 36,
      fontWeight: "700",
      letterSpacing: -0.6,
      lineHeight: 44,
    },
    welcomeTitle: {
      color: palette.textPrimary,
      fontSize: 30,
      fontWeight: "700",
      lineHeight: 38,
      marginTop: spacing.xl,
      textAlign: "center",
    },
    welcomeDescription: {
      color: palette.textSecondary,
      flexShrink: 1,
      fontSize: 16,
      lineHeight: 24,
      textAlign: "center",
    },
    welcomeActions: { gap: spacing.md },
    entryButton: {
      alignItems: "center",
      borderRadius: 16,
      borderWidth: 1,
      justifyContent: "center",
      minHeight: 56,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.lg,
    },
    entryButtonPrimary: {
      backgroundColor: palette.primary,
      borderColor: palette.primary,
    },
    entryButtonSecondary: {
      backgroundColor: palette.surface,
      borderColor: palette.border,
    },
    entryButtonGuest: {
      backgroundColor: "transparent",
      borderColor: "transparent",
      minHeight: 44,
      paddingVertical: spacing.sm,
    },
    entryButtonPressed: { opacity: 0.78 },
    entryButtonLabel: {
      flexShrink: 1,
      fontSize: 16,
      fontWeight: "600",
      lineHeight: 22,
      textAlign: "center",
    },
    entryButtonPrimaryLabel: { color: palette.onPrimary },
    entryButtonSecondaryLabel: { color: palette.textPrimary },
    entryButtonGuestLabel: { color: palette.primary },
    input: {
      backgroundColor: palette.surfaceInput,
      borderColor: palette.controlBorder,
      borderRadius: 10,
      borderWidth: 1,
      color: palette.textPrimary,
      height: 52,
      paddingHorizontal: 14,
      paddingVertical: 0,
      textAlignVertical: "center",
    },
    placeholder: { color: palette.textSecondary },
  });
