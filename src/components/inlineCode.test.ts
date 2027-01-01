import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import vm from "node:vm";
import { buildGlossaryPresentation } from "../features/glossary/glossaryPolicy";

type Part = Readonly<{ code: boolean; text: string }>;
type Module = Readonly<{ splitInlineCode(text: string): readonly Part[]; withInlineCode(text: string): unknown; inlineCodeLabel(text: string): string }>;

function load(): Module {
  const source = readFileSync(new URL("./inlineCode.tsx", import.meta.url), "utf8");
  const javascript = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: "jsx", module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(javascript, {
    exports: module.exports, module,
    jsx: (_type: unknown, props: Record<string, unknown>, child: unknown) => ({ code: child, font: (props.style as { fontFamily: string }).fontFamily }),
    require: () => ({ Platform: { OS: "ios" }, Text: "Text" }),
  });
  return module.exports as Module;
}

const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

test("backticked spans become monospace text without the backticks", () => {
  const { withInlineCode } = load();
  assert.deepEqual(plain(withInlineCode("Depth of `root` is `0`.")), ["Depth of ", { code: "root", font: "Menlo" }, " is ", { code: "0", font: "Menlo" }, "."]);
  assert.equal(withInlineCode("No code here."), "No code here.");
});

test("screen-reader labels drop the backticks of code spans only", () => {
  const { inlineCodeLabel } = load();
  assert.equal(inlineCodeLabel("Depth of `root` is `0`."), "Depth of root is 0.");
  assert.equal(inlineCodeLabel("const fullName = `${first}`"), "const fullName = `${first}`");
});

test("a lone backtick and a JavaScript template literal stay as written", () => {
  const { splitInlineCode } = load();
  for (const text of ["Changes @ to ` and [ to {.", "const fullName = `${first} ${last}` is derived."]) {
    assert.deepEqual(plain(splitInlineCode(text)).map((part: Part) => part.text).join(""), text);
    assert.ok(plain(splitInlineCode(text)).every((part: Part) => !part.code));
  }
  assert.deepEqual(plain(splitInlineCode("`${a}` then `b`")), [{ code: false, text: "`${a}`" }, { code: false, text: " then " }, { code: true, text: "b" }]);
});

test("glossary underlines and code spans share one text: each term once, code kept", () => {
  const { splitInlineCode } = load();
  const parts = ["The `push` is cheap on average.", "That is its amortized cost; amortized again."].flatMap((text) => plain(splitInlineCode(text)) as Part[]);
  const presentation = buildGlossaryPresentation({ trackId: "coding-interview-dsa-problem-solving", termIds: ["amortized-analysis"] }, parts.map((part) => part.text));
  assert.ok(presentation);
  assert.deepEqual(parts.filter((part) => part.code).map((part) => part.text), ["push"]);
  assert.equal(presentation.segmentsByText.flat().filter((segment) => segment.termId).length, 1);
  assert.deepEqual(presentation.segmentsByText.map((segments) => segments.map((segment) => segment.text).join("")), parts.map((part) => part.text));
});
