import type { ReactNode } from "react";
import { DEFAULT_TRACK_QUESTION_PRESENTATION, isSupportedTrackQuestionPresentation, type TrackQuestionPresentation } from "../../domain/tracks/trackAdmission";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useThemedStyles } from "../../preferences";
import { spacing, typography, type AppColors } from "../../theme";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { GlossaryPromptText } from "../glossary/GlossaryPrompt";
import type { PracticeGlossaryInput } from "../glossary/glossaryPolicy";

/** `glossary` is set only by learning and review screens; simulation and diagnostic screens never pass it. */
type PracticeQuestionContent = Readonly<{ itemId: string; prompt: string; glossary?: PracticeGlossaryInput }>;

export function PracticeQuestionCard({ question, presentation = DEFAULT_TRACK_QUESTION_PRESENTATION, questionLabelAction }: Readonly<{ question: PracticeQuestionContent; presentation?: TrackQuestionPresentation; questionLabelAction?: ReactNode }>) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  if (!isSupportedTrackQuestionPresentation(presentation)) return <Text accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.unavailable}>{t("Practice interaction unavailable")}</Text>;
  const variant = presentation.variant;
  return (
    <View style={styles.questionCard} testID={runtimeSelectors.session.question(question.itemId)}>
      <View style={styles.labelRow}><Text key={`label:${fontScale}`} maxFontSizeMultiplier={2} style={styles.questionLabel}>{t("Question")}</Text>{questionLabelAction}</View>
      <GlossaryPromptText key={`prompt:${fontScale}`} glossary={question.glossary} style={[styles.prompt, variant === "structuredCertificationPrompt" ? styles.structuredPrompt : null]}>{question.prompt}</GlossaryPromptText>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  labelRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  questionLabel: { ...typography.caption, color: palette.primary, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase" },
  unavailable: { ...typography.body, color: palette.textPrimary },
  prompt: { color: palette.textPrimary, fontSize: 22, fontWeight: "600", letterSpacing: -0.3, lineHeight: 28 },
  questionCard: { gap: spacing.md },
  structuredPrompt: { fontSize: 20, fontWeight: "500", letterSpacing: -0.2, lineHeight: 28 },
});
