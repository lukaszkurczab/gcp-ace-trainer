import { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type AccessibilityState, type AccessibilityValue, type StyleProp, type TextStyle } from "react-native";

import { useThemedStyles } from "../preferences";
import { radius, spacing, typography } from "../theme";
import type { AppColors } from "../theme";
import { Icon } from "./Icon";
import { createOneTimeTextMinimumHeight, textMeasurementKey } from "./textLayoutHeight";

export type AnswerOptionState = "default" | "selected" | "correct" | "partial" | "incorrect" | "omitted_correct" | "not_selected";

type AnswerOptionProps = Readonly<{
  accessibilityLabel: string;
  accessibilityRole: "checkbox" | "radio";
  accessibilityState?: AccessibilityState;
  accessibilityValue?: AccessibilityValue;
  disabled?: boolean;
  /** Letter shown in the badge (marker "letter"); ignored for the checkbox marker. */
  letter?: string;
  /** "checkbox" draws a real check box (multiple choice) instead of a letter badge. */
  marker?: "letter" | "checkbox";
  onPress: () => void;
  resultLabel?: string;
  /** Keeps room for the result icon from the start, so checking an answer does not re-wrap its text. */
  reserveResultSpace?: boolean;
  state: AnswerOptionState;
  testID?: string;
  text: string;
}>;

/** Canonical Figma Answer Option used by Practice, Simulation, and Review. */
export function AnswerOption({
  accessibilityLabel,
  accessibilityRole,
  accessibilityState,
  accessibilityValue,
  disabled = false,
  letter = "",
  marker = "letter",
  onPress,
  resultLabel,
  reserveResultSpace = false,
  state,
  testID,
  text,
}: AnswerOptionProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale, scale: physicalScale, width: windowWidth } = useWindowDimensions();
  const selected = state === "selected" || state === "correct" || state === "partial" || state === "incorrect";
  const correctness = state === "correct" || state === "omitted_correct" ? styles.letterCorrect : state === "partial" ? styles.letterPartial : state === "incorrect" ? styles.letterIncorrect : state === "selected" ? styles.letterSelected : null;
  const tone = state === "correct" || state === "omitted_correct" ? styles.toneCorrect : state === "partial" ? styles.tonePartial : state === "incorrect" ? styles.toneIncorrect : state === "selected" ? styles.toneSelected : null;
  const checkFill = state === "correct" ? styles.fillCorrect : state === "partial" ? styles.fillPartial : state === "incorrect" ? styles.fillIncorrect : styles.fillSelected;
  const reviewBorder = state === "correct" || state === "omitted_correct" || state === "partial" || state === "incorrect";
  // Result is never colour-only: a drawn icon backs the border colour (decorative; the row label carries the wording).
  const resultIcon = state === "correct" || state === "omitted_correct" ? { color: (st: ReturnType<typeof createStyles>) => st.letterCorrect.color, name: "check" as const }
    : state === "incorrect" ? { color: (st: ReturnType<typeof createStyles>) => st.letterIncorrect.color, name: "close" as const }
    : state === "partial" ? { color: (st: ReturnType<typeof createStyles>) => st.letterPartial.color, name: "alert-triangle" as const } : null;
  const optionText = <OptionTextLayout key={JSON.stringify([textMeasurementKey(text, windowWidth, fontScale, physicalScale), letter, reviewBorder])} physicalScale={physicalScale} style={resultLabel ? [styles.text, styles.labeledOptionText] : styles.text} text={text} />;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, checked: accessibilityState?.checked ?? selected, disabled }}
      accessibilityValue={accessibilityValue}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.option, stateStyle(state, styles), pressed && !disabled ? styles.pressed : null, disabled ? styles.locked : null]}
      testID={testID}
    >
      {marker === "checkbox"
        ? <View style={[styles.checkBox, selected ? checkFill : tone, state === "omitted_correct" ? styles.checkBoxOmitted : null]}>
          {selected ? <Icon color={styles.checkMark.color} name={state === "incorrect" ? "close" : "check"} size={16} /> : null}
          {state === "omitted_correct" ? <Icon color={styles.omittedMark.color} name="check" size={16} /> : null}
        </View>
        : <View style={[styles.letterBadge, tone]}>
          <Text key={`letter:${fontScale}`} maxFontSizeMultiplier={2} style={[styles.letterText, correctness]}>{letter}</Text>
        </View>}
      {resultLabel ? <View style={styles.labeledText}>
        <Text maxFontSizeMultiplier={2} style={[styles.resultLabel, correctness]}>{resultLabel}</Text>
        {optionText}
      </View> : optionText}
      {resultIcon && marker === "letter" ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.resultIcon}>
        <Icon color={resultIcon.color(styles)} name={resultIcon.name} size={20} />
      </View> : reserveResultSpace && marker === "letter" ? <View style={styles.resultIcon} /> : null}
    </Pressable>
  );
}

