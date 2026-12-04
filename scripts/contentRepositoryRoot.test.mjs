import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveContentRepositoryRoot } from "./contentRepositoryRoot.mjs";

const git = (cwd, ...args) => execFileSync("git", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });

function workspace(t) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), "content-root-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const app = path.join(root, "patternly");
  const content = path.join(root, "patternly-content");
  mkdirSync(path.join(content, "scripts/content"), { recursive: true });
  writeFileSync(path.join(content, "scripts/content/question-contract.mjs"), "export {};\n");
  mkdirSync(app);
  git(app, "init", "-q");
  writeFileSync(path.join(app, "README.md"), "app\n");
  git(app, "add", "README.md");
  git(app, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "base");
  return { root, app, content };
}

test("configured roots win, CURRENT before the release root", (t) => {
  const { app } = workspace(t);
  assert.equal(resolveContentRepositoryRoot(app, { PATTERNLY_CONTENT_CURRENT_ROOT: "/a", PATTERNLY_CONTENT_ROOT: "/b" }), "/a");
  assert.equal(resolveContentRepositoryRoot(app, { PATTERNLY_CONTENT_ROOT: "/b" }), "/b");
});

test("the workspace sibling is used from the main checkout", (t) => {
  const { app, content } = workspace(t);
  assert.equal(resolveContentRepositoryRoot(app, {}), content);
});

test("a linked worktree inside the app finds the main checkout's sibling", (t) => {
  const { app, content } = workspace(t);
  const linked = path.join(app, ".claude/worktrees/feature");
  git(app, "worktree", "add", "-q", "--detach", linked);
  assert.equal(resolveContentRepositoryRoot(linked, {}), content);
});

test("without any CONTENT checkout the conventional sibling path is returned", (t) => {
  const { app, root } = workspace(t);
  rmSync(path.join(root, "patternly-content"), { recursive: true, force: true });
  assert.equal(resolveContentRepositoryRoot(app, {}), path.join(root, "patternly-content"));
});
