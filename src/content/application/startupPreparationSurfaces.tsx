import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppPreferences, useThemedStyles } from "../../preferences/appPreferencesContext";
import { spacing, typography } from "../../theme";
import type { AppColors } from "../../theme";
import { Button } from "../../components/Button";
import { ErrorState } from "../../components/ErrorState";
import { Screen } from "../../components/Screen";
import { StartupFrame } from "../../components/StartupFrame";
import { SettingsBottomSheet } from "../../components/SettingsBottomSheet";
import { AccountProfileTransitionLoadingState } from "../../application/account/AccountProfileTransitionLoadingState";
import { abandonUnavailableSessionCopy } from "./abandonUnavailableSessionDialog";
import { runtimeSelectors } from "../../testing/runtimeSelectors";

export function ContentBootstrapLoadingSkeleton({ status }: Readonly<{ status?: string }>) {
  return <View style={{ flex: 1 }} testID="content-bootstrap-loading-skeleton"><AccountProfileTransitionLoadingState showLogo status={status} /></View>;
}
// Every startup wait (storage, saved sign-in, content) renders this one surface; stages change only the status line.
export function StartupLoadingSurface({ testID, status, transition = false }: Readonly<{ testID?: string; status?: string; transition?: boolean }>) {
  return <StartupFrame testID={testID}>{transition ? <AccountProfileTransitionLoadingState /> : <ContentBootstrapLoadingSkeleton status={status} />}</StartupFrame>;
}
export function StartupUnavailableSurface({ title, description, reassurance, diagnosticCode, onRetry, testID }: Readonly<{ title: string; description: string; reassurance?: string; diagnosticCode?: string | null; onRetry: () => void; testID?: string }>) {
  const { t } = useTranslation("common");
  // The cause code is diagnostic only (no record data); only development builds show it.
  const details = typeof __DEV__ !== "undefined" && __DEV__ ? diagnosticCode ?? undefined : undefined;
  const footnote = details ? `${t("Diagnostic code")}: ${details}` : undefined;
  return <View style={{ flex: 1 }} testID={testID} accessibilityHint={details}><Screen><ErrorState actionLabel={t("Try again")} description={description} footnote={footnote} onActionPress={onRetry} reassurance={reassurance} title={title} /></Screen></View>;
}
export function ProfileTransitionSurface({ onRetry }: Readonly<{ onRetry?: () => void }>) {
  const { t } = useTranslation("account");
  return <Screen>{onRetry ? <View style={{ flex: 1 }} testID="profile-transition-required"><AccountProfileTransitionLoadingState /></View> : <AccountProfileTransitionLoadingState />}{onRetry ? <Button onPress={onRetry} testID="profile-transition-retry">{t("profileTransitionRetry")}</Button> : null}</Screen>;
}
export function UnavailableActiveSurface({ error, pending, onConfirm, onRetry }: Readonly<{ error?: string; pending: boolean; onConfirm: () => void; onRetry: () => void }>) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createUnavailableActiveStyles);
  const { colors: palette } = useAppPreferences();
  const [abandonSheetOpen, setAbandonSheetOpen] = useState(false);
  const copy = abandonUnavailableSessionCopy(t);
  const openSheet = () => setAbandonSheetOpen(true);
  const closeSheet = () => setAbandonSheetOpen(false);
  return <View style={{ flex: 1 }} testID={runtimeSelectors.content.unavailableActive()}><Screen edges={["top", "bottom"]} style={{ justifyContent: "center" }}>
    <View style={styles.copy}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("We can’t open this session")}</Text>
      <Text maxFontSizeMultiplier={2} style={styles.description}>{error ?? t("Some questions in your unfinished session are no longer available. Try again, or abandon it to start a new session.")}</Text>
    </View>
    <View style={styles.actions}>
      <Button disabled={pending} onPress={onRetry} testID={runtimeSelectors.content.unavailableActiveRetry()}>{t("Try again")}</Button>
      <Button labelStyle={{ color: palette.danger }} loading={pending} onPress={openSheet} testID={runtimeSelectors.content.unavailableActiveAbandon()} variant="secondary">{t("Abandon session")}</Button>
    </View>
    <SettingsBottomSheet closeLabel={t("Cancel")} onClose={closeSheet} title={copy.title} visible={abandonSheetOpen}>
      <View style={styles.sheetActions}>
        <Text maxFontSizeMultiplier={2} style={styles.sheetMessage}>{copy.message}</Text>
        <Button onPress={closeSheet} testID={runtimeSelectors.content.unavailableActiveKeep()}>{copy.keepLabel}</Button>
        <Button labelStyle={styles.dangerLabel} onPress={() => { closeSheet(); onConfirm(); }} testID={runtimeSelectors.content.unavailableActiveAbandonConfirm()} variant="secondary">{copy.abandonLabel}</Button>
      </View>
    </SettingsBottomSheet>
  </Screen></View>;
}

const createUnavailableActiveStyles = (palette: AppColors) => StyleSheet.create({
  copy: { alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  title: { ...typography.title, color: palette.textPrimary, textAlign: "center" },
  description: { ...typography.statusDescription, color: palette.textSecondary, textAlign: "center" },
  actions: { gap: spacing.md },
  sheetActions: { gap: spacing.md },
  sheetMessage: { ...typography.body, color: palette.textSecondary },
  dangerLabel: { color: palette.danger },
});
