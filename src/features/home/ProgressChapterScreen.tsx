import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { projectProgressEvidence } from "../../application/learningPlan/progressReadProjection";
import { loadReviewQueueItems, loadTrainingAttempts, readLearningPlanStorageScope } from "../../application/learningReadModels";
import { operationalDiagnosticCode, recordDevelopmentOperationalFailure, type OperationalDiagnosticCode } from "../../application/operationalDiagnostics";
import { getApplicationCurrentTime } from "../../application/trainingLifecycle";
import { useScopedReadSnapshot } from "../../application/useScopedReadSnapshot";
import { Button, Card, ErrorState, ListRow, LoadingState, ProgressBar, Screen, ScreenHeader, SectionLabel } from "../../components";
import { ROUTES } from "../../constants";
import type { RootStackParamList } from "../../navigation";
import { useThemedStyles } from "../../preferences";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { shadows, spacing, typography, type AppColors } from "../../theme";
import { passPercent, progressChapters, progressTopics, type ProgressChapterView } from "./tabs/progressOverviewModel";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.PROGRESS_CHAPTER>;

const classifyChapterReadError = (error: unknown): OperationalDiagnosticCode => {
  const code = operationalDiagnosticCode(error);
  recordDevelopmentOperationalFailure(code);
  return code;
};

/** UI-72 (D17): one chapter — what is left, the current result and, where topics have names, the result of each topic. */
export function ProgressChapterScreen({ navigation, route }: Props) {
  const { nodeId, trackId } = route.params;
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  let owner: object | null;
  try { owner = readLearningPlanStorageScope(); } catch { owner = null; }
  const { snapshot, refresh, invalidate } = useScopedReadSnapshot<ProgressChapterView, OperationalDiagnosticCode>({ owner, classifyError: classifyChapterReadError });

  const load = useCallback(() => {
    if (!owner) return;
    void refresh(async () => {
      const [attempts, reviews] = await Promise.all([loadTrainingAttempts(), loadReviewQueueItems()]);
      const { overview } = projectProgressEvidence({ activeTrackId: trackId, trainingAttempts: attempts.value, reviewQueueItems: reviews.value, now: getApplicationCurrentTime() });
      const chapter = progressChapters({ trackId, overview, homePlan: null, t, tCommon }).find((candidate) => candidate.nodeId === nodeId);
      if (!chapter) throw new Error("Chapter is not part of this track.");
      return chapter;
    });
  }, [nodeId, owner, refresh, t, tCommon, trackId]);

  useFocusEffect(useCallback(() => {
    load();
    return invalidate;
  }, [invalidate, load]));

  return (
    <Screen backAction={{ onPress: () => navigation.goBack() }} edges={["top", "bottom"]}>
      {snapshot.kind === "ready" ? (
        <ChapterProgress chapter={snapshot.value} onPractice={() => navigation.navigate(ROUTES.PRACTICE_HUB, { topicId: nodeId, trackId })} />
      ) : snapshot.kind === "loading" ? (
        <LoadingState title={tCommon("Loading progress")} />
      ) : (
        <ErrorState actionLabel={tCommon("Try again")} description={t("progressOverview.chapterUnavailable")} onActionPress={load} title={t("progressOverview.chapter")} />
      )}
    </Screen>
  );
}

function ChapterProgress({ chapter, onPractice }: Readonly<{ chapter: ProgressChapterView; onPractice: () => void }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("learningPlan");
  const { completion, percent, responseCount } = chapter.evidence;
  const topics = progressTopics(chapter, t);
  const remaining = completion?.remainingAttemptCount ?? 0;
  const lines = percent === null
    ? [t("progressOverview.noAnswers")]
    : chapter.done
      ? [t("progressOverview.correct", { percent })]
      : remaining > 0
        ? [t("progressOverview.answersLeft", { count: remaining }), t("progressOverview.needed", { percent, target: passPercent(chapter) })]
        : [chapter.summary];
  return (
    <View style={styles.root} testID={runtimeSelectors.progress.chapter()}>
      <ScreenHeader title={chapter.title} />
      <Card style={styles.card}>
        <Text maxFontSizeMultiplier={2} style={styles.title}>
          {chapter.done
            ? t("planOutlook.chapter.done")
            : completion ? t("progressOverview.answersOf", { answered: Math.min(completion.qualifyingAttemptCount, completion.requiredAttemptCount), required: completion.requiredAttemptCount }) : t("progressOverview.answers", { count: responseCount })}
        </Text>
        {chapter.progress !== null ? <ProgressBar progress={chapter.progress} size="regular" tone={chapter.tone} trackVisible /> : null}
        {lines.map((line) => <Text key={line} maxFontSizeMultiplier={2} style={styles.body}>{line}</Text>)}
        <Button onPress={onPractice} testID={runtimeSelectors.progress.chapterAction()}>{t("progressOverview.practice", { chapter: chapter.title })}</Button>
      </Card>
      {topics.length > 0 ? (
        <View style={styles.section}>
          <SectionLabel title={t("progressOverview.topics")} />
          <Card style={styles.list}>
            {topics.map((topic, index) => <ListRow key={topic.id} detail={topic.summary} style={[styles.row, index === topics.length - 1 ? styles.rowLast : null]} title={topic.title} variant="grouped" />)}
          </Card>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  root: { gap: 28 },
  card: { ...shadows.none, borderColor: palette.border },
  title: { ...typography.heading, color: palette.textPrimary, fontVariant: ["tabular-nums"] },
  body: { color: palette.textSecondary, fontSize: 14, lineHeight: 20 },
  section: { gap: 10 },
  list: { ...shadows.none, borderColor: palette.border, gap: 0, paddingVertical: 0 },
  row: { backgroundColor: "transparent", borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 0, paddingHorizontal: 0, paddingVertical: spacing.md },
  rowLast: { borderBottomWidth: 0 },
});
