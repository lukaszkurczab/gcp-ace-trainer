import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Keyboard, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "./Button";
import { radius, spacing, typography } from "../theme";
import { useThemedStyles } from "../preferences/appPreferencesContext";
import type { AppColors } from "../theme";

/** A sheet that collects input asks before any dismissal (backdrop, drag, back, VoiceOver escape) drops it. */
export type SettingsBottomSheetDismissGuard = Readonly<{
  hasUnsavedChanges: boolean;
  /** Clears the draft; called before `onClose` when the user confirms "Discard". */
  onDiscard: () => void;
}>;

type SettingsBottomSheetProps = {
  children: ReactNode;
  /** Accessible name of the backdrop that dismisses the sheet; there is no visible close button. */
  closeLabel: string;
  dismissGuard?: SettingsBottomSheetDismissGuard;
  /** Optional context line; omit it when the title and controls already say what to do. */
  intro?: string;
  onClose: () => void;
  title: string;
  visible: boolean;
};

/** Share of the sheet height a downward drag must pass to dismiss it. */
export const SHEET_DRAG_DISMISS_RATIO = 0.25;
/** Downward release velocity (px/ms) that dismisses the sheet regardless of distance. */
export const SHEET_DRAG_DISMISS_VELOCITY = 0.8;
const SHEET_DRAG_ACTIVATION = 6;

/** Drag starts only for a mostly vertical downward move, so taps on the title stay taps. */
export function shouldStartSheetDrag(dx: number, dy: number): boolean {
  return dy > SHEET_DRAG_ACTIVATION && Math.abs(dy) > Math.abs(dx);
}

export function shouldDismissSheetDrag(dy: number, vy: number, sheetHeight: number): boolean {
  if (dy <= 0) return false;
  return vy > SHEET_DRAG_DISMISS_VELOCITY || (sheetHeight > 0 && dy > sheetHeight * SHEET_DRAG_DISMISS_RATIO);
}

function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let subscribed = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (subscribed) setReduceMotion(enabled); });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { subscribed = false; subscription.remove(); };
  }, []);
  return reduceMotion;
}

/**
 * Shared bottom sheet. The grabber and title form one fixed region above the scrolling content; a
 * downward drag that starts there dismisses the sheet, while scrolling the content never does.
 * Dismissal without a gesture: backdrop tap, Android back (`onRequestClose`) and VoiceOver escape.
 */