function OptionTextLayout({ physicalScale, style, text }: Readonly<{ physicalScale: number; style: StyleProp<TextStyle>; text: string }>) {
  const [minimumHeight, setMinimumHeight] = useState<number>();
  const [measureOnce] = useState(() => createOneTimeTextMinimumHeight(physicalScale));
  return <Text
    maxFontSizeMultiplier={2}
    onLayout={(event) => {
      const nextMinimumHeight = measureOnce(event.nativeEvent.layout.height);
      if (nextMinimumHeight !== undefined) setMinimumHeight(nextMinimumHeight);
    }}
    style={minimumHeight === undefined ? style : [style, { minHeight: minimumHeight }]}
  >{text}</Text>;
}

function stateStyle(state: AnswerOptionState, styles: ReturnType<typeof createStyles>) {
  if (state === "correct") return styles.correct;
  if (state === "omitted_correct") return styles.omittedCorrect;
  if (state === "incorrect") return styles.incorrect;
  if (state === "partial") return styles.partial;
  if (state === "selected") return styles.selected;
  if (state === "not_selected") return styles.notSelected;
  return styles.default;
}

/** The thicker result border takes its width from the padding, so the text keeps its place. */
const resultPadding = spacing.lg - 0.5;

const createStyles = (palette: AppColors) => StyleSheet.create({
  correct: { backgroundColor: palette.successSoft, borderColor: palette.success, borderWidth: 2, padding: resultPadding },
  default: { backgroundColor: palette.elevatedSurface, borderColor: palette.border },
  incorrect: { backgroundColor: palette.dangerSoft, borderColor: palette.danger, borderWidth: 2, padding: resultPadding },
  partial: { backgroundColor: palette.warningSoft, borderColor: palette.warning, borderWidth: 2, padding: resultPadding },
  labeledText: { flex: 1, gap: spacing.xs },
  labeledOptionText: { flex: 0 },
  checkBox: { alignItems: "center", borderColor: palette.borderStrong, borderRadius: radius.sm, borderWidth: 1.5, height: 24, justifyContent: "center", width: 24 },
  checkBoxOmitted: { borderColor: palette.success, borderStyle: "dashed" },
  omittedMark: { color: palette.success },
  resultIcon: { alignItems: "center", justifyContent: "center", width: 20 },
  checkMark: { color: palette.onPrimary },
  fillCorrect: { backgroundColor: palette.success, borderColor: palette.success },
  fillIncorrect: { backgroundColor: palette.danger, borderColor: palette.danger },
  fillPartial: { backgroundColor: palette.warning, borderColor: palette.warning },
  fillSelected: { backgroundColor: palette.primary, borderColor: palette.primary },
  letterBadge: { alignItems: "center", borderColor: palette.borderStrong, borderRadius: radius.sm, borderWidth: 1.5, justifyContent: "center", minHeight: 24, minWidth: 24, padding: 2 },
  toneCorrect: { borderColor: palette.success },
  toneIncorrect: { borderColor: palette.danger },
  tonePartial: { borderColor: palette.warning },
  toneSelected: { borderColor: palette.primary },
  letterCorrect: { color: palette.success },
  letterIncorrect: { color: palette.danger },
  letterPartial: { color: palette.warning },
  letterSelected: { color: palette.primary },
  letterText: { color: palette.textMuted, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, lineHeight: 16 },
  locked: { opacity: 0.9 },
  notSelected: { backgroundColor: palette.elevatedSurface, borderColor: palette.borderStrong },
  omittedCorrect: { backgroundColor: palette.successSoft, borderColor: palette.success, borderStyle: "solid", borderWidth: 2, padding: resultPadding },
  option: { alignItems: "center", borderRadius: radius.lg, borderWidth: 1.5, flexDirection: "row", gap: 14, minHeight: 54, padding: spacing.lg },
  pressed: { opacity: 0.82 },
  resultLabel: { ...typography.caption, fontWeight: "600" },
  selected: { backgroundColor: palette.surface, borderColor: palette.primary },
  text: { ...typography.body, color: palette.textPrimary, flex: 1 },
});
