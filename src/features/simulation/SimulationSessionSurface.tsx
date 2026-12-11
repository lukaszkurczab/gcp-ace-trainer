import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnswerOption, Button, Card, FlagToggle, Icon, Screen, SkeletonShape, useSkeletonGlassMotion } from "../../components";
import { radius, spacing, typography } from "../../theme";
import { complexityValueAccessibilityLabel, orderingMoveAccessibilityLabel } from "../coding-interview/session/sessionAccessibility";
import { SessionShell } from "../coding-interview/session/SessionShell";
import { dimensionTitle } from "../practice/dimensionTitle";
import { PracticeDimensionValueButton } from "../practice/PracticeDimensionValueButton";
import type { SimulationAction, SimulationResponseChange, SimulationResponseControl, SimulationSurfaceProjection } from "./simulationProjection";
import { mayRenderSimulationCompletion } from "./simulationViewModel";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { isRuntimeSelectorId, runtimeSelectors } from "../../testing/runtimeSelectors";
import { SimulationQuestionNavigator, useReducedMotion } from "./navigator/SimulationQuestionNavigator";
import { isSimulationOperationNotice, SimulationOperationPanel } from "./operation/SimulationOperationPanel";



type SimulationSessionSurfaceProps = Readonly<{ projection: SimulationSurfaceProjection }>;

/**
 * Stateless Simulation renderer. Its caller is the application projection
 * facade; no local timer, selection, persistence, scoring, or recovery logic
 * exists in this component.
 */
export function SimulationSessionSurface({ projection }: SimulationSessionSurfaceProps) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const [navigatorVisible, setNavigatorVisible] = useState(false);
  const runtimeIdentity = projection.runtimeIdentity;
  if (mayRenderSimulationCompletion(projection)) {
    return <CompletedSurface projection={projection} sessionId={runtimeIdentity?.sessionId} />;
  }
  const operationNotice = projection.operation && isSimulationOperationNotice(projection.operation) ? <SimulationOperationPanel operation={projection.operation} /> : null;
  const actionBar = projection.confirmation || operationNotice ? undefined : projection.actions ? <ActionBar sessionId={runtimeIdentity?.sessionId} {...projection.actions} /> : undefined;
  const interactionLocked = projection.state !== "editable";
  const savedResponse = projection.state === "editable" && projection.notice?.message === "Saved";
  const preparing = projection.state === "preparing";

  return (
    <View style={styles.root} testID={runtimeIdentity ? runtimeSelectors.simulation.root(runtimeIdentity.sessionId) : undefined}>
      <SessionShell
        actionBar={actionBar}
        layout={projection.confirmation ? "simulationConfirmation" : savedResponse ? "simulationSaved" : "simulation"}
        modeLabel={projection.modeLabel ? t(projection.modeLabel) : undefined}
        onPositionPress={projection.state === "editable" ? () => setNavigatorVisible(true) : undefined}
        position={projection.position}
        positionAccessibilityLabel={projection.position ? `Open question navigator, ${projection.position.label}` : undefined}
        positionTestID={runtimeIdentity ? runtimeSelectors.simulation.position(runtimeIdentity.sessionId) : undefined}
        progress={projection.progress}
        timer={projection.timer}
        timerTestID={runtimeIdentity ? runtimeSelectors.simulation.timer(runtimeIdentity.sessionId) : undefined}
      >
        {preparing ? <SimulationLoadingSkeleton /> : (
          <>
            {projection.state !== "editable" ? <Text maxFontSizeMultiplier={2} style={styles.title}>{t(projection.title)}</Text> : null}
            {savedResponse ? <SavedQuestionContext onNavigator={() => setNavigatorVisible(true)} /> : null}
            {savedResponse ? <SavedStatus /> : null}
            {projection.notice && projection.state !== "editable" ? <Notice notice={projection.notice} /> : null}
            {projection.question ? <Question flagAction={projection.state === "editable" && projection.onToggleFlag && runtimeIdentity ? <FlagToggle flagged={Boolean(projection.flagged)} onPress={projection.onToggleFlag} testID={runtimeSelectors.simulation.flag(runtimeIdentity.sessionId)} /> : null} itemId={runtimeIdentity?.itemId} question={projection.question} locked={interactionLocked} onChange={projection.onResponseChange} sessionId={runtimeIdentity?.sessionId} variant={savedResponse ? "simulationSaved" : "simulation"} /> : null}
            {projection.operation && !isSimulationOperationNotice(projection.operation) ? <SimulationOperationPanel operation={projection.operation} /> : null}
          </>
        )}
      </SessionShell>
      {operationNotice ? <SimulationRecoverySurface actions={projection.actions} operationNotice={operationNotice} sessionId={runtimeIdentity?.sessionId} /> : null}
      {projection.state === "editable" && projection.onOccurrencePress ? <SimulationQuestionNavigator onDismiss={() => setNavigatorVisible(false)} onOccurrencePress={projection.onOccurrencePress} positions={projection.navigator} visible={navigatorVisible} /> : null}
      {projection.confirmation ? <ConfirmationActionSheet confirmation={projection.confirmation} sessionId={runtimeIdentity?.sessionId} /> : null}
    </View>
  );
}

