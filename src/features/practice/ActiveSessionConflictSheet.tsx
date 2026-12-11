import { useCallback, useMemo, useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Button, SettingsBottomSheet } from "../../components";
import { useThemedStyles } from "../../preferences";
import { spacing, typography, type AppColors } from "../../theme";
import type { ConflictAlert } from "./activeSessionConflict";

type SheetRequest = Readonly<{ title: string; message: string; buttons: Parameters<ConflictAlert>[2] }>;

/**
 * W11 (owner, 11.12.2026): the active-session conflict is asked in the app's own bottom sheet (the one used by
 * "Delete this goal?") instead of the platform Alert. The returned `alert` keeps the `ConflictAlert` contract, so the
 * conflict logic is unchanged: the preferred button is the primary action, a destructive one is a secondary button
 * with danger text, a cancel one is a text button; every button closes the sheet before it acts.
 */
export function useActiveSessionConflictSheet(): Readonly<{ alert: ConflictAlert; sheet: ReactElement }> {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const [request, setRequest] = useState<SheetRequest | null>(null);
  const alert = useCallback<ConflictAlert>((title, message, buttons) => setRequest({ buttons, message, title }), []);
  const close = useCallback(() => setRequest(null), []);
  const sheet = useMemo(() => (
    <SettingsBottomSheet closeLabel={t("Cancel")} onClose={close} title={request?.title ?? ""} visible={request !== null}>
      <View style={styles.actions} testID="active-session-conflict-sheet">
        {request?.message ? <Text maxFontSizeMultiplier={2} style={styles.message}>{request.message}</Text> : null}
        {request?.buttons.map((button) => (
          <Button
            key={button.text}
            labelStyle={button.style === "destructive" ? styles.dangerLabel : undefined}
            onPress={() => { setRequest(null); button.onPress?.(); }}
            testID={`active-session-conflict-${button.style === "destructive" ? "end-and-start" : button.style === "cancel" ? "cancel" : button.isPreferred ? "resume" : "action"}`}
            variant={button.isPreferred ? "primary" : button.style === "cancel" ? "ghost" : "secondary"}
          >
            {button.text}
          </Button>
        ))}
      </View>
    </SettingsBottomSheet>
  ), [close, request, styles, t]);
  return { alert, sheet };
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  actions: { gap: spacing.md },
  message: { ...typography.body, color: palette.textSecondary },
  dangerLabel: { color: palette.danger },
});
