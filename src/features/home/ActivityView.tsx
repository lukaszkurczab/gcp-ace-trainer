import { useListPresentationRow } from "../../infrastructure/diagnostics/listPresentationMeasurement";
import { useTranslation } from "react-i18next";
import { Pressable, SectionList, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { getTrackDisplays } from "../../domain/tracks/trackRegistry";
import { useAppPreferences, useThemedStyles } from "../../preferences/appPreferencesContext";
import { radius, spacing, typography, type AppColors } from "../../theme/tokens";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import type { OperationalDiagnosticCode } from "../../application/operationalDiagnostics";
import type { ActivityFilter, ActivityItem, ActivityModel } from "./tabs/activityModel";
import { ALL_ACTIVITY_TRACKS, formatActivityDateLabel } from "./tabs/activityPresentation";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorState } from "../../components/ErrorState";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { ScreenHeader } from "../../components/ScreenHeader";
import { SectionHeader } from "../../components/SectionHeader";
import { SettingsBottomSheet } from "../../components/SettingsBottomSheet";
import { SkeletonShape, useSkeletonGlassMotion } from "../../components/SkeletonShape";

export type ActivityViewState = Readonly<{ kind: "loading" } | { kind: "ready"; model: ActivityModel } | { kind: "unavailable"; diagnosticCode: OperationalDiagnosticCode }>;
type Props = Readonly<{
  state: ActivityViewState;
  filter: ActivityFilter;
  filterVisible: boolean;
  selectedUnavailableSessionId: string | null;
  selectedSessionDetailsId: string | null;
  onFilterChange: (filter: ActivityFilter) => void;
  onFilterVisibleChange: (visible: boolean) => void;
  onItemPress: (item: ActivityItem) => void;
  onBack: () => void;
  onRetry: () => void;
  onOpenPractice: () => void;
}>;