/** Reserves the active simulation's question and response anatomy while its projection is preparing. */
export function SimulationLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const largeLayout = fontScale >= 1.8;
  const motion = useSkeletonGlassMotion();

  return (
    <View
      accessibilityLabel={t("Preparing Interview Simulation")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.simulationLoading}
      testID="simulation-loading-skeleton"
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.simulationLoadingShapes}>
        <View style={styles.simulationLoadingQuestion} testID="simulation-loading-question">
          <SkeletonShape motion={motion} style={[styles.simulationLoadingLine, styles.simulationLoadingQuestionLabel, { height: 13 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.simulationLoadingLine, styles.simulationLoadingQuestionLine, { height: 22 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.simulationLoadingLine, styles.simulationLoadingQuestionLineShort, { height: 16 * textScale }]} />
        </View>
        <View style={[styles.simulationLoadingResponse, largeLayout ? styles.simulationLoadingResponseLarge : null]} testID="simulation-loading-response">
          <SkeletonShape motion={motion} style={[styles.simulationLoadingLine, styles.simulationLoadingResponseTitle, { height: 16 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.simulationLoadingLine, styles.simulationLoadingResponseLine, { height: 48 * textScale }]} />
          <SkeletonShape motion={motion} style={[styles.simulationLoadingLine, styles.simulationLoadingResponseLine, { height: 48 * textScale }]} />
        </View>
      </View>
    </View>
  );
}

function ActionBar({ primary, secondary, sessionId, tertiary }: NonNullable<SimulationSurfaceProjection["actions"]> & Readonly<{ sessionId?: string }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.actionBar}>
      {primary ? <View style={styles.actionSlot}><Action action={primary} fullWidth sessionId={sessionId} /></View> : null}
      {secondary ? <View style={styles.actionSlot}><Action action={secondary} fullWidth sessionId={sessionId} /></View> : null}
      {tertiary ? <View style={styles.actionSlot}><Action action={tertiary} fullWidth sessionId={sessionId} /></View> : null}
    </View>
  );
}

function SimulationRecoverySurface({ actions, operationNotice, sessionId }: Readonly<{ actions?: SimulationSurfaceProjection["actions"]; operationNotice: ReactNode; sessionId?: string }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.recoveryRegion}>
      {operationNotice}
      {actions ? <View style={styles.recoveryActions}>
        {actions.primary ? <Action action={actions.primary} fullWidth sessionId={sessionId} /> : null}
        {actions.secondary ? <Action action={actions.secondary} fullWidth sessionId={sessionId} /> : null}
        {actions.tertiary ? <Action action={actions.tertiary} fullWidth sessionId={sessionId} /> : null}
      </View> : null}
    </View>
  );
}

function Action({ action, fullWidth = false, sessionId }: Readonly<{ action: SimulationAction; fullWidth?: boolean; sessionId?: string }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  return <Button accessibilityLabel={action.accessibilityLabel ? t(action.accessibilityLabel) : undefined} disabled={action.disabled} labelStyle={styles.sessionActionLabel} loading={action.loading} onPress={action.onPress} style={fullWidth ? styles.fullWidthAction : undefined} testID={sessionId && action.id ? runtimeSelectors.simulation.action(sessionId, action.id) : undefined} variant={action.variant}>{t(action.label)}</Button>;
}

function Notice({ notice }: Readonly<{ notice: NonNullable<SimulationSurfaceProjection["notice"]> }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const message = t(notice.message);
  return <View accessible accessibilityLabel={message} accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.notice, styles[notice.tone]]}><Text maxFontSizeMultiplier={2} style={styles.noticeText}>{message}</Text></View>;
}

