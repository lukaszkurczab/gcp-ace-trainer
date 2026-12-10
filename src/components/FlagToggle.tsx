import { Pressable, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";

import { useAppPreferences, useThemedStyles } from "../preferences/appPreferencesContext";
import type { AppColors } from "../theme";
import { Icon } from "./Icon";

export const FLAG_TOGGLE_ICON_SIZE = 18;
/** Visible box around the icon; `hitSlop` grows the touch area to the 44 pt minimum. */
export const FLAG_TOGGLE_BOX_SIZE = 24;
export const FLAG_TOGGLE_MIN_TOUCH_TARGET = 44;
const FLAG_TOGGLE_HIT_SLOP = (FLAG_TOGGLE_MIN_TOUCH_TARGET - FLAG_TOGGLE_BOX_SIZE) / 2;

type FlagToggleProps = Readonly<{
  disabled?: boolean;
  flagged: boolean;
  onPress: () => void;
  testID?: string;
}>;

/**
 * The one control for flagging a question for review (certification exam and Coding Mock): an icon without text,
 * outlined flag when off, filled flag in the primary colour when on. Place it at the right of the question label row.
 */
export function FlagToggle({ disabled = false, flagged, onPress, testID }: FlagToggleProps) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("common");
  const color = disabled ? palette.textMuted : flagged ? palette.primary : palette.textSecondary;
  return (
    <Pressable
      accessibilityLabel={t(flagged ? "Remove flag" : "Flag question")}
      accessibilityRole="button"
      accessibilityState={{ selected: flagged, disabled }}
      disabled={disabled}
      hitSlop={FLAG_TOGGLE_HIT_SLOP}
      onPress={onPress}
      style={({ pressed }) => [styles.box, pressed && !disabled ? styles.pressed : null]}
      testID={testID}
    >
      <Icon color={color} name={flagged ? "flag-filled" : "flag"} size={FLAG_TOGGLE_ICON_SIZE} />
    </Pressable>
  );
}

const createStyles = (_palette: AppColors) => StyleSheet.create({
  box: { alignItems: "center", height: FLAG_TOGGLE_BOX_SIZE, justifyContent: "center", width: FLAG_TOGGLE_BOX_SIZE },
  pressed: { opacity: 0.6 },
});
