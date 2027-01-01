import { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type AccessibilityState, type AccessibilityValue, type StyleProp, type TextStyle } from "react-native";

import { useThemedStyles } from "../preferences";
import { radius, spacing, typography } from "../theme";
import type { AppColors } from "../theme";
import { Icon } from "./Icon";
import { inlineCodeLabel, withInlineCode } from "./inlineCode";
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
  state: AnswerOptionState;
  testID?: string;
  text: string;
}>;

/**
 * Canonical Figma Answer Option used by Practice, Simulation, and Review.
 * Result without icons and not by hue alone (UI-67): a thick border is the correct answer, a filled badge is the user's own choice.
 */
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
  state,
  testID,
  text,
}: AnswerOptionProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale, scale: physicalScale, width: windowWidth } = useWindowDimensions();
  const selected = state === "selected" || state === "correct" || state === "partial" || state === "incorrect";
  const resultTone = state === "correct" || state === "omitted_correct" ? styles.letterCorrect : state === "partial" ? styles.letterPartial : state === "incorrect" ? styles.letterIncorrect : state === "selected" ? styles.letterSelected : null;
  const tone = state === "correct" || state === "omitted_correct" ? styles.toneCorrect : state === "partial" ? styles.tonePartial : state === "incorrect" ? styles.toneIncorrect : state === "selected" ? styles.toneSelected : null;
  const resultFill = state === "correct" ? styles.fillCorrect : state === "partial" ? styles.fillPartial : state === "incorrect" ? styles.fillIncorrect : null;
  const reviewBorder = resultFill !== null || state === "omitted_correct";
  const optionText = <OptionTextLayout key={JSON.stringify([textMeasurementKey(text, windowWidth, fontScale, physicalScale), letter, reviewBorder])} physicalScale={physicalScale} style={resultLabel ? [styles.text, styles.labeledOptionText] : styles.text} text={text} />;

  return (
    <Pressable
      accessibilityLabel={inlineCodeLabel(accessibilityLabel)}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, checked: accessibilityState?.checked ?? selected, disabled }}
      accessibilityValue={accessibilityValue}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.option, stateStyle(state, styles), pressed && !disabled ? styles.pressed : null, disabled ? styles.locked : null]}
      testID={testID}
    >
      {marker === "checkbox"
        ? <View style={[styles.checkBox, tone, resultFill, state === "selected" ? styles.fillSelected : null]}>
          {state === "selected" ? <Icon color={styles.onFill.color} name="check" size={16} /> : null}
        </View>
        : <View style={[styles.letterBadge, tone, resultFill]}>
          <Text key={`letter:${fontScale}`} maxFontSizeMultiplier={2} style={[styles.letterText, resultTone, resultFill ? styles.onFill : null]}>{letter}</Text>
        </View>}
      {resultLabel ? <View style={styles.labeledText}>
        <Text maxFontSizeMultiplier={2} style={[styles.resultLabel, resultTone]}>{resultLabel}</Text>
        {optionText}
      </View> : optionText}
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
  >{withInlineCode(text)}</Text>;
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

/** The thicker border takes its width from the padding, so the text keeps its place. */
const correctBorder = { borderWidth: 3, padding: spacing.lg - 1.5 } as const;

const createStyles = (palette: AppColors) => StyleSheet.create({
  correct: { backgroundColor: palette.successSoft, borderColor: palette.success, ...correctBorder },
  default: { backgroundColor: palette.elevatedSurface, borderColor: palette.border },
  incorrect: { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
  partial: { backgroundColor: palette.warningSoft, borderColor: palette.warning },
  labeledText: { flex: 1, gap: spacing.xs },
  labeledOptionText: { flex: 0 },
  checkBox: { alignItems: "center", borderColor: palette.borderStrong, borderRadius: radius.sm, borderWidth: 1.5, height: 24, justifyContent: "center", width: 24 },
  onFill: { color: palette.onPrimary },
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
  omittedCorrect: { backgroundColor: palette.successSoft, borderColor: palette.success, borderStyle: "solid", ...correctBorder },
  option: { alignItems: "center", borderRadius: radius.lg, borderWidth: 1.5, flexDirection: "row", gap: 14, minHeight: 54, padding: spacing.lg },
  pressed: { opacity: 0.82 },
  resultLabel: { ...typography.caption, fontWeight: "600" },
  selected: { backgroundColor: palette.surface, borderColor: palette.primary },
  text: { ...typography.body, color: palette.textPrimary, flex: 1 },
});
