import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { DERIVED_CURRENT_CONTENT_PATHS, currentContentWorktreeStatus } from "./currentContentWorktree.mjs";
import { CONTENT_TRUST_MANIFEST_RELATIVE_PATH } from "./verifyBundledCurrentContent.mjs";

function repositoryWith(paths) {
  const root = mkdtempSync(join(tmpdir(), "current-content-worktree-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: root });
  git("init", "-q");
  for (const path of paths) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), "{}\n");
  }
  git("add", "-A");
  git("commit", "-qm", "base");
  return root;
}

test("a content sync that rewrites the trust manifest counts as derived content", () => {
  assert.ok(DERIVED_CURRENT_CONTENT_PATHS.includes(CONTENT_TRUST_MANIFEST_RELATIVE_PATH));
  const root = repositoryWith([CONTENT_TRUST_MANIFEST_RELATIVE_PATH, "src/App.tsx"]);
  try {
    writeFileSync(join(root, CONTENT_TRUST_MANIFEST_RELATIVE_PATH), "{\"changed\":true}\n");
    assert.deepEqual(currentContentWorktreeStatus(root), { status: "derived_content", changedPathCount: 1, changedPaths: [CONTENT_TRUST_MANIFEST_RELATIVE_PATH], unexpectedPaths: [] });
    writeFileSync(join(root, "src/App.tsx"), "changed\n");
    const dirty = currentContentWorktreeStatus(root);
    assert.equal(dirty.status, "dirty");
    assert.deepEqual(dirty.unexpectedPaths, ["src/App.tsx"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
