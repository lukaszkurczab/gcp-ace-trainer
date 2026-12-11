import { useEffect, type ReactNode } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";

import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { useAppPreferences, useThemedStyles } from "../preferences/appPreferencesContext";
import { radius, spacing, typography } from "../theme";
import type { AppColors } from "../theme";

type ErrorStateProps = {
  title: string;
  /** What happened, in plain language. */
  description: string;
  /** "Your saved progress is safe" style line; pass it only where the failed path removes nothing. */
  reassurance?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  actionTestID?: string;
  secondaryActionLabel?: string;
  onSecondaryActionPress?: () => void;
  secondaryActionTestID?: string;
  /** Replaces both buttons (for example a hold-to-confirm action). */
  actions?: ReactNode;
  /** Diagnostic code or similar detail for reports, in small print at the bottom. */
  footnote?: string;
  /** Default true: the only content of the screen, centred in the available height. */
  fill?: boolean;
  testID?: string;
};

/**
 * UI-35 error pattern: a neutral icon, a plain-language title and sentence,
 * an optional reassurance line, one main action, an optional secondary
 * action and an optional footnote. Built on EmptyState so the fill/centring
 * rules (UI-33) stay in one place. The tone is neutral: an error screen is not
 * a learner result, so it carries no danger or warning colour.
 */
export function ErrorState({ title, description, reassurance, actionLabel, onActionPress, actionTestID, secondaryActionLabel, onSecondaryActionPress, secondaryActionTestID, actions, footnote, fill = true, testID }: ErrorStateProps) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  // The container is not grouped (that would hide the buttons), so announce the failure once.
  useEffect(() => { AccessibilityInfo.announceForAccessibility(title); }, [title]);
  const secondary = !actions && secondaryActionLabel && onSecondaryActionPress
    ? <Button onPress={onSecondaryActionPress} style={styles.action} testID={secondaryActionTestID} variant="ghost">{secondaryActionLabel}</Button>
    : null;
  const footer = actions || secondary || footnote ? (
    <>
      {actions ? <View style={styles.actions}>{actions}</View> : secondary}
      {footnote ? <Text maxFontSizeMultiplier={2} selectable style={styles.footnote}>{footnote}</Text> : null}
    </>
  ) : null;
  return (
    <View accessibilityRole="alert" style={fill ? styles.fill : null} testID={testID}>
      <EmptyState
        actionLabel={actions ? undefined : actionLabel}
        actionTestID={actionTestID}
        description={description}
        descriptionTone="secondary"
        fill={fill}
        footer={footer}
        icon={<View style={styles.iconTile}><Icon color={palette.textSecondary} name="alert-triangle" size={24} /></View>}
        onActionPress={actions ? undefined : onActionPress}
        title={title}
        titleSize="heading"
      >
        {reassurance ? <Text maxFontSizeMultiplier={2} style={styles.reassurance}>{reassurance}</Text> : null}
      </EmptyState>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  fill: {
    flex: 1,
  },
  iconTile: {
    alignItems: "center",
    backgroundColor: palette.surfaceInput,
    borderColor: palette.choice.active,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  reassurance: {
    ...typography.statusDescription,
    color: palette.textSecondary,
    flexShrink: 1,
    textAlign: "center",
  },
  action: {
    width: "100%",
  },
  actions: {
    gap: spacing.md,
    width: "100%",
  },
  footnote: {
    ...typography.caption,
    color: palette.textMuted,
    textAlign: "center",
  },
});
