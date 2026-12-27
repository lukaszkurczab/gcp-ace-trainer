import { HeaderShownContext } from "@react-navigation/elements";
import { isValidElement, useCallback, useContext, useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from "react";
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle, useWindowDimensions } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { spacing } from "../theme";
import { useThemedStyles } from "../preferences/appPreferencesContext";
import type { AppColors } from "../theme";
import { AmbientBackdrop } from "./AmbientBackdrop";
import { AppShellHeader } from "./AppShellHeader";
import { BackLink, type BackLinkProps } from "./BackLink";
import { GlassLight } from "./GlassLight";
import { SCREEN_NAVIGATION_PADDING_BOTTOM, SCREEN_UNDER_HEADER_PADDING_TOP } from "./stackHeaderSpacing";


type ScreenProps = {
  automaticallyAdjustKeyboardInsets?: boolean;
  backgroundColor?: string;
  backAction?: BackLinkProps;
  children: ReactNode;
  compact?: boolean;
  ambient?: boolean;
  ambientVariant?: "default" | "activity" | "goal" | "auth";
  edges?: Edge[];
  footer?: ReactNode;
  footerVariant?: "default" | "review" | "session" | "simulation" | "sticky";
  /** Soft light behind translucent cards; pair it with `glassSurface` from the theme. */
  glass?: boolean;
  header?: ReactNode;
  /** Compact actions at the right of the back row (UI-16/UI-18: "Edit" and the "⋯" menu). Needs `backAction`. */
  headerAccessory?: ReactNode;
  scroll?: boolean;
  scrollFocus?: Readonly<{ key: string; target: RefObject<View | null> }>;
  style?: StyleProp<ViewStyle>;
};

/**
 * Primary action placement rule (UI-30, D10). Enforced by `theme/primaryActionPlacement.architecture.test.ts`.
 * - One main action (confirm/send/start) and short content: put the button in `footer` with `footerVariant="sticky"`.
 * - Several equal actions, or a long scrolling list: keep the actions in the content.
 * - Only one filled `primary` button per screen; any other action is `secondary`/`ghost`.
 * - Do not repeat the screen title in an InfoBlock under ScreenHeader.
 */
export function Screen({ automaticallyAdjustKeyboardInsets = false, ambient = true, ambientVariant = "default", backgroundColor, backAction, children, compact = false, edges = ["bottom"], footer, footerVariant = "default", glass = false, header, headerAccessory, scroll = true, scrollFocus, style }: ScreenProps) {
  const styles = useThemedStyles(createStyles);
  const { fontScale } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const focusedKey = useRef<string | null>(null);
  const focusContent = useCallback(() => {
    if (!scroll || !scrollFocus || focusedKey.current === scrollFocus.key) return;
    const contentNode = contentRef.current;
    if (!contentNode || !scrollFocus.target.current || !scrollRef.current) return;
    scrollFocus.target.current.measureLayout(contentNode, (_x, y) => {
      if (focusedKey.current === scrollFocus.key) return;
      scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: false });
      focusedKey.current = scrollFocus.key;
    });
  }, [scroll, scrollFocus]);
  useEffect(() => {
    const frame = requestAnimationFrame(focusContent);
    return () => cancelAnimationFrame(frame);
  }, [focusContent]);
  const navigatorHeaderShown = useContext(HeaderShownContext);
  const isStackAppShellHeader = isValidElement(header) && header.type === AppShellHeader && (header as ReactElement<{ placement?: string }>).props.placement === "stack";
  // UI-14: any stack-style header (back row, navigator header, stack AppShellHeader) sits 12-16 pt above the content.
  const underStackHeader = Boolean(backAction) || navigatorHeaderShown || isStackAppShellHeader;
  const contentStyle = [styles.content, underStackHeader ? styles.contentUnderHeader : null, compact ? styles.contentCompact : null, footer ? styles.contentWithFooter : null, style];
  const content = <View ref={contentRef} collapsable={scrollFocus ? false : undefined} style={contentStyle}>{children}</View>;

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, Platform.OS === "android" && edges.includes("top") ? styles.androidTopSpacing : null, backgroundColor ? { backgroundColor } : null, ambient ? styles.ambientSafeArea : null]}>
      {ambient ? <AmbientBackdrop variant={ambientVariant} /> : null}
      {glass ? <GlassLight /> : null}
      {backAction ? (
        <View key={`navigation:${fontScale}`} style={[styles.navigation, glass ? styles.navigationOverGlass : null, headerAccessory ? styles.navigationWithAccessory : null]}>
          {headerAccessory ? <View style={styles.navigationBack}><BackLink {...backAction} /></View> : <BackLink {...backAction} />}
          {headerAccessory ? <View style={styles.navigationAccessory}>{headerAccessory}</View> : null}
        </View>
      ) : null}
      {header}
      {scroll ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets={automaticallyAdjustKeyboardInsets}
          ref={scrollRef}
          onContentSizeChange={scrollFocus ? focusContent : undefined}
          contentContainerStyle={[styles.scrollContent, compact ? styles.scrollContentCompact : null]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          style={styles.scroll}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
      {footer ? <View style={[styles.footer, compact ? styles.footerCompact : null, footerVariant === "review" ? styles.footerReview : null, footerVariant === "session" ? styles.footerSession : null, footerVariant === "simulation" ? styles.footerSimulation : null, footerVariant === "sticky" ? styles.footerSticky : null]}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const createStyles = (palette: AppColors) => StyleSheet.create({
  safeArea: {
    backgroundColor: palette.background,
    flex: 1
  },
  ambientSafeArea: {
    backgroundColor: "transparent",
  },
  androidTopSpacing: {
    paddingTop: spacing.sm,
  },
  navigation: {
    backgroundColor: palette.background,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: SCREEN_NAVIGATION_PADDING_BOTTOM,
  },
  navigationOverGlass: { backgroundColor: "transparent" },
  navigationWithAccessory: { alignItems: "center", flexDirection: "row", gap: spacing.md, justifyContent: "space-between" },
  navigationBack: { flexShrink: 1 },
  navigationAccessory: { alignItems: "center", flexDirection: "row", gap: spacing.xs, marginLeft: "auto" },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.lg
  },
  scroll: {
    flex: 1,
  },
  scrollContentCompact: {
    paddingBottom: spacing.md
  },
  content: {
    flex: 1,
    gap: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl
  },
  contentUnderHeader: { paddingTop: SCREEN_UNDER_HEADER_PADDING_TOP },
  contentCompact: {
    gap: spacing.md,
    padding: spacing.md
  },
  contentWithFooter: {
    paddingBottom: spacing.md
  },
  footer: {
    backgroundColor: palette.background,
    borderColor: palette.border,
    borderTopWidth: 1,
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg
  },
  footerCompact: {
    padding: spacing.md
  },
  footerReview: {
    borderColor: palette.effects.divider,
    gap: 0,
    paddingBottom: spacing.xxxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  footerSession: {
    justifyContent: "flex-end",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  footerSimulation: {
    justifyContent: "flex-end",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  footerSticky: {
    borderColor: palette.effects.subtleBorder,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
});
