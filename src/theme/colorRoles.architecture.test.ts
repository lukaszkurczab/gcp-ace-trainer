import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const srcRoot = path.resolve(__dirname, "..");
const ignoredFiles = new Set([path.join(srcRoot, "theme", "tokens.ts")]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = path.join(directory, entry);
    if (statSync(fullPath).isDirectory()) return sourceFiles(fullPath);
    if (!/\.(ts|tsx)$/.test(entry) || /\.test\.(ts|tsx)$/.test(entry)) return [];
    return ignoredFiles.has(fullPath) ? [] : [fullPath];
  });
}

test("deprecated info color role is not used outside tokens (UI-32, D10: use primary)", () => {
  const offenders = sourceFiles(srcRoot).filter((file) => /\b(?:palette|colors|theme\.colors)\.info(?:Soft)?\b/.test(readFileSync(file, "utf8")));
  assert.deepEqual(offenders.map((file) => path.relative(srcRoot, file)), []);
});