export function SettingsBottomSheet({ children, closeLabel, dismissGuard, intro, onClose, title, visible }: SettingsBottomSheetProps) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation("common");
  const reduceMotion = useReduceMotion();
  const translateY = useRef(new Animated.Value(0)).current;
  const sheetHeight = useRef(0);
  // UI-55: "Discard changes?" is asked inside this sheet (no native alert, no second modal over the sheet).
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const latest = useRef({ confirmingDiscard, dismissGuard, onClose, reduceMotion, t });
  latest.current = { confirmingDiscard, dismissGuard, onClose, reduceMotion, t };

  useEffect(() => { if (visible) translateY.setValue(0); else setConfirmingDiscard(false); }, [translateY, visible]);

  const { requestDismiss, panHandlers } = useMemo(() => {
    function settle(): void {
      if (latest.current.reduceMotion) translateY.setValue(0);
      else Animated.spring(translateY, { bounciness: 0, toValue: 0, useNativeDriver: true }).start();
    }
    function dismiss(): void {
      const { confirmingDiscard: confirming, dismissGuard: guard, onClose: close } = latest.current;
      if (confirming) { settle(); setConfirmingDiscard(false); return; }
      if (!guard?.hasUnsavedChanges) { close(); return; }
      settle();
      Keyboard.dismiss();
      setConfirmingDiscard(true);
    }
    function release(dy: number, vy: number): void {
      if (!shouldDismissSheetDrag(dy, vy, sheetHeight.current)) { settle(); return; }
      if (latest.current.dismissGuard?.hasUnsavedChanges || latest.current.reduceMotion) { dismiss(); return; }
      Animated.timing(translateY, { duration: 180, toValue: sheetHeight.current, useNativeDriver: true }).start(() => latest.current.onClose());
    }
    const responder = PanResponder.create({
      // Claim touches that start on the grabber/title region; the region has no tappable children.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, gesture) => shouldStartSheetDrag(gesture.dx, gesture.dy),
      onPanResponderMove: (_event, gesture) => { translateY.setValue(Math.max(0, gesture.dy)); },
      onPanResponderRelease: (_event, gesture) => release(gesture.dy, gesture.vy),
      onPanResponderTerminate: () => settle(),
      onPanResponderTerminationRequest: () => false,
    });
    return { requestDismiss: dismiss, panHandlers: responder.panHandlers };
  }, [translateY]);

  // Portion F (11.12): with the keyboard up, an ancestor scroll view takes the first tap to hide the keyboard, so
  // the backdrop's onPress never fires and "Discard changes?" needed a second tap. A raw touch on the backdrop is
  // delivered regardless of responder negotiation: while the keyboard is visible it dismisses at once, and the
  // press that may follow is ignored so the same tap does not toggle the confirmation back.
  const backdropTouch = useRef<{ x: number; y: number } | null>(null);
  const backdropHandledAt = useRef(0);
  const onBackdropTouchStart = (event: GestureResponderEvent) => {
    backdropTouch.current = Keyboard.isVisible() ? { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY } : null;
  };
  const onBackdropTouchEnd = (event: GestureResponderEvent) => {
    const start = backdropTouch.current;
    backdropTouch.current = null;
    if (!start || Math.abs(event.nativeEvent.pageX - start.x) > 10 || Math.abs(event.nativeEvent.pageY - start.y) > 10) return;
    backdropHandledAt.current = Date.now();
    requestDismiss();
  };
  const onBackdropPress = () => {
    if (Date.now() - backdropHandledAt.current < 600) return;
    requestDismiss();
  };

  return (
    <Modal animationType={reduceMotion ? "fade" : "slide"} onRequestClose={requestDismiss} statusBarTranslucent transparent visible={visible}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.root}>
        <Pressable accessibilityLabel={closeLabel} accessibilityRole="button" onPress={onBackdropPress} onTouchEnd={onBackdropTouchEnd} onTouchStart={onBackdropTouchStart} style={styles.backdrop} testID="settings-bottom-sheet-backdrop" />
        <Animated.View accessibilityViewIsModal onAccessibilityEscape={requestDismiss} onLayout={(event) => { sheetHeight.current = event.nativeEvent.layout.height; }} style={[styles.sheet, { transform: [{ translateY }] }]}>
          <View {...panHandlers} style={styles.dragRegion} testID="settings-bottom-sheet-drag-region">
            <View style={styles.handle} />
            <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{confirmingDiscard ? t("Discard changes?") : title}</Text>
          </View>
          <ScrollView alwaysBounceVertical={false} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} keyboardShouldPersistTaps="handled" overScrollMode="never" showsVerticalScrollIndicator={false} style={styles.scroll}>
            {confirmingDiscard ? (
              <View style={styles.discard} testID="settings-bottom-sheet-discard">
                <Text maxFontSizeMultiplier={2} style={styles.discardMessage}>{t("What you entered in this form will be lost.")}</Text>
                <Button onPress={() => setConfirmingDiscard(false)} testID="settings-bottom-sheet-keep-editing">{t("Keep editing")}</Button>
                <Button labelStyle={styles.dangerLabel} onPress={() => { setConfirmingDiscard(false); dismissGuard?.onDiscard(); onClose(); }} testID="settings-bottom-sheet-discard-confirm" variant="secondary">{t("Discard")}</Button>
              </View>
            ) : null}
            {/* The form stays mounted while the user decides, so "Keep editing" returns to the same draft. */}
            <View style={confirmingDiscard ? styles.hidden : styles.form}>
              {intro ? <Text maxFontSizeMultiplier={2} style={styles.intro}>{intro}</Text> : null}
              {children}
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: palette.effects.scrim },
  sheet: {
    backgroundColor: palette.bottomSheet.surface,
    borderColor: palette.bottomSheet.border,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: "86%",
    shadowColor: palette.effects.shadow,
    shadowOffset: { height: -4, width: 0 },
    shadowOpacity: 0.48,
    shadowRadius: 12,
    elevation: 8
  },
  dragRegion: { gap: spacing.md, paddingBottom: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: spacing.md, paddingHorizontal: spacing.lg },
  handle: { alignSelf: "center", backgroundColor: palette.bottomSheet.handle, borderRadius: radius.pill, height: 4, width: 44 },
  title: { ...typography.heading, color: palette.textPrimary },
  intro: { ...typography.small, color: palette.textSecondary },
  form: { gap: spacing.md },
  hidden: { display: "none" },
  discard: { gap: spacing.md },
  discardMessage: { ...typography.body, color: palette.textSecondary },
  dangerLabel: { color: palette.danger },
});
