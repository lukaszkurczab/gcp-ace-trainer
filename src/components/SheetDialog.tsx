import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "./Button";
import { SettingsBottomSheet } from "./SettingsBottomSheet";
import { useThemedStyles } from "../preferences/appPreferencesContext";
import { spacing, typography } from "../theme";
import type { AppColors } from "../theme";

import { arrangeSheetDialogButtons, type SheetDialogButton } from "./sheetDialogButtons";

export type { SheetDialogButton } from "./sheetDialogButtons";

type SheetDialogRequest = Readonly<{ buttons: readonly SheetDialogButton[]; id: number; message?: string; title: string }>;

let nextId = 1;
let queue: SheetDialogRequest[] = [];
let publish: ((request: SheetDialogRequest | null) => void) | null = null;

/**
 * Drop-in replacement for `Alert.alert(title, message, buttons)`. With no host mounted (fixture roots,
 * tests) it falls back to the native alert, so behaviour never silently disappears.
 */
export function showSheetDialog(title: string, message?: string, buttons?: readonly SheetDialogButton[]): void {
  if (!publish) {
    Alert.alert(title, message, buttons?.map((button) => ({ ...button })));
    return;
  }
  queue = [...queue, { buttons: buttons ?? [], id: nextId++, message, title }];
  if (queue.length === 1) publish(queue[0]!);
}

function finish(request: SheetDialogRequest, button: SheetDialogButton | undefined): void {
  queue = queue.filter((item) => item.id !== request.id);
  publish?.(queue[0] ?? null);
  button?.onPress?.();
}

/** Mounted once in the application root, inside the preferences and i18n providers. */
export function SheetDialogHost() {
  const [request, setRequest] = useState<SheetDialogRequest | null>(null);
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  useEffect(() => {
    publish = setRequest;
    setRequest(queue[0] ?? null);
    return () => { if (publish === setRequest) publish = null; };
  }, []);
  if (!request) return null;
  const actions = request.buttons.length > 0
    ? arrangeSheetDialogButtons(request.buttons)
    : [{ button: { text: t("Close") }, danger: false, variant: "primary" as const }];
  const cancel = request.buttons.find((button) => button.style === "cancel");
  return (
    <SettingsBottomSheet closeLabel={cancel?.text ?? t("Close")} onClose={() => finish(request, cancel)} title={request.title} visible>
      <View style={styles.body} testID="sheet-dialog">
        {request.message ? <Text maxFontSizeMultiplier={2} style={styles.message}>{request.message}</Text> : null}
        {actions.map(({ button, danger, variant }, index) => (
          <Button key={`${request.id}-${index}`} labelStyle={danger ? styles.dangerLabel : undefined} onPress={() => finish(request, button)} testID={`sheet-dialog-action-${index}`} variant={variant}>
            {button.text}
          </Button>
        ))}
      </View>
    </SettingsBottomSheet>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  body: { gap: spacing.md },
  message: { ...typography.body, color: palette.textSecondary },
  dangerLabel: { color: palette.danger },
});
