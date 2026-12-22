import { useColorScheme, View } from "react-native";
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AmbientBackdrop } from "../../components/AmbientBackdrop";
import { LoadingState } from "../../components/LoadingState";
import de from "../../locales/de/common.json";
import en from "../../locales/en/common.json";
import es from "../../locales/es/common.json";
import et from "../../locales/et/common.json";
import fr from "../../locales/fr/common.json";
import it from "../../locales/it/common.json";
import pl from "../../locales/pl/common.json";
import { AppPreferencesPresentationProvider, deriveAppPreferencesPresentation } from "../../preferences/appPreferencesContext";
import { spacing } from "../../theme/tokens";

const COPY = { de, en, es, et, fr, it, pl };

/** The shared startup layout before stored preferences may be read: system theme and device language only. */
export function EnvironmentLoadingSurface() {
  const presentation = deriveAppPreferencesPresentation("system", "system", useColorScheme(), Intl.DateTimeFormat().resolvedOptions().locale);
  const copy = COPY[presentation.locale];
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppPreferencesPresentationProvider value={{ ...presentation, ready: false, setAppearance: async () => undefined, setLanguage: async () => undefined }}>
        <View style={{ flex: 1, backgroundColor: presentation.colors.background }} testID="environment-loading">
          <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
            <AmbientBackdrop />
            {/* Same insets as the shared Screen, so the content does not move at the next stage. */}
            <View style={{ flex: 1, padding: spacing.xl, paddingBottom: spacing.xl + spacing.lg }}>
              <LoadingState description={copy["Checking app data…"]} showLogo title={copy["Preparing Patternly"]} />
            </View>
          </SafeAreaView>
        </View>
      </AppPreferencesPresentationProvider>
    </SafeAreaProvider>
  );
}
