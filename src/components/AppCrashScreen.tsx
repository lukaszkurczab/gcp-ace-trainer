import { useEffect } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View, useColorScheme } from "react-native";
import i18next from "i18next";

import { colors, typography } from "../theme/tokens";
import { restartApplication } from "./restartApplication";

const TITLE = "Something went wrong";
const DESCRIPTION = "Patternly hit an unexpected problem. Your saved progress stays on this device. Restart the app to continue.";
const RESTART = "Restart Patternly";

/** Common-namespace keys are the English copy, so they double as the text before i18n starts. */
function translate(key: string): string {
  return i18next.isInitialized ? i18next.t(key, { ns: "common" }) : key;
}

/**
 * ERR-01 global crash screen. It renders above every provider, so it reads
 * only static tokens, the system colour scheme and the i18n singleton. Its one
 * action reloads the JS bundle; it saves, deletes and reports nothing.
 */
export function AppCrashScreen({ onRestartUnavailable }: Readonly<{ onRestartUnavailable: () => void }>) {
  const palette = colors[useColorScheme() === "dark" ? "dark" : "light"];
  const title = translate(TITLE);
  // The container is not grouped (that would hide the button), so announce the failure once.
  useEffect(() => { AccessibilityInfo.announceForAccessibility(title); }, [title]);
  const restart = () => restartApplication(onRestartUnavailable);
  const restartLabel = translate(RESTART);
  return (
    <View accessibilityRole="alert" style={[styles.container, { backgroundColor: palette.background }]} testID="patternly:error:app">
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
      <Text maxFontSizeMultiplier={2} style={[styles.description, { color: palette.textSecondary }]}>{translate(DESCRIPTION)}</Text>
      <Pressable
        accessibilityLabel={restartLabel}
        accessibilityRole="button"
        onPress={restart}
        style={{ ...styles.action, backgroundColor: palette.primary }}
        testID="patternly:error:app:restart"
      >
        <Text maxFontSizeMultiplier={2} style={[styles.actionLabel, { color: palette.onPrimary }]}>{restartLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 16,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  title: {
    ...typography.heading,
    textAlign: "center",
  },
  description: {
    ...typography.body,
    textAlign: "center",
  },
  action: {
    alignItems: "center",
    borderRadius: 12,
    justifyContent: "center",
    marginTop: 8,
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  actionLabel: {
    ...typography.bodyStrong,
    textAlign: "center",
  },
});
