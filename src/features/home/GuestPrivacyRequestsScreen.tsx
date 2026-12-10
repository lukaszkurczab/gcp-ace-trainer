import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import * as Crypto from "expo-crypto";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { usePatternlyAccount } from "../../application/account/AccountSessionProvider";
import { Button, ChoiceRow, Icon, InfoBlock, ListRow, Screen, ScreenHeader } from "../../components";
import type { PrivacyRequestRightDto } from "../../infrastructure/clients/PatternlyApiClientAdapter";
import { useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { radius, spacing, typography } from "../../theme";
import { loadGuestPrivacyDraft, saveGuestPrivacyDraft, type GuestPrivacyDraft } from "./guestPrivacyDraft";

const RIGHTS: readonly PrivacyRequestRightDto[] = ["access", "rectification", "erasure", "restriction", "objection", "portability", "consent_withdrawal"];

export function GuestPrivacyRequestsScreen({ onBack, onOpenRequest }: Readonly<{ onBack: () => void; onOpenRequest: (justSubmitted: boolean) => void }>) {
  const { t } = useTranslation("data");
  const { t: ts } = useTranslation("settings");
  const account = usePatternlyAccount();
  const styles = useThemedStyles(createStyles);
  const [email, setEmail] = useState("");
  const [right, setRight] = useState<PrivacyRequestRightDto>("access");
  const [narrative, setNarrative] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pendingDraft = useRef<GuestPrivacyDraft | null>(null);
  const mounted = useRef(true);
  const operationActive = useRef(false);

  useEffect(() => {
    mounted.current = true;
    void loadGuestPrivacyDraft().then((draft) => {
      if (!mounted.current) return;
      setStorageReady(true);
      if (!draft) return;
      pendingDraft.current = draft;
      setEmail(draft.email);
      setRight(draft.right);
      setNarrative(draft.narrative ?? "");
    }).catch(() => { if (mounted.current) setMessage(t("guestPrivacy.storageUnavailable")); });
    return () => { mounted.current = false; };
  }, [t]);

  // The open-request screen may have verified (and cleared) the draft while this screen was in the background.
  useFocusEffect(useCallback(() => {
    if (!storageReady) return;
    void loadGuestPrivacyDraft().then((draft) => { if (mounted.current) pendingDraft.current = draft; }).catch(() => undefined);
  }, [storageReady]));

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

  async function submit() {
    await run(async () => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(normalizedEmail)) { setMessage(t("guestPrivacy.invalidEmail")); return; }
      const normalizedNarrative = narrative.trim();
      const previous = pendingDraft.current;
      const matches = previous?.email === normalizedEmail && previous.right === right && (previous.narrative ?? "") === normalizedNarrative;
      const draft: GuestPrivacyDraft = {
        clientRequestId: matches ? previous.clientRequestId : Crypto.randomUUID(), email: normalizedEmail, right,
        ...(normalizedNarrative ? { narrative: normalizedNarrative } : {}),
        ...(matches && previous.requestId ? { requestId: previous.requestId } : {}),
      };
      await saveGuestPrivacyDraft(draft);
      pendingDraft.current = draft;
      const result = await account.createGuestPrivacyRequest({ clientRequestId: draft.clientRequestId, email: draft.email, right: draft.right, ...(draft.narrative ? { narrative: draft.narrative } : {}), reportSubmissionIds: [] });
      if (!mounted.current) return;
      if (result.kind === "failure") { failure(result.failure); return; }
      const accepted = { ...draft, requestId: result.value };
      await saveGuestPrivacyDraft(accepted);
      pendingDraft.current = accepted;
      onOpenRequest(true);
    });
  }

  return <Screen automaticallyAdjustKeyboardInsets backAction={{ onPress: onBack }} edges={["top", "bottom"]}>
    <ScreenHeader title={t("privacyRequests.title")} />
    <InfoBlock body={t("guestPrivacy.intro")} title={t("guestPrivacy.title")} />
    <View style={styles.field}>
      <Text style={styles.label}>{t("guestPrivacy.email")}</Text>
      <TextInput placeholderTextColor={styles.placeholder.color as string} accessibilityLabel={t("guestPrivacy.email")} autoCapitalize="none" autoComplete="email" editable={!busy} keyboardType="email-address" onChangeText={setEmail} style={styles.input} testID="guest-privacy-email" value={email} />
    </View>
    <View style={styles.field}>
      <Text style={styles.label}>{ts("guestPrivacyRightLabel")}</Text>
      <View accessibilityRole="radiogroup" style={styles.choices}>{RIGHTS.map((value) => <ChoiceRow detail={t(`privacyRequests.rightDetails.${value}`)} key={value} onPress={() => setRight(value)} selected={right === value} title={t(`privacyRequests.rights.${value}`)} />)}</View>
    </View>
    <View style={styles.field}>
      <Text style={styles.label}>{t("privacyRequests.narrativeLabel")}</Text>
      <TextInput placeholderTextColor={styles.placeholder.color as string} accessibilityLabel={t("privacyRequests.narrativeLabel")} editable={!busy} maxLength={2000} multiline onChangeText={setNarrative} style={[styles.input, styles.narrative]} testID="guest-privacy-narrative" value={narrative} />
    </View>
    <Button disabled={!storageReady} loading={busy} onPress={() => { void submit(); }} testID="guest-privacy-submit">{t("privacyRequests.submit")}</Button>
    <ListRow onPress={() => onOpenRequest(false)} testID="guest-privacy-have-request" title={ts("guestPrivacyHaveRequestId")} trailing={<Icon name="chevron-right" size={20} />} variant="grouped" />
    {message ? <InfoBlock accessibilityAlert body={message} title={t("guestPrivacy.statusTitle")} tone="warning" /> : null}
  </Screen>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  choices: { gap: spacing.sm },
  field: { gap: spacing.xs },
  placeholder: { color: palette.textMuted },
  input: { ...typography.body, backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.md, borderWidth: 1, color: palette.textPrimary, padding: spacing.md },
  label: { ...typography.small, color: palette.textSecondary },
  narrative: { minHeight: 96, textAlignVertical: "top" },
});
