import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, spacing, typography } from "../theme";
import { useThemedStyles } from "../preferences/appPreferencesContext";
import type { AppColors } from "../theme";

type SettingsBottomSheetProps = {
  children: ReactNode;
  /** Accessible name of the backdrop that dismisses the sheet; there is no visible close button. */
  closeLabel: string;
  /** Optional context line; omit it when the title and controls already say what to do. */
  intro?: string;
  onClose: () => void;
  title: string;
  visible: boolean;
};

/**
 * Shared bottom sheet. The grabber and title form one fixed region above the scrolling content
 * (the future drag-to-dismiss area), so they never scroll away. Dismissal without a gesture:
 * backdrop tap, Android back (`onRequestClose`) and the VoiceOver escape gesture.
 */
export function SettingsBottomSheet({ children, closeLabel, intro, onClose, title, visible }: SettingsBottomSheetProps) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.root}>
        <Pressable accessibilityLabel={closeLabel} accessibilityRole="button" onPress={onClose} style={styles.backdrop} testID="settings-bottom-sheet-backdrop" />
        <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={styles.sheet}>
          <View style={styles.dragRegion} testID="settings-bottom-sheet-drag-region">
            <View style={styles.handle} />
            <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{title}</Text>
          </View>
          <ScrollView alwaysBounceVertical={false} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} keyboardShouldPersistTaps="handled" overScrollMode="never" showsVerticalScrollIndicator={false} style={styles.scroll}>
            {intro ? <Text maxFontSizeMultiplier={2} style={styles.intro}>{intro}</Text> : null}
            {children}
          </ScrollView>
        </View>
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
});
