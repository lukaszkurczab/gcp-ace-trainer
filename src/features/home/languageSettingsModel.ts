import type { LanguagePreference } from "../../application/appPreferences";

export type LanguageSettingsOption = Readonly<{
  /** Native name of the language; never translated, so users can always find their own language. */
  endonym?: string;
  /** Translation key for the label; only the interface-language "System" row uses it. */
  labelKey?: string;
  value: LanguagePreference;
}>;

export const LANGUAGE_ENDONYMS = {
  de: "Deutsch",
  en: "English",
  es: "Español",
  et: "Eesti",
  fr: "Français",
  it: "Italiano",
  pl: "Polski",
} as const;

export const LANGUAGE_SETTINGS_OPTIONS: readonly LanguageSettingsOption[] = [
  { labelKey: "languageSystem", value: "system" },
  { endonym: LANGUAGE_ENDONYMS.en, value: "en" },
  { endonym: LANGUAGE_ENDONYMS.pl, value: "pl" },
  { endonym: LANGUAGE_ENDONYMS.de, value: "de" },
  { endonym: LANGUAGE_ENDONYMS.fr, value: "fr" },
  { endonym: LANGUAGE_ENDONYMS.es, value: "es" },
  { endonym: LANGUAGE_ENDONYMS.it, value: "it" },
  { endonym: LANGUAGE_ENDONYMS.et, value: "et" },
];
