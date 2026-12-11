import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import * as Google from "expo-auth-session/providers/google";
import Constants from "expo-constants";

import { Button, HoldToConfirmButton, InfoBlock, Screen, ScreenHeader } from "../../components";
import { usePatternlyAccount, type AccountCommandResult } from "../../application/account/AccountSessionProvider";
import { createRefreshHoldLifecycle, DELETION_AUTHORIZATION_TTL_MS, type RefreshHoldLifecycle } from "../../application/account/accountCommandGuards";
import type { FirebaseAuthCredentials } from "../../infrastructure/firebase/firebaseAuthClient";
import { getFirebaseGoogleClientId, readFirebaseClientConfiguration, type FirebaseClientConfiguration } from "../../infrastructure/firebase/publicConfig";
import { ROUTES } from "../../constants/routes";
import type { RootStackParamList } from "../../navigation/types";
import { useThemedStyles } from "../../preferences";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { getAccountSecurityErrorAfterEdit, getAccountSecurityErrorField } from "./accountSecurityFieldErrors";
import { readAccountSecurityRouteScreen } from "./accountSecurityRoute";
import { PasswordVisibilityButton } from "./PasswordVisibilityButton";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.ACCOUNT_SECURITY>;

export function AccountSecurityScreen(props: Props) {
  const screen = readAccountSecurityRouteScreen(props.route.params);
  if (!screen) return <UnavailableSecurityRoute navigation={props.navigation} />;
  return <SecurityForm key={screen} {...props} />;
}

function UnavailableSecurityRoute({ navigation }: Pick<Props, "navigation">) {
  const { t } = useTranslation("settings");
  return (
    <Screen backAction={{ onPress: () => navigation.goBack() }} edges={["top", "bottom"]}>
      <ScreenHeader title={t("securityOptionUnavailable")} />
      <InfoBlock body={t("securityOptionUnavailableDescription")} title={t("securityOptionUnavailable")} testID="security-route-unavailable" tone="warning" />
    </Screen>
  );
}

