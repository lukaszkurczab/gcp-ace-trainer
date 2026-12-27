import assert from "node:assert/strict";
import test from "node:test";

import { colors } from "./tokens";

function relativeLuminance(hexColor: string): number {
  const normalized = hexColor.slice(1);
  assert.equal(normalized.length, 6, `Expected a six-digit hex color: ${hexColor}`);
  const redChannel = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const greenChannel = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const blueChannel = Number.parseInt(normalized.slice(4, 6), 16) / 255;
  const red = redChannel <= 0.03928 ? redChannel / 12.92 : ((redChannel + 0.055) / 1.055) ** 2.4;
  const green = greenChannel <= 0.03928 ? greenChannel / 12.92 : ((greenChannel + 0.055) / 1.055) ** 2.4;
  const blue = blueChannel <= 0.03928 ? blueChannel / 12.92 : ((blueChannel + 0.055) / 1.055) ** 2.4;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

test("onDanger keeps destructive button text above normal-text contrast in both themes", () => {
  const minimumNormalTextContrast = 4.5;

  assert.equal(colors.light.onDanger, "#FFFFFF");
  assert.equal(colors.dark.onDanger, "#081328");
  assert.ok(contrastRatio(colors.light.onDanger, colors.light.danger) >= minimumNormalTextContrast);
  assert.ok(contrastRatio(colors.dark.onDanger, colors.dark.danger) >= minimumNormalTextContrast);
});

test("onPrimary keeps goal status and selected day labels above normal-text contrast in both themes", () => {
  const minimumNormalTextContrast = 4.5;

  assert.ok(contrastRatio(colors.light.onPrimary, colors.light.success) >= minimumNormalTextContrast, "light onPrimary on success");
  assert.ok(contrastRatio(colors.light.onPrimary, colors.light.warning) >= minimumNormalTextContrast, "light onPrimary on warning");
  assert.ok(contrastRatio(colors.dark.onPrimary, colors.dark.success) >= minimumNormalTextContrast, "dark onPrimary on success");
  assert.ok(contrastRatio(colors.dark.onPrimary, colors.dark.warning) >= minimumNormalTextContrast, "dark onPrimary on warning");
  for (const mode of ["light", "dark"] as const) assert.ok(contrastRatio(colors[mode].onPrimary, colors[mode].danger) >= minimumNormalTextContrast, `${mode} onPrimary on danger (UI-67 filled badge)`);
});

test("muted text keeps normal-text contrast on every base surface in both themes", () => {
  const minimumNormalTextContrast = 4.5;

  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    for (const surface of ["background", "surface", "surfaceInput", "elevatedSurface"] as const) {
      const ratio = contrastRatio(palette.textMuted, palette[surface]);
      assert.ok(ratio >= minimumNormalTextContrast, `${mode} textMuted on ${surface}: ${ratio.toFixed(2)}`);
    }
    const navigationRatio = contrastRatio(palette.navigation.textMuted, palette.navigation.surface);
    assert.ok(navigationRatio >= minimumNormalTextContrast, `${mode} navigation.textMuted: ${navigationRatio.toFixed(2)}`);
    for (const surface of ["background", "surface"] as const) {
      const ratio = contrastRatio(palette.emptyState.textMuted, palette[surface]);
      assert.ok(ratio >= minimumNormalTextContrast, `${mode} emptyState.textMuted on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
});

test("color roles: onPrimary on primary keeps normal-text contrast in both themes", () => {
  const minimumNormalTextContrast = 4.5;

  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    const ratio = contrastRatio(palette.onPrimary, palette.primary);
    assert.ok(ratio >= minimumNormalTextContrast, `${mode} onPrimary on primary: ${ratio.toFixed(2)}`);
    const pressed = contrastRatio(palette.onPrimary, palette.primaryPressed);
    assert.ok(pressed >= minimumNormalTextContrast, `${mode} onPrimary on primaryPressed: ${pressed.toFixed(2)}`);
  }
});

test("color roles: role text keeps normal-text contrast on its Soft tint and on base surfaces", () => {
  const minimumNormalTextContrast = 4.5;

  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    for (const role of ["primary", "success", "warning", "danger"] as const) {
      const targets = {
        [`${role}Soft`]: palette[`${role}Soft` as const],
        surface: palette.surface,
        background: palette.background,
      };
      for (const [name, background] of Object.entries(targets)) {
        const ratio = contrastRatio(palette[role], background);
        assert.ok(ratio >= minimumNormalTextContrast, `${mode} ${role} text on ${name}: ${ratio.toFixed(2)}`);
      }
    }
  }
});

test("color roles: info and infoSoft are deprecated aliases of primary and primarySoft", () => {
  for (const mode of ["light", "dark"] as const) {
    assert.equal(colors[mode].info, colors[mode].primary);
    assert.equal(colors[mode].infoSoft, colors[mode].primarySoft);
  }
});

test("secondary text keeps normal-text contrast on every base surface in both themes", () => {
  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    for (const surface of ["background", "surface", "surfaceInput", "elevatedSurface"] as const) {
      const ratio = contrastRatio(palette.textSecondary, palette[surface]);
      assert.ok(ratio >= 4.5, `${mode} textSecondary on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
});

test("UI-40b: controlBorder keeps non-text contrast (3:1) on every surface that hosts inputs, radios and theme thumbnails", () => {
  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    const surfaces = { background: palette.background, surface: palette.surface, surfaceInput: palette.surfaceInput, elevatedSurface: palette.elevatedSurface, "choice.surface": palette.choice.surface, "appearancePreview.lightCanvas": palette.appearancePreview.lightCanvas };
    for (const [name, background] of Object.entries(surfaces)) {
      const ratio = contrastRatio(palette.controlBorder, background);
      assert.ok(ratio >= 3, `${mode} controlBorder on ${name}: ${ratio.toFixed(2)}`);
    }
  }
});

test("UI-40b: placeholder colour (textSecondary) keeps normal-text contrast on input surfaces", () => {
  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    for (const surface of ["surface", "surfaceInput"] as const) assert.ok(contrastRatio(palette.textSecondary, palette[surface]) >= 4.5, `${mode} placeholder on ${surface}`);
  }
});

test("hold-to-confirm label keeps normal-text contrast on both fill states in both themes", () => {
  const minimumNormalTextContrast = 4.5;
  for (const mode of ["light", "dark"] as const) {
    const palette = colors[mode];
    const pairs: ReadonlyArray<readonly [string, string, string]> = [
      ["destructive idle", palette.danger, palette.dangerSoft],
      ["destructive filled", palette.onDanger, palette.danger],
      ["secondary idle", palette.textSecondary, palette.surface],
      ["secondary filled", palette.onPrimary, palette.primary],
    ];
    for (const [name, foreground, background] of pairs) {
      const ratio = contrastRatio(foreground, background);
      assert.ok(ratio >= minimumNormalTextContrast, `${mode} ${name}: ${ratio.toFixed(2)}`);
    }
  }
});

test("glass: secondary text stays readable on the brightest light and on the thinnest card over it", () => {
  const channels = (color: string) => color.startsWith("#") ? [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16)) : color.match(/[\d.]+/gu)!.map(Number);
  const over = (top: string, opacity: number, below: string) => `#${channels(top).slice(0, 3).map((value, index) => Math.round(value * opacity + channels(below)[index]! * (1 - opacity)).toString(16).padStart(2, "0")).join("")}`;
  for (const mode of ["light", "dark"] as const) {
    const { background, glass, textSecondary } = colors[mode];
    for (const [glow, opacity] of [[glass.glowPrimary, glass.glowPrimaryOpacity], [glass.glowSecondary, glass.glowSecondaryOpacity]] as const) {
      const lit = over(glow, opacity, background);
      for (const surface of [lit, ...[glass.sheenTop, glass.sheenBottom].map((sheen) => over(sheen, channels(sheen)[3]!, lit))]) {
        const ratio = contrastRatio(textSecondary, surface);
        assert.ok(ratio >= 4.5, `${mode} textSecondary on ${surface}: ${ratio.toFixed(2)}`);
      }
    }
  }
});
