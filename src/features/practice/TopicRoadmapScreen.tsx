import { useTranslation } from "react-i18next";
import Constants from "expo-constants";
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Screen,
  SettingsBottomSheet,
  SkeletonShape,
  useSkeletonGlassMotion,
  type IconName,
} from "../../components";
import { ROUTES } from "../../constants/routes";
import {
  GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID,
  getTrackDisplay,
  type TrackId,
} from "../../domain";
import type { PracticeSetupRouteDraft, RootStackParamList } from "../../navigation";
import { colorWithOpacity, radius, spacing, typography } from "../../theme";
import { AppBottomNavigation } from "../navigation/AppBottomNavigation";
import { SelectTrackScreen } from "../home/SelectTrackScreen";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import type { AppColors } from "../../theme";
import { describeOperationalFailure } from "../../application/operationalDiagnostics";
import { usePatternlyAccount } from "../../application/account/AccountSessionProvider";
import { contentPackageRuntimeOwner } from "../../application/contentPackageRuntimeOwner";
import { listAvailablePremiumNodeOffers } from "../../content/application/premiumNodeOfferAccess";
import { describePremiumNodeOfferFailure } from "../../content/application/premiumNodeOfferPresentation";
import type { PremiumNodeOffer } from "../../content/application/premiumNodeOffers";
import type { PracticeSessionLength } from "./sessionConfig";
import { runtimeSelectors } from "../../testing/runtimeSelectors";

import {
  buildTopicRoadmapNodes,
  type TopicRoadmapNodeModel,
} from "./practiceFlowModel";
import { findMatchingPremiumSetupOffer, resolvePracticeSetupTopicChoice } from "./practiceNavigation";
import { buildTopicRoadmapSections, prerequisiteTitles, resolveTopicSelection } from "./topicRoadmapLayout";
import { topicTitleForNode } from "./trackRoadmapCatalog";
import { usePracticeReadModel } from "./usePracticeReadModel";

type TopicRoadmapScreenProps = NativeStackScreenProps<
  RootStackParamList,
  typeof ROUTES.TOPIC_ROADMAP
>;