export function ActivityView({ state, filter, filterVisible, selectedUnavailableSessionId, selectedSessionDetailsId, onFilterChange, onFilterVisibleChange, onItemPress, onBack, onRetry, onOpenPractice }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("common");
  const header = (
    <ScreenHeader
      title={t("Activity")}
      variant="activity"
    />
  );

  if (state.kind === "loading") {
    return <Screen backAction={{ onPress: () => onBack() }} ambientVariant="activity" edges={["top", "bottom"]} style={styles.screen}>{header}<ActivityLoadingSkeleton /></Screen>;
  }
  if (state.kind === "unavailable") {
    return <Screen backAction={{ onPress: () => onBack() }} ambientVariant="activity" edges={["top", "bottom"]}>{header}<ErrorState actionLabel={t("Try again")} description={t("Activity data could not be loaded locally.")} footnote={typeof __DEV__ !== "undefined" && __DEV__ ? `${t("Diagnostic code")}: ${state.diagnosticCode}` : undefined} onActionPress={onRetry} reassurance={t("Your saved progress is safe on this device.")} title={t("We couldn’t load your activity")} /></Screen>;
  }

  const model = state.model;
  const selectedUnavailableItem = model.items.find((item) => item.kind === "unavailable" && item.sessionId === selectedUnavailableSessionId) ?? null;
  const selectedSessionDetailsItem = model.items.find((item) => item.interaction.kind === "toggle_session_details" && item.sessionId === selectedSessionDetailsId) ?? null;
  return (
    <Screen backAction={{ onPress: () => onBack() }} ambientVariant="activity" edges={["top", "bottom"]} scroll={false} style={styles.virtualScreen}>
      <SectionList
        contentContainerStyle={styles.virtualContent}
        extraData={{ selectedUnavailableSessionId, selectedSessionDetailsId }}
        initialNumToRender={10}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<View style={styles.empty}><ActivityEmptyState filtered={filter !== ALL_ACTIVITY_TRACKS} onOpenPractice={onOpenPractice} onShowAll={() => onFilterChange(ALL_ACTIVITY_TRACKS)} /></View>}
        ListHeaderComponent={<View style={styles.listHeader}>{header}
      <View style={styles.filter}>
        <Pressable
          accessibilityLabel={t("Filter activity")}
          accessibilityRole="button"
          onPress={() => onFilterVisibleChange(true)}
          style={({ pressed }) => [styles.filterTrigger, pressed ? styles.pressed : null]}
          testID={runtimeSelectors.activity.filter()}
        >
          <Text maxFontSizeMultiplier={2} style={[styles.filterText, filter !== ALL_ACTIVITY_TRACKS ? styles.filterSelectedText : null]}>{t(filter === ALL_ACTIVITY_TRACKS ? "All tracks" : getTrackLabel(filter))}</Text>
          <Icon color={palette.textPrimary} name="chevron-down" size={18} />
        </Pressable>
        {filter !== ALL_ACTIVITY_TRACKS ? (
          <Pressable
            accessibilityLabel={t("Clear activity filter")}
            accessibilityRole="button"
            onPress={() => onFilterChange(ALL_ACTIVITY_TRACKS)}
            style={({ pressed }) => [styles.filterAction, pressed ? styles.pressed : null]}
            testID={runtimeSelectors.activity.filterClear()}
          >
            <Icon color={palette.textPrimary} name="close" size={18} />
          </Pressable>
        ) : null}
      </View>
        </View>}
        ListFooterComponent={<View style={styles.listFooter}>
          {selectedUnavailableItem ? <ActivityUnavailableDetails item={selectedUnavailableItem} /> : null}
          {selectedSessionDetailsItem ? <ActivitySessionDetails item={selectedSessionDetailsItem} /> : null}
        </View>}
        maxToRenderPerBatch={10}
        renderItem={({ item, index, section }) => <View style={[styles.groupCell, index === 0 ? styles.groupCellFirst : null, index === section.data.length - 1 ? styles.groupCellLast : null]}>
          <ActivityRow
            expanded={item.interaction.kind === "toggle_unavailable_details" ? selectedUnavailableSessionId === item.sessionId : item.interaction.kind === "toggle_session_details" ? selectedSessionDetailsId === item.sessionId : undefined}
            item={item}
            last={index === section.data.length - 1}
            onPress={() => onItemPress(item)}
          />
        </View>}
        renderSectionHeader={({ section }) => <Text maxFontSizeMultiplier={2} style={styles.groupLabel}>{t(section.label)}</Text>}
        renderSectionFooter={() => <View style={styles.groupFooter} />}
        sections={model.groups.map((group) => ({ key: group.label, label: group.label, data: group.items }))}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        testID={runtimeSelectors.activity.root()}
        windowSize={5}
      />
      <SettingsBottomSheet
        closeLabel={t("Close")}
        onClose={() => onFilterVisibleChange(false)}
        title={t("Filter activity")}
        visible={filterVisible}
      >
        <FilterOption
          label={t("All tracks")}
          onPress={() => { onFilterChange(ALL_ACTIVITY_TRACKS); onFilterVisibleChange(false); }}
          selected={filter === ALL_ACTIVITY_TRACKS}
        />
        {getTrackDisplays().map((track) => (
          <FilterOption
            key={track.id}
            label={t(track.shortTitle)}
            onPress={() => { onFilterChange(track.id); onFilterVisibleChange(false); }}
            selected={filter === track.id}
          />
        ))}
      </SettingsBottomSheet>
    </Screen>
  );
}

function ActivitySessionDetails({ item }: Readonly<{ item: ActivityItem }>) {
  const { colors: palette, locale } = useAppPreferences();
  const { t } = useTranslation("common");
  if (item.interaction.kind !== "toggle_session_details") return null;
  return (
    <Card>
      <SectionHeader
        subtitle={t(item.status === "completed" ? "This session is complete, but no detailed result is available." : "This session ended early. Its saved progress is shown below.")}
        title={t("Session details")}
      />
      <View style={{ gap: spacing.xs }}>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Status")}: ${t(item.statusLabel)}`}</Text>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Track")}: ${t(item.trackTitle)}`}</Text>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Mode")}: ${t(item.modeTitle)}`}</Text>
        {item.scopeLabel ? <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Scope")}: ${t(item.scopeLabel)}`}</Text> : null}
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Answered")}: ${item.answerCount}/${item.totalCount}`}</Text>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Active time")}: ${item.duration}`}</Text>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Date")}: ${formatActivityDateLabel(item.dateLabel, locale, t)}`}</Text>
      </View>
    </Card>
  );
}

