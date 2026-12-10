import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { usePatternlyAccount } from "../../application/account/AccountSessionProvider";
import { Button, InfoBlock, Screen, ScreenHeader } from "../../components";
import { ROUTES } from "../../constants/routes";
import type { PrivacyRequestResponseDto } from "../../infrastructure/clients/PatternlyApiClientAdapter";
import type { RootStackParamList } from "../../navigation/types";
import { useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { radius, spacing, typography } from "../../theme";
import { clearGuestPrivacyDraft, loadGuestPrivacyDraft } from "./guestPrivacyDraft";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.PRIVACY_REQUEST_OPEN>;
type Step = "request" | "code" | "status";
type Session = Readonly<{ requestId: string; token: string; expiresAt: number }>;

/** Guest privacy request, second task: open an existing request (Request ID -> code -> status). */
export function GuestPrivacyRequestOpenScreen({ navigation, route }: Props) {
  const { t } = useTranslation("data");
  const { t: ts } = useTranslation("settings");
  const account = usePatternlyAccount();
  const styles = useThemedStyles(createStyles);
  const justSubmitted = route.params?.justSubmitted === true;
  const [step, setStep] = useState<Step>(justSubmitted ? "code" : "request");
  const [email, setEmail] = useState("");
  const [requestId, setRequestId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(justSubmitted ? t("guestPrivacy.pending") : null);
  const [response, setResponse] = useState<PrivacyRequestResponseDto | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const mounted = useRef(true);
  const operationActive = useRef(false);

  useEffect(() => {
    mounted.current = true;
    void loadGuestPrivacyDraft().then((draft) => {
      if (!mounted.current || !draft) return;
      setEmail((current) => current || draft.email);
      if (draft.requestId) setRequestId((current) => current || draft.requestId!);
    }).catch(() => { if (mounted.current) setMessage(t("guestPrivacy.storageUnavailable")); });
    return () => { mounted.current = false; };
  }, [t]);

  async function run(action: () => Promise<void>) {
    if (operationActive.current) return;
    operationActive.current = true;
    setBusy(true);
    setMessage(null);
    try { await action(); }
    catch { if (mounted.current) setMessage(t("guestPrivacy.storageUnavailable")); }
    finally { operationActive.current = false; if (mounted.current) setBusy(false); }
  }

  function failure(key: string) { if (mounted.current) setMessage(t(`privacyRequests.failures.${key}`)); }

  async function resend() {
    await run(async () => {
      const result = await account.resendGuestPrivacyCode(requestId.trim(), email.trim());
      if (!mounted.current) return;
      if (result.kind === "failure") { setMessage(t(`privacyRequests.failures.${result.failure}`)); return; }
      setMessage(t("guestPrivacy.pending"));
      setStep("code");
    });
  }

  async function readVerified(id: string, token: string) {
    const result = await account.readGuestPrivacyResponse(id, token);
    if (!mounted.current) return;
    if (result.kind === "failure") { failure(result.failure); return; }
    setResponse(result.value);
    setMessage(null);
  }

  async function verify() {
    await run(async () => {
      const result = await account.verifyGuestPrivacyCode(code.trim());
      if (!mounted.current) return;
      if (result.kind === "failure") { failure(result.failure); return; }
      const next = { requestId: result.value.requestId, token: result.value.sessionToken, expiresAt: Date.now() + 15 * 60 * 1000 };
      setSession(next);
      setRequestId(next.requestId);
      setCode("");
      setStep("status");
      let storageFailed = false;
      try { await clearGuestPrivacyDraft(); }
      catch { storageFailed = true; }
      await readVerified(next.requestId, next.token);
      if (storageFailed && mounted.current) setMessage(t("guestPrivacy.storageUnavailable"));
    });
  }

  async function refresh() {
    if (!session || Date.now() >= session.expiresAt) { setSession(null); setStep("request"); setResponse(null); setMessage(t("guestPrivacy.sessionExpired")); return; }
    await run(async () => readVerified(session.requestId, session.token));
  }

  const footer = step === "request"
    ? <Button disabled={!requestId.trim() || !email.trim()} loading={busy} onPress={() => { void resend(); }} style={styles.footerButton} testID="guest-privacy-resend">{t("guestPrivacy.resend")}</Button>
    : step === "code"
      ? <Button disabled={!code.trim()} loading={busy} onPress={() => { void verify(); }} style={styles.footerButton} testID="guest-privacy-verify">{t("guestPrivacy.verify")}</Button>
      : <Button loading={busy} onPress={() => { void refresh(); }} style={styles.footerButton} testID="guest-privacy-refresh">{t("guestPrivacy.refresh")}</Button>;

  return <Screen automaticallyAdjustKeyboardInsets backAction={{ onPress: () => navigation.goBack() }} edges={["top", "bottom"]} footer={footer} footerVariant="sticky">
    <ScreenHeader title={t("guestPrivacy.existingRequest")} />
    {step === "request" ? <>
      <View style={styles.field}>
        <Text style={styles.label}>{t("guestPrivacy.requestId")}</Text>
        <TextInput placeholderTextColor={styles.placeholder.color as string} accessibilityLabel={t("guestPrivacy.requestId")} autoCapitalize="none" autoCorrect={false} editable={!busy} onChangeText={setRequestId} style={styles.input} testID="guest-privacy-request-id" value={requestId} />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>{t("guestPrivacy.email")}</Text>
        <TextInput placeholderTextColor={styles.placeholder.color as string} accessibilityLabel={t("guestPrivacy.email")} autoCapitalize="none" autoComplete="email" editable={!busy} keyboardType="email-address" onChangeText={setEmail} style={styles.input} testID="guest-privacy-open-email" value={email} />
      </View>
      <Button onPress={() => { setMessage(null); setStep("code"); }} testID="guest-privacy-have-code" variant="secondary">{ts("guestPrivacyHaveCode")}</Button>
    </> : null}
    {step === "code" ? <View style={styles.field}>
      <Text style={styles.label}>{t("guestPrivacy.code")}</Text>
      <TextInput placeholderTextColor={styles.placeholder.color as string} accessibilityLabel={t("guestPrivacy.code")} autoCapitalize="none" autoComplete="sms-otp" autoCorrect={false} editable={!busy} onChangeText={setCode} style={styles.input} testID="guest-privacy-code" textContentType="oneTimeCode" value={code} />
    </View> : null}
    {step === "status" && response ? <InfoBlock body={response.response ?? t("privacyRequests.noResponse")} title={t(`privacyRequests.status.${response.request.status}`)} /> : null}
    {message ? <InfoBlock accessibilityAlert body={message} title={t("guestPrivacy.statusTitle")} tone="warning" /> : null}
  </Screen>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  field: { gap: spacing.xs },
  footerButton: { width: "100%" },
  placeholder: { color: palette.textMuted },
  input: { ...typography.body, backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, color: palette.textPrimary, padding: spacing.md },
  label: { ...typography.small, color: palette.textSecondary },
});