export function TopicRoadmapLoadingSkeleton() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(fontScale, 2);
  const motion = useSkeletonGlassMotion();

  return (
    <View
      accessibilityLabel={t("Loading topic roadmap")}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessible
      style={styles.roadmapLoading}
      testID="topic-roadmap-loading-skeleton"
    >
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.roadmapLoadingShapes}>
        <SkeletonShape motion={motion} style={[styles.roadmapLoadingTitle, { height: 20 * textScale }]} />
        {[0, 1].map((section) => (
          <View key={section} style={styles.roadmapLoadingSection}>
            <SkeletonShape motion={motion} style={[styles.roadmapLoadingSectionTitle, { height: 12 * textScale }]} />
            {[0, 1, 2].map((row) => (
              <View key={row} style={styles.roadmapLoadingRow}>
                <SkeletonShape motion={motion} style={styles.roadmapLoadingCircle} />
                <View style={styles.roadmapLoadingRowCopy}>
                  <SkeletonShape motion={motion} style={[styles.roadmapLoadingNodeTitle, { height: 14 * textScale }]} />
                  <SkeletonShape motion={motion} style={[styles.roadmapLoadingNodeLabel, { height: 10 * textScale }]} />
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

export function TopicRoadmapScreen({ navigation, route }: TopicRoadmapScreenProps) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation("common");
  const isFocused = useIsFocused();
  const focusEpochRef = useRef(0);
  useEffect(() => {
    focusEpochRef.current += 1;
    if (!isFocused) setPremiumOfferBusyId(null);
    return () => { focusEpochRef.current += 1; };
  }, [isFocused]);
  const account = usePatternlyAccount();
  const { ownerMatches, readState, requestKey, retry } = usePracticeReadModel({
    errorFallback: t("We couldn’t load the topic list."),
    requestedTrackId: route.params?.trackId,
  });
  const [selectedTopicId, setSelectedTopicId] = useState(route.params?.topicId);
  const [premiumOfferError, setPremiumOfferError] = useState<string | null>(null);
  const [premiumOfferErrorHasFreeAlternative, setPremiumOfferErrorHasFreeAlternative] = useState(false);
  const [premiumOfferBusyId, setPremiumOfferBusyId] = useState<string | null>(null);
  const [earlierTopicNotice, setEarlierTopicNotice] = useState<Readonly<{ topicId: string; earlierTopics: readonly TopicRoadmapNodeModel[] }> | null>(null);
  const readTrackId = readState.kind === "ready" ? readState.activeTrackId : null;

  useEffect(() => {
    setSelectedTopicId(route.params?.topicId);
  }, [readTrackId, requestKey, route.params?.topicId]);

  function navigateBackToPractice() {
    if (route.params?.returnToSetup && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate(
      ROUTES.PRACTICE_HUB,
      route.params?.trackId ? { trackId: route.params.trackId } : undefined,
    );
  }

  function renderUnavailable(description: string, actionLabel = t("Back to practice"), onActionPress = navigateBackToPractice, notice = false) {
    return (
      <View style={styles.shell}>
        <Screen backAction={{ destinationLabel: route.params?.returnToSetup ? t("Practice setup") : t("Practice"), onPress: navigateBackToPractice }} edges={["top", "bottom"]}>

          {notice ? <EmptyState fill actionLabel={actionLabel} onActionPress={onActionPress} title={t("Topic roadmap is unavailable")} description={description} /> : <ErrorState actionLabel={actionLabel} onActionPress={onActionPress} title={t("Topic roadmap is unavailable")} description={description} />}
        </Screen>
        <AppBottomNavigation activeId="practice" navigation={navigation} />
      </View>
    );
  }

  if (!ownerMatches || readState.requestKey !== requestKey || readState.kind === "pending") return (
    <View style={styles.shell}>
      <Screen backAction={{ destinationLabel: route.params?.returnToSetup ? t("Practice setup") : t("Practice"), onPress: navigateBackToPractice }} edges={["top"]}>

        <TopicRoadmapLoadingSkeleton />
      </Screen>
      <AppBottomNavigation activeId="practice" navigation={navigation} />
    </View>
  );
  if (readState.kind === "unavailable") return renderUnavailable(t(readState.reason), t("Try again"), retry);
  const { activeTrackId, trainingAttempts } = readState;
  if (!activeTrackId) return <SelectTrackScreen navigation={navigation} onboarding />;
  let activeTrack: ReturnType<typeof getTrackDisplay>;
  let topics: ReturnType<typeof buildTopicRoadmapNodes>;
  try {
    activeTrack = getTrackDisplay(activeTrackId);
    topics = buildTopicRoadmapNodes({ activeTrackId, trainingAttempts });
  } catch (error) {
    return renderUnavailable(describeOperationalFailure(error, t("Practice data is unavailable.")));
  }
  if (route.params?.topicId !== undefined && !topics.some((topic) => topic.id === route.params?.topicId && topic.status !== "premium")) {
    return renderUnavailable(t("This topic is not included in your free content."), undefined, undefined, true);
  }
  const sections = buildTopicRoadmapSections(topics);
  const returningPremiumSelection = route.params?.returnToSetup === true && route.params.setupDraft?.premiumOfferId !== undefined;
  const currentPremiumOffer = returningPremiumSelection && route.params?.setupDraft
    ? findMatchingPremiumSetupOffer(route.params.setupDraft, listAvailablePremiumNodeOffers(activeTrack.id))
    : undefined;
  if (returningPremiumSelection && !currentPremiumOffer) return renderUnavailable(t("This learning plan uses a different content package. Review the plan before starting."), undefined, undefined, true);
  const resolvedSelectedTopicId = returningPremiumSelection
    ? topics.some((topic) => topic.id === selectedTopicId && topic.status !== "premium") ? selectedTopicId : undefined
    : getSelectableTopicId(topics, selectedTopicId);
  const setupReturnParams = route.params?.returnToSetup && route.params.setupDraft
    ? returningPremiumSelection && resolvedSelectedTopicId === undefined
      ? route.params.setupDraft
      : resolvedSelectedTopicId
        ? resolvePracticeSetupTopicChoice(route.params.setupDraft, resolvedSelectedTopicId, activeTrack.id)
        : null
    : null;

  function selectTopic(topic: TopicRoadmapNodeModel) {
    // D4: "Premium" is the only lock and leads to the paywall; unfinished earlier
    // blocks only recommend an order, and the learner may continue anyway.
    const outcome = resolveTopicSelection(topics, topic.id);
    if (outcome.kind === "paywall") {
      navigation.navigate(ROUTES.PREMIUM_PURCHASE);
      return;
    }
    if (outcome.kind === "recommendEarlier" && topic.id !== resolvedSelectedTopicId) {
      setEarlierTopicNotice({ topicId: outcome.topicId, earlierTopics: outcome.earlierTopics });
      return;
    }
    setSelectedTopicId(topic.id);
  }

  function chooseFromNotice(topicId: string) {
    setEarlierTopicNotice(null);
    setSelectedTopicId(topicId);
  }

  function continueSelection() {
    if (route.params?.returnToSetup && route.params.setupDraft) {
      const draft = route.params.setupDraft;
      if (!setupReturnParams) return;
      navigation.popTo(ROUTES.PRACTICE_SETUP, {
        ...setupReturnParams,
      });
      return;
    }
    navigation.navigate(ROUTES.PRACTICE_HUB, { topicId: resolvedSelectedTopicId ?? undefined, trackId: activeTrack.id });
  }

  function continueWithFreeTopic() {
    const freeTopicId = getDefaultSelectedTopicId(topics);
    if (!freeTopicId) return;
    if (route.params?.returnToSetup && route.params.setupDraft) {
      const params = resolvePracticeSetupTopicChoice(route.params.setupDraft, freeTopicId, activeTrack.id);
      if (params) navigation.popTo(ROUTES.PRACTICE_SETUP, params);
      return;
    }
    navigation.navigate(ROUTES.PRACTICE_HUB, { topicId: freeTopicId, trackId: activeTrack.id });
  }

  async function preparePremiumOffer(offer: PremiumNodeOffer) {
    const prepareFocusEpoch = focusEpochRef.current;
    setPremiumOfferBusyId(offer.offerId);
    setPremiumOfferError(null);
    setPremiumOfferErrorHasFreeAlternative(false);
    try {
      await account.installPremiumNodePackage(offer.offerId, Constants.expoConfig?.version ?? "0.0.0");
      if (prepareFocusEpoch !== focusEpochRef.current) return;
      const prepared = await contentPackageRuntimeOwner.resolveForPreparation({ trackId: offer.trackId, familyId: offer.familyId, modeId: offer.mode.modeId, nodeId: offer.nodeId });
      if (prepareFocusEpoch !== focusEpochRef.current) return;
      if (prepared.track.contentVersion !== offer.contentVersion || prepared.track.artifactSha256 !== offer.artifactSha256 ||
        prepared.track.getMode(offer.mode.modeId).modeId !== offer.mode.modeId || !prepared.track.questions.some((question) => question.nodeId === offer.nodeId)) {
        throw new Error("premium_node_preparation_identity_mismatch");
      }
      if (route.params?.returnToSetup && route.params.setupDraft) {
        const requestedFeedbackMode = route.params.setupDraft.feedbackMode;
        const feedbackMode = offer.mode.feedbackTiming.kind === "learner_selectable" &&
          ((requestedFeedbackMode === "afterEachAnswer" && offer.mode.feedbackTiming.options.includes("after_each_durable_submit")) ||
            (requestedFeedbackMode === "atSessionEnd" && offer.mode.feedbackTiming.options.includes("after_session_completion")))
          ? requestedFeedbackMode
          : undefined;
        navigation.popTo(ROUTES.PRACTICE_SETUP, {
          ...route.params.setupDraft,
          mode: offer.mode.modeId as PracticeSetupRouteDraft["mode"],
          topicId: offer.nodeId,
          trackId: offer.trackId,
          premiumOfferId: offer.offerId,
          expectedContentVersion: offer.contentVersion,
          expectedArtifactSha256: offer.artifactSha256,
          mentalUnitId: undefined,
          sessionLength: route.params.setupDraft.sessionLength && offer.mode.requestedLengths.includes(route.params.setupDraft.sessionLength)
            ? route.params.setupDraft.sessionLength
            : offer.mode.defaultRequestedLength as PracticeSessionLength,
          feedbackMode,
          reviewBehaviorEnabled: false,
          source: "practiceSetup",
        });
        return;
      }
      setSelectedTopicId(offer.nodeId);
    } catch (error) {
      if (prepareFocusEpoch !== focusEpochRef.current) return;
      const presentation = describePremiumNodeOfferFailure(error);
      setPremiumOfferError(presentation.message);
      setPremiumOfferErrorHasFreeAlternative(presentation.freeAlternative);
    } finally {
      if (prepareFocusEpoch === focusEpochRef.current) setPremiumOfferBusyId(null);
    }
  }

  return (
    <View style={styles.shell} testID={route.params?.returnToSetup ? runtimeSelectors.practice.topicChooserRoot() : undefined}>
      <Screen backAction={{ destinationLabel: route.params?.returnToSetup ? t("Practice setup") : t("Practice"), onPress: route.params?.returnToSetup ? navigateBackToPractice : continueSelection }}
        edges={["top"]}
        footer={(
          <Button disabled={premiumOfferBusyId !== null || (route.params?.returnToSetup === true && !setupReturnParams)} onPress={continueSelection} testID={runtimeSelectors.practice.topicChooserContinue()} variant="primary">{t("Continue")}</Button>
        )}
        footerVariant="sticky"
      >


        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.title}>{t("Choose topic")}</Text>

        {route.params?.returnToSetup ? listAvailablePremiumNodeOffers(activeTrack.id).map((offer) => {
          const isCurrentPremiumOffer = currentPremiumOffer?.offerId === offer.offerId && resolvedSelectedTopicId === undefined;
          const offerTitle = topics.find((topic) => topic.id === offer.nodeId)?.title ?? topicTitleForNode(offer.trackId, offer.nodeId);
          return <View key={offer.offerId}>
            <Card>
              <View accessible={isCurrentPremiumOffer}
                accessibilityLabel={isCurrentPremiumOffer ? `${offerTitle}, ${t("Selected")}` : undefined}
                accessibilityState={isCurrentPremiumOffer ? { selected: true } : undefined}
                style={{ gap: spacing.sm }}>
                <View style={styles.premiumOfferTitleRow}>
                  <Text maxFontSizeMultiplier={2} style={styles.nodeTitle}>{t("Premium")}</Text>
                  {isCurrentPremiumOffer ? <Text maxFontSizeMultiplier={2} style={styles.nodeLabel}>{t("Selected")}</Text> : null}
                </View>
                <Text maxFontSizeMultiplier={2} style={styles.nodeLabel}>{offerTitle}</Text>
              </View>
              {premiumOfferError ? <Text accessibilityRole="alert" maxFontSizeMultiplier={2} style={styles.nodeLabel} testID={runtimeSelectors.practice.premiumOfferError()}>{t(premiumOfferError)}</Text> : null}
              <Button disabled={premiumOfferBusyId !== null} loading={premiumOfferBusyId === offer.offerId} onPress={() => { void preparePremiumOffer(offer); }} testID={runtimeSelectors.practice.premiumOfferStart()}>
                {t(premiumOfferBusyId === offer.offerId ? "Preparing Premium topic…" : "Prepare local Premium topic")}
              </Button>
              {premiumOfferErrorHasFreeAlternative ? <Button onPress={continueWithFreeTopic} variant="secondary">{t("Continue with a free topic")}</Button> : null}
            </Card>
          </View>;
        }) : null}

        {sections.map((section) => (
          <View key={section.id} style={styles.section}>
            {section.titleKey ? <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.sectionTitle}>{t(section.titleKey)}</Text> : null}
            <View style={styles.sectionTopics}>
              {section.topics.map((topic) => (
                <RoadmapNode
                  activeTrackId={activeTrackId}
                  key={topic.id}
                  onPress={() => selectTopic(topic)}
                  prerequisites={prerequisiteTitles(topics, topic)}
                  selected={isTopicSelected(topic, resolvedSelectedTopicId)}
                  topic={topic}
                />
              ))}
            </View>
          </View>
        ))}
      </Screen>
      <AppBottomNavigation activeId="practice" navigation={navigation} />
      <SettingsBottomSheet
        closeLabel={t("Close")}
        intro={earlierTopicNotice ? t("Not finished yet: {{topics}}.", { topics: earlierTopicNotice.earlierTopics.map((item) => item.title).join(", ") }) : undefined}
        onClose={() => setEarlierTopicNotice(null)}
        title={t("We recommend finishing the earlier topics first")}
        visible={earlierTopicNotice !== null}
      >
        {earlierTopicNotice?.earlierTopics[0] ? (
          <View style={styles.noticeActions}>
            <Button onPress={() => chooseFromNotice(earlierTopicNotice.earlierTopics[0]!.id)} testID="patternly:practice:topic-chooser:choose-recommended" variant="primary">
              {t("Choose {{topic}}", { topic: earlierTopicNotice.earlierTopics[0].title })}
            </Button>
            <Button onPress={() => chooseFromNotice(earlierTopicNotice.topicId)} testID="patternly:practice:topic-chooser:continue-anyway" variant="secondary">
              {t("Continue anyway")}
            </Button>
          </View>
        ) : null}
      </SettingsBottomSheet>
    </View>
  );
}

function getDefaultSelectedTopicId(
  topics: readonly TopicRoadmapNodeModel[],
): string | undefined {
  return topics.find((topic) => topic.status === "current")?.id ??
    topics[0]?.id;
}

function getSelectableTopicId(
  topics: readonly TopicRoadmapNodeModel[],
  selectedTopicId?: string,
): string | undefined {
  const selected = topics.find((topic) => topic.id === selectedTopicId);
  return selected && selected.status !== "premium"
    ? selected.id
    : getDefaultSelectedTopicId(topics);
}

function isTopicSelected(topic: TopicRoadmapNodeModel, selectedTopicId?: string): boolean {
  return topic.id === selectedTopicId;
}

type RoadmapNodeProps = {
  activeTrackId: TrackId;
  onPress: () => void;
  /** Titles of real prerequisites only; no marker is drawn without them. */
  prerequisites: readonly string[];
  selected: boolean;
  topic: TopicRoadmapNodeModel;
};

function RoadmapNode({
  activeTrackId,
  onPress,
  prerequisites,
  selected,
  topic,
}: RoadmapNodeProps) {
  const styles = useThemedStyles(createStyles);
  const { colors: palette } = useAppPreferences();
  const { t } = useTranslation("common");
  const premium = topic.status === "premium";

  return (
    <Pressable
      accessibilityLabel={[topic.title, t(topic.label), ...(prerequisites.length > 0 ? [t("Recommended after: {{topics}}", { topics: prerequisites.join(", ") })] : [])].join(", ")}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.node,
        selected ? styles.nodeSelected : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={[styles.nodeCircle, selected ? styles.nodeCircleSelected : premium ? styles.nodeCirclePremium : styles.nodeCircleAvailable]}>
        <Icon
          color={selected ? palette.onPrimary : premium ? palette.textSecondary : palette.primary}
          name={getTopicIcon(topic, activeTrackId)}
          size={20}
        />
      </View>
      <View style={styles.nodeCopy}>
        <Text maxFontSizeMultiplier={2} style={styles.nodeTitle}>
          {topic.title}
        </Text>
        {prerequisites.length > 0 ? (
          <Text maxFontSizeMultiplier={2} style={styles.nodePrerequisites}>
            {t("Recommended after: {{topics}}", { topics: prerequisites.join(", ") })}
          </Text>
        ) : null}
      </View>
      {premium ? <Badge label={t("Premium")} tone="info" /> : (
        <Text maxFontSizeMultiplier={2} style={[styles.nodeLabel, selected ? styles.nodeLabelSelected : null]}>
          {t(topic.label)}
        </Text>
      )}
    </Pressable>
  );
}

function getTopicIcon(topic: TopicRoadmapNodeModel, activeTrackId: TrackId): IconName {
  if (topic.status === "premium") return "sparkle";
  if (activeTrackId !== GOOGLE_CLOUD_ASSOCIATE_CLOUD_ENGINEER_TRACK_ID) {
    return "route";
  }

  const lowerTitle = topic.title.toLowerCase();

  if (lowerTitle.includes("storage") || lowerTitle.includes("database")) {
    return "database";
  }

  if (lowerTitle.includes("exam")) {
    return "clipboard";
  }

  if (lowerTitle.includes("iam")) {
    return "shield-check";
  }

  return "cloud";
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  shell: {
    backgroundColor: palette.background,
    flex: 1,
  },
  roadmapLoading: {
    minWidth: 0,
    width: "100%",
  },
  roadmapLoadingShapes: {
    gap: spacing.xl,
    minWidth: 0,
    width: "100%",
  },
  roadmapLoadingTitle: {
    backgroundColor: palette.progress.loadingTrack,
    borderColor: palette.border,
    borderRadius: radius.sm,
    borderWidth: 1,
    maxWidth: 206,
    width: "58%",
  },
  roadmapLoadingSection: {
    gap: spacing.sm,
  },
  roadmapLoadingSectionTitle: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.sm,
    maxWidth: 120,
    width: "34%",
  },
  roadmapLoadingRow: {
    alignItems: "center",
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
  },
  roadmapLoadingRowCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  roadmapLoadingCircle: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.pill,
    height: 40,
    width: 40,
  },
  roadmapLoadingNodeTitle: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.sm,
    maxWidth: 220,
    width: "80%",
  },
  roadmapLoadingNodeLabel: {
    backgroundColor: palette.progress.loadingTrack,
    borderRadius: radius.sm,
    maxWidth: 94,
    width: "40%",
  },
  title: {
    ...typography.title,
    color: palette.textPrimary,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    color: palette.textMuted,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  sectionTopics: {
    gap: spacing.sm,
  },
  node: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  nodeSelected: {
    backgroundColor: palette.primarySoft,
    borderColor: palette.primary,
    borderWidth: 2,
  },
  pressed: {
    opacity: 0.78,
  },
  nodeCircle: {
    alignItems: "center",
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  nodeCircleAvailable: {
    backgroundColor: palette.surface,
    borderColor: palette.primary,
  },
  nodeCirclePremium: {
    backgroundColor: colorWithOpacity(palette.textPrimary, 0.04),
    borderColor: palette.border,
  },
  nodeCircleSelected: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  nodeCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  noticeActions: {
    gap: spacing.sm,
  },
  nodePrerequisites: {
    ...typography.caption,
    color: palette.textSecondary,
  },
  premiumOfferTitleRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  nodeTitle: {
    ...typography.bodyStrong,
    color: palette.textPrimary,
    flexShrink: 1,
    minWidth: 0,
  },
  nodeLabel: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: "700",
  },
  nodeLabelSelected: {
    color: palette.primary,
  },
});
