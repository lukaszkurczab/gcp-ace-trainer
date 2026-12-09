import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";
import ts from "typescript";

// UI-48: HIG asks for 44 pt touch targets. Every touchable whose style resolves to a
// numeric minHeight/height below 44 must widen its hit area with hitSlop.
const MIN_TARGET = 44;
const TOUCHABLES = new Set(["Pressable", "TouchableOpacity", "TouchableHighlight", "TouchableWithoutFeedback"]);
const roots = [join(process.cwd(), "src", "features"), join(process.cwd(), "src", "components")];

function listTsxSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listTsxSources(path);
    return entry.name.endsWith(".tsx") && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

function numericValue(node: ts.Expression): number | null {
  return ts.isNumericLiteral(node) ? Number(node.text) : null;
}

function smallTargetStyles(source: ts.SourceFile): Map<string, number> {
  const small = new Map<string, number>();
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === "StyleSheet.create") {
      const [argument] = node.arguments;
      if (argument && ts.isObjectLiteralExpression(argument)) {
        for (const style of argument.properties) {
          if (!ts.isPropertyAssignment(style) || !ts.isObjectLiteralExpression(style.initializer)) continue;
          for (const rule of style.initializer.properties) {
            if (!ts.isPropertyAssignment(rule)) continue;
            const name = rule.name.getText(source);
            const value = numericValue(rule.initializer);
            if ((name === "minHeight" || name === "height") && value !== null && value < MIN_TARGET) small.set(style.name.getText(source), value);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return small;
}

function undersizedTouchables(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const small = smallTargetStyles(source);
  const findings: string[] = [];
  const visit = (node: ts.Node) => {
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && TOUCHABLES.has(node.tagName.getText(source))) {
      const attributes = node.attributes.properties.filter(ts.isJsxAttribute);
      const hasHitSlop = attributes.some((attribute) => attribute.name.getText(source) === "hitSlop");
      const style = attributes.find((attribute) => attribute.name.getText(source) === "style");
      const referenced = [...(style?.initializer?.getText(source).matchAll(/styles\.(\w+)/g) ?? [])].map((match) => match[1] as string);
      const offender = referenced.find((name) => small.has(name));
      if (offender && !hasHitSlop) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
        findings.push(`${relative(process.cwd(), path)}:${line + 1} styles.${offender}=${small.get(offender)}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

test("touchables are at least 44 pt tall or carry hitSlop", () => {
  const findings = roots.flatMap(listTsxSources).flatMap(undersizedTouchables);
  assert.deepEqual(findings, []);
});
