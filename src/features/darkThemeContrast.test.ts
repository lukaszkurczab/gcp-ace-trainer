import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";
import ts from "typescript";

// UI-40: React Native's default text colour is black and the default placeholder colour is a
// system grey; both are unreadable on dark surfaces. Every TextInput must take its
// placeholder colour from the palette, and every Text must carry a style (palette colour).
const roots = [join(process.cwd(), "src", "features"), join(process.cwd(), "src", "components")];

function listTsxSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listTsxSources(path);
    return entry.name.endsWith(".tsx") && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

function findings(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(source);
      const names = node.attributes.properties.map((attribute) => (ts.isJsxAttribute(attribute) ? attribute.name.getText(source) : "..."));
      const forwardsProps = names.includes("...");
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      const where = `${relative(process.cwd(), path)}:${line + 1}`;
      if (tag === "TextInput" && !forwardsProps && !names.includes("placeholderTextColor")) found.push(`${where} TextInput without placeholderTextColor`);
      if (tag === "Text" && !forwardsProps && !names.includes("style")) found.push(`${where} Text without style (default colour is black)`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

test("TextInput has a themed placeholder colour and Text has a themed style", () => {
  const all = roots.flatMap(listTsxSources).flatMap(findings);
  assert.deepEqual(all, []);
});
