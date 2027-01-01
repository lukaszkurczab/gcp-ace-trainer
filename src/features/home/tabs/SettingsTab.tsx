import { useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { showSheetDialog } from "../../../components/SheetDialog";
import { useTranslation } from "react-i18next";

import { Button, IconTile, InfoBlock, SettingsGroup, SettingsNavigationRow, SkeletonShape, TabScreenName, useSkeletonGlassMotion } from "../../../components";
import { usePatternlyAccount, type AccountCommandResult } from "../../../application/account/AccountSessionProvider";
import { useAppPreferences, useThemedStyles } from "../../../preferences";
import { radius, spacing, typography, type AppColors } from "../../../theme";
import { hasPremiumTestingAccess, setPremiumTestingAccess } from "../../../application/premiumTesting";
import { isPatternlyBackendE2eConfigured } from "../../../infrastructure/clients/patternlyBackendRuntime";
import { isPatternlyPremiumTestingRuntime } from "../../../infrastructure/runtime/runtimeMode";
import packageJson from "../../../../package.json";
import { useAccountCommand } from "../../account/useAccountCommand";
import type { SettingsAccountPresentation } from "./settingsAccountPresentation";
import { LANGUAGE_SETTINGS_OPTIONS } from "../languageSettingsModel";

type SettingsTabProps = {
  account: SettingsAccountPresentation;
  onOpenSecurity: (screen: "email" | "password" | "delete") => void;
  onOpenAppearance: () => void;
  onOpenAccount: () => void;
  onOpenBackendDiagnostics: () => void;
  onOpenGoal: () => void;
  onOpenLanguage: () => void;
  onOpenLegalInformation: () => void;
  onOpenNotifications: () => void;
  onOpenPremium: () => void;
  onOpenYourData: () => void;
  onSignOut: () => Promise<AccountCommandResult>;
};

export function SettingsLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("settings");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const motion = useSkeletonGlassMotion();
  const groupRows = [2, 3, 2] as const;

  return (
    <View
      accessibilityLabel={tCommon("Loading settings")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.settingsLoading}
      testID="settings-loading-skeleton"
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.settingsLoadingShapes}>
        <View style={styles.settingsLoadingIdentity}>
          <SkeletonShape motion={motion} style={styles.settingsLoadingIdentityIcon} />
          <View style={styles.settingsLoadingIdentityCopy}>
            <SkeletonShape motion={motion} style={[styles.settingsLoadingLine, styles.settingsLoadingIdentityTitle, { height: 12 * textScale }]} />
            <SkeletonShape motion={motion} style={[styles.settingsLoadingLine, styles.settingsLoadingIdentityDetail, { height: 15 * textScale }]} />
          </View>
        </View>
        <SkeletonShape motion={motion} style={styles.settingsLoadingAccountAction} />
        <View style={styles.settingsLoadingGroups}>
          {groupRows.map((rowCount, group) => (
            <View key={group} style={styles.settingsLoadingGroup}>
              <SkeletonShape motion={motion} style={[styles.settingsLoadingGroupTitle, { height: 12 * textScale }]} />
              <View style={styles.settingsLoadingCard}>
                {Array.from({ length: rowCount }, (_, row) => (
                  <View key={row} style={styles.settingsLoadingRow}>
                    <SkeletonShape motion={motion} style={styles.settingsLoadingIcon} />
                    <View style={styles.settingsLoadingRowCopy}>
                      <SkeletonShape motion={motion} style={[styles.settingsLoadingLine, styles.settingsLoadingRowTitle, { height: 15 * textScale }]} />
                      <SkeletonShape motion={motion} style={[styles.settingsLoadingLine, styles.settingsLoadingRowDetail, { height: 12 * textScale }]} />
                    </View>
                    <SkeletonShape motion={motion} style={styles.settingsLoadingChevron} />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}



export function SettingsTab({
  account,
  onOpenSecurity,
  onOpenAppearance,
  onOpenAccount,
  onOpenBackendDiagnostics,
  onOpenGoal,
  onOpenLanguage,
  onOpenLegalInformation,
  onOpenNotifications,
  onOpenPremium,
  onOpenYourData,
  onSignOut,
}: SettingsTabProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const { appearance, colors, language } = useAppPreferences();
  const { t } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");
  const { t: tAccount } = useTranslation("account");
  const { t: tAppearance } = useTranslation("appearance");
  const [signOutFailure, setSignOutFailure] = useState<string | null>(null);
  const { busyAction, runCommand } = useAccountCommand();
  const text = {
    appearance: t("appearance"),
    language: t("language"),
    account: t("account"),
    accountDetail: t("accountDetail"),
    guestAccountDetail: t("guestAccountDetail"),
    signedOutAccount: t("signedOutAccount"),
    signedOutAccountDetail: t("signedOutAccountDetail"),
    accountAttention: t("accountAttention"),
    accountAttentionDetail: t("accountAttentionDetail"),
    verificationPending: t("verificationPending"),
    verificationPendingDetail: t("verificationPendingDetail"),
    guestAccessBlocked: t("guestAccessBlocked"),
    guestAccessBlockedDetail: t("guestAccessBlockedDetail"),
    accountUnavailable: t("accountUnavailable"),
    accountUnavailableDetail: t("accountUnavailableDetail"),
    accountOffline: t("accountOffline"),
    accountOfflineDetail: t("accountOfflineDetail"),
    accountBusyDetail: t("accountBusyDetail"),
    signOut: t("signOut"),
    signOutConfirmTitle: t("signOutConfirmTitle"),
    signOutConfirmBody: t("signOutConfirmBody"),
    cancel: tCommon("Cancel"),
    signOutErrorTitle: t("signOutErrorTitle"),
    appSettings: t("appSettings"),
    data: t("data"),
    dataPrivacy: t("dataPrivacy"),
    developerVerification: t("developerVerification"),
    backendDiagnostics: t("backendDiagnostics"),
    backendDiagnosticsDetail: t("backendDiagnosticsDetail"),
    premiumTesting: t("premiumTesting"),
    premiumTestingDetail: t("premiumTestingDetail"),
    premiumTestingEnabled: t("premiumTestingEnabled"),
    premiumTestingDisabled: t("premiumTestingDisabled"),
    premiumTitle: t("premiumTitle"),
    learning: t("learning"),
    goal: t("goal"),
    legal: t("legal"),
    reminders: t("reminders"),
    version: t("version"),
  };
  const backendDiagnosticsConfigured = isPatternlyBackendE2eConfigured();
  const premiumTestingAvailable = isPatternlyPremiumTestingRuntime();
  const [premiumTestingEnabled, setPremiumTestingEnabled] = useState(false);
  const metadata = appMetadata(text.version);
  const isResumeRequiredSignOutFailure = signOutFailure === "pendingSyncRequiresNetwork" && account.accountDataStatus === "resumeRequired";

  useEffect(() => {
    if (premiumTestingAvailable) setPremiumTestingEnabled(hasPremiumTestingAccess());
  }, [premiumTestingAvailable]);

  function togglePremiumTestingAccess(): void {
    const next = !premiumTestingEnabled;
    setPremiumTestingAccess(next);
    setPremiumTestingEnabled(next);
  }

  function confirmSignOut(): void {
    if (!account.canSignOut) return;
    showSheetDialog(text.signOutConfirmTitle, text.signOutConfirmBody, [
      { text: text.cancel, style: "cancel" },
      { text: text.signOut, onPress: signOut },
    ]);
  }

  function signOut(): void {
    if (!account.canSignOut) return;
    setSignOutFailure(null);
    runCommand("signOut", onSignOut, (result) => {
      setSignOutFailure(result.kind === "failure" ? result.failure : null);
    });
  }

  const accountTitle = account.status === "guest"
    ? text.signedOutAccount
    : account.status === "signedOut"
      ? text.signedOutAccount
      : account.status === "verificationPending"
        ? text.verificationPending
          : account.status === "guestAccessBlocked"
            ? text.guestAccessBlocked
            : account.status === "localOffline"
              ? text.accountOffline
            : account.status === "attention"
            ? text.accountAttention
            : account.status === "unavailable"
              ? text.accountUnavailable
              : text.account;
  const accountDetail = account.status === "guest"
    ? text.guestAccountDetail
    : account.status === "signedOut"
      ? text.signedOutAccountDetail
      : account.status === "verificationPending"
        ? text.verificationPendingDetail
      : account.status === "guestAccessBlocked"
        ? text.guestAccessBlockedDetail
        : account.status === "localOffline"
          ? text.accountOfflineDetail
        : account.status === "attention"
            ? text.accountAttentionDetail
            : account.status === "unavailable"
              ? text.accountUnavailableDetail
              : account.status === "busy"
                ? text.accountBusyDetail
                : text.accountDetail;
  const languageOption = LANGUAGE_SETTINGS_OPTIONS.find((option) => option.value === language);
  const languageValue = languageOption?.endonym ?? t(languageOption?.labelKey ?? "languageSystem");

  return (
    // A new text size remounts the content: iOS keeps the old text measurements and clips the labels.
    <View key={`settings:${fontScale}`} style={styles.page} testID="settings-screen">
      <TabScreenName title={text.appSettings} />
      <View style={styles.identity} testID="settings-identity">
        <IconTile name="user" tone="settings" />
        <View style={styles.identityCopy}>
          <Text maxFontSizeMultiplier={2} style={styles.identityTitle}>{account.status === "guest" || account.status === "signedOut" ? t("guestIdentity") : account.canSignOut || account.email ? tAccount("accountSignedInAs") : accountTitle}</Text>
          {account.email || account.providerLabel ? <Text selectable maxFontSizeMultiplier={2} style={styles.identityEmail}>{account.email ?? account.providerLabel}</Text> : null}
          {account.status !== "authenticated" ? <Text maxFontSizeMultiplier={2} style={styles.identityDetail}>{accountDetail}</Text> : null}
        </View>
      </View>
      {account.status !== "authenticated" && account.canOpenAccount ? <Button onPress={onOpenAccount} testID="settings-account-entry" variant="secondary">{accountTitle}</Button> : null}

      {signOutFailure ? isResumeRequiredSignOutFailure ? (
        <InfoBlock accessibilityAlert body={tAccount("resumeRequiredDescription")} title={tAccount("resumeRequired")} testID="settings-sign-out-resume-required" tone="warning" />
      ) : (
        <InfoBlock accessibilityAlert body={tAccount(signOutFailure)} title={text.signOutErrorTitle} testID="settings-sign-out-error" tone="warning" />
      ) : null}

      <View style={styles.content}>
        <SettingsGroup dividers title={t("preferences")} titleGap={spacing.md}>
          <SettingsNavigationRow
            icon="moon-half"
            onPress={onOpenAppearance}
            testID="settings-appearance"
            title={text.appearance}
            value={tAppearance(appearance)}
          />
          <SettingsNavigationRow
            icon="globe"
            onPress={onOpenLanguage}
            testID="settings-language"
            title={text.language}
            value={languageValue}
          />
        </SettingsGroup>

        <SettingsGroup dividers title={text.learning} titleGap={spacing.md}>
          <SettingsNavigationRow
            icon="flag"
            onPress={onOpenGoal}
            testID="settings-goal"
            title={text.goal}
          />
          <SettingsNavigationRow
            icon="bell"
            onPress={onOpenNotifications}
            testID="settings-notifications"
            title={text.reminders}
          />
        </SettingsGroup>

        <SettingsGroup dividers title={t("accountSubscription")} titleGap={spacing.md}>
          <SettingsNavigationRow
            icon="sparkle"
            onPress={onOpenPremium}
            testID="settings-premium"
            title={text.premiumTitle}
          />
          {account.canManageAccount ? <SettingsNavigationRow disabled={busyAction !== null} icon="user" onPress={() => onOpenSecurity("email")} testID="settings-email" title={t("changeEmail")} /> : null}
          {account.canManageAccount ? <SettingsNavigationRow disabled={busyAction !== null} icon="shield" onPress={() => onOpenSecurity("password")} testID="settings-password" title={t("changePassword")} /> : null}
        </SettingsGroup>

        <SettingsGroup dividers title={text.dataPrivacy} titleGap={spacing.md}>
          <SettingsNavigationRow icon="shield" onPress={onOpenYourData} testID="settings-your-data" title={text.data} />
          <SettingsNavigationRow icon="shield-check" onPress={onOpenLegalInformation} testID="settings-legal-information" title={text.legal} />
        </SettingsGroup>

        {backendDiagnosticsConfigured || premiumTestingAvailable ? (
          <SettingsGroup dividers title={text.developerVerification} titleGap={spacing.md}>
            {backendDiagnosticsConfigured ? (
              <SettingsNavigationRow
                detail={text.backendDiagnosticsDetail}
                icon="server-stack"
                onPress={onOpenBackendDiagnostics}
                testID="settings-backend-diagnostics"
                title={text.backendDiagnostics}
              />
            ) : null}
            {premiumTestingAvailable ? (
              <SettingsNavigationRow
                detail={text.premiumTestingDetail}
                icon="sparkle"
                onPress={togglePremiumTestingAccess}
                testID={`settings-premium-testing:${premiumTestingEnabled ? "enabled" : "disabled"}`}
                title={text.premiumTesting}
                value={premiumTestingEnabled ? text.premiumTestingEnabled : text.premiumTestingDisabled}
              />
            ) : null}
          </SettingsGroup>
        ) : null}
      </View>
      {account.canSignOut ? <View style={styles.accountActions} testID="settings-account-actions">
        <Button disabled={busyAction !== null} loading={busyAction === "signOut"} onPress={confirmSignOut} testID="settings-sign-out" variant="secondary">{text.signOut}</Button>
        {account.canManageAccount ? <View style={styles.deleteAccount}>
          <Button disabled={busyAction !== null} labelStyle={{ color: colors.danger }} onPress={() => onOpenSecurity("delete")} style={{ borderColor: colors.danger }} testID="settings-delete-account" variant="secondary">{tAccount("deleteAccount")}</Button>
        </View> : null}
      </View> : null}
      <View style={styles.footer}>
        <Text maxFontSizeMultiplier={2} style={styles.footerTitle}>Patternly</Text>
        {metadata ? <Text maxFontSizeMultiplier={2} style={styles.footerText}>{metadata}</Text> : null}
      </View>
    </View>
  );
}

function appMetadata(versionLabel: string): string | null {
  const version = typeof packageJson.version === "string" ? packageJson.version.trim() : "";
  return version ? `${versionLabel} ${version}` : null;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  settingsLoading: {
    gap: spacing.xl,
    width: "100%",
  },
  settingsLoadingShapes: {
    gap: spacing.xl,
    width: "100%",
  },
  settingsLoadingIdentity: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  settingsLoadingIdentityIcon: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.md,
    height: 40,
    width: 40,
  },
  settingsLoadingIdentityCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  settingsLoadingIdentityTitle: {
    width: "34%",
  },
  settingsLoadingIdentityDetail: {
    width: "58%",
  },
  settingsLoadingAccountAction: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.button,
    height: 48,
    width: "100%",
  },
  settingsLoadingGroups: {
    gap: spacing.xl,
  },
  settingsLoadingGroup: {
    gap: spacing.md,
  },
  settingsLoadingGroupTitle: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
    width: "28%",
  },
  settingsLoadingCard: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  settingsLoadingRow: {
    alignItems: "center",
    borderBottomColor: palette.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 63,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
  },
  settingsLoadingIcon: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.md,
    height: 32,
    width: 32,
  },
  settingsLoadingRowCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  settingsLoadingLine: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
  },
  settingsLoadingRowTitle: {
    width: "62%",
  },
  settingsLoadingRowDetail: {
    width: "86%",
  },
  settingsLoadingChevron: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
    height: 14,
    width: 14,
  },
  identity: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  identityCopy: { flex: 1, gap: spacing.xs },
  identityTitle: { ...typography.caption, color: palette.textMuted },
  identityEmail: { ...typography.body, color: palette.textPrimary },
  identityDetail: { ...typography.caption, color: palette.textMuted },
  page: { gap: spacing.xl },
  content: { gap: spacing.xl },
  accountActions: { gap: spacing.md },
  deleteAccount: { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth, marginTop: spacing.lg, paddingTop: spacing.xl },
  footer: { alignItems: "center", gap: spacing.xxs, paddingHorizontal: spacing.lg },
  footerTitle: { color: palette.textPrimary, fontSize: 13, fontWeight: "600", lineHeight: 16 },
  footerText: { color: palette.textMuted, fontSize: 11, fontWeight: "400", lineHeight: 15 },
});
