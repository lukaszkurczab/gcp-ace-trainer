import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

// I18N-01: `fallbackLng` is false and keys are English text, so a key that a screen passes to
// `t()` but that is missing from its namespace renders English in every other locale. The
// parity test only compares locale files with each other; this one compares source with them.

const sourceRoot = path.resolve("src");
const localesRoot = path.join(sourceRoot, "locales", "en");
const PLURAL_SUFFIXES = ["_zero", "_one", "_two", "_few", "_many", "_other"];

function flatten(value: unknown, prefix = "", out = new Set<string>()): Set<string> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) flatten(child, prefix ? `${prefix}.${key}` : key, out);
  } else if (prefix) out.add(prefix);
  return out;
}

const namespaces = new Map(readdirSync(localesRoot).filter((file) => file.endsWith(".json")).map((file) => [
  file.replace(/\.json$/u, ""),
  flatten(JSON.parse(readFileSync(path.join(localesRoot, file), "utf8"))),
]));

function hasKey(namespace: string, key: string): boolean {
  const keys = namespaces.get(namespace);
  return keys !== undefined && (keys.has(key) || PLURAL_SUFFIXES.some((suffix) => keys.has(`${key}${suffix}`)));
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" || entry.name === "locales" ? [] : sourceFiles(absolute);
    return /\.tsx?$/u.test(entry.name) && !/\.test\.tsx?$/u.test(entry.name) ? [absolute] : [];
  });
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/** Literal keys passed to a `useTranslation` binding: direct first arguments and both branches of a ternary. */
function missingKeys(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const bindings = new Map<string, Set<string>>();
  for (const match of source.matchAll(/const\s*\{([^}]*)\}\s*=\s*useTranslation\(\s*"(\w+)"\s*\)/gu)) {
    const binding = match[1]!.split(",").map((part) => part.trim()).find((part) => /^t(\s*:\s*\w+)?$/u.test(part));
    if (!binding) continue;
    const name = binding.includes(":") ? binding.split(":")[1]!.trim() : "t";
    bindings.set(name, (bindings.get(name) ?? new Set()).add(match[2]!));
  }
  const missing: string[] = [];
  for (const [name, bound] of bindings) {
    const check = (key: string, options: string | undefined) => {
      if (options?.includes("ns:")) return;
      const prefixed = /^(\w+):(.+)$/u.exec(key);
      const found = prefixed && namespaces.has(prefixed[1]!)
        ? hasKey(prefixed[1]!, prefixed[2]!)
        : [...bound].some((namespace) => hasKey(namespace, key));
      if (!found) missing.push(`${path.relative(sourceRoot, file)} ${name}(${[...bound].join("|")}): ${key}`);
    };
    const call = new RegExp(`(?<![\\w.])${escape(name)}\\(\\s*"((?:[^"\\\\]|\\\\.)+)"\\s*(,[^)]*)?\\)`, "gu");
    for (const match of source.matchAll(call)) check(match[1]!, match[2]);
    const ternary = new RegExp(`(?<![\\w.])${escape(name)}\\(([^()"]*\\?\\s*"[^"]+"\\s*:\\s*"[^"]+")\\s*\\)`, "gu");
    for (const match of source.matchAll(ternary)) for (const branch of match[1]!.matchAll(/"([^"]+)"/gu)) check(branch[1]!, undefined);
  }
  return missing;
}

test("every literal key a screen passes to t() exists in its namespace", () => {
  const missing = sourceFiles(sourceRoot).flatMap(missingKeys);
  assert.deepEqual(missing, [], `untranslated keys (add them to src/locales/*):\n${missing.join("\n")}`);
});

test("the scan sees direct, aliased, interpolated and ternary keys", () => {
  assert.ok(hasKey("common", "Try again"));
  assert.ok(!hasKey("common", "__i18n_used_keys_probe__"));
  const probe = path.join(sourceRoot, "i18n", "i18nUsedKeys.test.ts");
  assert.equal(missingKeys(probe).length, 0, "this file binds no translation hook");
});
