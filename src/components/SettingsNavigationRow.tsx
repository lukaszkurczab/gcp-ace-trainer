import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { spacing, typography } from "../theme";
import { useAppPreferences, useThemedStyles } from "../preferences";
import type { AppColors } from "../theme";
import { Icon, type IconName } from "./Icon";
import { IconTile } from "./IconTile";
import { ListRow } from "./ListRow";

type SettingsNavigationRowProps = Readonly<{
  /** Optional second line. Use only when the title alone does not say what the row does. */
  detail?: string;
  disabled?: boolean;
  icon: IconName;
  loading?: boolean;
  onPress: () => void;
  testID?: string | undefined;
  title: string;
  /** `destructive` colours the title and icon in the danger role (irreversible actions only). */
  tone?: "default" | "destructive";
  /** Current value shown on the right; moves under the title at large text sizes. */
  value?: string;
  /** Hide the trailing chevron for rows that open a confirmation instead of a screen. */
  hideChevron?: boolean;
}>;

/** Settings list row shared by Settings, Your data and other grouped settings screens. */
export function SettingsNavigationRow({ detail, disabled = false, hideChevron = false, icon, loading = false, onPress, testID, title, tone = "default", value }: SettingsNavigationRowProps) {
  const { colors } = useAppPreferences();
  const { fontScale } = useWindowDimensions();
  const styles = useThemedStyles(createStyles);
  const largeText = fontScale >= 1.3;
  const rowDetail = largeText && value ? (detail ? `${detail}\n${value}` : value) : detail;
  return (
    <ListRow
      detail={rowDetail}
      disabled={disabled}
      leading={<IconTile iconSize={24} name={icon} size={32} tone={tone === "destructive" ? "danger" : "settings"} />}
      onPress={onPress}
      testID={testID}
      title={title}
      titleTone={tone}
      trailing={<View style={styles.preferenceMeta}>{loading ? <ActivityIndicator color={colors.primary} size="small" /> : <>{!largeText && value ? <Text maxFontSizeMultiplier={2} style={styles.preferenceValue}>{value}</Text> : null}{hideChevron ? null : <Icon color={colors.listRow.icon} name="chevron-right" size={20} />}</>}</View>}
      variant="grouped"
    />
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  preferenceMeta: { alignItems: "center", flexDirection: "row", gap: spacing.xs },
  preferenceValue: { ...typography.caption, color: palette.textMuted },
});
