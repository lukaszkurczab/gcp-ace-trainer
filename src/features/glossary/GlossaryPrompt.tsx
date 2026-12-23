import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";
import { useTranslation } from "react-i18next";

import { INLINE_CODE_STYLE, splitInlineCode, withInlineCode } from "../../components/inlineCode";
import { useThemedStyles } from "../../preferences";
import { spacing, typography, type AppColors } from "../../theme";
import { GlossarySheet } from "./GlossarySheet";
import { buildGlossaryPresentation, type PracticeGlossaryInput } from "./glossaryPolicy";

/**
 * The question text with its glossary terms underlined (dotted, in the text colour: the accent colour is
 * reserved for the main action and selection, D10). Each underlined term is a touchable button; because an
 * inline span is smaller than 44 pt, the same terms are also offered as a row of 44 pt buttons below.
 * Renders plain text when there is nothing to underline.
 */
export function GlossaryPromptText({ children: text, glossary, style: textStyle }: Readonly<{ children: string; glossary?: PracticeGlossaryInput; style: StyleProp<TextStyle> }>) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  const [openTermId, setOpenTermId] = useState<string | null>(null);
  const parts = useMemo(() => splitInlineCode(text), [text]);
  const presentation = useMemo(() => glossary ? buildGlossaryPresentation(glossary, parts.map((part) => part.text)) : null, [glossary, parts]);
  if (!glossary || !presentation) return <Text maxFontSizeMultiplier={2} style={textStyle}>{withInlineCode(text)}</Text>;
  const termById = new Map(presentation.terms.map((term) => [term.termId, term]));
  return (
    <View style={styles.wrapper}>
      <Text maxFontSizeMultiplier={2} style={textStyle}>
        {parts.map((part, partIndex) => <Text key={partIndex} style={part.code ? INLINE_CODE_STYLE : undefined}>
          {(presentation.segmentsByText[partIndex] ?? []).map((segment, index) => segment.termId ? (
            <Text
              accessibilityLabel={t("Explain term: {{term}}", { term: termById.get(segment.termId)?.term ?? segment.text })}
              accessibilityRole="button"
              key={`${index}:${segment.termId}`}
              onPress={() => setOpenTermId(segment.termId ?? null)}
              style={styles.term}
              suppressHighlighting
              testID={`glossary-term-${segment.termId}`}
            >{segment.text}</Text>
          ) : segment.text)}
        </Text>)}
      </Text>
      <View style={styles.chipRow}>
        {presentation.underlinedTermIds.map((termId) => {
          const term = termById.get(termId);
          if (!term) return null;
          return (
            <Pressable accessibilityLabel={t("Explain term: {{term}}", { term: term.term })} accessibilityRole="button" key={termId} onPress={() => setOpenTermId(termId)} style={styles.chip} testID={`glossary-chip-${termId}`}>
              <Text maxFontSizeMultiplier={2} style={styles.chipText}>{term.term}</Text>
            </Pressable>
          );
        })}
      </View>
      {openTermId ? <GlossarySheet initialTermId={openTermId} onClose={() => setOpenTermId(null)} showReviewNotice={glossary.showReviewNotice} terms={presentation.terms} trackId={glossary.trackId} /> : null}
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  wrapper: { gap: spacing.sm },
  term: { textDecorationLine: "underline", textDecorationStyle: "dotted" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { alignItems: "center", borderColor: palette.border, borderRadius: 22, borderWidth: 1, justifyContent: "center", minHeight: 44, paddingHorizontal: spacing.md },
  chipText: { ...typography.small, color: palette.textSecondary },
});
