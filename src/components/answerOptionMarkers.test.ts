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
  assert.match(source, /resultIcon/);
  assert.match(source, /name: "check"/);
  assert.match(source, /name: "close"/);
  assert.match(source, /checkBoxOmitted: \{[^}]*borderStyle: "dashed"/, "omitted correct option has its own marker");
  assert.doesNotMatch(read("../features/exam/ExamResponseControls.tsx"), /▾/);
});
