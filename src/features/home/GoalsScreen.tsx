import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { loadGoalsOverview, type GoalOverviewEntry } from "../../application/goalsOverview";
import { loadLocalActiveTrackId, readLearningPlanStorageScope } from "../../application/learningReadModels";
import { operationalDiagnosticCode, recordDevelopmentOperationalFailure, type OperationalDiagnosticCode } from "../../application/operationalDiagnostics";
import { getApplicationCurrentTime } from "../../application/trainingLifecycle";
import { useScopedReadSnapshot } from "../../application/useScopedReadSnapshot";
import { Button, ErrorState, Icon, ListRow, LoadingState, Screen, ScreenHeader, SectionLabel } from "../../components";
import { getTrackIconName } from "../../components/trackIcon";
import { ROUTES } from "../../constants";
import { getTrackDisplay, getTrackDisplays, type TrackId } from "../../domain";
import type { RootStackParamList } from "../../navigation";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { spacing } from "../../theme";
import { goalOverviewDetail } from "./goalsOverviewPresentation";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.GOALS>;
type GoalsView = Readonly<{ activeTrackId: TrackId | null; goals: readonly GoalOverviewEntry[] }>;

const classifyGoalsReadError = (error: unknown): OperationalDiagnosticCode => {
  const code = operationalDiagnosticCode(error);
  recordDevelopmentOperationalFailure(code);
  return code;
};

/** UI-74 (D18): every goal on one list, one per track; a goal is added by choosing a track that has none. */
export function GoalsScreen({ navigation }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors, locale } = useAppPreferences();
  const { t: tCommon } = useTranslation("common");
  const { t } = useTranslation("learningPlan");
  const [adding, setAdding] = useState(false);
  let owner: object | null;
  try { owner = readLearningPlanStorageScope(); } catch { owner = null; }
  const { snapshot, refresh, invalidate } = useScopedReadSnapshot<GoalsView, OperationalDiagnosticCode>({ owner, classifyError: classifyGoalsReadError });

  const load = useCallback(() => {
    if (!owner) return;
    void refresh(async () => {
      const [activeTrackId, goals] = await Promise.all([loadLocalActiveTrackId(), loadGoalsOverview()]);
      return { activeTrackId, goals };
    });
  }, [owner, refresh]);

  useFocusEffect(useCallback(() => {
    setAdding(false);
    load();
    return invalidate;
  }, [invalidate, load]));

  const openGoal = (trackId: TrackId) => navigation.navigate(ROUTES.GOAL_CADENCE, { trackId, returnTo: "progress" });

  if (snapshot.kind !== "ready") {
    return (
      <Screen backAction={{ onPress: () => navigation.goBack() }} edges={["top", "bottom"]}>
        {snapshot.kind === "loading"
          ? <LoadingState title={tCommon("Loading…")} />
          : <ErrorState actionLabel={tCommon("Try again")} description={tCommon("Goal data is unavailable.")} onActionPress={load} title={t("goals.title")} />}
      </Screen>
    );
  }

  const { activeTrackId, goals } = snapshot.value;
  const now = getApplicationCurrentTime();
  const available = getTrackDisplays().filter((track) => track.status !== "archived" && !goals.some((goal) => goal.trackId === track.id));
  const choosing = available.length > 0 && (adding || goals.length === 0);
  const row = (trackId: TrackId, props: Readonly<{ detail?: string; testID: string }>) => {
    const track = getTrackDisplay(trackId);
    return (
      <ListRow
        key={trackId}
        detail={props.detail}
        leading={<Icon color={colors.accentTeal} name={getTrackIconName(trackId)} size={20} />}
        onPress={() => openGoal(trackId)}
        testID={props.testID}
        title={tCommon(track.shortTitle)}
        trailing={<Icon color={colors.textMuted} name="chevron-right" size={18} />}
      />
    );
  };

  return (
    <Screen
      backAction={{ onPress: () => navigation.goBack() }}
      edges={["top", "bottom"]}
      footer={available.length > 0 && !choosing ? <Button onPress={() => setAdding(true)} style={styles.footerButton} testID={runtimeSelectors.goals.add()}>{t("goals.add")}</Button> : undefined}
      footerVariant="sticky"
    >
      <View style={styles.root} testID={runtimeSelectors.goals.root()}>
        <ScreenHeader title={t("goals.title")} />
        {goals.map((goal) => row(goal.trackId, {
          detail: [goal.trackId === activeTrackId ? tCommon("Current track") : null, goalOverviewDetail(goal, { locale, now, t })].filter(Boolean).join("\n"),
          testID: runtimeSelectors.goals.goal(goal.trackId),
        }))}
        {choosing ? (
          <View style={styles.section}>
            <SectionLabel title={t("goals.choose")} />
            {available.map((track) => row(track.id, { testID: runtimeSelectors.goals.choose(track.id) }))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const createStyles = () => StyleSheet.create({
  root: { gap: spacing.md },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  footerButton: { width: "100%" },
});
