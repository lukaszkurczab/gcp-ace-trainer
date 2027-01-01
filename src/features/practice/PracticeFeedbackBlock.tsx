import { Linking, Pressable, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle } from "react-native";
import { useTranslation } from "react-i18next";
import { useState, type ReactNode } from "react";

import { DetailsDisclosure } from "../../components";
import { openCanonicalSourceLink } from "../../application/canonical/canonicalSourceLinks";
import { radius, spacing, typography } from "../../theme";
import type { PracticeFeedback } from "./practiceSessionPresentation";
import { useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import type { ResolvedContentRef } from "../../domain";
import { ContentReportSheet, type ContentReportSurfaceContext } from "../reports/ContentReportSheet";
import { FeedbackImage } from "./FeedbackImage";
import { detailItems, splitFeedbackMessages } from "./feedbackDetails";
import { createOneTimeTextMinimumHeight, textMeasurementKey } from "../../components/textLayoutHeight";
import { inlineCodeLabel, withInlineCode } from "../../components/inlineCode";
import { useGlossaryText } from "../glossary/GlossaryPrompt";
import type { PracticeGlossaryInput } from "../glossary/glossaryPolicy";

function FeedbackText({ contextKey, ...layout }: Readonly<{ contextKey: string; physicalScale: number; style: StyleProp<TextStyle>; text: string; content?: ReactNode }>) {
  return <FeedbackTextLayout key={contextKey} {...layout} />;
}

function FeedbackTextLayout({ physicalScale, style, text, content }: Readonly<{ physicalScale: number; style: StyleProp<TextStyle>; text: string; content?: ReactNode }>) {
  const [minimumHeight, setMinimumHeight] = useState<number>();
  const [measureOnce] = useState(() => createOneTimeTextMinimumHeight(physicalScale));
  return <Text
    maxFontSizeMultiplier={2}
    onLayout={(event) => {
      const nextMinimumHeight = measureOnce(event.nativeEvent.layout.height);
      if (nextMinimumHeight !== undefined) setMinimumHeight(nextMinimumHeight);
    }}
    style={minimumHeight === undefined ? style : [style, { minHeight: minimumHeight }]}
  >{content ?? withInlineCode(text)}</Text>;
}

/** Shared answer explanation; account/content reporting remains in the owning wrapper. */
export function PracticeFeedbackContent({ feedback, itemId, initiallyExpanded = false, glossary, children }: Readonly<{ feedback: Pick<PracticeFeedback, "details" | "messages" | "reason" | "result">; itemId: string; initiallyExpanded?: boolean; glossary?: PracticeGlossaryInput; children?: ReactNode }>) {
  const styles = useThemedStyles(createStyles);
  const { fontScale, scale: windowScale, width: windowWidth } = useWindowDimensions();
  const { t } = useTranslation("common");
  const [detailsOpen, setDetailsOpen] = useState(initiallyExpanded);
  // Owner decision 04.12.2026: choice messages of an incorrect or partial answer are shown at once.
  const { inline: inlineMessages, details: detailMessages } = splitFeedbackMessages(feedback.result, feedback.messages);
  const details = detailItems(feedback.details);
  // Terms are planned over the visible texts in reading order, so each is underlined once (G3b).
  // A look-up from feedback comes after the answer: `occurrence` is dropped, so it never touches reviews.
  const { renderText, extras } = useGlossaryText(glossary && { trackId: glossary.trackId, termIds: glossary.termIds }, [
    feedback.reason,
    ...inlineMessages.map((message) => message.text),
    ...(detailsOpen ? [...detailMessages.map((message) => message.text), ...details.map((item) => typeof item === "string" ? item : "")] : []),
  ]);
  const detailOffset = 1 + inlineMessages.length;
  const detailsDisclosure = <DetailsDisclosure expanded={detailsOpen} onPress={() => setDetailsOpen((current) => !current)} testID={runtimeSelectors.session.detailsToggle(itemId)} />;
  return (
    <View style={styles.feedbackCard} testID={runtimeSelectors.session.feedback(itemId)}>
      <View style={styles.reasonPanel} testID={runtimeSelectors.session.result(itemId, feedback.result)}>
        <Text key={`reason-label:${fontScale}`} maxFontSizeMultiplier={2} style={styles.reasonLabel}>{t("Reason")}</Text>
        <Text key={`reason:${fontScale}`} accessibilityLabel={`${t("Answer explanation.")} ${inlineCodeLabel(feedback.reason)}`} maxFontSizeMultiplier={2} style={styles.reason} testID={runtimeSelectors.session.reason(itemId)}>{renderText(0)}</Text>
      </View>
      {inlineMessages.length > 0 ? <View style={styles.reasonPanel} testID={runtimeSelectors.session.answerChoiceFeedback(itemId)}>
        <Text key={`choice-label:${fontScale}`} maxFontSizeMultiplier={2} style={styles.reasonLabel}>{t("feedback.yourAnswer")}</Text>
        {inlineMessages.map((message, index) => <FeedbackText
          key={`${message.kind}:${message.targetId}`}
          contextKey={textMeasurementKey(message.text, windowWidth, fontScale, windowScale)}
          physicalScale={windowScale}
          style={styles.reason}
          text={message.text}
          content={renderText(1 + index)}
        />)}
      </View> : null}
      {extras}
      <View style={styles.detailsSection}>
        <View style={styles.detailsDivider} />
        {detailsDisclosure}
        {detailsOpen ? <View style={styles.details} testID={runtimeSelectors.session.details(itemId)}>{detailMessages.map((message, index) => <FeedbackText
          key={`${message.kind}:${message.targetId}`}
          contextKey={textMeasurementKey(message.text, windowWidth, fontScale, windowScale)}
          physicalScale={windowScale}
          style={styles.detailText}
          text={message.text}
          content={renderText(detailOffset + index)}
        />)}{details.map((item, index) => typeof item === "string" ? <FeedbackText
          key={`detail:${index}`}
          contextKey={textMeasurementKey(item, windowWidth, fontScale, windowScale)}
          physicalScale={windowScale}
          style={styles.detailText}
          text={item}
          content={renderText(detailOffset + detailMessages.length + index)}
        /> : <FeedbackImage key={`detail:${index}`} image={item} />)}{children}</View> : null}
      </View>
    </View>
  );
}

export function PracticeFeedbackBlock({ feedback, item, itemId, reportSurface, initiallyExpanded = false, showReport = true, glossary, openSource = (url) => Linking.openURL(url) }: Readonly<{ feedback: PracticeFeedback; item: ResolvedContentRef; itemId: string; reportSurface: ContentReportSurfaceContext; initiallyExpanded?: boolean; showReport?: boolean; glossary?: PracticeGlossaryInput; openSource?: (url: string) => Promise<unknown> }>) {
  const styles = useThemedStyles(createStyles);
  const { fontScale, scale: windowScale, width: windowWidth } = useWindowDimensions();
  const { t } = useTranslation("common");
  const [sourceError, setSourceError] = useState(false);
  const contentFeedback = { ...feedback, details: detailItems(feedback.details).filter((item) => !feedback.sources?.some((source) => source.url === item)) };
  return <PracticeFeedbackContent feedback={contentFeedback} glossary={glossary} itemId={itemId} initiallyExpanded={initiallyExpanded}>
    {feedback.sources?.length ? <View style={styles.sources}><FeedbackText contextKey={textMeasurementKey(t("Source"), windowWidth, fontScale, windowScale)} physicalScale={windowScale} style={styles.sourceLabel} text={t("Source")} />{feedback.sources.map((source, index) => {
          return <View key={`${source.role}:${source.url}`} style={styles.sourceItem} testID={`question-source-item-${itemId}-${index}`}>
            <Text maxFontSizeMultiplier={2} style={styles.sourceItemLabel}>{source.role === "course" ? t("Course module") : t("Documentation")}</Text>
            <Pressable accessibilityLabel={[t("Open source"), source.role === "course" ? t("Course module") : t("Documentation"), source.title ?? source.host, source.section, source.requiresAccount ? t("Requires an Anthropic Partner Academy account") : undefined].filter(Boolean).join(" ")} accessibilityRole="link" onPress={() => { setSourceError(false); void openCanonicalSourceLink(source, openSource).then((result) => setSourceError(result === "failed")); }} testID={`question-source-link-${itemId}-${index}`}>
              <FeedbackText contextKey={textMeasurementKey(source.title ?? source.host, windowWidth, fontScale, windowScale)} physicalScale={windowScale} style={styles.sourceLink} text={source.title ?? source.host} />
            </Pressable>
            {source.section ? <FeedbackText contextKey={textMeasurementKey(source.section, windowWidth, fontScale, windowScale)} physicalScale={windowScale} style={styles.sourceMetadata} text={source.section} /> : null}
            {source.requiresAccount ? <Text maxFontSizeMultiplier={2} style={styles.sourceMetadata}>{t("Requires an Anthropic Partner Academy account")}</Text> : null}
          </View>;
        })}{sourceError ? <Text accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.sourceError}>{t("The source could not be opened.")}</Text> : null}</View> : null}{showReport ? <ContentReportSheet item={item} surface={reportSurface} /> : null}
  </PracticeFeedbackContent>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  details: { gap: spacing.md, paddingTop: spacing.xs },
  detailText: { ...typography.body, color: palette.textSecondary },
  detailsDivider: { backgroundColor: palette.border, height: StyleSheet.hairlineWidth, width: "100%" },
  detailsSection: { gap: spacing.xs },
  feedbackCard: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.xl, borderWidth: 1, gap: spacing.md, padding: spacing.lg },
  reason: { ...typography.body, color: palette.textSecondary },
  reasonLabel: { color: palette.textSecondary, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, lineHeight: 16 },
  reasonPanel: { gap: spacing.sm },
  sourceError: { ...typography.caption, color: palette.danger },
  sourceLabel: { ...typography.bodyStrong, color: palette.textPrimary },
  sourceItemLabel: { ...typography.caption, color: palette.textSecondary },
  sourceMetadata: { ...typography.caption, color: palette.textSecondary },
  sourceLink: { ...typography.bodyStrong, color: palette.primary, textDecorationLine: "underline" },
  sourceItem: { gap: spacing.xxs },
  sources: { gap: spacing.md },
});
