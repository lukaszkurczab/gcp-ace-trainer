import { createElement, type ComponentType } from "react";

/** Props the dimension value card passes; a strict subset of AnswerOption's props, so AnswerOption is accepted directly. */
export type PracticeDimensionValueCardProps = Readonly<{
  accessibilityLabel: string;
  accessibilityRole: "radio";
  accessibilityState: Readonly<{ checked: boolean; disabled: boolean; selected: boolean }>;
  disabled: boolean;
  letter: string;
  marker: "letter";
  onPress: () => void;
  state: PracticeDimensionValueState;
  testID?: string;
  text: string;
}>;

/** Answer-option state a dimension value card can show (subset of AnswerOptionState). */
export type PracticeDimensionValueState = "default" | "selected" | "not_selected" | "correct" | "incorrect" | "omitted_correct";

export function practiceDimensionValueState(checked: boolean, editable: boolean): PracticeDimensionValueState {
  if (checked) return "selected";
  return editable ? "default" : "not_selected";
}

/**
 * Small production leaf for one value of a dimension (complexity / decision matrix).
 * UI-22: it renders the same full-width answer-option card as the A–D options
 * (OptionComponent is `AnswerOption` in production), with a letter badge per value,
 * and forwards accessible single-choice semantics (radio + checked, UI-64).
 */
export function PracticeDimensionValueButton(props: Readonly<{
  OptionComponent: ComponentType<PracticeDimensionValueCardProps>;
  accessibilityLabel: string;
  checked: boolean;
  editable: boolean;
  index: number;
  onPress: () => void;
  /** Known only after the answer is checked (UI-66). */
  resultState?: PracticeDimensionValueState;
  text: string;
  testID?: string;
}>) {
  const cardProps: PracticeDimensionValueCardProps = {
    accessibilityLabel: props.accessibilityLabel,
    accessibilityRole: "radio",
    accessibilityState: { checked: props.checked, disabled: !props.editable, selected: props.checked },
    disabled: !props.editable,
    letter: String.fromCharCode(65 + props.index),
    marker: "letter",
    onPress: props.onPress,
    state: props.resultState ?? practiceDimensionValueState(props.checked, props.editable),
    testID: props.testID,
    text: props.text,
  };
  return createElement(props.OptionComponent, cardProps);
}
