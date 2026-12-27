/**
 * Color roles (decision D10, UI-32).
 * - primary / primarySoft / onPrimary: main action, selection, active navigation. Never a result.
 * - success / warning / danger (+ Soft): outcome or state only (correct / partial / wrong answer,
 *   status, problem). Never a choice, a selected item or a main action button.
 *   Exception: destructive actions (Button variant "destructive", HoldToConfirmButton) stay on
 *   danger because they warn about an irreversible outcome.
 * - info / infoSoft: deprecated aliases of primary / primarySoft kept so the API does not break.
 *   Use primary in new code (an architecture test forbids new palette.info uses).
 * - Warning is for real problems, not for ordinary states.
 */
export const brand = {
  nightNavy: "#0C1324",
  mint: "#5EEAD4",
  warmWhite: "#F6F8FB",
} as const;

export const colors = {
  light: {
    background: "#F0F2F5",
    surface: "#FFFFFF",
    surfaceInput: "#F7FAF9",
    elevatedSurface: "#F9FBFE",
    border: "#D9E2EC",
    borderStrong: "#B9C6D4",
    controlBorder: "#7C8CA0", // non-text boundary of inputs, unselected radios and theme thumbnails (>= 3:1 on surfaces)
    textPrimary: "#132033",
    onPrimary: "#FFFFFF",
    onDanger: "#FFFFFF",
    primaryPressed: "#0F766E",
    textSecondary: "#506176",
    textMuted: "#626E82",
    primary: "#0F766E",
    primarySoft: "#E6F6F4",
    success: "#137A39",
    successSoft: "#E8F7EE",
    warning: "#AF5108",
    warningSoft: "#FFF4E5",
    danger: "#B42318",
    dangerSoft: "#FDECEC",
    info: "#0F766E", // deprecated: use primary
    infoSoft: "#E6F6F4", // deprecated: use primarySoft
    accentPurple: "#7C3AED",
    accentPurpleSoft: "#F1ECFF",
    accentTeal: "#0F766E",
    accentTealSoft: "#E6F6F4",
    accentOrange: "#C2410C",
    accentOrangeSoft: "#FFF1E7",
    navigation: {
      surface: "#FBFDFC",
      border: "#F1F5F9",
      active: "#0F766E",
      pressedSurface: "#F3F7F6",
      textPrimary: "#102433",
      textMuted: "#5F7079",
    },
    iconButton: {
      border: "#E3EAE9",
      icon: "#102433",
      pressedSurface: "#F1F5F9",
    },
    listRow: {
      icon: "#102433",
      iconSurface: "#F7FAF9",
      surface: "#FBFDFC",
      textPrimary: "#102433",
      textSecondary: "#506472",
    },
    choice: {
      active: "#0F766E",
      border: "#E3EAE9",
      surface: "#FBFDFC",
      textPrimary: "#102433",
      textSecondary: "#506472",
    },
    processing: {
      icon: "#102433",
      iconSurface: "#F3F7F6",
      statusBorder: "#287A4B",
      textPrimary: "#102433",
      textSecondary: "#506472",
    },
    appearancePreview: {
      darkCanvas: "#081328",
      darkSurface: "#0E1B31",
      lightCanvas: "#F0F2F5",
      lightSurface: "#FFFFFF",
      darkPrimaryBar: "#F1F5F9",
      darkSecondaryBar: "#A2AEBF",
      lightPrimaryBar: "#1A1F2E",
      lightSecondaryBar: "#4D596B",
      accent: "#20C997",
    },
    emptyState: {
      textPrimary: "#102433",
      textMuted: "#5F7079",
    },
    bottomSheet: {
      surface: "#F7FAF9",
      border: "#E3EAE9",
      handle: "#E3EAE9",
    },
    ambient: {
      canvas: "#F0F2F5",
      goal: "#0F766E",
      indigo: "#7C3AED",
      review: "#0F766E",
      teal: "#0F766E",
    },
    effects: {
      authSignal: "rgba(15, 118, 110, 0.18)",
      authSignalBright: "rgba(15, 118, 110, 0.95)",
      authSignalGlow: "rgba(15, 118, 110, 0.18)",
      authSignalTrail: "rgba(15, 118, 110, 0.08)",
      divider: "rgba(19, 32, 51, 0.10)",
      ghostPressed: "rgba(15, 118, 110, 0.08)",
      handle: "rgba(19, 32, 51, 0.18)",
      reviewScrim: "rgba(19, 32, 51, 0.42)",
      scrim: "rgba(19, 32, 51, 0.42)",
      sessionScrim: "rgba(19, 32, 51, 0.48)",
      shadow: "#132033",
      subtleBorder: "rgba(19, 32, 51, 0.08)",
      unavailableIconSurface: "rgba(217, 226, 236, 0.72)",
      unavailableSurface: "rgba(249, 251, 254, 0.94)",
    },
    glass: {
      sheenTop: "rgba(255, 255, 255, 0.78)",
      sheenBottom: "rgba(255, 255, 255, 0.42)",
      border: "rgba(255, 255, 255, 0.85)",
      edge: "rgba(255, 255, 255, 1)",
      shadow: "rgba(19, 32, 51, 0.12)",
      glowPrimary: "#20C997",
      glowSecondary: "#4F46E5",
      glowPrimaryOpacity: 0.2,
      glowSecondaryOpacity: 0.14,
    },
    provider: {
      appleIcon: "#1F1F1F",
      brandedBorder: "#747775",
      brandedLabel: "#1F1F1F",
      brandedSurface: "#FFFFFF",
    },
    progress: {
      loadingTrack: "#D3D9E2",
    },
  },
  dark: {
    background: "#081328",
    surface: "#0E1B31",
    surfaceInput: "#0B1529",
    elevatedSurface: "#0F172A",
    border: "#1E293B",
    borderStrong: "#334155",
    controlBorder: "#64748B", // non-text boundary of inputs, unselected radios and theme thumbnails (>= 3:1 on surfaces)
    textPrimary: "#F1F5F9",
    onPrimary: "#081328",
    onDanger: "#081328",
    primaryPressed: "#2DD4A8",
    textSecondary: "#AAB6C8",
    textMuted: "#7A889E",
    primary: "#20C997",
    primarySoft: "#143A38",
    success: "#34B564",
    successSoft: "#123B2A",
    warning: "#F6B44B",
    warningSoft: "#442B0B",
    danger: "#FF6B6B",
    dangerSoft: "#4A1715",
    info: "#20C997", // deprecated: use primary
    infoSoft: "#143A38", // deprecated: use primarySoft
    accentPurple: "#B99CFF",
    accentPurpleSoft: "#2B2147",
    accentTeal: brand.mint,
    accentTealSoft: "#143A38",
    accentOrange: "#FDBA74",
    accentOrangeSoft: "#43240F",
    navigation: {
      surface: "#0E1B31",
      border: "#1E293B",
      active: "#20C997",
      pressedSurface: "#0F172A",
      textPrimary: "#F1F5F9",
      textMuted: "#7A889E",
    },
    iconButton: {
      border: "#1E293B",
      icon: "#F1F5F9",
      pressedSurface: "#0F172A",
    },
    listRow: {
      icon: "#F1F5F9",
      iconSurface: "#0F172A",
      surface: "#0E1B31",
      textPrimary: "#F1F5F9",
      textSecondary: "#AAB6C8",
    },
    choice: {
      active: "#20C997",
      border: "#1E293B",
      surface: "#0E1B31",
      textPrimary: "#F1F5F9",
      textSecondary: "#AAB6C8",
    },
    processing: {
      icon: "#F1F5F9",
      iconSurface: "#081328",
      statusBorder: "#34B564",
      textPrimary: "#F1F5F9",
      textSecondary: "#AAB6C8",
    },
    appearancePreview: {
      darkCanvas: "#081328",
      darkSurface: "#0E1B31",
      lightCanvas: "#F0F2F5",
      lightSurface: "#FFFFFF",
      darkPrimaryBar: "#F1F5F9",
      darkSecondaryBar: "#A2AEBF",
      lightPrimaryBar: "#1A1F2E",
      lightSecondaryBar: "#4D596B",
      accent: "#20C997",
    },
    emptyState: {
      textPrimary: "#F1F5F9",
      textMuted: "#7A889E",
    },
    bottomSheet: {
      surface: "#0F172A",
      border: "#1E293B",
      handle: "#1E293B",
    },
    ambient: {
      canvas: "#081328",
      goal: "#20C997",
      indigo: "#4F46E5",
      review: "#14B8A6",
      teal: "#14B7A6",
    },
    effects: {
      authSignal: "rgba(72, 108, 255, 0.18)",
      authSignalBright: "rgba(118, 146, 255, 0.95)",
      authSignalGlow: "rgba(72, 108, 255, 0.22)",
      authSignalTrail: "rgba(72, 108, 255, 0.08)",
      divider: "rgba(255, 255, 255, 0.06)",
      ghostPressed: "rgba(255, 255, 255, 0.08)",
      handle: "rgba(255, 255, 255, 0.12)",
      reviewScrim: "rgba(2, 6, 23, 0.56)",
      scrim: "rgba(0, 0, 0, 0.48)",
      sessionScrim: "rgba(0, 0, 0, 0.56)",
      shadow: "#000000",
      subtleBorder: "rgba(255, 255, 255, 0.05)",
      unavailableIconSurface: "rgba(30, 41, 59, 0.5)",
      unavailableSurface: "rgba(14, 22, 40, 0.6)",
    },
    glass: {
      sheenTop: "rgba(255, 255, 255, 0.1)",
      sheenBottom: "rgba(255, 255, 255, 0.04)",
      border: "rgba(255, 255, 255, 0.14)",
      edge: "rgba(255, 255, 255, 0.28)",
      shadow: "rgba(0, 0, 0, 0.32)",
      glowPrimary: "#20C997",
      glowSecondary: "#4F46E5",
      glowPrimaryOpacity: 0.16,
      glowSecondaryOpacity: 0.34,
    },
    provider: {
      appleIcon: "#F1F5F9",
      brandedBorder: "#334155",
      brandedLabel: "#F1F5F9",
      brandedSurface: "#0E1B31",
    },
    progress: {
      loadingTrack: "#3A4860",
    },
  },
} as const;

