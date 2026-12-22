import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("answer option badge has no palette.border fill and is outlined in the state colour", () => {
  const source = read("./AnswerOption.tsx");
  const badge = /letterBadge:\s*\{([^}]*)\}/.exec(source)?.[1] ?? "";
  assert.ok(badge.length > 0);
  assert.doesNotMatch(badge, /backgroundColor/, "badge has no fill");
  assert.doesNotMatch(source, /backgroundColor:\s*palette\.border\b/);
  assert.match(badge, /borderWidth/);
  for (const tone of ["toneCorrect", "toneIncorrect", "tonePartial", "toneSelected"]) assert.match(source, new RegExp(`${tone}:\\s*\\{ borderColor`));
  assert.match(source, /omittedCorrect: \{ backgroundColor: palette\.successSoft/, "correct cards share one fill");
});

test("multiple choice and selection markers are drawn, not Unicode glyphs", () => {
  const files = [
    "./AnswerOption.tsx",
    "../features/practice/PracticeResponseControls.tsx",
    "../features/exam/ExamResponseControls.tsx",
    "../features/practice/ApproachChallengeScreen.tsx",
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /letter=\{[^}]*["'][☐☑✓✗○]["']/u, `${file} passes no Unicode marker as letter`);
  }
  assert.match(read("./AnswerOption.tsx"), /marker === "checkbox"/);
  assert.match(read("./AnswerOption.tsx"), /<Icon /);
  assert.match(read("../features/practice/PracticeResponseControls.tsx"), /marker=\{role === "checkbox" \? "checkbox" : "letter"\}/);
  assert.match(read("../features/exam/ExamResponseControls.tsx"), /marker=\{multiple \? "checkbox" : "letter"\}/);
});

test("result states are not colour-only and statement selects use an icon, not a Unicode arrow", () => {
  const source = read("./AnswerOption.tsx");
  assert.match(source, /correctBorder = \{ borderWidth: 3,/);
  for (const state of ["correct", "omittedCorrect"]) assert.match(source, new RegExp(`\\b${state}: \\{[^}]*\\.\\.\\.correctBorder`), `${state} has the thick border`);
  for (const state of ["incorrect", "partial"]) assert.doesNotMatch(new RegExp(`\\n  ${state}: \\{([^}]*)\\}`).exec(source)?.[1] ?? "correctBorder", /correctBorder|borderWidth/, `${state} keeps the thin border`);
  assert.match(source, /styles\.letterBadge, tone, resultFill\]/, "the badge fills only for the user's own choice");
  assert.match(source, /resultFill = state === "correct" \? styles\.fillCorrect : state === "partial" \? styles\.fillPartial : state === "incorrect" \? styles\.fillIncorrect : null/);
  assert.equal(source.match(/<Icon /g)?.length, 1, "UI-67: only the unchecked-answer checkbox tick is an icon");
  assert.match(source, /state === "selected" \? <Icon /);
  assert.doesNotMatch(read("../features/exam/ExamResponseControls.tsx"), /▾/);
});
