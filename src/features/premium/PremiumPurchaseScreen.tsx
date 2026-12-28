import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AccessibilityInfo, ActivityIndicator, AppState, Linking, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { showSheetDialog } from "../../components/SheetDialog";
import { useTranslation } from "react-i18next";
import * as Crypto from "expo-crypto";

import { usePatternlyAccount } from "../../application/account/AccountSessionProvider";
import { Button, Icon, InfoBlock, ListRow, Screen, ScreenHeader, SettingsGroup } from "../../components";
import { ROUTES } from "../../constants/routes";
import { createPurchasesAdapter, createRevenueCatGateway, readPurchaseConfig, type PurchasesAdapter, type RevenueCatPackage } from "../../infrastructure/purchases";
import type { PremiumPurchaseActor, PremiumPurchaseState } from "../../application/account/premiumPurchaseCoordinator";
import { usageCounts } from "../../application/usageCounts";
import { composePremiumPurchaseCoordinator } from "../../application/account/premiumPurchaseComposition";
import { legalVariables } from "../../legal/legalVariables";
import type { PremiumFeature, RootStackParamList } from "../../navigation";
import { useAppPreferences, useThemedStyles } from "../../preferences";
import { glassSurface, spacing, typography, type AppColors } from "../../theme";

export function hasConfirmedPremiumScope(value: string): boolean {
  return value.trim().length > 0 && !/^\[(?:TO BE COMPLETED|DO UZUPEŁNIENIA):/u.test(value);
}

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.PREMIUM_PURCHASE>;
const emptyPurchaseState: PremiumPurchaseState = { access: "pending", blocked: true, storeActive: false, sources: [], reason: null, notice: "checking", receiptIssue: false };
export type PremiumOfferLoadState = Readonly<{ kind: "loading" } | { kind: "ready"; package: RevenueCatPackage } | { kind: "unavailable" | "failure" }>;

export function PremiumPurchaseScreen({ navigation, route }: Props) {
  const { locale } = useAppPreferences();
  const { t } = useTranslation("settings");
  const legalLocale = locale === "pl" ? "pl" : "en";
  const account = usePatternlyAccount();
  const [instantStartAccepted, setInstantStartAccepted] = useState(false);
  const [loadState, setLoadState] = useState<PremiumOfferLoadState>({ kind: "loading" });
  const [busy, setBusy] = useState<"purchase" | "restore" | "manage" | null>(null);
  const [ownedPurchaseState, setOwnedPurchaseState] = useState<Readonly<{ owner: object | null; state: PremiumPurchaseState }>>({ owner: null, state: emptyPurchaseState });
  const [managementFailure, setManagementFailure] = useState<"unavailable" | "failure" | null>(null);
  const actionLockedRef = useRef(false);
  const actorRef = useRef<PremiumPurchaseActor | null>(null);
  if (!actorRef.current?.isCurrent()) actorRef.current = account.capturePremiumPurchaseActor();
  const actor = actorRef.current;
  const purchaseConfig = useMemo(() => actor && (Platform.OS === "ios" || Platform.OS === "android")
    ? readPurchaseConfig(undefined, actor.accountId, Platform.OS) : null, [actor]);
  const adapter = useMemo<PurchasesAdapter | null>(() => {
    if (!actor || (Platform.OS !== "ios" && Platform.OS !== "android")) return null;
    const unavailableConfig = { apiKey: "", accountId: actor.accountId,
      binding: { platform: "ios" as const, store: "APP_STORE" as const, appId: "", rcProductId: "", storeProductId: "", basePlanId: null } };
    return createPurchasesAdapter(createRevenueCatGateway(), { config: purchaseConfig ?? unavailableConfig, binding: purchaseConfig?.binding ?? null, platform: Platform.OS, isCurrent: actor.isCurrent });
  }, [actor, purchaseConfig]);
  const foregroundRef = useRef({ active: AppState.currentState === "active", epoch: 0 });
  const coordinator = useMemo(() => actor && adapter ? composePremiumPurchaseCoordinator({
    actor, adapter,
    monotonicNow: () => performance.now(),
    dispatchEpoch: () => foregroundRef.current.active ? foregroundRef.current.epoch : null,
  }) : null, [actor, adapter]);
  useEffect(() => { usageCounts.notePremiumOpened(); }, []);

  const purchaseState = ownedPurchaseState.owner === coordinator && actor?.isCurrent() ? ownedPurchaseState.state : emptyPurchaseState;
  const coordinatorRef = useRef(coordinator);
  coordinatorRef.current = coordinator;

  const offerRequestRef = useRef(0);
  const loadOffer = useCallback(() => {
    const request = ++offerRequestRef.current;
    if (!adapter || !legalVariables.premiumCheckoutEnabled) { setLoadState({ kind: "unavailable" }); return; }
    setLoadState({ kind: "loading" });
    void adapter.getMonthlyPackage().then((offer) => {
      if (request !== offerRequestRef.current || !actor?.isCurrent()) return;
      setLoadState(offer.status === "success" && offer.package ? { kind: "ready", package: offer.package } : { kind: offer.status === "failure" ? "failure" : "unavailable" });
    });
  }, [adapter, actor]);

  useEffect(() => {
    let active = true;
    actionLockedRef.current = false;
    setBusy(null);
    setInstantStartAccepted(false);
    setManagementFailure(null);
    setOwnedPurchaseState({ owner: coordinator, state: coordinator?.getState() ?? emptyPurchaseState });
    loadOffer();
    if (!adapter || !coordinator) return;
    const unsubscribe = coordinator.subscribe((state) => { if (active) setOwnedPurchaseState({ owner: coordinator, state }); });
    void coordinator.reload();
    const providerUnsubscribe = adapter.subscribe(() => { if (active) void coordinator.reload(); });
    return () => { active = false; offerRequestRef.current += 1; coordinator.invalidateDispatch(); unsubscribe(); providerUnsubscribe(); };
  }, [coordinator, adapter, actor, loadOffer]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      const returned = !foregroundRef.current.active && next === "active";
      if (next !== "active") foregroundRef.current.epoch += 1;
      foregroundRef.current.active = next === "active";
      if (returned) void coordinatorRef.current?.reload();
    });
    return () => subscription.remove();
  }, []);

  async function run(action: "purchase" | "restore" | "manage") {
    if (actionLockedRef.current || !adapter || !actor || !coordinator || !actor.isCurrent()) return;
    if (action !== "purchase" && !purchaseConfig) return;
    if (action === "purchase" && (!purchaseEnabled || loadState.kind !== "ready")) return;
    actionLockedRef.current = true;
    setBusy(action);
    setManagementFailure(null);
    try {
      if (action === "manage") {
        const sources = purchaseState.sources;
        const openSource = (source: typeof sources[number]) => {
          if (!actor.isCurrent() || coordinatorRef.current !== coordinator) return;
          if (!source.managementURL) { setManagementFailure("unavailable"); return; }
          void Linking.openURL(source.managementURL).catch(() => setManagementFailure("failure"));
        };
        if (sources.length > 1) {
          showSheetDialog(legalVariables.terms.premiumProductName[legalLocale], undefined, [
            ...sources.map((source) => ({ text: source.store === "APP_STORE" ? "Apple App Store" : "Google Play", onPress: () => openSource(source) })),
            { text: t("premiumCancelAction"), style: "cancel" as const },
          ]);
          return;
        }
        const onlySource = sources[0];
        if (sources.length === 1 && onlySource) { openSource(onlySource); return; }
        const management = await adapter.managementURL();
        if (!actor.isCurrent() || coordinatorRef.current !== coordinator) return;
        if (management.status !== "success" || !management.url) { setManagementFailure("unavailable"); return; }
        await Linking.openURL(management.url);
      } else if (action === "restore") await coordinator.restore();
      else if (loadState.kind === "ready") await coordinator.purchase(loadState.package, {
        confirmationId: Crypto.randomUUID(), termsVersion: legalVariables.documentVersion.en,
        productIdentifier: loadState.package.purchaseProductIdentifier ?? loadState.package.product.identifier,
        store: loadState.package.store, storefrontPrice: loadState.package.product.priceString,
        locale: legalLocale, immediateStartRequested: true, withdrawalLossAcknowledged: true,
      });
    } catch {
      if (actor.isCurrent() && coordinatorRef.current === coordinator) setManagementFailure("failure");
    } finally {
      if (actor.isCurrent() && coordinatorRef.current === coordinator) { actionLockedRef.current = false; setBusy(null); }
    }
  }

  const hasCurrentLegalAcceptance = account.state.kind === "authenticated" && account.state.backendUser.acceptedTermsVersion === legalVariables.documentVersion.en;
  const purchaseEnabled = legalVariables.premiumCheckoutEnabled && hasConfirmedPremiumScope(legalVariables.terms.premiumServiceScope[legalLocale]) && hasCurrentLegalAcceptance && loadState.kind === "ready" && instantStartAccepted && busy === null && !purchaseState.blocked;
  return <PremiumPurchaseView navigation={navigation} feature={route.params?.feature} accountKind={account.state.kind} hasCurrentLegalAcceptance={hasCurrentLegalAcceptance}
    checkoutEnabled={legalVariables.premiumCheckoutEnabled} loadState={loadState} busy={busy} purchaseState={purchaseState}
    managementFailure={managementFailure} instantStartAccepted={instantStartAccepted} purchaseEnabled={purchaseEnabled}
    serviceAvailable={actor !== null && coordinator !== null} storeActionsAvailable={purchaseConfig !== null} onToggleConsent={() => setInstantStartAccepted((accepted) => !accepted)}
    onAction={(action) => void run(action)} onRefresh={() => void coordinator?.reload()}
    onRetryOffer={() => { loadOffer(); void coordinator?.reload(); }} />;
}

