import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";

import { GOAL_DAY_IDS, type GoalDay } from "../../domain";
import { useThemedStyles } from "../../preferences";
import { radius, spacing, typography, type AppColors } from "../../theme";

/** `common` namespace keys of the short weekday labels (Mon…Sun), shared by every day chip in the goal and plan screens. */
export const WEEKDAY_SHORT_LABEL_KEYS: Readonly<Record<GoalDay, string>> = Object.freeze({
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
});

/** `common` namespace keys of the full weekday names, used for accessibility labels and day-by-day rows. */
export const WEEKDAY_LABEL_KEYS: Readonly<Record<GoalDay, string>> = Object.freeze({
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
});

export type WeekdayPickerProps = Readonly<{
  /** Days shown as selected; order does not matter, chips always render Mon…Sun. */
  selectedDays: readonly GoalDay[];
  onToggleDay: (day: GoalDay) => void;
  /** testID of one day chip; omit to render chips without testIDs. */
  testIDForDay?: (day: GoalDay) => string;
  /** Marks the unselected chips with the error border; the caller renders the message under the picker. */
  invalid?: boolean;
  disabled?: boolean;
}>;

/**
 * The one weekday multi-select (UI-09): short labels in a 4+3 grid, `primary` fill for selected days (D10).
 * Used by the goal form and the plan schedule editor; selection rules (minimum days, slots) stay with the caller.
 */
export function WeekdayPicker({ disabled = false, invalid = false, onToggleDay, selectedDays, testIDForDay }: WeekdayPickerProps) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  return (
    <View style={styles.grid} testID="weekday-picker">
      {GOAL_DAY_IDS.map((day) => {
        const selected = selectedDays.includes(day);
        return (
          <Pressable
            accessibilityLabel={t(WEEKDAY_LABEL_KEYS[day])}
            accessibilityRole="button"
            accessibilityState={{ disabled, selected }}
            disabled={disabled}
            key={day}
            onPress={() => onToggleDay(day)}
            style={({ pressed }) => [styles.day, selected ? styles.daySelected : invalid ? styles.dayInvalid : styles.dayUnselected, pressed ? styles.pressed : null, disabled ? styles.disabled : null]}
            testID={testIDForDay?.(day)}
          >
            <Text maxFontSizeMultiplier={2} style={[styles.dayLabel, selected ? styles.dayLabelSelected : null]}>{t(WEEKDAY_SHORT_LABEL_KEYS[day])}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Read-only chips of the chosen days (goal summary, plan review): the same short labels as the picker,
 * announced once with the full day names. Rows that pair a day with a time use `WEEKDAY_LABEL_KEYS` instead.
 */
export function WeekdayChips({ days, style, testID }: Readonly<{ days: readonly GoalDay[]; style?: StyleProp<ViewStyle>; testID?: string }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  return (
    <View accessibilityLabel={days.map((day) => t(WEEKDAY_LABEL_KEYS[day])).join(", ")} accessible style={[styles.chips, style]} testID={testID}>
      {days.map((day) => (
        <View key={day} style={styles.chip}>
          <Text maxFontSizeMultiplier={2} style={styles.chipLabel}>{t(WEEKDAY_SHORT_LABEL_KEYS[day])}</Text>
        </View>
      ))}
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  // flexBasis 20% + grow: four chips fit the first row, the remaining three share the second (4+3), also at large text.
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  day: { alignItems: "center", borderRadius: radius.md, borderWidth: 1, flexBasis: "20%", flexGrow: 1, justifyContent: "center", minHeight: 44, minWidth: 44, paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
  daySelected: { backgroundColor: palette.primary, borderColor: palette.primary },
  dayUnselected: { backgroundColor: palette.surface, borderColor: palette.border },
  dayInvalid: { backgroundColor: palette.surface, borderColor: palette.danger },
  dayLabel: { color: palette.textSecondary, fontSize: 13, fontWeight: "700", textAlign: "center" },
  dayLabelSelected: { color: palette.onPrimary },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { backgroundColor: palette.primarySoft, borderRadius: radius.pill, minWidth: 40, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  chipLabel: { ...typography.small, color: palette.textPrimary, fontWeight: "700", textAlign: "center" },
});
