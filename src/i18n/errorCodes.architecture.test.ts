import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { TARGET_LOCALES } from "../preferences/localeResolver";

// UI-71: technical codes are diagnostic only. No translation and no composed text
// may put one in square brackets.

const srcRoot = path.resolve(__dirname, "..");
const BRACKETED_CODE = /\[[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\]/u;
const BRACKETED_TRANSLATION = /\[\s*(?:\{\{|\$t\(|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\s*\])/u;
const CODE_EXPRESSION = /code|diagnostic/iu;
// Internal bootstrap reason: parsed by startupFailureDiagnosticCode, never rendered.
const INTERNAL_TRANSPORT = "application/operationalDiagnostics.ts: \" [\"";
const INTERNAL_CALLERS = ["application/bootstrap/applicationBootstrap.ts", "content/application/ContentPreparationGate.tsx"];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" || entry.name === "locales" ? [] : sourceFiles(absolute);
    return /\.tsx?$/u.test(entry.name) && !/\.test\.tsx?$/u.test(entry.name) ? [absolute] : [];
  });
}

/** `[` before an inserted value: after whitespace it is prose, otherwise only a code-like value counts. */
function wrapsCode(before: string, inserted: string, after: string | null): boolean {
  if (!before.endsWith("[") || (after !== null && !after.startsWith("]"))) return false;
  return /\s\[$/u.test(before) || CODE_EXPRESSION.test(inserted);
}

function bracketedCodes(fileName: string, source: string): string[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      if (BRACKETED_CODE.test(node.text)) found.push(node.getText(file));
    }
    if (ts.isTemplateExpression(node)) {
      node.templateSpans.forEach((span, index) => {
        const before = index === 0 ? node.head.text : node.templateSpans[index - 1]!.literal.text;
        if (wrapsCode(before, span.expression.getText(file), span.literal.text)) found.push(node.getText(file));
      });
    }
    // "text [" + code + "]"
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = ts.isBinaryExpression(node.left) ? node.left.right : node.left;
      if (ts.isStringLiteralLike(left) && wrapsCode(left.text, node.right.getText(file), null)) found.push(left.getText(file));
    }
    // <Text>label [{code}]</Text>
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      node.children.forEach((child, index) => {
        const before = node.children[index - 1];
        const after = node.children[index + 1];
        if (ts.isJsxExpression(child) && before && ts.isJsxText(before) && after && ts.isJsxText(after)
          && wrapsCode(before.text, child.getText(file), after.text)) found.push(child.getText(file));
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

function translationStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) => [key, ...translationStrings(child)]);
}

test("no translation key or value puts a code or interpolation in square brackets (UI-71)", () => {
  const offenders = TARGET_LOCALES.flatMap((locale) => {
    const directory = path.join(srcRoot, "locales", locale);
    return readdirSync(directory).filter((file) => file.endsWith(".json")).flatMap((file) =>
      translationStrings(JSON.parse(readFileSync(path.join(directory, file), "utf8")))
        .filter((text) => BRACKETED_TRANSLATION.test(text))
        .map((text) => `${locale}/${file}: ${text}`));
  });
  assert.deepEqual(offenders, []);
});

test("no source text inserts a code in square brackets (UI-71)", () => {
  const offenders = sourceFiles(srcRoot).flatMap((file) =>
    bracketedCodes(file, readFileSync(file, "utf8")).map((text) => `${path.relative(srcRoot, file)}: ${text}`));
  assert.deepEqual(offenders.filter((offender) => offender !== INTERNAL_TRANSPORT), []);
});

test("only bootstrap asks for the internal code suffix (UI-71)", () => {
  const callers = sourceFiles(srcRoot)
    .filter((file) => /includeDiagnosticCode:\s*true/u.test(readFileSync(file, "utf8")))
    .map((file) => path.relative(srcRoot, file));
  assert.deepEqual(callers.sort(), INTERNAL_CALLERS);
});

test("the scan sees template, concatenation, JSX and literal codes (UI-71)", () => {
  for (const source of [
    "const a = `Failed [${value}]`;",
    "const a = `${label}[${result.code}]`;",
    "const a = fallback + \" [\" + value + \"]\";",
    "const a = <Text>Failed [{value}]</Text>;",
    "const a = \"Failed [LOCAL_OPERATION_FAILED]\";",
  ]) assert.ok(bracketedCodes("probe.tsx", source).length > 0, source);
  assert.deepEqual(bracketedCodes("probe.tsx", "const a = [`items[${index}]`, `[${parts.join(\",\")}]`, { [KEY]: 1 }];"), []);
  assert.match("Failed [{{code}}]", BRACKETED_TRANSLATION);
});
