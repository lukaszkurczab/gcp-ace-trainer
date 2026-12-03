import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, StyleSheet, View } from "react-native";

import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Screen } from "./Screen";

/** Where the failed render happened; selects the copy and the single recovery action. */
export type ScreenErrorArea = "session" | "home" | "progress";

const COPY = {
  session: { description: "Your saved answers stay on this device. You can resume an unfinished session from Today.", action: "Back to Today" },
  home: { description: "Your saved progress stays on this device. Try again to reload Today.", action: "Try again" },
  progress: { description: "Your saved progress stays on this device. Go back to Today to continue.", action: "Back to Today" },
} as const satisfies Record<ScreenErrorArea, { description: string; action: string }>;

/**
 * ERR-01 local crash screen inside the providers. It renders copy and one
 * action only; it saves, deletes and reports nothing. A session crash keeps
 * the session's journal untouched, so Today offers it for resume.
 */
export function ScreenErrorFallback({ area, framed = area === "session", onAction, onRestart }: Readonly<{ area: ScreenErrorArea; framed?: boolean; onAction: () => void; onRestart?: () => void }>) {
  const { t } = useTranslation("common");
  const copy = COPY[area];
  const title = t("This screen could not be shown");
  // The container is not grouped (that would hide the buttons), so announce the failure once.
  useEffect(() => { AccessibilityInfo.announceForAccessibility(title); }, [title]);
  const content = (
    <View accessibilityRole="alert" style={styles.content} testID={`patternly:error:screen:${area}`}>
      <EmptyState description={t(copy.description)} descriptionTone="secondary" title={title} />
      <Button onPress={onAction} testID={`patternly:error:screen:${area}:action`}>{t(copy.action)}</Button>
      {onRestart ? <Button onPress={onRestart} testID={`patternly:error:screen:${area}:restart`} variant="secondary">{t("Restart Patternly")}</Button> : null}
    </View>
  );
  // Shell tabs already sit inside the Home screen's Screen; a whole route owns its own.
  return framed ? <Screen edges={["top", "bottom"]} style={styles.screen}>{content}</Screen> : content;
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: "center",
  },
  content: {
    gap: 12,
  },
});
