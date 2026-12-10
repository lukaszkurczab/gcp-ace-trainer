import type { ReactNode } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { spacing, typography } from "../theme";
import { Button } from "./Button";
import { useThemedStyles } from "../preferences/appPreferencesContext";
import type { AppColors } from "../theme";


type EmptyStateProps = {
  actionLabel?: string;
  actionTestID?: string;
  /** Rendered after the description and before the action (for example a reassurance line). */
  children?: ReactNode;
  description: string;
  descriptionTone?: "muted" | "secondary";
  /** Full-screen variant: the only content of a screen, centred in the available height with a full-width action. */
  fill?: boolean;
  /** Rendered after the action (for example a secondary action or a footnote). */
  footer?: ReactNode;
  /** Rendered above the title. */
  icon?: ReactNode;
  onActionPress?: () => void;
  title: string;
  /** `status` (default) for quiet empty states; `heading` for a full-screen state such as an error. */
  titleSize?: "status" | "heading";
};

/** At or above this system font scale a filled state stays top-aligned so large text never centres out of reach. */
export const EMPTY_STATE_FILL_MAX_FONT_SCALE = 1.3;

export function EmptyState({ actionLabel, actionTestID, children, description, fill = false, footer, icon, onActionPress, title, descriptionTone = "muted", titleSize = "status" }: EmptyStateProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const centred = fill && fontScale < EMPTY_STATE_FILL_MAX_FONT_SCALE;
  return (
    <View style={[styles.container, fill ? styles.containerFill : null, centred ? styles.containerCentred : null]}>
      {icon}
      <Text accessibilityRole={titleSize === "heading" ? "header" : undefined} maxFontSizeMultiplier={2} style={[styles.title, titleSize === "heading" ? styles.titleHeading : null]}>{title}</Text>
      <Text maxFontSizeMultiplier={2} style={[styles.description, descriptionTone === "secondary" ? styles.descriptionSecondary : null]}>{description}</Text>
      {children}
      {actionLabel && onActionPress ? <Button onPress={onActionPress} style={styles.action} testID={actionTestID}>{actionLabel}</Button> : null}
      {footer}
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  container: {
    alignItems: "center",
    gap: spacing.lg,
    paddingHorizontal: 20,
    paddingVertical: spacing.xxxl,
    width: "100%"
  },
  containerFill: {
    flex: 1,
    paddingHorizontal: 0
  },
  containerCentred: {
    justifyContent: "center"
  },
  action: {
    width: "100%"
  },
  title: {
    ...typography.statusTitle,
    color: palette.emptyState.textPrimary,
    flexShrink: 1,
    textAlign: "center"
  },
  titleHeading: { ...typography.heading },
  descriptionSecondary: { color: palette.textSecondary },
  description: {
    ...typography.statusDescription,
    color: palette.emptyState.textMuted,
    flexShrink: 1,
    textAlign: "center"
  }
});
