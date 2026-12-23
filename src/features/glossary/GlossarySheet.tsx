import { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { Button } from "../../components";
import { resolveGlossaryTerm } from "../../content/glossary/glossaryRegistry";
import type { GlossaryTerm } from "../../content/glossary/glossaryTypes";
import { useThemedStyles } from "../../preferences";
import { radius, spacing, typography, type AppColors } from "../../theme";

/**
 * Definition sheet. It is a self-contained Modal (the shared `SettingsBottomSheet` is not reused or changed):
 * closing returns to the question exactly as it was, because the question screen's state is never touched.
 * Related terms replace the shown term in place.
 */
export function GlossarySheet({ trackId, initialTermId, terms, onClose, onTermOpen, showReviewNotice = false }: Readonly<{ trackId: string; initialTermId: string; terms: readonly GlossaryTerm[]; onClose: () => void; onTermOpen?: (termId: string) => void; showReviewNotice?: boolean }>) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [termId, setTermId] = useState(initialTermId);
  const term = terms.find((entry) => entry.termId === termId) ?? resolveGlossaryTerm(trackId, termId);
  if (!term) return null;
  const related = (term.relatedTermIds ?? []).flatMap((id) => { const entry = resolveGlossaryTerm(trackId, id); return entry ? [entry] : []; });
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible>
      <View style={[styles.backdrop, { paddingTop: Math.max(insets.top, spacing.sm) }]}>
        <Pressable accessibilityLabel={t("Close")} accessibilityRole="button" onPress={onClose} style={styles.dismissArea} />
        <View accessibilityViewIsModal style={styles.sheet} testID="glossary-sheet">
          <ScrollView alwaysBounceVertical={false} bounces={false} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} showsVerticalScrollIndicator={false} style={styles.scroll}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{term.term}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.body}>{term.definition}</Text>
            {term.example ? <View style={styles.block}><Text maxFontSizeMultiplier={2} style={styles.label}>{t("Example")}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{term.example}</Text></View> : null}
            {related.length > 0 ? (
              <View style={styles.block}>
                <Text maxFontSizeMultiplier={2} style={styles.label}>{t("Related terms")}</Text>
                <View style={styles.relatedRow}>
                  {related.map((entry) => (
                    <Pressable accessibilityLabel={entry.term} accessibilityRole="button" key={entry.termId} onPress={() => { onTermOpen?.(entry.termId); setTermId(entry.termId); }} style={styles.relatedChip} testID={`glossary-related-${entry.termId}`}>
                      <Text maxFontSizeMultiplier={2} style={styles.relatedText}>{entry.term}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {showReviewNotice ? <Text maxFontSizeMultiplier={2} style={styles.notice}>{t("If you look up a definition before answering, this question will come back for review sooner.")}</Text> : null}
            <Pressable accessibilityLabel={`${t("Source")}: ${term.sourceRef}`} accessibilityRole="link" onPress={() => { void Linking.openURL(term.sourceRef).catch(() => undefined); }} style={styles.sourceRow}>
              <Text maxFontSizeMultiplier={2} style={styles.sourceText}>{t("Source")}</Text>
            </Pressable>
            <Button onPress={onClose} testID="glossary-sheet-close" variant="secondary">{t("Close")}</Button>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  backdrop: { backgroundColor: palette.effects.sessionScrim, flex: 1, justifyContent: "flex-end" },
  dismissArea: { ...StyleSheet.absoluteFill },
  sheet: { backgroundColor: palette.bottomSheet.surface, borderColor: palette.bottomSheet.border, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderTopWidth: StyleSheet.hairlineWidth, maxHeight: "85%", overflow: "hidden", width: "100%" },
  scroll: { flexShrink: 1, width: "100%" },
  content: { gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  title: { ...typography.heading, color: palette.textPrimary },
  body: { ...typography.body, color: palette.textPrimary },
  block: { gap: spacing.xs },
  label: { ...typography.caption, color: palette.textSecondary, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase" },
  relatedRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  relatedChip: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center", minHeight: 44, paddingHorizontal: spacing.md },
  relatedText: { ...typography.small, color: palette.textPrimary },
  notice: { ...typography.small, color: palette.textSecondary },
  sourceRow: { justifyContent: "center", minHeight: 44 },
  sourceText: { ...typography.small, color: palette.textSecondary, textDecorationLine: "underline" },
});
