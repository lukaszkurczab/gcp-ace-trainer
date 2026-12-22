import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppPreferences } from "../preferences/appPreferencesContext";
import { spacing } from "../theme/tokens";

/**
 * The one full-screen frame of every startup wait: only the caption may change between stages. The native SafeAreaView gets its insets one frame late, which moved the logo at each stage;
 * AmbientBackdrop draws random lines on each mount, so it has no place here either.
 */
export function StartupFrame({ children, testID }: Readonly<{ children: ReactNode; testID?: string }>) {
  const { colors } = useAppPreferences();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom }} testID={testID}>
      <View style={{ flex: 1, padding: spacing.xl, paddingBottom: spacing.xl + spacing.lg }}>{children}</View>
    </View>
  );
}
