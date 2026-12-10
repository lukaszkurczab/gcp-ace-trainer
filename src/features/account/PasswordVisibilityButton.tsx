import { Pressable, StyleSheet } from "react-native";

import { Icon } from "../../components";
import { useThemedStyles } from "../../preferences";
import { spacing, type AppColors } from "../../theme";

/**
 * The show/hide control of every password field (sign-in, registration, reset and the account security forms).
 * Place it inside a `position: "relative"` wrapper that also holds the `TextInput` (give the input `paddingRight: 56`).
 */
export function PasswordVisibilityButton({ hideLabel, onToggle, showLabel, testID, visible }: Readonly<{ hideLabel: string; onToggle: () => void; showLabel: string; testID?: string; visible: boolean }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable accessibilityLabel={visible ? hideLabel : showLabel} accessibilityRole="button" accessibilityState={{ selected: visible }} hitSlop={8} onPress={onToggle} style={styles.button} testID={testID}>
      <Icon color={styles.icon.color as string} name={visible ? "eye-off" : "eye"} size={24} />
    </Pressable>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  button: { alignItems: "center", bottom: 0, justifyContent: "center", position: "absolute", right: spacing.sm, top: 0, width: 44 },
  icon: { color: palette.textPrimary },
});