function SecurityForm({ route, navigation }: Props) {
  const mode = route.params.screen;
  const account = usePatternlyAccount();
  const accountRef = useRef(account);
  accountRef.current = account;
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("settings");
  const { t: ta } = useTranslation("account");
  const [password, setPassword] = useState("");
  const [nextValue, setNextValue] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [prepared, setPrepared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const busyRef = useRef(false);
  const epoch = useRef(0);
  const focused = useRef(true);
  const providerPrompt = useRef(false);
  const configuration = useRef(readFirebaseClientConfiguration()).current;
  const isLocalAndroidApp = Platform.OS === "android"
    && Constants.expoConfig?.android?.package === "com.lkurczab.patternly.local"
    && Constants.expoConfig?.extra?.patternlyRuntime === "smoke";
  const user = "user" in account.state ? account.state.user : null;
  const authenticated = account.state.kind === "authenticated";
  const usesPassword = user?.providers.includes("password") ?? false;
  const usesApple = !usesPassword && Platform.OS === "ios" && (user?.providers.includes("apple") ?? false);
  const usesGoogle = !usesPassword && !usesApple && (user?.providers.includes("google") ?? false);
  const title = mode === "delete" ? ta("deleteAccount") : t(mode === "email" ? "changeEmail" : mode === "export" ? "exportAuthentication" : mode === "privacy" ? "privacyAuthentication" : "changePassword");

  const revoke = useCallback(() => {
    epoch.current += 1;
    accountRef.current.revokeDeletionAuthorization();
    setPrepared(false);
  }, []);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      revoke();
      setPassword("");
      setNextValue("");
      setConfirmation("");
    };
  }, [revoke]));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      // The provider owns its external authentication sheet. Existing consent is
      // always revoked; an in-flight provider prompt has not issued consent yet.
      if (state !== "active") {
        if (!providerPrompt.current) revoke();
        else { accountRef.current.revokeDeletionAuthorization(); setPrepared(false); }
      }
    });
    return () => subscription.remove();
  }, [revoke]);
  useEffect(() => { revoke(); }, [user?.uid, revoke]);
  useEffect(() => {
    if (!prepared) return;
    const timeout = setTimeout(revoke, DELETION_AUTHORIZATION_TTL_MS);
    return () => clearTimeout(timeout);
  }, [prepared, revoke]);

  function edit(setter: (value: string) => void, value: string, editedField: string) {
    revoke();
    setter(value);
    setFailure((previous) => getAccountSecurityErrorAfterEdit({ failure: previous, mode, usesPassword, editedField }));
    setSuccess(null);
  }

  async function run(operation: () => Promise<AccountCommandResult>, onSuccess: (result: Extract<AccountCommandResult, { kind: "success" }>) => void, externalProvider = false) {
    if (busyRef.current || !focused.current) return;
    Keyboard.dismiss();
    busyRef.current = true;
    providerPrompt.current = externalProvider;
    const current = epoch.current;
    setBusy(true);
    setFailure(null);
    setSuccess(null);
    try {
      const result = await operation();
      if (!focused.current || current !== epoch.current) return;
      if (result.kind === "failure") setFailure(result.failure);
      else onSuccess(result);
    } catch {
      if (focused.current && current === epoch.current) setFailure("remoteFailure");
    } finally {
      providerPrompt.current = false;
      busyRef.current = false;
      if (focused.current) setBusy(false);
    }
  }

  function submit(credentials: FirebaseAuthCredentials) {
    if (!authenticated || !focused.current) return;
    const requestedEmail = mode === "email" ? nextValue.trim().toLowerCase() : "";
    const requestedUid = mode === "email" ? user?.uid ?? null : null;
    if (mode === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(requestedEmail)) { setFailure("invalidEmail"); return; }
    if (mode === "email" && requestedUid === null) { setFailure("providerUnavailable"); return; }
    if (mode === "password" && nextValue !== confirmation) { setFailure("passwordMismatch"); return; }
    revoke();
    void run(() => mode === "delete" ? account.prepareDeletion(credentials)
      : mode === "export" || mode === "privacy" ? account.reauthenticateForExport(credentials)
      : mode === "email" ? account.requestEmailChange(credentials, requestedEmail)
      : account.changePassword(credentials, nextValue), (result) => {
      setPassword("");
      if (mode === "delete" && result.next === "deletionAuthorized") setPrepared(true);
      else if ((mode === "export" || mode === "privacy") && result.next === "authenticated") navigation.goBack();
      else if (mode === "email" && result.next === "verificationSent" && requestedUid !== null) navigation.replace(ROUTES.ACCOUNT_EMAIL_CHANGE_PENDING, { requestedEmail, uid: requestedUid });
      else if (mode === "password" && result.next === "authenticated") { setNextValue(""); setConfirmation(""); setSuccess("passwordChanged"); }
      else setFailure("remoteFailure");
    }, credentials.kind !== "password");
  }

  const pendingDeletion = authenticated && account.state.accountData.lastFailureCode !== "reauthenticationRequired" && (account.state.accountData.status === "remoteDeletionPending" || account.state.accountData.status === "localCleanupPending");
  const blocked = busy || !authenticated;
  const errorField = getAccountSecurityErrorField({ failure, mode, usesPassword });
  const fieldErrorMessage = errorField === "security-new-email"
    ? t(failure === "emailUnavailable" ? "emailChangeAddressUnavailable" : "emailChangeAddressError")
    : failure === "passwordMismatch"
      ? ta("passwordMismatch")
    : failure === "weakPassword"
      ? ta("weakPassword")
      : t("emailChangePasswordError");
  const field = (label: string, value: string, setter: (value: string) => void, id: string, secret: boolean) => (
    <SecurityField
      blocked={blocked}
      errorField={errorField}
      errorMessage={fieldErrorMessage}
      hideLabel={ta("hidePassword")}
      hint={id === "security-new-password" ? ta("weakPassword") : undefined}
      id={id}
      label={label}
      onChange={(next) => edit(setter, next, id)}
      onFocus={revoke}
      placeholder={secret ? id === "security-password" ? ta("enterPassword") : undefined : ta("enterEmail")}
      secret={secret}
      showLabel={ta("showPassword")}
      value={value}
    />
  );
  const showForm = authenticated && !pendingDeletion && !(mode === "password" && !usesPassword);
  const actionLabel = usesApple ? t("verifyApple") : t(mode === "delete" ? "deleteMyAccount" : mode === "export" || mode === "privacy" ? "verifyIdentity" : mode === "email" ? "changeEmail" : "changePassword");
  const actionVariant = mode === "delete" ? "destructive" : "primary";
  const googleVerification = !isLocalAndroidApp && usesGoogle && configuration.kind === "configured" && getFirebaseGoogleClientId(configuration.value, Platform.OS) ? configuration.value : null;
  // UI-47 / UI-30: one primary action, short content -> the action sits in the sticky footer.
  const footer = authenticated && pendingDeletion
    ? <Button disabled={busy} loading={busy} onPress={() => { void run(() => account.retryPendingDeletion(), () => {}); }} testID="security-delete-retry">{t("retryDeletion")}</Button>
    : !showForm ? null
    : prepared ? mode === "delete" ? <HoldToConfirmButton accessibilityLabel={t("holdDelete")} disabled={blocked} hint={t("holdDeleteHint")} loading={busy} onConfirm={() => { setPrepared(false); void run(() => account.deleteAccount(), () => {}); }} testID="security-delete-hold">{t("holdDelete")}</HoldToConfirmButton> : null
    : googleVerification ? <GoogleVerification configuration={googleVerification} disabled={blocked} holdAccountIdentityRefresh={account.holdAccountIdentityRefresh} onCredential={submit} onFailure={() => { if (focused.current) setFailure("providerUnavailable"); }} variant={actionVariant} />
    : usesPassword || usesApple ? <Button dimmedWhenDisabled disabled={blocked || (usesPassword && password.length === 0)} loading={busy} onPress={() => submit(usesPassword ? { kind: "password", password } : { kind: "apple" })} testID="security-submit" variant={actionVariant}>{actionLabel}</Button>
    : null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
      <Screen backAction={{ onPress: () => { Keyboard.dismiss(); revoke(); navigation.goBack(); } }} edges={["top", "bottom"]} footer={footer} footerVariant="sticky">
        <ScreenHeader title={title} />
        {failure && errorField === null && mode !== "delete" ? <InfoBlock accessibilityAlert body={mode === "export" || mode === "privacy" ? t("exportAuthenticationFailed") : ta(failure === "invalidEmail" ? "emailFormatError" : failure)} title={title} tone="warning" testID={`security-error-${failure}`} /> : null}
        {mode === "email" && account.refreshAccountIdentityFailure ? <InfoBlock accessibilityAlert body={ta(account.refreshAccountIdentityFailure)} title={t("changeEmail")} tone="warning" testID="security-refresh-error" /> : null}
        {success ? <InfoBlock accessibilityAlert body={t(success)} title={title} testID="security-success" /> : null}
        {mode === "delete" ? !prepared ? <View style={styles.deleteWarning} testID="security-delete-warning">
          <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.deleteWarningTitle}>{t("deletePermanent")}</Text>
          <Text maxFontSizeMultiplier={2} style={styles.body}>{t("deleteConsequences")}</Text>
        </View> : null : <Text maxFontSizeMultiplier={2} style={styles.body}>{t(mode === "email" ? "emailChangeIntro" : mode === "export" ? "exportAuthenticationIntro" : mode === "privacy" ? "privacyAuthenticationIntro" : "passwordChangeIntro")}</Text>}
        {!authenticated ? <InfoBlock body={account.state.kind === "deleting" ? ta("deletionPendingDescription") : ta("providerUnavailable")} title={title} testID="security-unavailable" /> : pendingDeletion ? <InfoBlock body={ta("deletionPendingDescription")} title={ta("deleting")} /> : mode === "password" && !usesPassword ? <InfoBlock body={t("providerPassword")} title={title} testID="security-provider-password" /> : <>
          {mode === "email" && usesPassword && !prepared ? field(t("currentPassword"), password, setPassword, "security-password", true) : null}
          {mode === "email" ? field(t("newEmail"), nextValue, setNextValue, "security-new-email", false) : null}
          {mode === "password" && usesPassword && !prepared ? field(t("currentPassword"), password, setPassword, "security-password", true) : null}
          {mode === "password" ? <>{field(t("newPassword"), nextValue, setNextValue, "security-new-password", true)}{field(t("confirmNewPassword"), confirmation, setConfirmation, "security-confirm-password", true)}</> : null}
          {mode !== "password" && mode !== "email" && usesPassword && !prepared ? field(t(mode === "delete" ? "password" : "currentPassword"), password, setPassword, "security-password", true) : null}
          {!prepared && !googleVerification && !usesPassword && !usesApple ? <InfoBlock body={ta("providerUnavailable")} title={title} /> : null}
          {mode === "delete" && failure && errorField === null ? <Text accessibilityLiveRegion="polite" accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.inlineError} testID={`security-error-${failure}`}>{failure === "pendingSyncRequiresNetwork" ? t("deletePendingSync") : ta(failure)}</Text> : null}
        </>}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function SecurityField({ blocked, errorField, errorMessage, hideLabel, hint, id, label, onChange, onFocus, placeholder, secret, showLabel, value }: Readonly<{ blocked: boolean; errorField: string | null; errorMessage: string; hideLabel: string; hint?: string; id: string; label: string; onChange: (value: string) => void; onFocus: () => void; placeholder?: string; secret: boolean; showLabel: string; value: string }>) {
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);
  const input = (
    <TextInput accessibilityHint={errorField === id ? errorMessage : hint} accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} editable={!blocked} keyboardType={secret ? "default" : "email-address"} maxFontSizeMultiplier={2} onChangeText={onChange} onFocus={onFocus} onSubmitEditing={Keyboard.dismiss} placeholder={placeholder} placeholderTextColor={styles.placeholder.color as string} returnKeyType="done" secureTextEntry={secret && !visible} style={[styles.input, secret ? styles.passwordInput : null, errorField === id && styles.inputError]} testID={id} textContentType={secret ? id === "security-password" ? "password" : "newPassword" : "emailAddress"} value={value} />
  );
  return (
    <View style={styles.field}>
      <Text maxFontSizeMultiplier={2} style={styles.label}>{label}</Text>
      {secret ? <View style={styles.passwordField}>
        {input}
        <PasswordVisibilityButton hideLabel={hideLabel} onToggle={() => setVisible((current) => !current)} showLabel={showLabel} testID={`${id}-visibility`} visible={visible} />
      </View> : input}
      {hint && errorField !== id ? <Text maxFontSizeMultiplier={2} style={styles.hint} testID={`${id}-hint`}>{hint}</Text> : null}
      {errorField === id ? <Text selectable accessibilityLabel={`${label}. ${errorMessage}`} accessibilityLiveRegion="polite" accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.fieldError} testID={`${id}-error`}>{errorMessage}</Text> : null}
    </View>
  );
}

