import { useColorScheme } from "react-native";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";

import { LoadingState } from "../../components/LoadingState";
import { StartupFrame } from "../../components/StartupFrame";
import de from "../../locales/de/common.json";
import en from "../../locales/en/common.json";
import es from "../../locales/es/common.json";
import et from "../../locales/et/common.json";
import fr from "../../locales/fr/common.json";
import it from "../../locales/it/common.json";
import pl from "../../locales/pl/common.json";
import { AppPreferencesPresentationProvider, deriveAppPreferencesPresentation } from "../../preferences/appPreferencesContext";

const COPY = { de, en, es, et, fr, it, pl };

/** The shared startup layout before stored preferences may be read: system theme and device language only. */
export function EnvironmentLoadingSurface() {
  const presentation = deriveAppPreferencesPresentation("system", "system", useColorScheme(), Intl.DateTimeFormat().resolvedOptions().locale);
  const copy = COPY[presentation.locale];
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppPreferencesPresentationProvider value={{ ...presentation, ready: false, setAppearance: async () => undefined, setLanguage: async () => undefined }}>
        <StartupFrame testID="environment-loading">
          <LoadingState description={copy["Checking app data…"]} showLogo title={copy["Preparing Patternly"]} />
        </StartupFrame>
      </AppPreferencesPresentationProvider>
    </SafeAreaProvider>
  );
}
