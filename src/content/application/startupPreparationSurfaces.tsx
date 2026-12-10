import { Alert, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useAppPreferences, useThemedStyles } from "../../preferences/appPreferencesContext";
import { spacing, typography } from "../../theme";
import type { AppColors } from "../../theme";
import { Button } from "../../components/Button";
import { ErrorState } from "../../components/ErrorState";
import { Screen } from "../../components/Screen";
import { AccountProfileTransitionLoadingState } from "../../application/account/AccountProfileTransitionLoadingState";
import { presentAbandonUnavailableSessionDialog } from "./abandonUnavailableSessionDialog";
import { runtimeSelectors } from "../../testing/runtimeSelectors";

export function ContentBootstrapLoadingSkeleton() {
  return <View style={{ flex: 1 }} testID="content-bootstrap-loading-skeleton"><AccountProfileTransitionLoadingState showLogo /></View>;
}
export function StartupLoadingSurface({ testID, contentSkeleton = false, center = false, transition = false }: Readonly<{ testID?: string; contentSkeleton?: boolean; center?: boolean; transition?: boolean }>) {
  return <Screen edges={["top", "bottom"]} style={center ? { justifyContent: "center" } : undefined}><View style={{ flex: 1 }} testID={testID}>{contentSkeleton ? <ContentBootstrapLoadingSkeleton /> : <AccountProfileTransitionLoadingState showLogo={!transition} />}</View></Screen>;
}
export function StartupUnavailableSurface({ title, description, reassurance, diagnosticCode, onRetry, testID }: Readonly<{ title: string; description: string; reassurance?: string; diagnosticCode?: string | null; onRetry: () => void; testID?: string }>) {
  const { t } = useTranslation("common");
  // The cause code is diagnostic only (no record data); it stays visible in
  // small print so a timeout and a storage failure are distinguishable in reports.
  const footnote = diagnosticCode ? `${t("Diagnostic code")}: ${diagnosticCode}` : undefined;
  return <View style={{ flex: 1 }} testID={testID} accessibilityHint={diagnosticCode ?? undefined}><Screen><ErrorState actionLabel={t("Try again")} description={description} footnote={footnote} onActionPress={onRetry} reassurance={reassurance} title={title} /></Screen></View>;
}
export function ProfileTransitionSurface({ onRetry }: Readonly<{ onRetry?: () => void }>) {
  const { t } = useTranslation("account");
  return <Screen>{onRetry ? <View style={{ flex: 1 }} testID="profile-transition-required"><AccountProfileTransitionLoadingState /></View> : <AccountProfileTransitionLoadingState />}{onRetry ? <Button onPress={onRetry} testID="profile-transition-retry">{t("profileTransitionRetry")}</Button> : null}</Screen>;
}
export function UnavailableActiveSurface({ error, pending, onConfirm, onRetry }: Readonly<{ error?: string; pending: boolean; onConfirm: () => void; onRetry: () => void }>) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createUnavailableActiveStyles);
  const { colors: palette } = useAppPreferences();
  const ask = () => presentAbandonUnavailableSessionDialog({ alert: (title, message, buttons) => Alert.alert(title, message, buttons.map((button) => ({ ...button }))), onConfirm, t });
  return <View style={{ flex: 1 }} testID={runtimeSelectors.content.unavailableActive()}><Screen edges={["top", "bottom"]} style={{ justifyContent: "center" }}>
    <View style={styles.copy}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("We can’t open this session")}</Text>
      <Text maxFontSizeMultiplier={2} style={styles.description}>{error ?? t("Some questions in your unfinished session are no longer available. Try again, or abandon it to start a new session.")}</Text>
    </View>
    <View style={styles.actions}>
      <Button disabled={pending} onPress={onRetry} testID={runtimeSelectors.content.unavailableActiveRetry()}>{t("Try again")}</Button>
      <Button labelStyle={{ color: palette.danger }} loading={pending} onPress={ask} testID={runtimeSelectors.content.unavailableActiveAbandon()} variant="secondary">{t("Abandon session")}</Button>
    </View>
  </Screen></View>;
}

const createUnavailableActiveStyles = (palette: AppColors) => StyleSheet.create({
  copy: { alignItems: "center", gap: spacing.md, marginBottom: spacing.xl },
  title: { ...typography.title, color: palette.textPrimary, textAlign: "center" },
  description: { ...typography.statusDescription, color: palette.textSecondary, textAlign: "center" },
  actions: { gap: spacing.md },
});