function ActivityUnavailableDetails({ item }: Readonly<{ item: ActivityItem }>) {
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("common");
  if (item.kind !== "unavailable") return null;
  return (
    <Card testID={runtimeSelectors.activity.unavailableDetails(item.sessionId)} variant="warning">
      <SectionHeader
        subtitle={t("This archived session cannot be reopened because its content is unavailable.")}
        title={t("Unavailable session details")}
      />
      <View style={{ gap: spacing.xs }}>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Track")}: ${t(item.trackTitle)}`}</Text>
        <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Preserved result")}: ${item.answerCount}/${item.totalCount}`}</Text>
        {item.unavailableReasons.length > 0 ? <Text maxFontSizeMultiplier={2} style={{ color: palette.textSecondary }}>{`${t("Reason")}: ${item.unavailableReasons.map((reason) => t(reason)).join(", ")}`}</Text> : null}
      </View>
    </Card>
  );
}

export function ActivityLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const motion = useSkeletonGlassMotion();
  const activityRows = [
    [styles.loadingActivityLineLong, styles.loadingActivityLineMedium, styles.loadingActivityLineShort, styles.loadingActivityLineMedium],
    [styles.loadingActivityLineMedium, styles.loadingActivityLineLong, styles.loadingActivityLineShort, styles.loadingActivityLineMedium],
    [styles.loadingActivityLineLong, styles.loadingActivityLineMedium, styles.loadingActivityLineShort, styles.loadingActivityLineShort],
  ];

  return (
    <View
      accessibilityLabel={t("Loading activity")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.activityLoading}
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.activityLoadingShapes}>
        <View style={styles.loadingFilterShape}>
          <SkeletonShape motion={motion} style={[styles.loadingFilterLine, { height: 14 * textScale }]} />
          <SkeletonShape motion={motion} style={styles.loadingFilterActionShape} />
        </View>
        <View style={styles.loadingGroups}>
          {[activityRows.slice(0, 2), activityRows.slice(2)].map((groupRows, groupIndex) => (
            <View key={groupIndex} style={styles.loadingGroup}>
              <SkeletonShape motion={motion} style={[styles.loadingGroupLabel, groupIndex === 1 ? styles.loadingGroupLabelShort : null, { height: 12 * textScale }]} />
              <View style={styles.loadingGroupCard}>
                {groupRows.map((lineStyles, rowIndex) => (
                  <View key={rowIndex} style={[styles.loadingActivityRow, groupIndex === 1 || rowIndex === groupRows.length - 1 ? styles.loadingActivityRowLast : null]}>
                    <SkeletonShape motion={motion} style={styles.loadingActivityIcon} />
                    <View style={styles.loadingActivityCopy}>
                      {lineStyles.map((lineStyle, lineIndex) => (
                        <SkeletonShape key={lineIndex} motion={motion} style={[styles.loadingActivityLine, lineStyle, { height: (lineIndex === 0 ? 14 : 11) * textScale }]} />
                      ))}
                    </View>
                    <SkeletonShape motion={motion} style={styles.loadingActivityChevron} />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function ActivityEmptyState({ filtered, onOpenPractice, onShowAll }: Readonly<{ filtered: boolean; onOpenPractice: () => void; onShowAll: () => void }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  return (
    <View style={[styles.emptyActivityState, filtered ? styles.filteredEmptyActivityState : null]}>
      <View style={styles.emptyActivityIcon}>
        <View style={styles.emptyActivityBarTall} />
        <View style={styles.emptyActivityBarShort} />
      </View>
      <Text maxFontSizeMultiplier={2} style={styles.emptyActivityTitle}>{t(filtered ? "No activity for this track" : "No activity yet")}</Text>
      <Text maxFontSizeMultiplier={2} style={styles.emptyActivityDescription}>{t(filtered ? "Your Activity may still contain sessions from other tracks." : "Completed sessions and reviews will appear here.")}</Text>
      {filtered ? (
        <>
          <Button onPress={onShowAll} style={styles.emptyActivityPrimary}>{t("Show all activity")}</Button>
          <Button labelStyle={styles.emptyActivitySecondaryLabel} onPress={onOpenPractice} variant="ghost">{t("Open Practice")}</Button>
        </>
      ) : (
        <Button onPress={onOpenPractice} style={styles.emptyActivityPrimary}>{t("Open Practice")}</Button>
      )}
    </View>
  );
}

function ActivityRow({ expanded, item, last, onPress }: Readonly<{ expanded?: boolean; item: ActivityItem; last: boolean; onPress: () => void }>) {
  useListPresentationRow();
  const styles = useThemedStyles(createStyles);
  const { colors: palette, locale } = useAppPreferences();
  const { t } = useTranslation("common");
  return (
    <Pressable
      accessibilityLabel={`${t(item.modeTitle)}, ${t(item.trackTitle)}${item.kind === "unavailable" ? `, ${t("Unavailable")}` : ""}${item.interaction.kind === "open_result" ? `, ${t("View summary")}` : `, ${t("Show session details")}`}`}
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, last ? styles.rowLast : null, pressed ? styles.pressed : null]}
      testID={item.kind === "unavailable" ? runtimeSelectors.activity.unavailableRow(item.sessionId) : runtimeSelectors.activity.row(item.sessionId)}
    >
      <View style={[styles.iconTile, item.status === "ended-early" ? styles.endedIconTile : item.status === "time-expired" ? styles.expiredIconTile : null]}>
        <Icon color={palette.onPrimary} name={item.icon} size={20} />
      </View>
      <View style={styles.copy}>
        <Text maxFontSizeMultiplier={2} style={styles.title}>{t(item.modeTitle)}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.detail}>{[t(item.trackTitle), item.scopeLabel ? t(item.scopeLabel) : null].filter(Boolean).join(" · ")}</Text>
        <Text maxFontSizeMultiplier={2} style={styles.detail}>{`${activityCountLabel(item, t)} · ${item.duration}`}</Text>
        <Text maxFontSizeMultiplier={2} style={[styles.detail, item.kind === "unavailable" || item.status !== "completed" ? styles.statusDetail : null]}>{`${t(item.statusLabel)} · ${formatActivityDateLabel(item.dateLabel, locale, t)}`}</Text>
      </View>
      {item.interaction.kind === "open_result" ? <Icon color={palette.textMuted} name="chevron-right" size={18} /> : null}
    </Pressable>
  );
}

function activityCountLabel(item: ActivityItem, translate: (value: string, options?: { count: number }) => string): string {
  if (item.answerCount === item.totalCount) return `${item.itemCount} ${translate(item.itemCount === 1 ? "item" : "items", { count: item.itemCount })}`;
  if (item.status === "ended-early") return `${item.answerCount} ${translate("of")} ${item.totalCount} ${translate("answered")}`;
  return `${item.answerCount} ${translate("answered")} · ${Math.max(0, item.totalCount - item.answerCount)} ${translate("unanswered")}`;
}

function FilterOption({ label, onPress, selected }: Readonly<{ label: string; onPress: () => void; selected: boolean }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [styles.filterOption, pressed ? styles.pressed : null]}>
      <Text maxFontSizeMultiplier={2} style={styles.filterOptionText}>{label}</Text>
      {selected ? <Icon color={styles.selectedIcon.color} name="check" size={18} /> : null}
    </Pressable>
  );
}

function getTrackLabel(filter: ActivityFilter): string {
  return getTrackDisplays().find((track) => track.id === filter)?.shortTitle ?? "All tracks";
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  activityLoading: { gap: spacing.sm, width: "100%" },
  activityLoadingShapes: { gap: spacing.sm, width: "100%" },
  screen: { gap: spacing.sm },
  loadingFilterShape: { alignItems: "center", backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: "row", gap: spacing.sm, minHeight: 40, paddingHorizontal: 14 },
  loadingFilterLine: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill, flex: 1, maxWidth: "55%" },
  loadingFilterActionShape: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill, height: 18, width: 18 },
  loadingGroups: { gap: spacing.md, paddingBottom: spacing.lg, paddingTop: spacing.xs },
  loadingGroup: { gap: spacing.xs },
  loadingGroupLabel: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill, width: "26%" },
  loadingGroupLabelShort: { width: "19%" },
  loadingGroupCard: { backgroundColor: palette.surface, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, overflow: "hidden" },
  loadingActivityRow: { alignItems: "center", borderBottomColor: palette.border, borderBottomWidth: 1, flexDirection: "row", gap: 10, minHeight: 73, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  loadingActivityRowLast: { borderBottomWidth: 0 },
  loadingActivityIcon: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.md, height: 36, width: 36 },
  loadingActivityCopy: { flex: 1, gap: 2, minWidth: 0 },
  loadingActivityLine: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill },
  loadingActivityLineLong: { width: "82%" },
  loadingActivityLineMedium: { width: "64%" },
  loadingActivityLineShort: { width: "44%" },
  loadingActivityChevron: { backgroundColor: palette.progress.loadingTrack, borderRadius: radius.pill, height: 14, width: 14 },
  filter: { alignItems: "center", backgroundColor: palette.surfaceInput, borderColor: palette.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: "row", gap: spacing.sm, minHeight: 40, paddingHorizontal: 14 },
  filterTrigger: { flex: 1, alignItems: "center", flexDirection: "row", justifyContent: "space-between", minHeight: 44, minWidth: 0 },
  filterAction: { alignItems: "center", height: 44, justifyContent: "center", minWidth: 44 },
  filterText: { ...typography.bodyStrong, color: palette.textSecondary },
  filterSelectedText: { color: palette.textPrimary },
  virtualScreen: { gap: 0, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  virtualContent: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.xl + spacing.lg },
  listHeader: { gap: spacing.sm, paddingBottom: spacing.sm + spacing.xs },
  listFooter: { gap: spacing.sm, paddingTop: spacing.lg },
  groupCell: { backgroundColor: palette.surface, overflow: "hidden" },
  groupCellFirst: { borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  groupCellLast: { borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  groupFooter: { height: spacing.md },
  groupLabel: { color: palette.textSecondary, fontSize: 12, fontWeight: "600", lineHeight: 15, marginBottom: spacing.xs },
  row: { alignItems: "center", borderBottomColor: palette.border, borderBottomWidth: 1, flexDirection: "row", gap: 10, minHeight: 73, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowLast: { borderBottomWidth: 0 },
  iconTile: { alignItems: "center", backgroundColor: palette.primary, borderRadius: 10, height: 36, justifyContent: "center", width: 36 },
  endedIconTile: { backgroundColor: palette.danger },
  expiredIconTile: { backgroundColor: palette.warning },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  title: { ...typography.bodyStrong, color: palette.textPrimary },
  detail: { color: palette.textSecondary, fontSize: 11, fontWeight: "400", lineHeight: 15.4 },
  statusDetail: { color: palette.warning },
  pressed: { opacity: 0.78 },
  empty: { alignItems: "center", flex: 1, justifyContent: "center", paddingBottom: 80 },
  emptyActivityState: { alignItems: "center", gap: 16, paddingHorizontal: spacing.xl, width: "100%" },
  filteredEmptyActivityState: { paddingHorizontal: 40 },
  emptyActivityIcon: { alignItems: "center", backgroundColor: palette.surface, borderRadius: 24, flexDirection: "row", gap: 2, height: 48, justifyContent: "center", width: 48 },
  emptyActivityBarTall: { backgroundColor: palette.success, borderRadius: 2, height: 14, width: 3 },
  emptyActivityBarShort: { backgroundColor: palette.success, borderRadius: 2, height: 8, width: 3 },
  emptyActivityTitle: { color: palette.textPrimary, fontSize: 17, fontWeight: "600", lineHeight: 21, textAlign: "center" },
  emptyActivityDescription: { color: palette.textSecondary, fontSize: 14, lineHeight: 20, maxWidth: 353, textAlign: "center" },
  emptyActivityPrimary: { minWidth: 151 },
  emptyActivitySecondaryLabel: { color: palette.primary, fontSize: 14, fontWeight: "600", lineHeight: 18 },
  filterOption: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", minHeight: 48, paddingHorizontal: spacing.sm },
  filterOptionText: { ...typography.body, color: palette.textPrimary },
  selectedIcon: { color: palette.primary },
});
