import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { Icon, InfoBlock, Screen, ScreenHeader } from "../../components";
import type { LanguagePreference } from "../../application/appPreferences";
import { ROUTES } from "../../constants/routes";
import type { RootStackParamList } from "../../navigation";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import { radius, spacing, typography, type AppColors } from "../../theme";
import { LANGUAGE_ENDONYMS, LANGUAGE_SETTINGS_OPTIONS } from "./languageSettingsModel";

type LanguageSettingsScreenProps = NativeStackScreenProps<RootStackParamList, typeof ROUTES.LANGUAGE_SETTINGS>;

export function LanguageSettingsScreen({ navigation }: LanguageSettingsScreenProps) {
  const preferences = useAppPreferences();
  const palette = preferences.colors;
  const { t } = useTranslation("settings");
  const styles = useThemedStyles(createStyles);
  const [savingValue, setSavingValue] = useState<LanguagePreference | null>(null);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef<LanguagePreference | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function select(value: LanguagePreference): Promise<void> {
    if (value === preferences.language || savingRef.current !== null) return;
    savingRef.current = value;
    if (mountedRef.current) {
      setSavingValue(value);
      setSaveError(false);
    }
    try {
      await preferences.setLanguage(value);
    } catch {
      if (mountedRef.current) setSaveError(true);
    } finally {
      savingRef.current = null;
      if (mountedRef.current) setSavingValue(null);
    }
  }

  return (
    <Screen backAction={{ onPress: () => navigation.goBack() }} edges={["top", "bottom"]}>
      <ScreenHeader title={t("language")} />
      {saveError ? <InfoBlock accessibilityAlert body={t("languageSaveErrorDetail")} title={t("languageSaveErrorTitle")} testID="language-save-error" tone="warning" /> : null}
      {preferences.settingsUnavailable ? <InfoBlock accessibilityAlert body={t("preferencesUnavailableDetail")} title={t("preferencesUnavailableTitle")} testID="language-settings-unavailable" tone="warning" /> : null}
      <View accessibilityLabel={t("languageOptions")} accessibilityRole="radiogroup" style={styles.card}>
        {LANGUAGE_SETTINGS_OPTIONS.map((option, index) => {
          const isSystem = option.value === "system";
          const selected = preferences.language === option.value;
          const disabled = savingValue !== null || preferences.settingsUnavailable === true;
          const systemUnrecognized = isSystem && preferences.systemLocaleResolution.reason === "system_locale_unrecognized";
          const title = isSystem ? t(option.labelKey ?? "languageSystem") : option.endonym ?? option.value;
          const value = isSystem ? LANGUAGE_ENDONYMS[preferences.systemLocaleResolution.effectiveLocale] : null;
          return (
            <View key={option.value}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                accessibilityLabel={value ? `${title}, ${value}` : title}
                accessibilityRole="radio"
                accessibilityState={{ busy: savingValue === option.value, disabled, selected }}
                disabled={disabled}
                onPress={() => { void select(option.value); }}
                style={({ pressed }) => [styles.row, disabled ? styles.disabled : null, pressed ? styles.pressed : null]}
                testID={`language-option-${option.value}`}
              >
                <View style={styles.copy}>
                  <Text maxFontSizeMultiplier={2} style={styles.title}>{title}</Text>
                  {systemUnrecognized ? <Text maxFontSizeMultiplier={2} style={styles.detail}>{t("languageSystemUnrecognizedDetail")}</Text> : null}
                </View>
                {value ? <Text maxFontSizeMultiplier={2} style={styles.value}>{value}</Text> : null}
                <View style={styles.check}>
                  {savingValue === option.value ? <ActivityIndicator accessibilityElementsHidden size="small" /> : selected ? <Icon color={palette.primary} name="check" size={22} /> : null}
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  card: {
    backgroundColor: palette.listRow.surface,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  copy: { flex: 1, gap: spacing.xxs },
  title: { ...typography.listRowTitle, color: palette.listRow.textPrimary },
  detail: { ...typography.listRowDetail, color: palette.listRow.textSecondary },
  value: { ...typography.caption, color: palette.textMuted },
  check: { alignItems: "center", height: 24, justifyContent: "center", width: 24 },
  divider: { backgroundColor: palette.border, height: StyleSheet.hairlineWidth, marginLeft: spacing.lg },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.84 },
});