function SavedQuestionContext({ onNavigator }: Readonly<{ onNavigator: () => void }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  return <View style={styles.savedQuestionContext}><Text maxFontSizeMultiplier={2} style={styles.savedQuestionContextLabel}>{t("Question")}</Text><View style={styles.savedQuestionContextSpacer} /><Pressable accessibilityLabel={t("Open question navigator")} accessibilityRole="button" onPress={onNavigator} style={styles.savedNavigator}><Icon color={styles.savedNavigatorLabel.color} name="grid" size={14} /><Text maxFontSizeMultiplier={2} style={styles.savedNavigatorLabel}>{t("Navigator")}</Text></Pressable></View>;
}

function SavedStatus() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  return <View accessible accessibilityLabel={t("Saved")} style={styles.savedStatus}><View accessibilityElementsHidden style={styles.savedStatusDot} /><Text maxFontSizeMultiplier={2} style={styles.savedStatusLabel}>{t("Saved")}</Text></View>;
}

function Question({ flagAction, itemId, locked, onChange, question, sessionId, variant }: Readonly<{ flagAction?: ReactNode; itemId?: string; locked: boolean; onChange?: (change: SimulationResponseChange) => void; question: NonNullable<SimulationSurfaceProjection["question"]>; sessionId?: string; variant?: "simulation" | "simulationSaved" }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  return (
    <Card style={styles.questionCard} key={`simulation-question:${fontScale}`} testID={itemId ? runtimeSelectors.simulation.question(itemId) : undefined}>
      {variant ? <View style={styles.labelRow}><Text maxFontSizeMultiplier={2} style={[styles.questionLabel, variant === "simulationSaved" ? styles.savedQuestionLabel : null]}>{t("QUESTION")}</Text>{flagAction}</View> : null}
      <Text maxFontSizeMultiplier={2} style={[styles.prompt, variant === "simulation" ? styles.simulationPrompt : null, variant === "simulationSaved" ? styles.savedPrompt : null]}>{question.prompt}</Text>
      {question.code ? <Text maxFontSizeMultiplier={2} accessibilityLabel={t("Code sample")} style={styles.code}>{question.code}</Text> : null}
      <ResponseControl control={question.control} disabled={locked || !onChange} itemId={itemId} onChange={onChange} sessionId={sessionId} variant={variant} />
    </Card>
  );
}

function ResponseControl({ control, disabled, itemId, onChange, sessionId, variant }: Readonly<{ control: SimulationResponseControl; disabled: boolean; itemId?: string; onChange?: (change: SimulationResponseChange) => void; sessionId?: string; variant?: "simulation" | "simulationSaved" }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  if (control.kind === "choice") {
    const role = control.selectionMode === "single" ? "radio" : "checkbox";
    return <View style={[styles.controls, variant === "simulation" ? styles.simulationControls : null, variant === "simulationSaved" ? styles.savedControls : null]}>{control.options.map((option, index) => <AnswerOption accessibilityLabel={option.label} accessibilityRole={role} accessibilityState={{ checked: option.selected }} disabled={disabled} key={option.id} letter={String.fromCharCode(65 + index)} marker={role === "checkbox" ? "checkbox" : "letter"} onPress={() => onChange?.({ kind: "choice", optionId: option.id, selected: !option.selected })} state={option.selected ? "selected" : "default"} testID={simulationOptionSelector(itemId, option.id)} text={option.label} />)}</View>;
  }
  if (control.kind === "ordering") {
    return <View style={[styles.controls, variant === "simulation" ? styles.simulationControls : null, variant === "simulationSaved" ? styles.savedControls : null]}>{control.elements.map((element, index) => <View key={element.id} style={styles.orderRow} testID={simulationOptionSelector(itemId, element.id)}><Text maxFontSizeMultiplier={2} style={styles.orderLabel}>{`${index + 1}. ${element.label}`}</Text><View style={styles.orderActions}><Button accessibilityLabel={orderingMoveAccessibilityLabel(element.label, index, control.elements.length, "up", t)} disabled={disabled || index === 0} onPress={() => onChange?.({ elementId: element.id, kind: "ordering", movement: "up" })} testID={sessionId ? runtimeSelectors.simulation.action(sessionId, `${element.id}:move:up`) : undefined} variant="secondary">{t("Up")}</Button><Button accessibilityLabel={orderingMoveAccessibilityLabel(element.label, index, control.elements.length, "down", t)} disabled={disabled || index === control.elements.length - 1} onPress={() => onChange?.({ elementId: element.id, kind: "ordering", movement: "down" })} testID={sessionId ? runtimeSelectors.simulation.action(sessionId, `${element.id}:move:down`) : undefined} variant="secondary">{t("Down")}</Button></View></View>)}</View>;
  }
  // UI-22: same dimension sections and A–D answer-option cards as practice (PracticeResponseControls).
  return <View style={styles.dimensionStack}>{control.dimensions.map((dimension) => { const title = dimensionTitle({ id: dimension.id, label: dimension.label }); return <View key={dimension.id} style={styles.dimension}><Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.dimensionLabel}>{title}</Text><View style={[styles.controls, variant === "simulation" ? styles.simulationControls : null, variant === "simulationSaved" ? styles.savedControls : null]}>{dimension.values.map((value, index) => <PracticeDimensionValueButton OptionComponent={AnswerOption} accessibilityLabel={complexityValueAccessibilityLabel(title, value.label)} checked={dimension.selectedValues?.includes(value.id) ?? false} editable={!disabled} index={index} key={value.id} onPress={() => onChange?.({ dimensionId: dimension.id, kind: "complexity", value: value.id })} testID={simulationOptionSelector(itemId, `${dimension.id}:${value.id}`)} text={value.label} />)}</View></View>; })}</View>;
}

