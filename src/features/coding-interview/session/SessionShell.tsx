import { useTranslation } from "react-i18next";
import type { ReactNode, RefObject } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { Icon, Screen } from "../../../components";
import { spacing, typography } from "../../../theme";
import type { SessionMetricPresentation } from "./sessionAccessibility";
import { useThemedStyles } from "../../../preferences";
import type { AppColors } from "../../../theme";

type SessionShellProps = Readonly<{
  actionBar?: ReactNode;
  children: ReactNode;
  headerAction?: ReactNode;
  layout?: "practice" | "simulation" | "simulationSaved" | "simulationConfirmation" | "exam";
  modeTestID?: string;
  modeLabel?: string;
  onPositionPress?: () => void;
  position?: SessionMetricPresentation;
  positionAccessibilityLabel?: string;
  positionDisabled?: boolean;
  positionTestID?: string;
  progress?: number;
  progressTestID?: string;
  rootTestID?: string;
  scrollFocus?: Readonly<{ key: string; target: RefObject<View | null> }>;
  timer?: SessionMetricPresentation;
  timerTestID?: string;
}>;

/**
 * Pure session geometry shared by practice, simulation and exam screens.
 * Its semantic values are intentionally supplied by an
 * application projection; before verification the slots stay reserved but
 * unlabelled.
 */
export function SessionShell({
  actionBar,
  children,
  headerAction,
  layout = "practice",
  modeTestID,
  modeLabel,
  onPositionPress,
  position,
  positionAccessibilityLabel,
  positionDisabled = false,
  positionTestID,
  progress,
  progressTestID,
  rootTestID,
  scrollFocus,
  timer,
  timerTestID,
}: SessionShellProps) {
  const { t } = useTranslation("common");
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const isExamLayout = layout === "exam";
  const isLargeExamLayout = isExamLayout && fontScale >= 1.3;
  const isSimulationLayout = layout === "simulation" || layout === "simulationSaved" || layout === "simulationConfirmation";
  const isSavedSimulationLayout = layout === "simulationSaved";
  const isConfirmationSimulationLayout = layout === "simulationConfirmation";
  const isLargeSimulationLayout = isSavedSimulationLayout || isConfirmationSimulationLayout;
  const footer = isSimulationLayout && actionBar ? <View style={styles.simulationActionRegion}>{actionBar}</View> : actionBar;
  const verifiedProgress = typeof progress === "number" && Number.isFinite(progress)
    ? Math.min(1, Math.max(0, progress))
    : null;
  const timerSlot = (
    <View key="timer" accessible={Boolean(timer)} accessibilityElementsHidden={!timer} accessibilityLabel={timer?.accessibilityLabel} accessibilityRole={timer ? "timer" : undefined} importantForAccessibility={timer ? "yes" : "no-hide-descendants"} style={[styles.topSlot, isSimulationLayout ? styles.topSlotSimulation : null]} testID={timerTestID}>
      {timer ? <Text key={`timer:${fontScale}`} maxFontSizeMultiplier={2} style={[styles.topText, isLargeSimulationLayout ? styles.topTextLargeSimulation : null]}>{timer.label}</Text> : null}
    </View>
  );
  const modeSlot = (
    <View key="mode" style={[styles.modeSlot, isSimulationLayout ? styles.modeSlotSimulation : null, isLargeExamLayout ? styles.modeSlotLargeExam : null]}>
      {modeLabel ? <Text accessibilityLabel={modeLabel} ellipsizeMode="clip" key={`mode:${fontScale}`} maxFontSizeMultiplier={2} numberOfLines={isExamLayout ? undefined : 2} style={[styles.modeText, isSimulationLayout ? styles.modeTextSimulation : null, isExamLayout ? styles.modeTextExam : null]} testID={modeTestID}>{modeLabel}</Text> : null}
    </View>
  );

  return (
    <Screen
      edges={isExamLayout ? ["bottom"] : ["top", "bottom"]}
      scrollFocus={scrollFocus}
      footer={footer}
      footerVariant={layout === "practice" || isExamLayout ? "session" : "simulation"}
      header={(
        <View style={styles.headerBand}>
          {headerAction ? <View style={styles.headerAction}>{headerAction}</View> : null}
          <View key={`session-top-bar:${fontScale}`} style={[styles.topBar, isSimulationLayout ? styles.topBarSimulation : null, isLargeSimulationLayout ? styles.topBarLargeSimulation : null, isExamLayout ? styles.topBarExam : null, isLargeExamLayout ? styles.topBarLargeExam : null]}>
            {isLargeExamLayout ? modeSlot : null}
            {timerSlot}
            {!isLargeExamLayout ? modeSlot : null}
            <PositionSlot key="position" disabled={positionDisabled} isExamLayout={isExamLayout} isConfirmationSimulationLayout={isConfirmationSimulationLayout} isSavedSimulationLayout={isSavedSimulationLayout} isSimulationLayout={isSimulationLayout} onPress={onPositionPress} position={position} positionAccessibilityLabel={positionAccessibilityLabel} positionTestID={positionTestID} styles={styles} />
          </View>
          <View accessible={verifiedProgress !== null} accessibilityElementsHidden={verifiedProgress === null} accessibilityLabel={verifiedProgress === null ? undefined : t("Session progress")} accessibilityRole={verifiedProgress === null ? undefined : "progressbar"} accessibilityValue={verifiedProgress === null ? undefined : { max: 100, min: 0, now: Math.round(verifiedProgress * 100) }} importantForAccessibility={verifiedProgress === null ? "no-hide-descendants" : "yes"} style={[styles.progressTrack, isSimulationLayout ? styles.progressTrackSimulation : null, isConfirmationSimulationLayout ? styles.progressTrackConfirmation : null]} testID={progressTestID}>
            {verifiedProgress === null ? null : <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.progressFill, { width: `${verifiedProgress * 100}%` }]} />}
          </View>
        </View>
      )}
      style={[styles.content, isSimulationLayout ? styles.contentSimulation : null, isExamLayout ? styles.contentExam : null]}
    >
      <View style={[styles.sessionContent, isSimulationLayout ? styles.simulationContent : null, isSavedSimulationLayout ? styles.simulationContentSaved : null]} testID={rootTestID}>
        {children}
      </View>
    </Screen>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  contentExam: { paddingTop: spacing.lg },
  topBarExam: { gap: spacing.sm, minHeight: 44, paddingVertical: 0 },
  topBarLargeExam: { flexWrap: "wrap", justifyContent: "space-between" },
  modeSlotLargeExam: { flex: 0, flexBasis: "100%", width: "100%" },
  modeTextExam: { fontSize: 12, lineHeight: 16 },
  positionButton: { justifyContent: "center", minHeight: 44, minWidth: 44 },
  positionButtonExam: { alignItems: "center", borderColor: palette.border, borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: spacing.xs, paddingHorizontal: spacing.sm },
  // UI-52: opaque header so scrolled content ends cleanly at the progress bar instead of running under translucent chrome.
  headerBand: { backgroundColor: palette.background, zIndex: 1 },
  headerAction: { alignItems: "flex-start", paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  simulationActionRegion: {
    minHeight: 80,
  },
  content: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
  },
  contentSimulation: {
    paddingBottom: spacing.lg,
    paddingTop: spacing.xl,
  },
  modeSlot: {
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  modeSlotSimulation: {
    alignItems: "center",
  },
  modeText: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    color: palette.textSecondary,
    textAlign: "center",
  },
  modeTextSimulation: {
    color: palette.textPrimary,
  },
  positionSlot: {
    alignItems: "flex-end",
  },
  progressFill: {
    backgroundColor: palette.primary,
    borderRadius: 2,
    height: 4,
  },
  progressTrack: {
    backgroundColor: palette.surface,
    borderRadius: 2,
    height: 4,
    marginHorizontal: -spacing.xl,
    overflow: "hidden",
  },
  progressTrackSimulation: {
    backgroundColor: palette.surfaceInput,
  },
  progressTrackConfirmation: {
    backgroundColor: palette.border,
  },
  sessionContent: {
    gap: spacing.md,
  },
  simulationContent: {
    paddingBottom: spacing.lg,
  },
  simulationContentSaved: {
    gap: spacing.lg,
  },
  topBarSimulation: {
    minHeight: 20,
    paddingVertical: 0,
  },
  topBarLargeSimulation: {
    minHeight: 48,
    paddingVertical: spacing.lg,
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 20,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  topSlot: {
    flexShrink: 1,
    justifyContent: "center",
    minWidth: 0,
  },
  topText: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  topTextLargeSimulation: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 16,
  },
  topSlotSimulation: {
    minWidth: 0,
  },
});

