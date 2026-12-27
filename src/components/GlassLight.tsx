import { useEffect, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";

import { useThemedStyles } from "../preferences/appPreferencesContext";
import { colorWithOpacity, type AppColors } from "../theme";

/** Soft still light behind glass cards. With reduced transparency it is a flat tint, so the cards keep an edge. */
export function GlassLight() {
  const styles = useThemedStyles(createStyles);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => { if (mounted) setReduced(value); }, () => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.fill, reduced ? styles.flat : styles.light]} />;
}

const createStyles = ({ glass }: AppColors) => {
  const glow = (color: string, opacity: number, position: string) => `radial-gradient(circle at ${position}, ${colorWithOpacity(color, opacity)} 0%, ${colorWithOpacity(color, 0)} 100%)`;
  return StyleSheet.create({
    fill: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
    flat: { backgroundColor: colorWithOpacity(glass.glowSecondary, 0.12) },
    light: {
      experimental_backgroundImage: [
        glow(glass.glowPrimary, glass.glowPrimaryOpacity, "95% 14%"),
        glow(glass.glowSecondary, glass.glowSecondaryOpacity, "0% 72%"),
      ].join(", "),
    },
  });
};
