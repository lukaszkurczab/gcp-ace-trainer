// Copies bank glossaries from CONTENT (`content/glossaries/<trackId>.json`) into the APP bundle
// (`src/content/generated/glossaries/`). Glossaries travel beside the question artifacts, not inside
// them, so they do not change artifact hashes or the content lock.
//
//   node --import tsx scripts/syncGlossaries.mjs sync  [--ref <git-ref>]   copy (and validate) every glossary
//   node --import tsx scripts/syncGlossaries.mjs check [--ref <git-ref>]   fail if the bundle differs from the source
//
// Without --ref the CONTENT working tree is read (PATTERNLY_CONTENT_ROOT or the sibling checkout);
// with --ref the files are read with `git show <ref>:...` and the CONTENT checkout is never switched.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveContentRepositoryRoot } from "./contentRepositoryRoot.mjs";
import validationModule from "../src/content/glossary/glossaryValidation.ts";
const { validateGlossaryShape } = validationModule.validateGlossaryShape ? validationModule : validationModule.default;

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_DIR = "content/glossaries";
export const TARGET_DIR = path.join(APP_ROOT, "src/content/generated/glossaries");

export function readSourceGlossaries({ contentRoot = resolveContentRepositoryRoot(APP_ROOT), ref = null } = {}) {
  if (ref) {
    const names = execFileSync("git", ["-C", contentRoot, "ls-tree", "--name-only", `${ref}:${SOURCE_DIR}`], { encoding: "utf8" }).split("\n").filter((name) => name.endsWith(".json"));
    return new Map(names.map((name) => [name, execFileSync("git", ["-C", contentRoot, "show", `${ref}:${SOURCE_DIR}/${name}`], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 })]));
  }
  const directory = path.join(contentRoot, SOURCE_DIR);
  if (!existsSync(directory)) return new Map();
  return new Map(readdirSync(directory).filter((name) => name.endsWith(".json")).map((name) => [name, readFileSync(path.join(directory, name), "utf8")]));
}

export function validateSourceGlossaries(files) {
  const errors = [];
  for (const [name, text] of files) {
    const trackId = name.replace(/\.json$/u, "");
    let parsed;
    try { parsed = JSON.parse(text); } catch (error) { errors.push(`${name}: ${error.message}`); continue; }
    errors.push(...validateGlossaryShape(parsed, trackId).map((message) => `${name}: ${message}`));
  }
  return errors;
}

export function run(mode, options = {}) {
  const files = readSourceGlossaries(options);
  const errors = validateSourceGlossaries(files);
  if (errors.length > 0) throw new Error(`Glossary validation failed:\n${errors.join("\n")}`);
  const targetDir = options.targetDir ?? TARGET_DIR;
  if (mode === "sync") {
    mkdirSync(targetDir, { recursive: true });
    for (const [name, text] of files) writeFileSync(path.join(targetDir, name), text);
    return { mode, files: [...files.keys()] };
  }
  const drift = [];
  for (const [name, text] of files) {
    const target = path.join(targetDir, name);
    if (!existsSync(target) || readFileSync(target, "utf8") !== text) drift.push(name);
  }
  const bundled = existsSync(targetDir) ? readdirSync(targetDir).filter((name) => name.endsWith(".json")) : [];
  for (const name of bundled) if (!files.has(name)) drift.push(`${name} (not in source)`);
  if (drift.length > 0) throw new Error(`Bundled glossaries differ from CONTENT: ${drift.join(", ")}`);
  return { mode, files: [...files.keys()] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode = "check", ...rest] = process.argv.slice(2);
  if (mode !== "sync" && mode !== "check") { console.error("Usage: syncGlossaries.mjs sync|check [--ref <git-ref>]"); process.exit(2); }
  const refIndex = rest.indexOf("--ref");
  try {
    const result = run(mode, { ref: refIndex >= 0 ? rest[refIndex + 1] : null });
    console.log(`glossaries ${result.mode}: ${result.files.length} file(s) OK`);
  } catch (error) { console.error(error.message); process.exit(1); }
}
