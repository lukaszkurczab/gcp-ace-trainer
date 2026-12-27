import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text } from "react-native";
import { useTranslation } from "react-i18next";

import { whenStartupBackgroundWorkAllowed } from "../../application/bootstrap/parallelBoot";
import { usageCounts } from "../../application/usageCounts";
import { Button, Card, IconTile, InfoBlock, ListRow, SettingsGroup } from "../../components";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { spacing, typography, type AppColors } from "../../theme";

/** Asks once, below Today's work and after start-up. Ignoring it keeps the counts off. */
export function UsageCountsInvitation() {
  const { t } = useTranslation("data");
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const allowed = whenStartupBackgroundWorkAllowed();
    void allowed.promise.then(() => setVisible(usageCounts.readConsent() === "unanswered"));
    return allowed.cancel;
  }, []);

  function answer(consent: "granted" | "denied"): void {
    const saved = usageCounts.setConsent(consent) === consent;
    setFailed(!saved);
    setVisible(!saved);
  }

  if (!visible) return null;
  return (
    <Card style={styles.card} testID={runtimeSelectors.usageCounts.invitation()}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("usageCounts.inviteTitle")}</Text>
      <Text maxFontSizeMultiplier={2} style={styles.body}>{t("usageCounts.body")}</Text>
      <Text maxFontSizeMultiplier={2} style={styles.body}>{t("usageCounts.changeLater")}</Text>
      <Button onPress={() => answer("granted")} testID={runtimeSelectors.usageCounts.agree()} variant="secondary">{t("usageCounts.agree")}</Button>
      <Button onPress={() => answer("denied")} testID={runtimeSelectors.usageCounts.decline()} variant="secondary">{t("usageCounts.decline")}</Button>
      {failed ? <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={2} style={styles.error}>{t("usageCounts.saveFailed")}</Text> : null}
    </Card>
  );
}

/** The same choice, always available in Your data. */
export function UsageCountsSetting() {
  const { t } = useTranslation("data");
  const { colors } = useAppPreferences();
  const [granted, setGranted] = useState(() => usageCounts.readConsent() === "granted");
  const [failed, setFailed] = useState(false);

  function change(next: boolean): void {
    const stored = usageCounts.setConsent(next ? "granted" : "denied") === "granted";
    setGranted(stored);
    setFailed(stored !== next);
  }

  return (
    <>
      <SettingsGroup dividers title={t("usageCounts.groupTitle")} titleGap={spacing.md}>
        <ListRow
          detail={t("usageCounts.body")}
          leading={<IconTile name="progress" size={32} tone="settings" />}
          title={t("usageCounts.switchTitle")}
          trailing={<Switch
            accessibilityLabel={t("usageCounts.switchTitle")}
            ios_backgroundColor={colors.border}
            onValueChange={change}
            testID={runtimeSelectors.usageCounts.toggle()}
            trackColor={{ false: colors.border, true: colors.primary }}
            value={granted}
          />}
          variant="grouped"
        />
      </SettingsGroup>
      {failed ? <InfoBlock accessibilityAlert body={t("usageCounts.saveFailed")} title={t("usageCounts.switchTitle")} tone="warning" /> : null}
    </>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg },
  title: { ...typography.bodyStrong, color: palette.textPrimary },
  body: { ...typography.body, color: palette.textSecondary },
  error: { ...typography.small, color: palette.danger },
});
