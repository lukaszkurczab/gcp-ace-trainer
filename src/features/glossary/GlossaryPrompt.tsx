import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import { useTranslation } from "react-i18next";

import { recordGlossaryPeek } from "../../application/glossary/glossaryPeeks";
import { INLINE_CODE_STYLE, splitInlineCode, withInlineCode } from "../../components/inlineCode";
import { useThemedStyles } from "../../preferences";
import { spacing, typography, type AppColors } from "../../theme";
import { GlossarySheet } from "./GlossarySheet";
import { buildGlossaryPresentation, type PracticeGlossaryInput } from "./glossaryPolicy";

/**
 * Glossary underlines over one or more texts that are read together: each term is underlined at its first
 * occurrence only (dotted, in the text colour: the accent colour is reserved for the main action and
 * selection, D10). Each underlined term is a touchable button; because an inline span is smaller than 44 pt,
 * `extras` offers the same terms as a row of 44 pt buttons and holds the definition sheet.
 * `renderText` gives the children for one `<Text>`; `extras` is null when there is nothing to underline.
 */
export function useGlossaryText(glossary: PracticeGlossaryInput | undefined, texts: readonly string[]): Readonly<{ renderText: (index: number) => ReactNode; extras: ReactNode }> {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  const [openTermId, setOpenTermId] = useState<string | null>(null);
  const parts = texts.map(splitInlineCode);
  const presentation = glossary ? buildGlossaryPresentation(glossary, parts.flat().map((part) => part.text)) : null;
  if (!glossary || !presentation) return { renderText: (index) => withInlineCode(texts[index] ?? ""), extras: null };
  const termById = new Map(presentation.terms.map((term) => [term.termId, term]));
  const recordPeek = (termId: string) => { if (glossary.showReviewNotice && glossary.occurrence) recordGlossaryPeek(glossary.occurrence, termId); };
  const open = (termId: string) => { recordPeek(termId); setOpenTermId(termId); };
  const renderText = (textIndex: number) => {
    const offset = parts.slice(0, textIndex).reduce((total, own) => total + own.length, 0);
    return (parts[textIndex] ?? []).map((part, partIndex) => <Text key={partIndex} style={part.code ? INLINE_CODE_STYLE : undefined}>
      {(presentation.segmentsByText[offset + partIndex] ?? []).map((segment, index) => segment.termId ? (
        <Text
          accessibilityLabel={t("Explain term: {{term}}", { term: termById.get(segment.termId)?.term ?? segment.text })}
          accessibilityRole="button"
          key={`${index}:${segment.termId}`}
          onPress={() => open(segment.termId!)}
          style={styles.term}
          suppressHighlighting
          testID={`glossary-term-${segment.termId}`}
        >{segment.text}</Text>
      ) : segment.text)}
    </Text>);
  };
  const extras = <>
    <View style={styles.chipRow}>
      {presentation.underlinedTermIds.map((termId) => {
        const term = termById.get(termId);
        if (!term) return null;
        return (
          <Pressable accessibilityLabel={t("Explain term: {{term}}", { term: term.term })} accessibilityRole="button" key={termId} onPress={() => open(termId)} style={styles.chip} testID={`glossary-chip-${termId}`}>
            <Text maxFontSizeMultiplier={2} style={styles.chipText}>{term.term}</Text>
          </Pressable>
        );
      })}
    </View>
    {openTermId ? <GlossarySheet initialTermId={openTermId} onClose={() => setOpenTermId(null)} onTermOpen={recordPeek} showReviewNotice={glossary.showReviewNotice} terms={presentation.terms} trackId={glossary.trackId} /> : null}
  </>;
  return { renderText, extras };
}

/** The question text with its glossary terms underlined; plain text when there is nothing to underline. */
export function GlossaryPromptText({ children: text, glossary, style: textStyle }: Readonly<{ children: string; glossary?: PracticeGlossaryInput; style: StyleProp<TextStyle> }>) {
  const styles = useThemedStyles(createStyles);
  const { renderText, extras } = useGlossaryText(glossary, [text]);
  const body = <Text maxFontSizeMultiplier={2} style={textStyle}>{renderText(0)}</Text>;
  return extras ? <View style={styles.wrapper}>{body}{extras}</View> : body;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  wrapper: { gap: spacing.sm },
  term: { textDecorationLine: "underline", textDecorationStyle: "dotted" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { alignItems: "center", borderColor: palette.border, borderRadius: 22, borderWidth: 1, justifyContent: "center", minHeight: 44, paddingHorizontal: spacing.md },
  chipText: { ...typography.small, color: palette.textSecondary },
});
