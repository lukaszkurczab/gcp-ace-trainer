import type { ComponentType } from "react";

import { RenderErrorBoundary } from "../components/RenderErrorBoundary";
import { restartApplication } from "../components/restartApplication";
import { ScreenErrorFallback } from "../components/ScreenErrorFallback";
import { ROUTES } from "../constants/routes";

type HomeReset = Readonly<{ index: 0; routes: [{ name: typeof ROUTES.HOME; params: { initialTab: "home" } }] }>;
type ResettableNavigation = Readonly<{ reset: (state: HomeReset) => void }>;

// One wrapper per screen keeps component identity stable for lazy getComponent.
const wrappedSessionScreens = new WeakMap<object, unknown>();

/**
 * ERR-01: a render exception in a quiz/session screen shows a local crash
 * screen whose only action resets the stack to Today. The boundary writes
 * nothing; the session stays in its journal and Today offers it for resume.
 */
export function withSessionScreenErrorBoundary<P extends object>(SessionScreen: ComponentType<P>): ComponentType<P> {
  const existing = wrappedSessionScreens.get(SessionScreen);
  if (existing) return existing as ComponentType<P>;
  function SessionScreenErrorBoundary(props: P) {
    const navigation = (props as Readonly<{ navigation: ResettableNavigation }>).navigation;
    return (
      <RenderErrorBoundary fallback={() => (
        <ScreenErrorFallback area="session" onAction={() => navigation.reset({ index: 0, routes: [{ name: ROUTES.HOME, params: { initialTab: "home" } }] })} />
      )}>
        <SessionScreen {...props} />
      </RenderErrorBoundary>
    );
  }
  SessionScreenErrorBoundary.displayName = `SessionScreenErrorBoundary(${SessionScreen.displayName ?? SessionScreen.name ?? "Screen"})`;
  wrappedSessionScreens.set(SessionScreen, SessionScreenErrorBoundary);
  return SessionScreenErrorBoundary;
}

/**
 * ERR-01: a render exception in the Home route itself (outside its tab
 * boundaries) shows a full-screen crash surface. Home is the stack root, so
 * besides rendering Home again it offers the same JS restart as the global screen.
 */
export function withHomeScreenErrorBoundary<P extends object>(HomeScreen: ComponentType<P>): ComponentType<P> {
  function HomeScreenErrorBoundary(props: P) {
    return (
      <RenderErrorBoundary fallback={(reset) => <ScreenErrorFallback area="home" framed onAction={reset} onRestart={() => restartApplication(reset)} />}>
        <HomeScreen {...props} />
      </RenderErrorBoundary>
    );
  }
  HomeScreenErrorBoundary.displayName = `HomeScreenErrorBoundary(${HomeScreen.displayName ?? HomeScreen.name ?? "Screen"})`;
  return HomeScreenErrorBoundary;
}
