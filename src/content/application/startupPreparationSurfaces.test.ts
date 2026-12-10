import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { colors } from "../../theme/tokens";
import { presentAbandonUnavailableSessionDialog } from "./abandonUnavailableSessionDialog";
function luminance(hex: string) {
  const rgb = hex.slice(1).match(/../g)!.map(value => parseInt(value, 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
}
test("F01 unavailable descriptions use readable secondary text without changing other EmptyState consumers", () => {
  const presentation = readFileSync("src/content/application/startupPreparationSurfaces.tsx", "utf8");
  // UI-35: the unavailable surface renders the shared ErrorState, which always uses the secondary description tone.
  assert.equal((presentation.match(/<ErrorState /g) ?? []).length, 1);
  assert.doesNotMatch(presentation, /<EmptyState/);
  const error = readFileSync("src/components/ErrorState.tsx", "utf8");
  assert.match(error, /<EmptyState[\s\S]*?descriptionTone="secondary"/);
  assert.match(presentation, /footnote=\{footnote\}/, "the diagnostic code moves to the footnote, not the description");
  const empty = readFileSync("src/components/EmptyState.tsx", "utf8");
  assert.match(empty, /descriptionTone = "muted"/);
  assert.match(empty, /descriptionSecondary: \{ color: palette.textSecondary \}/);
  assert.match(empty, /color: palette.emptyState.textMuted/);
  for (const mode of ["light", "dark"] as const) {
    const foreground = luminance(colors[mode].textSecondary), background = luminance(colors[mode].background);
    assert.ok((Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05) >= 4.5, mode);
  }
});

test("UI-36 unavailable active session: Try again (primary) sits above Abandon (secondary, destructive colour); header title", () => {
  const surface = readFileSync("src/content/application/startupPreparationSurfaces.tsx", "utf8").split("export function UnavailableActiveSurface")[1]!;
  const retry = surface.indexOf("unavailableActiveRetry()"), abandon = surface.indexOf("unavailableActiveAbandon()");
  assert.ok(retry > 0 && abandon > retry, "Try again is rendered before Abandon in every state (no confirming branch)");
  assert.doesNotMatch(surface, /confirming|variant="destructive"/);
  assert.match(surface, /labelStyle=\{\{ color: palette\.danger \}\}[^>]*variant="secondary"/);
  assert.doesNotMatch(surface.slice(retry - 120, retry + 20), /variant=/);
  assert.match(surface, /accessibilityRole="header"[\s\S]*?title: \{ \.\.\.typography\.title/);
});

test("UI-36 abandon confirmation: Keep session preferred and cancelling, Abandon session destructive, consequence sentence", () => {
  const shown: { title: string; message: string; buttons: readonly { text: string; style?: string; isPreferred?: boolean; onPress?: () => void }[] }[] = [];
  const calls: string[] = [];
  presentAbandonUnavailableSessionDialog({ alert: (title, message, buttons) => { shown.push({ title, message, buttons }); }, onConfirm: () => calls.push("abandon"), t: ((key: string) => key) as never });
  assert.equal(shown.length, 1);
  assert.equal(shown[0]!.message, "Its answers stay in your history; you can’t resume it.");
  const [keep, abandon] = shown[0]!.buttons;
  assert.deepEqual([keep!.text, keep!.style, keep!.isPreferred], ["Keep session", "cancel", true]);
  assert.deepEqual([abandon!.text, abandon!.style], ["Abandon session", "destructive"]);
  assert.equal(keep!.onPress, undefined);
  abandon!.onPress!();
  assert.deepEqual(calls, ["abandon"]);
});