export type PremiumPurchaseViewProps = Readonly<{
  navigation: Pick<Props["navigation"], "navigate" | "goBack">;
  /** The Premium mode the learner tapped before landing here. */
  feature?: PremiumFeature;
  accountKind: string; hasCurrentLegalAcceptance: boolean; checkoutEnabled: boolean;
  loadState: PremiumOfferLoadState; busy: "purchase" | "restore" | "manage" | null;
  purchaseState: PremiumPurchaseState; managementFailure: "unavailable" | "failure" | null;
  instantStartAccepted: boolean; purchaseEnabled: boolean; serviceAvailable: boolean; storeActionsAvailable: boolean;
  onToggleConsent: () => void; onAction: (action: "purchase" | "restore" | "manage") => void; onRefresh: () => void; onRetryOffer: () => void;
}>;

/** The production view is also used by the isolated native state/locale acceptance fixture. */
export function PremiumPurchaseView({ navigation, feature, accountKind, hasCurrentLegalAcceptance, checkoutEnabled, loadState, busy, purchaseState, managementFailure, instantStartAccepted, purchaseEnabled, serviceAvailable, storeActionsAvailable, onToggleConsent, onAction, onRefresh, onRetryOffer }: PremiumPurchaseViewProps) {
  const styles = useThemedStyles(createStyles);
  const { locale } = useAppPreferences();
  const legalLocale = locale === "pl" ? "pl" : "en";
  const { t } = useTranslation("settings");
  const { t: common } = useTranslation("common");
  const { t: legalText } = useTranslation("legal");
  const { fontScale } = useWindowDimensions();
  // Icons and the checkbox stay centred on the first line of their text at every text size.
  const firstLine = { height: typography.body.lineHeight * Math.min(fontScale, 2), justifyContent: "center" } as const;
  // A disabled row keeps its own background, the only visible sign that it is disabled.
  const rowStyle = busy === null ? styles.glassRow : null;
  const [termsVisible, setTermsVisible] = useState(false);
  const [consentTapMissed, setConsentTapMissed] = useState(false);
  const terms = legalVariables.terms;
  const serviceScope = terms.premiumServiceScope[legalLocale];
  const hasServiceScope = hasConfirmedPremiumScope(serviceScope);
  const isAuthenticated = accountKind === "authenticated";
  const isLocalOfflineAccount = accountKind === "localOffline";
  const price = loadState.kind === "ready" ? loadState.package.product.priceString : null;
  const verified = purchaseState.access === "verified";
  const hasSubscription = verified || purchaseState.storeActive;
  const notice = isAuthenticated ? purchaseState.notice ?? (verified ? "active" : null) : null;
  const offerOpen = isAuthenticated && checkoutEnabled && hasServiceScope && loadState.kind === "ready" && !hasSubscription && !purchaseState.blocked;
  // The Terms requirement only matters when a purchase is possible; then it takes the place of the purchase action.
  const termsRequired = offerOpen && !hasCurrentLegalAcceptance;
  const canBuy = offerOpen && !termsRequired;
  const consentMissing = canBuy && consentTapMissed && !instantStartAccepted;
  // Automatic renewal must be on screen at the moment of purchase; the other terms stay folded (UI-68).
  const renewalTerms = <Text maxFontSizeMultiplier={2} style={styles.body} testID="premium-renewal-terms">{t("premiumRenewalSummary", { context: Platform.OS })}</Text>;
  // The mode the learner tapped leads the list; Approach Challenge is Premium but has no benefit of its own.
  const requestedBenefit = feature === "Certification Exam Simulation" ? "premiumBenefitExams" : feature === "Interview Simulation" || feature === "Design Interview Simulation" ? "premiumBenefitInterviews" : null;
  const benefits = [
    ...(feature === "Approach Challenge" ? [{ icon: "practice", label: common(feature), requested: true } as const] : []),
    ...([["layers", "premiumBenefitTopics"], ["clock-check", "premiumBenefitExams"], ["code-brackets", "premiumBenefitInterviews"]] as const)
      .map(([icon, key]) => ({ icon, label: t(key), requested: key === requestedBenefit }))
      .sort((a, b) => Number(b.requested) - Number(a.requested)),
  ];
  const buy = () => {
    if (instantStartAccepted) { onAction("purchase"); return; }
    setConsentTapMissed(true);
    AccessibilityInfo.announceForAccessibility(t("premiumConsentHint"));
  };
  const loadBlock = isAuthenticated && !verified && (loadState.kind === "loading" || loadState.kind === "unavailable" || loadState.kind === "failure") ? loadState.kind : null;
  // One status message per cause: while the offer itself is loading or unavailable, "checking" would only repeat it.
  const statusNotice = notice === "checking" && loadBlock ? null : notice;
  const statusTone = statusNotice === "active" ? "success" : statusNotice === "cancelled" || statusNotice === "restoreCancelled" || statusNotice === "checking" ? "neutral" : "warning";
  const showRestore = isAuthenticated && storeActionsAvailable;
  const manageIsPrimary = isAuthenticated && storeActionsAvailable && hasSubscription;
  const showManageRow = showRestore && !manageIsPrimary && (!offerOpen || purchaseState.sources.length > 0 || notice === "pending" || notice === "unknown" || notice === "onHold" || notice === "paused");
  const showRefresh = isAuthenticated && serviceAvailable && (verified || purchaseState.receiptIssue || managementFailure !== null || (notice !== null && ["failure", "unknown", "pending", "notStarted", "denied", "onHold", "paused"].includes(notice)));
  const noticeKeys = { restoreCancelled: ["premiumRestoreCancelled", "premiumCancelledDetail"], notStarted: ["premiumNotStarted", "premiumNotStartedDetail"], checking: ["premiumChecking", "premiumCheckingDetail"], active: ["premiumSuccess", "premiumSuccessDetail"], pending: ["premiumPaymentPending", "premiumPaymentPendingDetail"], unknown: ["premiumUnknown", "premiumUnknownDetail"], cancelled: ["premiumCancelled", "premiumCancelledDetail"], failure: ["premiumActionFailed", "premiumActionFailedDetail"], denied: ["premiumVerificationDenied", "premiumVerificationDeniedDetail"], paused: ["premiumPaused", "premiumPausedDetail"], onHold: ["premiumOnHold", "premiumOnHoldDetail"] } as const;
  const chevron = <Icon color={styles.chevron.color as string} name="chevron-right" size={20} />;

  return (
    <Screen backAction={{ onPress: () => navigation.goBack() }} edges={["top", "bottom"]} glass>
      <ScreenHeader title={t("premiumTitle")} />
      <View style={styles.hero} testID="premium-offer-summary">
        {hasServiceScope ? <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={styles.headline}>{t("premiumHeadline")}</Text>
          <View style={styles.benefits} testID="premium-benefits">
            {benefits.map(({ icon, label, requested }) => <View key={label} style={styles.benefit}>
              <View style={firstLine}><Icon color={styles.benefitIcon.color as string} name={icon} size={20} /></View>
              <Text maxFontSizeMultiplier={2} style={[styles.benefitText, requested ? styles.benefitRequested : null]} testID={requested ? "premium-requested-feature" : undefined}>{label}</Text>
            </View>)}
          </View>
        </> : <Text maxFontSizeMultiplier={2} style={styles.body}>{t("premiumScopeUnavailableDetail")}</Text>}
        {price ? <Text maxFontSizeMultiplier={2} style={styles.price} testID="premium-storefront-price">{t("premiumMonthlyPrice", { price })}</Text> : null}
      </View>

      {isLocalOfflineAccount ? <InfoBlock body={t("premiumOfflineAccountRequiredDetail")} title={t("premiumOfflineAccountRequired")} style={styles.glass} testID="premium-account-required" /> : null}
      {loadBlock === "loading" ? <InfoBlock body={t("premiumLoadingDetail")} title={t("premiumLoading", { context: Platform.OS })} style={styles.glass} testID="premium-loading" /> : null}
      {loadBlock === "unavailable" ? <InfoBlock body={t("premiumUnavailableDetail")} title={t("premiumUnavailable")} style={styles.glass} testID="premium-unavailable" /> : null}
      {loadBlock === "failure" ? <>
        <InfoBlock accessibilityAlert title={t("premiumLoadFailed")} testID="premium-load-failed" tone="warning" />
        <Button disabled={busy !== null} onPress={onRetryOffer} testID="premium-retry-offer">{common("Try again")}</Button>
      </> : null}
      {statusNotice ? <InfoBlock
        body={t(noticeKeys[statusNotice][1])} title={t(noticeKeys[statusNotice][0])}
        style={statusTone === "neutral" ? styles.glass : null} testID={`premium-${statusNotice}`} tone={statusTone}
      /> : null}
      {isAuthenticated && verified && purchaseState.sources.length > 0 ? <Text maxFontSizeMultiplier={2} style={styles.caption} testID="premium-access-sources">
        {t("premiumAccessSources", { stores: [...new Set(purchaseState.sources.map((source) => source.store === "APP_STORE" ? "Apple App Store" : "Google Play"))].join(", ") })}
      </Text> : null}
      {isAuthenticated && verified && purchaseState.reason === "paused" ? <InfoBlock title={t("premiumPaused")} body={t("premiumPausedDetail")} testID="premium-scheduled-pause" tone="warning" /> : null}
      {isAuthenticated && purchaseState.receiptIssue ? <InfoBlock title={t("premiumReceiptIssue")} body={t("premiumReceiptIssueDetail")} testID="premium-receipt-issue" tone="warning" /> : null}
      {managementFailure ? <InfoBlock title={t(managementFailure === "unavailable" ? "premiumManageUnavailable" : "premiumActionFailed")} body={t(managementFailure === "unavailable" ? "premiumManageUnavailableDetail" : "premiumActionFailedDetail")} testID="premium-management-failure" tone="warning" /> : null}
      {termsRequired ? <InfoBlock title={t("premiumTermsRequired")} body={t("premiumTermsRequiredDetail")} testID="premium-terms-required" tone="warning" /> : null}

      {canBuy ? (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: instantStartAccepted }} onPress={onToggleConsent} style={styles.checkboxRow} testID="premium-instant-start-checkbox">
          <View style={firstLine}><View style={[styles.checkbox, instantStartAccepted ? styles.checkboxChecked : null, consentMissing ? styles.checkboxMissing : null]}>{instantStartAccepted ? <Icon color={styles.checkboxIcon.color as string} name="check" size={16} /> : null}</View></View>
          <Text maxFontSizeMultiplier={2} style={styles.checkboxText}>{t("premiumInstantStartConsent")}</Text>
        </Pressable>
      ) : null}

      {!isAuthenticated && !isLocalOfflineAccount ? <Button onPress={() => navigation.navigate(ROUTES.ACCOUNT_ENTRY)} testID="premium-account-entry">{t("signedOutAccount")}</Button> : null}
      {termsRequired ? <Button onPress={() => navigation.navigate(ROUTES.TERMS_OF_SERVICE)} testID="premium-terms-required-open">{legalText("termsLink")}</Button> : null}
      {consentMissing ? <Text maxFontSizeMultiplier={2} style={styles.consentHint} testID="premium-consent-hint">{t("premiumConsentHint")}</Text> : null}
      {canBuy ? <Button disabled={busy !== null || (instantStartAccepted && !purchaseEnabled)} loading={busy === "purchase"} onPress={buy} testID="premium-purchase">{price ? t("premiumPurchaseFor", { price }) : t("premiumPurchase")}</Button> : null}
      {canBuy ? renewalTerms : null}
      {manageIsPrimary ? <Button disabled={busy !== null} loading={busy === "manage"} onPress={() => onAction("manage")} testID="premium-manage">{t("premiumManage")}</Button> : null}

      <View style={styles.terms}>
        <ListRow expanded={termsVisible} onPress={() => setTermsVisible(!termsVisible)} testID="premium-subscription-terms" title={t("premiumSubscriptionTerms")} trailing={<Icon color={styles.chevron.color as string} name={termsVisible ? "chevron-up" : "chevron-down"} size={20} />} style={styles.glassRow} variant="settings" />
        {termsVisible ? (
          <View style={styles.details} testID="premium-details">
            {canBuy ? null : renewalTerms}
            <Text maxFontSizeMultiplier={2} style={styles.body}>{t("premiumCancellationDetail", { context: Platform.OS })}</Text>
            <Text maxFontSizeMultiplier={2} style={styles.body}>{t("premiumAgeRequirement")}</Text>
            {isAuthenticated ? <>
              <Detail label={t("premiumSeller")} value={terms.merchantOfRecord[legalLocale]} />
              <Detail label={t("premiumPayment")} value={t("premiumPaymentDetail", { context: Platform.OS })} />
              <Detail label={t("premiumWithdrawal")} value={t("premiumWithdrawalDetail")} />
            </> : null}
          </View>
        ) : null}
      </View>

      {showRestore || showManageRow || showRefresh ? (
        <SettingsGroup dividers glass>
          {showRestore ? <ListRow disabled={busy !== null} onPress={() => onAction("restore")} testID="premium-restore" title={t("premiumRestore")} trailing={busy === "restore" ? <ActivityIndicator accessibilityElementsHidden color={styles.chevron.color as string} size="small" /> : chevron} style={rowStyle} variant="settings" /> : null}
          {showManageRow ? <ListRow disabled={busy !== null} onPress={() => onAction("manage")} testID="premium-manage" title={t("premiumManage")} trailing={busy === "manage" ? <ActivityIndicator accessibilityElementsHidden color={styles.chevron.color as string} size="small" /> : chevron} style={rowStyle} variant="settings" /> : null}
          {showRefresh ? <ListRow disabled={busy !== null} onPress={onRefresh} testID="premium-refresh" title={t("premiumRefresh")} trailing={chevron} style={rowStyle} variant="settings" /> : null}
        </SettingsGroup>
      ) : null}

      <View style={styles.links}>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate(ROUTES.TERMS_OF_SERVICE)} style={styles.link} testID="premium-terms"><Text maxFontSizeMultiplier={2} style={styles.linkText}>{legalText("termsLink")}</Text></Pressable>
        <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={2} style={styles.linkSeparator}>·</Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate(ROUTES.PRIVACY_POLICY)} style={styles.link} testID="premium-privacy"><Text maxFontSizeMultiplier={2} style={styles.linkText}>{legalText("privacyLink")}</Text></Pressable>
      </View>
    </Screen>
  );
}

