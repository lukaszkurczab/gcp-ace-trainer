import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";

// Release bundles see only `process.env.EXPO_PUBLIC_*` reads that Expo's Babel
// preset inlines. An indirect read compiles to `undefined`, which hid the
// sandbox runtime (Premium testing, registration documents) in every EAS build.
const require = createRequire(import.meta.url);
const root = process.cwd();
const source = path.join(root, "src/infrastructure/runtime/runtimeMode.ts");

function compileReleaseBundle(mode: string): string {
  const babel = require("@babel/core") as { transformSync(code: string, options: object): { code?: string | null } | null };
  const previous = { mode: process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE, node: process.env.NODE_ENV, babel: process.env.BABEL_ENV };
  process.env.EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE = mode;
  process.env.NODE_ENV = "production";
  process.env.BABEL_ENV = "production";
  try {
    const result = babel.transformSync(readFileSync(source, "utf8"), {
      filename: source,
      babelrc: false,
      configFile: false,
      presets: [require.resolve("babel-preset-expo")],
      caller: { name: "metro", bundler: "metro", platform: "android", isDev: false, isServer: false },
    });
    return result?.code ?? "";
  } finally {
    for (const [key, value] of [["EXPO_PUBLIC_PATTERNLY_RUNTIME_MODE", previous.mode], ["NODE_ENV", previous.node], ["BABEL_ENV", previous.babel]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function readerBody(code: string): string {
  const start = code.indexOf("function readPatternlyRuntimeMode");
  assert.notEqual(start, -1, "readPatternlyRuntimeMode is in the bundle");
  return code.slice(start, code.indexOf("function ", start + 10));
}

test("the release bundle carries the sandbox runtime mode in the default reader", () => {
  const body = readerBody(compileReleaseBundle("sandbox"));
  assert.match(body, /parsePatternlyRuntimeMode\("sandbox"\)/u);
});

test("the release bundle carries the release runtime mode in the default reader", () => {
  const body = readerBody(compileReleaseBundle("release"));
  assert.match(body, /parsePatternlyRuntimeMode\("release"\)/u);
});