function simulationOptionSelector(itemId: string | undefined, optionId: string): string | undefined {
  if (!itemId) return undefined;
  const candidate = `patternly:simulation:option:${itemId}:${optionId}`;
  return isRuntimeSelectorId(candidate) ? runtimeSelectors.simulation.option(itemId, optionId) : undefined;
}

function ConfirmationActionSheet({ confirmation, sessionId }: Readonly<{ confirmation: NonNullable<SimulationSurfaceProjection["confirmation"]>; sessionId?: string }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const dismiss = confirmation.dismiss ?? confirmation.secondary;
  return <Modal animationType={reduceMotion ? "none" : "slide"} onRequestClose={dismiss.onPress} statusBarTranslucent transparent visible><View style={[styles.confirmationRoot, { paddingBottom: insets.bottom }]}><Pressable accessibilityLabel={t(dismiss.label)} accessibilityRole="button" onPress={dismiss.onPress} style={styles.confirmationBackdrop} /><View accessibilityViewIsModal style={styles.confirmationStack}><View style={styles.confirmationSheet}><Text maxFontSizeMultiplier={2} style={styles.confirmationTitle}>{t(confirmation.title)}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{t(confirmation.description)}</Text><Action action={confirmation.primary} fullWidth sessionId={sessionId} /><Action action={confirmation.secondary} fullWidth sessionId={sessionId} /></View>{confirmation.destructive ? <View style={styles.confirmationDestructive}><Action action={confirmation.destructive} fullWidth sessionId={sessionId} /></View> : null}</View></View></Modal>;
}

function CompletedSurface({ projection, sessionId }: Readonly<{ projection: SimulationSurfaceProjection; sessionId?: string }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const completion = projection.completion!;
  return (
    <View style={styles.root} testID={sessionId ? runtimeSelectors.summary.root(sessionId) : undefined}>
      <Screen edges={["top", "bottom"]} scroll={false} style={styles.summaryScreen}>
        <View style={styles.summaryShell}>
          <View style={styles.summaryHeaderBar} />
          <ScrollView contentContainerStyle={styles.summaryContent} showsVerticalScrollIndicator={false} style={styles.summaryContentScroll}>
            <View style={styles.summaryHeader}>
              <Text maxFontSizeMultiplier={2} style={styles.summaryTitle}>{t(projection.title)}</Text>
              <Text maxFontSizeMultiplier={2} style={styles.summaryMode}>{t(projection.modeLabel ?? "Coding Interview")}</Text>
            </View>
            <View style={styles.summaryMetrics}>
              <SummaryStat label={t("Answered")} value={`${completion.answeredCount} ${t("of")} ${completion.answeredCount + completion.unansweredCount}`} />
              <View style={styles.summarySeparator} />
              <SummaryStat label={t("Active time")} value={completion.activeTime ?? "—"} />
              <View style={styles.summarySeparator} />
            </View>
            <View style={styles.outcomeSection}>
              <Text maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t("Results")}</Text>
              <View style={styles.outcomeRow}><OutcomeStat label={t("Correct")} value={completion.correctCount} tone="success" /><OutcomeStat label={t("Partial")} value={completion.partialCount} tone="warning" /><OutcomeStat label={t("Incorrect")} value={completion.incorrectCount} tone="warning" /></View>
            </View>
          </ScrollView>
          <View style={styles.summaryFooter}>
            {completion.reviewAvailable && completion.reviewAction ? <Action action={completion.reviewAction} fullWidth sessionId={sessionId} /> : null}
            {projection.actions?.primary ? <Action action={projection.actions.primary} fullWidth sessionId={sessionId} /> : null}
          </View>
        </View>
      </Screen>
    </View>
  );
}

