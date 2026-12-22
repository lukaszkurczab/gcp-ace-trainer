import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { evaluate, summarize } from "./diffGuard.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const names = (...files) => files.map((file) => ({ status: "M", file }));
const idsOf = (findings) => findings.map((finding) => finding.id).sort();

test("legal wording and premium legal keys are blocked, ordinary locale edits are not", () => {
  const legal = evaluate({ names: names("src/locales/pl/legal.json"), added: new Map() });
  assert.deepEqual(idsOf(legal), ["legal-text"]);
  const settings = evaluate({
    names: names("src/locales/en/settings.json"),
    added: new Map([["src/locales/en/settings.json", ['  "premiumCancellationDetail": "x",', '  "languagePolish": "Polish",']]]),
  });
  assert.deepEqual(idsOf(settings), ["legal-text"]);
  const harmless = evaluate({
    names: names("src/locales/en/settings.json"),
    added: new Map([["src/locales/en/settings.json", ['  "languagePolish": "Polski",']]]),
  });
  assert.deepEqual(harmless, []);
});

test("bank content is allowed only on quality branches", () => {
  const file = "content/coding-interview-dsa-problem-solving/x/y.json";
  assert.deepEqual(idsOf(evaluate({ names: names(file), added: new Map() }, { branch: "ui/pA-base" })), ["bank-content"]);
  assert.deepEqual(evaluate({ names: names(file), added: new Map() }, { branch: "quality/fesd-sla" }), []);
});

test("removing, renaming or moving a learning-unit file fails even on quality branches", () => {
  const unit = "content/frontend-system-design-interview/n09/n09-b03.json";
  const deleted = (file) => ({ names: [{ status: "D", file }], added: new Map() });
  assert.deepEqual(idsOf(evaluate(deleted(unit), { branch: "quality/fesd-sla" })), ["unit-file-removed"]);
  assert.equal(summarize(evaluate(deleted(unit), { branch: "quality/fesd-sla", allow: ["unit-file-removed"] })).fail, 0);
  assert.deepEqual(evaluate({ names: names(unit), added: new Map() }, { branch: "quality/fesd-sla" }), []);
  assert.deepEqual(evaluate(deleted("content/approach-challenges/coding-interview-dsa-problem-solving/arrays_and_strings/acm-b02-01.json"), { branch: "quality/acm-sla" }), []);
});

test("secrets, env files, release config and protected branches fail; env examples do not", () => {
  const findings = evaluate({
    names: names(".env.smoke.local", ".env.example", "eas.json", "src/a.ts"),
    added: new Map([["src/a.ts", ['const k = "sk-abcdefghijklmnopqrstuvwxyz0123456789";']]]),
  }, { branch: "hold/web-motion" });
  assert.deepEqual(idsOf(findings), ["env-file", "protected-branch", "release-config", "secret-like"]);
});

test("warnings never fail the run and allowed findings are excluded from the count", () => {
  const warn = evaluate({ names: names("package.json", "package-lock.json"), added: new Map() });
  assert.deepEqual(summarize(warn), { fail: 0, warn: 2 });
  const allowed = evaluate({ names: names("eas.json"), added: new Map() }, { allow: ["release-config"] });
  assert.deepEqual(summarize(allowed), { fail: 0, warn: 0 });
  assert.equal(allowed[0].allowed, true);
});

test("oversized additions fail", () => {
  const big = ["x".repeat(1000)].concat(Array.from({ length: 1100 }, () => "y".repeat(1000)));
  const findings = evaluate({ names: names("src/big.json"), added: new Map([["src/big.json", big]]) });
  assert.deepEqual(idsOf(findings), ["large-addition"]);
});

test("command line run on a real repository reports the exit code", () => {
  const root = mkdtempSync(join(tmpdir(), "diff-guard-"));
  try {
    const run = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
    run("init", "-q", "-b", "main");
    run("config", "user.email", "t@example.test");
    run("config", "user.name", "t");
    writeFileSync(join(root, "a.txt"), "a\n");
    run("add", "."); run("commit", "-q", "-m", "init");
    run("checkout", "-q", "-b", "ui/test");
    mkdirSync(join(root, "src/locales/pl"), { recursive: true });
    writeFileSync(join(root, "src/locales/pl/legal.json"), "{}\n");
    run("add", "."); run("commit", "-q", "-m", "legal");
    const script = resolve(here, "diffGuard.mjs");
    const failed = spawnSync(process.execPath, [script, "--root", root, "--base", "main"], { encoding: "utf8" });
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /FAIL\s+legal-text/u);
    const allowed = spawnSync(process.execPath, [script, "--root", root, "--base", "main", "--allow", "legal-text"], { encoding: "utf8" });
    assert.equal(allowed.status, 0);
    assert.match(allowed.stdout, /0 FAIL/u);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
