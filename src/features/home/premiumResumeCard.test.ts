import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const tab = readFileSync("src/features/home/tabs/HomeTab.tsx", "utf8");
const card = readFileSync("src/features/home/tabs/HomeDecisionCard.tsx", "utf8");
const screen = readFileSync("src/features/home/HomeScreen.tsx", "utf8");
const preview = readFileSync("src/testing/StartupPreparationPreviewRoot.tsx", "utf8");

test("denied Premium resume card names the reason on its own line and leads to Premium", () => {
  assert.match(tab, /premiumResumeDenied = hasActiveSession && resumeUnavailableReason === "premium_entitlement_denied"/);
  assert.match(tab, /decisionReason = premiumResumeDenied\s*\? tPlan\("Premium access required"\)/);
  assert.match(tab, /decisionLabel = premiumResumeDenied\s*\? "Review Premium access"/);
  assert.match(tab, /function runPrimary\(\): void \{\s*if \(premiumResumeDenied\) \{\s*onHomePlanAction\(\{ kind: "access_premium", destination: "PremiumPurchase" \}\);\s*return;/);
  assert.match(tab, /reason=\{decisionReason\}/);
  assert.doesNotMatch(tab, /· \$\{tPlan\(resumeUnavailableReason/);
});

test("unverifiable Premium resume card offers Try again and keeps the resume attempt", () => {
  assert.match(tab, /premiumResumeUnverified = hasActiveSession && resumeUnavailableReason === "premium_entitlement_unavailable"/);
  // UI-10: otherwise the line carries the plan card's optional note (Today's plan only exists without an active session).
  assert.match(tab, /: premiumResumeUnverified \? t\("Reconnect to verify Premium access, then try again\."\) : homePlanCopy\?\.note \?\? undefined/);
  assert.match(tab, /: premiumResumeUnverified\s*\? "Try again"\s*: hasActiveSession\s*\? "Resume session"/);
  // Only the denied branch leaves the resume path; unverified falls through to the resume recommendation action.
  assert.doesNotMatch(tab.slice(tab.indexOf("function runPrimary"), tab.indexOf("function runPrimary") + 220), /premiumResumeUnverified/);
});

test("the decision card renders the reason as a separate visible line and the preview mirrors the real labels", () => {
  assert.match(card, /reason\?: string/);
  assert.match(card, /\{reason \? <Text maxFontSizeMultiplier=\{2\} style=\{styles\.decisionReason\} testID=\{reasonTestID\}>\{reason\}<\/Text> : null\}/);
  assert.match(card, /decisionReason: \{\s*color: palette\.textPrimary,[\s\S]*?fontWeight: "600"/);
  assert.match(preview, /primaryLabel=\{t\(scene === "ready-resume-denied" \? "Review Premium access" : "Try again"\)\}/);
  assert.doesNotMatch(preview, /Resume session/);
});

test("a stale Premium denial is dropped once Premium access is allowed", () => {
  assert.match(screen, /storedResumeUnavailableReason === "premium_entitlement_denied" && account\.readCurrentPremiumAccess\(\) === "allowed"\s*\? undefined/);
});
