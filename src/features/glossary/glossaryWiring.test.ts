import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");

test("measuring screens (exam simulation, interview simulation) never reference the glossary", () => {
  for (const file of ["../exam/ExamScreen.tsx", "../simulation/AlgorithmsInterviewSimulationScreen.tsx"]) {
    assert.doesNotMatch(read(file), /glossary/iu, file);
  }
});

test("learning screens pass the glossary through the mode policy; reviews through the review policy", () => {
  for (const file of ["../practice/PracticeSessionScreen.tsx", "../practice/CertificationPracticeSessionScreen.tsx", "../practice/DesignInterviewPracticeScreen.tsx"]) {
    assert.match(read(file), /buildPracticeGlossaryInput\(\{[^}]*modeId: projection\.session\.modeId/u, file);
  }
  for (const file of ["../practice/AlgorithmsPracticeReviewScreen.tsx", "../exam/ExamReviewScreen.tsx", "../simulation/AlgorithmsInterviewSimulationResultScreen.tsx"]) {
    assert.match(read(file), /buildReviewGlossaryInput\(/u, file);
  }
});

test("answer options are never wrapped by the glossary (only the question card renders it)", () => {
  const users = ["../practice/PracticeResponseControls.tsx", "../../components/AnswerOption.tsx", "../../components/ChoiceRow.tsx"];
  for (const file of users) assert.doesNotMatch(read(file), /glossary/iu, file);
});
