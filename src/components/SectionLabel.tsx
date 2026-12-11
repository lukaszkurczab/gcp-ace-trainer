import { Pressable, StyleSheet, Text, View } from "react-native";

import { spacing, typography } from "../theme";
import { useThemedStyles } from "../preferences/appPreferencesContext";
import type { AppColors } from "../theme";

export type SectionLabelAction = Readonly<{
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
}>;

type SectionLabelProps = Readonly<{
  title: string;
  /** Optional link-style action on the same line (for example "View all activity"). */
  action?: SectionLabelAction;
  testID?: string;
}>;

/**
 * UI-42: the single section header of the main tabs (Today, Progress, Practice, Settings).
 * One typography token (`typography.sectionLabel`), muted colour, optional trailing link.
 * Screen-level titles with a subtitle keep using `SectionHeader`.
 */
export function SectionLabel({ action, testID, title }: SectionLabelProps) {
  const styles = useThemedStyles(createStyles);
  const label = <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title} testID={action ? undefined : testID}>{title}</Text>;
  if (!action) return label;
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.titleSlot}>{label}</View>
      <Pressable
        accessibilityLabel={action.accessibilityLabel}
        accessibilityRole="button"
        hitSlop={spacing.xs}
        onPress={action.onPress}
        style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
        testID={action.testID}
      >
        <Text maxFontSizeMultiplier={2} style={styles.actionText}>{action.label}</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  title: {
    ...typography.sectionLabel,
    color: palette.textMuted,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  titleSlot: {
    flexShrink: 1,
    minWidth: 0,
  },
  action: {
    justifyContent: "center",
    maxWidth: "100%",
    minHeight: 44,
  },
  actionText: {
    color: palette.primary,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.78,
  },
});
