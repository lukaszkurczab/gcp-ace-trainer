import { useEffect, useRef } from "react";
import { ActivityIndicator, Animated, Platform, Settings, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "../../components/Button";
import { HoldToConfirmButton } from "../../components/HoldToConfirmButton";
import { ErrorState } from "../../components/ErrorState";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { PatternlyMark } from "../../components/PatternlyMark";
import { useAppPreferences, useThemedStyles } from "../../preferences/appPreferencesContext";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { spacing, typography, type AppColors } from "../../theme";
import { recoveryDeviceLocale } from "./recoveryDeviceLocale";

export type EncryptedStorageRecoveryStatus = "base" | "removing" | "success" | "error";

type Props = Readonly<{
  canRetry: boolean;
  onContinue: () => void;
  onRemovingPresented: (presented: boolean) => void;
  onRemove: () => void;
  onRetryBootstrap: () => void;
  onReturn: () => void;
  retryLimitReached: boolean;
  status: EncryptedStorageRecoveryStatus;
}>;

const REMOVING_PRESENTATION_DURATION_MS = 200;

export function EncryptedStorageRecoverySurface({ canRetry, onContinue, onRemove, onRemovingPresented, onRetryBootstrap, onReturn, retryLimitReached, status }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colorMode, colors: palette } = useAppPreferences();
  const { i18n } = useTranslation("common");
  const locale = Platform.OS === "ios"
    ? recoveryDeviceLocale(Settings.get("AppleLanguages"), Settings.get("AppleLocale"))
    : recoveryDeviceLocale(undefined, Intl.DateTimeFormat().resolvedOptions().locale);
  const t = i18n.getFixedT(locale, "common");
  const removing = status === "removing";
  const success = status === "success";
  const failed = status === "error";
  const removingOpacity = useRef(new Animated.Value(1)).current;
  const onRemovingPresentedRef = useRef(onRemovingPresented);
  onRemovingPresentedRef.current = onRemovingPresented;

  useEffect(() => {
    if (!removing) {
      removingOpacity.setValue(1);
      return;
    }
    removingOpacity.setValue(0.65);
    const animation = Animated.timing(removingOpacity, {
      duration: REMOVING_PRESENTATION_DURATION_MS,
      toValue: 1,
      useNativeDriver: true,
    });
    const onPresentationComplete = onRemovingPresentedRef.current;
    animation.start(({ finished }) => { onPresentationComplete(finished); });
    return () => { animation.stop(); };
  }, [removing, removingOpacity]);

  // Every status is its own layout: the screen is replaced, never extended with another block.
  let content;
  if (success) {
    content = (
      <View accessibilityLiveRegion="polite" style={styles.successContent} testID={runtimeSelectors.content.encryptedStorageSuccess()}>
        <View style={styles.statusIcon}><Icon color={palette.success} name="check" size={30} /></View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("Unavailable data removed")}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.sectionDescription}>{t("The local data that couldn’t be opened has been removed. Account data saved in the cloud was not changed.")}</Text>
        <Button onPress={onContinue} testID={runtimeSelectors.content.encryptedStorageContinue()}>{t("Continue")}</Button>
      </View>
    );
  } else if (removing) {
    content = (
      <Animated.View accessibilityLiveRegion="polite" style={[styles.removingContent, { opacity: removingOpacity }]} testID={runtimeSelectors.content.encryptedStorageRemoval(status)}>
        <ActivityIndicator color={palette.primary} size="large" />
        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("Removing unavailable data")}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.sectionDescription}>{t("Unsent sessions and guest progress are being removed. Account data saved in the cloud will remain.")}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.hint}>{t("Keep Patternly open while this finishes.")}</Text>
      </Animated.View>
    );
  } else if (failed) {
    content = (
      <View accessibilityLiveRegion="assertive" style={styles.failureContent} testID={runtimeSelectors.content.encryptedStorageRemoval(status)}>
        <ErrorState
          actions={(
            <>
              <HoldToConfirmButton
                accessibilityLabel={t("Hold to retry removal")}
                hint={t("Hold for at least 3 seconds, then release. Releasing early cancels.")}
                onConfirm={onRemove}
                testID={runtimeSelectors.content.encryptedStorageHold()}
                variant="destructive"
              >
                {t("Hold to retry removal")}
              </HoldToConfirmButton>
              <Button onPress={onReturn} testID={runtimeSelectors.content.encryptedStorageReturn()} variant="ghost">{t("Return")}</Button>
            </>
          )}
          description={t("Some local data may already have been removed. You can retry removal or return to the recovery options.")}
          fill={false}
          title={t("Unavailable data removal could not be completed")}
        />
      </View>
    );
  } else {
    content = (
      <>
        <View accessibilityLabel="Patternly" accessibilityRole="header" style={styles.brand}>
          <PatternlyMark decorative size={36} treatment={colorMode === "dark" ? "mint" : "navy"} />
          <Text maxFontSizeMultiplier={2} style={styles.brandText}>Patternly</Text>
        </View>
        <View style={styles.recoveryContent}>
          <View style={styles.hero}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.documentIcon}>
              <Icon color={palette.textSecondary} name="clipboard" size={56} />
              <View style={styles.lockIcon}><Icon color={palette.primary} name="shield" size={27} /></View>
            </View>
            <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("Data on this device can’t be opened")}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.description}>{t("The key protecting local data is missing. Try again. If the key cannot be recovered, you can remove the unavailable data from this device.")}</Text>
          </View>
          {canRetry ? <Button onPress={onRetryBootstrap} testID={runtimeSelectors.content.encryptedStorageRetry()}>{t("Try again")}</Button> : null}
          {retryLimitReached ? <Text maxFontSizeMultiplier={2} style={styles.hint}>{t("You’ve reached the retry limit. You can remove unavailable local data to continue.")}</Text> : null}
          <View style={styles.section} testID={runtimeSelectors.content.encryptedStorageRemoval(status)}>
            <Text maxFontSizeMultiplier={2} style={styles.sectionDescription}>{t("Removing unavailable data permanently deletes unsent sessions and Guest progress stored only on this device.")}</Text>
            <HoldToConfirmButton
              accessibilityLabel={t("Remove unavailable data")}
              hint={t("Hold for at least 3 seconds, then release. Releasing early cancels.")}
              onConfirm={onRemove}
              testID={runtimeSelectors.content.encryptedStorageHold()}
              variant="destructive"
            >
              {t("Remove unavailable data")}
            </HoldToConfirmButton>
          </View>
        </View>
      </>
    );
  }

  return (
    <Screen ambientVariant="auth" edges={["top", "bottom"]} style={styles.screen}>
      {content}
    </Screen>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  brand: { alignItems: "center", alignSelf: "stretch", flexDirection: "row", gap: spacing.sm, justifyContent: "center", minWidth: 0 },
  brandText: { ...typography.heading, color: palette.textPrimary, flexShrink: 1, minWidth: 0 },
  description: { ...typography.body, alignSelf: "stretch", color: palette.textSecondary, minWidth: 0, textAlign: "center" },
  documentIcon: { alignItems: "center", height: 58, justifyContent: "center", width: 58 },
  hero: { alignItems: "center", alignSelf: "stretch", gap: spacing.md, minWidth: 0 },
  hint: { ...typography.caption, color: palette.textSecondary, textAlign: "center" },
  lockIcon: { bottom: 0, position: "absolute", right: 0 },
  screen: { justifyContent: "center", marginHorizontal: "auto", maxWidth: 430, minWidth: 0, width: "100%" },
  recoveryContent: { alignSelf: "stretch", flex: 1, gap: spacing.xl, justifyContent: "center", minWidth: 0 },
  successContent: { alignItems: "stretch", alignSelf: "stretch", flex: 1, gap: spacing.md, justifyContent: "center", minWidth: 0 },
  section: { alignItems: "stretch", gap: spacing.md, minWidth: 0 },
  sectionDescription: { ...typography.body, alignSelf: "stretch", color: palette.textSecondary, minWidth: 0, textAlign: "center" },
  sectionTitle: { ...typography.heading, alignSelf: "stretch", color: palette.textPrimary, minWidth: 0, textAlign: "center" },
  failureContent: { alignSelf: "stretch", flex: 1, justifyContent: "center", minWidth: 0 },
  removingContent: { alignItems: "center", alignSelf: "stretch", flex: 1, gap: spacing.md, justifyContent: "center", minWidth: 0 },
  statusIcon: { alignItems: "center", alignSelf: "center", borderColor: palette.success, borderRadius: 999, borderWidth: 3, height: 54, justifyContent: "center", width: 54 },
  title: { ...typography.heading, alignSelf: "stretch", color: palette.textPrimary, minWidth: 0, textAlign: "center" },
});
