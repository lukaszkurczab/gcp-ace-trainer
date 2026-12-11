import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";

import { loadCanonicalRuntimeCatalog } from "../../content/canonical/runtimeCatalog";
import { CODING_INTERVIEW_TRACK_ID } from "../../domain/tracks/trackRegistry";
import { PracticeDimensionValueButton } from "./PracticeDimensionValueButton";
import { toggleDimensionSelection } from "./practiceSessionPresentation";

test("the production dimension checkbox callback retains every selected ID through canonical scoring", async () => {
  const OptionHost = (props: Record<string, unknown>) => createElement("answer-option", props);
  const catalog = await loadCanonicalRuntimeCatalog();
  const track = catalog.getTrack(CODING_INTERVIEW_TRACK_ID);
  const question = track.getQuestion("alg-arrays-frequency-state-016");
  assert.ok(question);
  assert.equal(question.interaction.type, "complexity");
  if (question.interaction.type !== "complexity") throw new Error("Expected the authored complexity item.");
  const expectedValueIds = { auxiliary_space: ["O(1)"], time: ["O(n)"] } as const;
  assert.equal(question.answer.type, "complexity");
  if (question.answer.type !== "complexity") throw new Error("Expected authored complexity answer data.");
  assert.deepEqual(question.answer.selectedValueIdsByDimension, expectedValueIds, "the current fixed-alphabet frequency question has constant auxiliary space and linear scan time");

  let selected: Readonly<Record<string, readonly string[]>> = {};
  const pressValue = (dimensionId: string, valueId: string) => {
    const element = PracticeDimensionValueButton({
      OptionComponent: OptionHost,
      accessibilityLabel: `${dimensionId} ${valueId}`,
      checked: selected[dimensionId]?.includes(valueId) ?? false,
      editable: true,
      index: 0,
      onPress: () => { selected = toggleDimensionSelection(selected, dimensionId, valueId); },
      text: valueId,
    });
    const pressable = element.props as Readonly<{ disabled: boolean; onPress: () => void }>;
    assert.equal(pressable.disabled, false);
    pressable.onPress();
  };

  pressValue("auxiliary_space", "O(1)");
  pressValue("auxiliary_space", "O(n)");
  assert.deepEqual(selected.auxiliary_space, ["O(1)", "O(n)"]);
  const overselectedResponse = { type: "complexity" as const, selectedValueIdsByDimension: { ...selected, time: expectedValueIds.time } };
  const partial = track.interactions.evaluate(question, overselectedResponse);
  assert.equal(partial.complete, true);
  assert.equal(partial.result?.kind, "partial", "the selected IDs survive the checkbox callback and canonical scoring recognizes the extra dimension value");

  pressValue("auxiliary_space", "O(n)");
  pressValue("time", "O(n)");
  assert.deepEqual(selected, expectedValueIds);
  const evaluation = track.interactions.evaluate(question, { type: "complexity", selectedValueIdsByDimension: selected });
  assert.equal(evaluation.complete, true);
  assert.equal(evaluation.result?.kind, "correct");

  const disabledElement = PracticeDimensionValueButton({
    OptionComponent: OptionHost,
    accessibilityLabel: "Locked value",
    checked: false,
    editable: false,
    index: 0,
    onPress: () => assert.fail("A locked checkbox must not emit a response event"),
    text: "O(26)",
  });
  assert.equal((disabledElement.props as { disabled: boolean }).disabled, true);
});

test("UI-22: a dimension value is the same A–D answer-option card and announces its selected state", () => {
  const OptionHost = (props: Record<string, unknown>) => createElement("answer-option", props);
  const card = (checked: boolean, editable: boolean, index: number) => PracticeDimensionValueButton({
    OptionComponent: OptionHost,
    accessibilityLabel: "Auxiliary space: O(n)",
    checked,
    editable,
    index,
    onPress: () => undefined,
    testID: "value",
    text: "O(n)",
  }).props as Readonly<Record<string, unknown>>;

  const selected = card(true, true, 2);
  assert.equal(selected.accessibilityRole, "checkbox");
  assert.deepEqual(selected.accessibilityState, { checked: true, disabled: false, selected: true });
  assert.equal(selected.state, "selected");
  assert.equal(selected.marker, "letter", "values carry the same letter badge as A–D options");
  assert.equal(selected.letter, "C");
  assert.equal(selected.text, "O(n)");
  assert.equal(selected.testID, "value");

  const unselected = card(false, true, 0);
  assert.equal(unselected.state, "default");
  assert.equal(unselected.letter, "A");
  assert.deepEqual(unselected.accessibilityState, { checked: false, disabled: false, selected: false });

  const locked = card(false, false, 1);
  assert.equal(locked.state, "not_selected");
  assert.equal(locked.disabled, true);
  assert.equal(card(true, false, 1).state, "selected", "a locked answer keeps its selected look");
});

test("UI-22: practice and simulation render dimension values with the AnswerOption card in titled sections", () => {
  const practice = readFileSync("src/features/practice/PracticeResponseControls.tsx", "utf8");
  const simulation = readFileSync("src/features/simulation/SimulationSessionSurface.tsx", "utf8");
  for (const source of [practice, simulation]) {
    assert.match(source, /<PracticeDimensionValueButton\s+OptionComponent=\{AnswerOption\}/);
    assert.doesNotMatch(source, /as unknown as/);
    assert.match(source, /<Text accessibilityRole="header" maxFontSizeMultiplier=\{2\} style=\{styles\.dimension(?:Title|Label)\}>/);
    assert.match(source, /dimensionTitle\(/);
    assert.doesNotMatch(source, /valueGrid|valueRow|valueOption/, "no separate chip style for dimension values");
  }
  assert.match(practice, /runtimeSelectors\.session\.complexityValue\(itemId, dimension\.id, value\.id\)/);
  assert.match(simulation, /simulationOptionSelector\(itemId, `\$\{dimension\.id\}:\$\{value\.id\}`\)/);
});
