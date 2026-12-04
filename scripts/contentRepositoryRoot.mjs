import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_MARKER = "scripts/content/question-contract.mjs";

const isContentRoot = (candidate) => existsSync(path.join(candidate, CONTENT_MARKER));

function mainCheckoutRoot(appRoot) {
  try {
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: appRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return path.basename(common) === ".git" ? path.dirname(common) : null;
  } catch {
    return null;
  }
}

/**
 * The CONTENT checkout the APP reads: PATTERNLY_CONTENT_CURRENT_ROOT, then
 * PATTERNLY_CONTENT_ROOT, then the workspace sibling `../patternly-content`.
 * A linked Git worktree (for example `.claude/worktrees/<name>`) has no such
 * sibling, so the sibling of its main checkout is used instead.
 */
export function resolveContentRepositoryRoot(appRoot = APP_ROOT, env = process.env) {
  const configured = env.PATTERNLY_CONTENT_CURRENT_ROOT || env.PATTERNLY_CONTENT_ROOT;
  if (configured) return path.resolve(configured);
  const sibling = path.resolve(appRoot, "../patternly-content");
  if (isContentRoot(sibling)) return sibling;
  const main = mainCheckoutRoot(appRoot);
  if (main && path.resolve(main) !== path.resolve(appRoot)) {
    const mainSibling = path.resolve(main, "../patternly-content");
    if (isContentRoot(mainSibling)) return mainSibling;
  }
  return sibling;
}

export const contentRepositoryRoot = resolveContentRepositoryRoot();