function PositionSlot({ disabled, isExamLayout, isConfirmationSimulationLayout, isSavedSimulationLayout, isSimulationLayout, onPress, position, positionAccessibilityLabel, positionTestID, styles }: Readonly<{
  disabled: boolean;
  isExamLayout: boolean;
  isConfirmationSimulationLayout: boolean;
  isSavedSimulationLayout: boolean;
  isSimulationLayout: boolean;
  onPress?: () => void;
  position?: SessionMetricPresentation;
  positionAccessibilityLabel?: string;
  positionTestID?: string;
  styles: ReturnType<typeof createStyles>;
}>) {
  const { fontScale } = useWindowDimensions();
  const style = [styles.topSlot, styles.positionSlot, isSimulationLayout ? styles.topSlotSimulation : null];
  const content = position ? <Text key={`position:${fontScale}`} maxFontSizeMultiplier={2} style={[styles.topText, isSavedSimulationLayout || isConfirmationSimulationLayout ? styles.topTextLargeSimulation : null]}>{position.label}</Text> : null;
  if (onPress && position) {
    return <Pressable accessibilityLabel={positionAccessibilityLabel ?? position.accessibilityLabel} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[style, styles.positionButton, isExamLayout ? styles.positionButtonExam : null]} testID={positionTestID}>{content}{isExamLayout ? <Icon color={styles.topText.color} name="chevron-down" size={14} /> : null}</Pressable>;
  }
  return <View accessible={Boolean(position)} accessibilityElementsHidden={!position} accessibilityLabel={position?.accessibilityLabel} importantForAccessibility={position ? "yes" : "no-hide-descendants"} style={style} testID={positionTestID}>{content}</View>;
}
