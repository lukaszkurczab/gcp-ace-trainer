import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Card, Icon } from "../../../components";
import { contentPackageRuntimeOwner } from "../../../application/contentPackageRuntimeOwner";
import type { ActivitySessionRecord } from "../../../application/activityReadModels";
import type { HomePlanSnapshot } from "../../../application/homePlanSnapshotReader";
import type { ProgressEvidenceModel } from "../../../application/learningPlan/progressReadProjection";
import { getProductSimulationModeConfig } from "../../../content/canonical/productModeConfig";
import type { TrackDisplay } from "../../../domain";
import { useAppPreferences, useThemedStyles } from "../../../preferences";
import { radius, spacing, typography, type AppColors } from "../../../theme";
import { runtimeSelectors } from "../../../testing/runtimeSelectors";
import { buildReadinessChecklist } from "./readinessChecklist";

function trackHasExamSimulation(trackId: TrackDisplay["id"]): boolean {
  try {
    return getProductSimulationModeConfig(trackId, contentPackageRuntimeOwner.getPreparedDiscovery(trackId).track.simulationProfiles).config.modeId === "certification-exam-simulation";
  } catch {
    return false;
  }
}

/** Owner decision 04.12.2026: exam readiness as a checklist of practice facts, never a percentage. */
export function ReadinessChecklistSection({ trackId, homePlan, activityRecords, evidence }: Readonly<{
  trackId: TrackDisplay["id"];
  homePlan: HomePlanSnapshot | null;
  activityRecords: readonly ActivitySessionRecord[];
  evidence: ProgressEvidenceModel;
}>) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("common");
  const items = buildReadinessChecklist({
    trackId,
    completion: homePlan?.kind === "ready" ? homePlan.completion : null,
    hasExamSimulation: trackHasExamSimulation(trackId),
    activityRecords,
    dueReviewCount: Number(evidence.metrics.find((metric) => metric.label === "Due review")?.value ?? 0),
    now: evidence.capturedAt,
  });
  return (
    <View style={styles.section} testID={runtimeSelectors.progress.readiness()}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("readiness.title")}</Text>
      <Card style={styles.card}>
        {items.map((item) => (
          <View key={item.id} accessible accessibilityLabel={`${t(`readiness.state.${item.state}`)}. ${t(item.key, item.params)}`} style={styles.row} testID={runtimeSelectors.progress.readinessItem(item.id, item.state)}>
            {item.state === "done" ? <Icon color={palette.success} name="check" size={20} /> : <View style={styles.openMark} />}
            <Text maxFontSizeMultiplier={2} style={styles.text}>{t(item.key, item.params)}</Text>
          </View>
        ))}
        <Text maxFontSizeMultiplier={2} style={styles.note}>{t("readiness.note")}</Text>
      </Card>
    </View>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  section: { gap: 10 },
  title: { ...typography.bodyStrong, color: palette.textPrimary },
  card: { backgroundColor: palette.surface, borderRadius: radius.xl, gap: spacing.md, padding: spacing.lg },
  row: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm, minHeight: 24 },
  openMark: { borderColor: palette.textMuted, borderRadius: 10, borderWidth: 2, height: 20, width: 20 },
  text: { ...typography.body, color: palette.textPrimary, flex: 1 },
  note: { ...typography.caption, color: palette.textSecondary },
});