function GoogleVerification({ configuration, disabled, holdAccountIdentityRefresh, onCredential, onFailure, variant }: Readonly<{ configuration: FirebaseClientConfiguration; disabled: boolean; variant: "primary" | "destructive"; holdAccountIdentityRefresh: () => () => void; onCredential: (credentials: FirebaseAuthCredentials) => void; onFailure: () => void }>) {
  const { t } = useTranslation("settings");
  const [request, , prompt] = Google.useIdTokenAuthRequest({ androidClientId: configuration.googleAndroidClientId, iosClientId: configuration.googleIosClientId, webClientId: configuration.googleWebClientId, selectAccount: true }, { scheme: "com.lkurczab.patternly" });
  const [prompting, setPrompting] = useState(false);
  const promptRef = useRef(false);
  const refreshHoldLifecycleRef = useRef<RefreshHoldLifecycle | null>(null);
  if (refreshHoldLifecycleRef.current === null) refreshHoldLifecycleRef.current = createRefreshHoldLifecycle(holdAccountIdentityRefresh);
  const refreshHoldLifecycle = refreshHoldLifecycleRef.current;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      refreshHoldLifecycle.release();
    };
  }, [refreshHoldLifecycle]);
  return <Button disabled={disabled || !request || prompting} loading={prompting} onPress={() => {
    if (promptRef.current) return;
    refreshHoldLifecycle.acquire();
    promptRef.current = true;
    setPrompting(true);
    void Promise.resolve().then(() => prompt()).then((result) => {
      if (!mounted.current) return;
      if (result.type === "success" && result.params.id_token) {
        try {
          onCredential({ kind: "google", idToken: result.params.id_token });
        } finally {
          refreshHoldLifecycle.release();
        }
      } else {
        refreshHoldLifecycle.release();
        if (result.type === "error" || result.type === "success") onFailure();
      }
    }).catch(() => {
      refreshHoldLifecycle.release();
      if (mounted.current) onFailure();
    }).finally(() => {
      refreshHoldLifecycle.release();
      promptRef.current = false;
      if (mounted.current) setPrompting(false);
    });
  }} testID="security-google-verify" variant={variant}>{t("verifyGoogle")}</Button>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  flex: { flex: 1 },
  field: { gap: spacing.sm },
  label: { ...typography.caption, color: palette.textPrimary },
  body: { ...typography.body, color: palette.textMuted },
  deleteWarning: { gap: spacing.xs },
  deleteWarningTitle: { ...typography.body, color: palette.textPrimary, fontWeight: "700" },
  inlineError: { ...typography.caption, color: palette.danger, borderColor: palette.danger, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  input: { ...typography.body, color: palette.textPrimary, backgroundColor: palette.surface, borderColor: palette.controlBorder, borderWidth: 1, borderRadius: radius.md, minHeight: 52, padding: spacing.md },
  passwordField: { minWidth: 0, position: "relative" },
  passwordInput: { paddingRight: 56 },
  placeholder: { color: palette.textMuted },
  inputError: { borderColor: palette.danger },
  fieldError: { ...typography.caption, color: palette.danger },
  hint: { ...typography.caption, color: palette.textMuted },
});