function Detail({ label, value }: Readonly<{ label: string; value: string }>) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.detailRow}><Text maxFontSizeMultiplier={2} style={styles.detailLabel}>{label}</Text><Text maxFontSizeMultiplier={2} style={styles.body}>{value}</Text></View>;
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  glass: glassSurface(palette),
  glassRow: { backgroundColor: "transparent" },
  hero: { ...glassSurface(palette, true), gap: spacing.sm, padding: spacing.xl },
  price: { ...typography.title, color: palette.textPrimary, marginTop: spacing.sm },
  headline: { ...typography.heading, color: palette.textPrimary },
  benefits: { gap: spacing.sm, marginTop: spacing.xs },
  benefit: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm },
  benefitIcon: { color: palette.primary },
  benefitText: { ...typography.body, color: palette.textPrimary, flex: 1 },
  benefitRequested: { ...typography.bodyStrong },
  consentHint: { ...typography.small, color: palette.danger },

  body: { ...typography.body, color: palette.textSecondary },
  caption: { ...typography.caption, color: palette.textSecondary },
  chevron: { color: palette.textSecondary },
  terms: glassSurface(palette),
  links: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "center" },
  link: { alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: spacing.sm },
  linkText: { ...typography.caption, color: palette.textSecondary, textDecorationLine: "underline" },
  linkSeparator: { ...typography.caption, color: palette.textMuted },
  details: { gap: spacing.lg, padding: spacing.lg, paddingTop: 0 },
  detailRow: { gap: spacing.xs },
  detailLabel: { ...typography.bodyStrong, color: palette.textPrimary },
  checkboxRow: { alignItems: "flex-start", flexDirection: "row", gap: spacing.md, minHeight: 48 },
  checkbox: { alignItems: "center", borderColor: palette.textSecondary, borderRadius: 5, borderWidth: 1, height: 22, justifyContent: "center", width: 22 },
  checkboxChecked: { backgroundColor: palette.primary, borderColor: palette.primary },
  checkboxMissing: { borderColor: palette.danger, borderWidth: 2 },
  checkboxIcon: { color: palette.onPrimary },
  checkboxText: { ...typography.body, color: palette.textSecondary, flex: 1 },
});
