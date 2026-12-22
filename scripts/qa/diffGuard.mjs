#!/usr/bin/env node
// Diff guard for autonomous work: turns the "do not touch" rules of the Patternly work mode into a check
// that the coordinator runs on a subagent's branch before merging.
//
//   node scripts/qa/diffGuard.mjs --root <repo checkout> [--base main] [--head HEAD] [--allow <ruleId>,<ruleId>]
//
// Exit code 1 when any FAIL finding remains. WARN findings never fail the run. `--allow` is for changes the
// owner approved explicitly; allowed rules are still printed.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MAX_ADDED_BYTES = 1_000_000;
const LEGAL_PREMIUM_KEYS = ["premiumRenewalSummary", "premiumCancellationDetail", "premiumWithdrawalDetail", "premiumInstantStartConsent"];
const SECRET_LINE_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/u,
  /\bsk-[A-Za-z0-9_-]{16,}/u,
  /\bAIza[0-9A-Za-z_-]{30,}/u,
  /\bANTHROPIC_API_KEY\s*=\s*\S{8,}/u,
  /\b(?:password|secret|token)\s*[:=]\s*["'][^"'\s]{12,}["']/iu,
];

/** Path rules: a changed file whose path matches `path` is a finding. `unless` can exempt a branch; `status` limits a rule to one git status. */
export const PATH_RULES = [
  { id: "legal-text", severity: "FAIL", path: /(^|\/)src\/locales\/[a-z]{2}\/legal\.json$/u, message: "Legal text (legal.json) may be changed only after the owner's legal approval." },
  { id: "legal-source", severity: "FAIL", path: /(^|\/)src\/legal\/(?!.*\.test\.)[^/]+$/u, message: "Legal document sources need the legal approval process." },
  { id: "bank-content", severity: "FAIL", path: /(^|\/)(content|config\/(curricula|taxonomy|quality-ratchet))\/.+\.json$/u, unlessBranch: /^quality\//u, message: "Question-bank content changes belong to the content pipeline (branch quality/<bank>, SLA checks)." },
  // Learner history (reviews, unit credit, progress) hangs on the unit, i.e. on content/<track>/<nodeId>/<mentalUnitId>.json.
  { id: "unit-file-removed", severity: "FAIL", status: "D", path: /^content\/(?!approach-challenges\/|glossaries\/|migration-evidence\/)[^/]+\/[^/]+\/[^/]+\.json$/u, message: "A learning-unit file was removed, renamed or moved. Saved reviews and progress of that unit lose their material; this needs the owner's decision." },
  { id: "generated-content", severity: "FAIL", path: /(^|\/)src\/content\/generated\//u, message: "Generated canonical content is synchronised by the content release script, never edited by hand." },
  { id: "release-config", severity: "FAIL", path: /(^|\/)(eas\.json|firebase\.json|firebase\.[a-z-]+\.json|\.firebaserc|app\.config\.[jt]s|app\.json)$/u, message: "Release, build and hosting configuration needs the owner's decision." },
  { id: "ci-workflow", severity: "FAIL", path: /(^|\/)\.github\/workflows\//u, message: "CI/deploy workflows need the owner's decision." },
  { id: "env-file", severity: "FAIL", path: /(^|\/)\.env(\.[A-Za-z0-9_.-]+)?$/u, exempt: /\.env(\.[a-z-]+)?\.example$/u, message: "Environment files must not be committed." },
  { id: "credentials-file", severity: "FAIL", path: /(^|\/)(credentials|service-account[^/]*|.*\.pem|.*\.p8|.*\.keystore|.*\.jks)(\.json)?$/u, message: "Credential material must never be committed." },
  { id: "vault-obsidian", severity: "FAIL", path: /(^|\/)\.obsidian\//u, message: "The .obsidian directory is off limits." },
  { id: "bruma", severity: "FAIL", path: /(^|\/)Bruma\//u, message: "Bruma belongs to another project." },
  { id: "dependency-manifest", severity: "WARN", path: /(^|\/)package\.json$/u, message: "package.json changed: check that no new dependency was added without need." },
  { id: "lockfile", severity: "WARN", path: /(^|\/)package-lock\.json$/u, message: "Lockfile changed: confirm it matches an intended dependency change." },
];

function git(root, args) {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/** Parses `git diff --numstat` plus added lines per file. */
function collect(root, base, head) {
  const range = `${base}...${head}`;
  const names = git(root, ["diff", "--name-status", "--no-renames", range]).split("\n").filter(Boolean).map((line) => {
    const [status, ...rest] = line.split("\t");
    return { status, file: rest.join("\t") };
  });
  const patch = git(root, ["diff", "--unified=0", "--no-renames", range]);
  const added = new Map();
  let current = null;
  for (const line of patch.split("\n")) {
    if (line.startsWith("+++ b/")) { current = line.slice(6); if (!added.has(current)) added.set(current, []); continue; }
    if (line.startsWith("+++ ")) { current = null; continue; }
    if (current && line.startsWith("+") && !line.startsWith("+++")) added.get(current).push(line.slice(1));
  }
  return { names, added };
}

export function evaluate({ names, added }, { branch = "", allow = [] } = {}) {
  const findings = [];
  const push = (finding) => findings.push({ ...finding, allowed: allow.includes(finding.id) });
  for (const { status, file } of names) {
    for (const rule of PATH_RULES) {
      if (!rule.path.test(file) || rule.exempt?.test(file) || (rule.status && rule.status !== status)) continue;
      if (rule.unlessBranch?.test(branch)) continue;
      push({ id: rule.id, severity: rule.severity, file, message: rule.message });
    }
    const lines = added.get(file) ?? [];
    if (/(^|\/)src\/locales\/[a-z]{2}\/settings\.json$/u.test(file)) {
      for (const key of LEGAL_PREMIUM_KEYS) {
        if (lines.some((line) => line.includes(`"${key}"`))) push({ id: "legal-text", severity: "FAIL", file, message: `Wording of ${key} is legal text and needs approval.` });
      }
    }
    const bytes = lines.reduce((sum, line) => sum + Buffer.byteLength(line) + 1, 0);
    if (status !== "D" && bytes > MAX_ADDED_BYTES) push({ id: "large-addition", severity: "FAIL", file, message: `Adds ${Math.round(bytes / 1024)} KiB; generated or binary payloads do not belong in a task diff.` });
    for (const line of lines) {
      if (SECRET_LINE_PATTERNS.some((pattern) => pattern.test(line))) {
        push({ id: "secret-like", severity: "FAIL", file, message: "An added line looks like a secret or key." });
        break;
      }
    }
  }
  if (/^hold\//u.test(branch)) push({ id: "protected-branch", severity: "FAIL", file: "", message: "Branches named hold/... are protected and must not be worked on." });
  return findings;
}

export function summarize(findings) {
  const effective = findings.filter((finding) => !finding.allowed);
  return { fail: effective.filter((finding) => finding.severity === "FAIL").length, warn: effective.filter((finding) => finding.severity === "WARN").length };
}

function parseArgs(argv) {
  const options = { root: process.cwd(), base: "main", head: "HEAD", allow: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (flag === "--root") { options.root = resolve(value); index += 1; }
    else if (flag === "--base") { options.base = value; index += 1; }
    else if (flag === "--head") { options.head = value; index += 1; }
    else if (flag === "--allow") { options.allow = String(value).split(",").filter(Boolean); index += 1; }
    else throw new Error(`Unsupported argument: ${flag}`);
  }
  return options;
}

function main() {
  const { root, base, head, allow } = parseArgs(process.argv.slice(2));
  const branch = git(root, ["rev-parse", "--abbrev-ref", head]).trim();
  const findings = evaluate(collect(root, base, head), { branch, allow });
  for (const finding of findings) {
    const tag = finding.allowed ? "ALLOWED" : finding.severity;
    console.log(`${tag.padEnd(7)} ${finding.id.padEnd(20)} ${finding.file}${finding.file ? " — " : ""}${finding.message}`);
  }
  const { fail, warn } = summarize(findings);
  console.log(`diffGuard: ${root} ${base}...${head} (${branch}): ${fail} FAIL, ${warn} WARN`);
  process.exitCode = fail > 0 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