export function colorWithOpacity(hexColor: string, opacity = 1): string {
  const normalized = hexColor.replace("#", "");
  const red = Number.parseInt(normalized.slice(0, 2), 16);
  const green = Number.parseInt(normalized.slice(2, 4), 16);
  const blue = Number.parseInt(normalized.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  button: 14,
  sheet: 14,
  pill: 999,
} as const;

export const typography = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "700",
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
  },
  heading: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
  },
  body: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "400",
  },
  bodyStrong: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
  },
  navigationContext: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
  },
  button: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: "600",
  },
  small: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "400",
  },
  /** UI-42: the one section header style on the main tabs (Today, Progress, Practice, Settings); render it through `SectionLabel`. */
  sectionLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  caption: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
  },
  navigationLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "400",
  },
  listRowTitle: {
    fontSize: 14,
    lineHeight: 17,
    fontWeight: "600",
  },
  listRowDetail: {
    fontSize: 11,
    lineHeight: 15.4,
    fontWeight: "400",
  },
  processingTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600",
  },
  processingDescription: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "400",
  },
  statusTitle: {
    fontSize: 14,
    lineHeight: 17,
    fontWeight: "600",
  },
  statusDescription: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "400",
  },
} as const;

export const shadows = {
  none: {
    shadowOpacity: 0,
    elevation: 0,
  },
  card: {
    shadowColor: "#020617",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 1,
  },
  elevated: {
    shadowColor: "#020617",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 3,
  },
} as const;

export type ColorMode = keyof typeof colors;
export type AppColors = typeof colors.dark;
