import type { ViewStyle } from "react-native";

import { radius, type AppColors } from "./tokens";

/**
 * Glass card: a translucent sheen with a light top edge. It only reads as glass over `GlassLight` (`<Screen glass>`).
 * `raised` adds the drop shadow: keep it for the one card that matters most on the screen.
 * No live blur: nothing moves under a card and the light is already soft.
 */
export function glassSurface({ glass }: AppColors, raised = false): ViewStyle {
  return {
    backgroundColor: "transparent",
    borderColor: glass.border,
    borderRadius: radius.xl,
    borderWidth: 1,
    boxShadow: `inset 0px 1px 0px ${glass.edge}${raised ? `, 0px 10px 28px ${glass.shadow}` : ""}`,
    experimental_backgroundImage: `linear-gradient(160deg, ${glass.sheenTop}, ${glass.sheenBottom})`,
  };
}