function SummaryStat({ label, value }: Readonly<{ label: string; value: string }>) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.summaryStat}><Text maxFontSizeMultiplier={2} style={styles.summaryStatLabel}>{label}</Text><Text maxFontSizeMultiplier={2} style={styles.summaryValue}>{value}</Text></View>;
}

function OutcomeStat({ label, tone, value }: Readonly<{ label: string; tone: "danger" | "success" | "warning"; value: number }>) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.outcomeStat}><View style={[styles.outcomeDot, styles[`${tone}Dot`]]} /><Text maxFontSizeMultiplier={2} style={styles.outcomeLabel}>{label}</Text><Text maxFontSizeMultiplier={2} style={styles.outcomeValue}>{value}</Text></View>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  body: { ...typography.small, color: palette.textSecondary },
  code: { backgroundColor: palette.background, borderColor: palette.border, borderRadius: radius.sm, borderWidth: 1, color: palette.textSecondary, fontFamily: "monospace", padding: spacing.md },
  confirmationTitle: { color: palette.textPrimary, fontSize: 22, fontWeight: "600", letterSpacing: -0.3, lineHeight: 28 },
  confirmationBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: palette.effects.scrim },
  confirmationRoot: { flex: 1, justifyContent: "flex-end" },
  confirmationStack: { width: "100%" },
  confirmationSheet: { backgroundColor: palette.elevatedSurface, borderColor: palette.border, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, borderWidth: 1, gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.xl, shadowColor: palette.effects.shadow, shadowOffset: { height: -4, width: 0 }, shadowOpacity: 0.48, shadowRadius: 12, elevation: 8 },
  confirmationDestructive: { backgroundColor: palette.background, paddingHorizontal: spacing.xl, paddingBottom: spacing.sm, paddingTop: spacing.md },
  summaryScreen: { gap: 0, padding: 0 },
  summaryShell: { backgroundColor: palette.surface, borderRadius: 24, flex: 1, overflow: "hidden" },
  summaryHeaderBar: { height: 52 },
  summaryHeader: { gap: spacing.xs },
  summaryContent: { gap: 28, padding: 24, paddingBottom: 28 },
  summaryContentScroll: { flex: 1 },
  summaryFooter: { gap: spacing.md, padding: spacing.xl },
  eyebrow: { ...typography.caption, color: palette.accentPurple, letterSpacing: 0.7, textTransform: "uppercase" },
  summaryMetrics: { gap: spacing.lg },
  summarySeparator: { backgroundColor: palette.surface, height: 1, width: "100%" },
  summaryStat: { alignItems: "center", flexDirection: "row", paddingVertical: spacing.md },
  summaryStatLabel: { ...typography.body, color: palette.textSecondary, flex: 1, minWidth: 0 },
  summaryValue: { ...typography.bodyStrong, color: palette.textPrimary, flexShrink: 1, marginLeft: spacing.sm, minWidth: 0, textAlign: "right" },
  summaryTitle: { color: palette.textPrimary, fontSize: 22, fontWeight: "600", lineHeight: 28 },
  summaryMode: { color: palette.textSecondary, fontSize: 14, fontWeight: "500", lineHeight: 20 },
  outcomeSection: { gap: spacing.md },
  sectionTitle: { color: palette.textSecondary, fontSize: 13, fontWeight: "700", lineHeight: 16 },
  outcomeRow: { gap: spacing.sm },
  outcomeStat: { alignItems: "center", flexDirection: "row", gap: spacing.sm, paddingHorizontal: 0, paddingVertical: spacing.sm },
  outcomeDot: { borderRadius: 4, height: 8, width: 8 },
  successDot: { backgroundColor: palette.success },
  warningDot: { backgroundColor: palette.warning },
  dangerDot: { backgroundColor: palette.danger },
  outcomeLabel: { ...typography.body, color: palette.textPrimary, flex: 1 },
  outcomeValue: { color: palette.textPrimary, fontSize: 16, fontWeight: "600", lineHeight: 20 },
  controls: { gap: spacing.sm },
  dimension: { gap: spacing.md },
  dimensionLabel: { ...typography.navigationContext, color: palette.textPrimary },
  dimensionStack: { gap: spacing.xxl },
  error: { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
  actionBar: { gap: spacing.sm, width: "100%" },
  sessionActionLabel: { fontSize: 13, fontWeight: "600", lineHeight: 16 },
  actionSlot: { alignSelf: "stretch" },
  fullWidthAction: { alignSelf: "stretch" },
  notice: { borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  noticeText: { ...typography.small, color: palette.textPrimary },
  pressed: { opacity: 0.78 },
  neutral: { backgroundColor: palette.elevatedSurface, borderColor: palette.border },
  orderActions: { flexDirection: "row", flexShrink: 0, gap: spacing.xs },
  orderLabel: { ...typography.small, color: palette.textPrimary, flex: 1 },
  orderRow: { alignItems: "flex-start", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  prompt: { ...typography.body, color: palette.textPrimary },
  questionCard: { backgroundColor: "transparent", borderWidth: 0, padding: 0 },
  recoveryActions: { gap: spacing.md, width: "100%" },
  recoveryRegion: { gap: spacing.lg, paddingBottom: spacing.lg, paddingHorizontal: spacing.xl, paddingTop: spacing.xl },
  labelRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  questionLabel: { color: palette.primary, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, lineHeight: 16 },
  root: { flex: 1 },
  simulationLoading: { gap: spacing.lg, width: "100%" },
  simulationLoadingShapes: { gap: spacing.lg, width: "100%" },
  simulationLoadingQuestion: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.xl, borderWidth: 1, gap: spacing.sm, padding: spacing.xl },
  simulationLoadingResponse: { backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.xl, borderWidth: 1, gap: spacing.md, minHeight: 160, padding: spacing.xl },
  simulationLoadingResponseLarge: { minHeight: 220 },
  simulationLoadingLine: { backgroundColor: palette.progress.loadingTrack, borderColor: palette.border, borderRadius: radius.pill, borderWidth: 1 },
  simulationLoadingQuestionLabel: { width: "24%" },
  simulationLoadingQuestionLine: { width: "92%" },
  simulationLoadingQuestionLineShort: { width: "64%" },
  simulationLoadingResponseTitle: { width: "48%" },
  simulationLoadingResponseLine: { width: "100%" },
  success: { backgroundColor: palette.successSoft, borderColor: palette.success },
  title: { ...typography.title, color: palette.textPrimary },
  simulationControls: { gap: 14 },
  simulationPrompt: { fontSize: 22, fontWeight: "600", letterSpacing: -0.3, lineHeight: 28 },
  savedControls: { gap: spacing.md },
  savedNavigator: { alignItems: "center", flexDirection: "row", gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  savedNavigatorLabel: { color: palette.textSecondary, fontSize: 11, fontWeight: "500", lineHeight: 15 },
  savedPrompt: { fontSize: 16, fontWeight: "500", lineHeight: 22 },
  savedQuestionContext: { alignItems: "center", flexDirection: "row", gap: spacing.sm, minHeight: 21, width: "100%" },
  savedQuestionContextLabel: { color: palette.textPrimary, fontSize: 13, fontWeight: "600", lineHeight: 17 },
  savedQuestionContextSpacer: { flex: 1, minHeight: 20 },
  savedQuestionLabel: { color: palette.primary, fontSize: 10, fontWeight: "700", lineHeight: 12, opacity: 0.5 },
  savedStatus: { alignItems: "center", flexDirection: "row", gap: 6, minHeight: 17 },
  savedStatusDot: { backgroundColor: palette.primary, borderRadius: radius.pill, height: 6, width: 6 },
  savedStatusLabel: { color: palette.primary, fontSize: 12, fontWeight: "500", lineHeight: 17 },
});
