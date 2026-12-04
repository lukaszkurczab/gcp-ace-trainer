import { Component, type ReactNode } from "react";

/** Renders the recovery surface; `reset` renders the original children again. */
export type RenderErrorFallback = (reset: () => void) => ReactNode;

type RenderErrorBoundaryProps = Readonly<{
  children?: ReactNode;
  fallback: RenderErrorFallback;
  /** A changed value (for example freshly read screen data) renders the children again. */
  resetKey?: unknown;
}>;
type RenderErrorBoundaryState = Readonly<{ failed: boolean }>;

/**
 * ERR-01: catches a render exception thrown below it and shows `fallback`
 * instead of closing the application. It keeps no error object, reports
 * nothing and writes nothing; unmounting the failed subtree runs only that
 * subtree's own cleanup, exactly as leaving the screen would.
 */
export class RenderErrorBoundary extends Component<RenderErrorBoundaryProps, RenderErrorBoundaryState> {
  override state: RenderErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): RenderErrorBoundaryState {
    return { failed: true };
  }

  override componentDidUpdate(previous: RenderErrorBoundaryProps): void {
    if (this.state.failed && !Object.is(previous.resetKey, this.props.resetKey)) this.setState({ failed: false });
  }

  private readonly reset = (): void => {
    this.setState({ failed: false });
  };

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback(this.reset) : this.props.children;
  }
}
