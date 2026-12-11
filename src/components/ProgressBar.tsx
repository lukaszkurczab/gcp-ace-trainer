import { StyleSheet, View } from "react-native";

import { radius } from "../theme";
import { useThemedStyles } from "../preferences";
import type { AppColors } from "../theme";


type ProgressTone = "primary" | "success" | "warning" | "danger" | "info" | "muted";

type ProgressBarProps = {
  progress: number;
  tone?: ProgressTone;
  /** thin: a row inside a list; thick: the headline bar of a card. */
  size?: "thin" | "regular" | "thick";
  /** Draw the empty part on a card surface, so a bar at 0 is still visible. */
  trackVisible?: boolean;
};

export function ProgressBar({ progress, tone = "primary", size = "regular", trackVisible = false }: ProgressBarProps) {
  const styles = useThemedStyles(createStyles);
  const clampedProgress = Math.max(0, Math.min(1, progress));

  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(clampedProgress * 100) }} style={[styles.track, size === "thin" ? styles.thin : size === "thick" ? styles.thick : null, trackVisible ? styles.trackVisible : null]}>
      <View style={[styles.fill, styles[tone], { width: `${clampedProgress * 100}%` }]} />
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  track: {
    backgroundColor: palette.elevatedSurface,
    borderRadius: radius.pill,
    height: 4,
    overflow: "hidden",
    width: "100%"
  },
  thin: {
    height: 3
  },
  thick: {
    height: 8
  },
  trackVisible: {
    backgroundColor: palette.border
  },
  fill: {
    borderRadius: radius.pill,
    height: "100%"
  },
  primary: {
    backgroundColor: palette.primary
  },
  success: {
    backgroundColor: palette.success
  },
  warning: {
    backgroundColor: palette.warning
  },
  danger: {
    backgroundColor: palette.danger
  },
  info: {
    backgroundColor: palette.primary
  },
  muted: {
    backgroundColor: palette.textMuted
  }
});
