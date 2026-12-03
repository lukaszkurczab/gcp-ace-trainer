import type { ReactNode } from "react";

import { RenderErrorBoundary } from "../../components/RenderErrorBoundary";
import { ScreenErrorFallback } from "../../components/ScreenErrorFallback";

type ShellTabErrorBoundaryProps = Readonly<{ children?: ReactNode; resetKey?: unknown }> & (
  | Readonly<{ tab: "home"; onRetry: () => void }>
  | Readonly<{ tab: "progress"; onBackToHome: () => void }>
);

/**
 * ERR-01: keeps the Home shell and its bottom navigation alive when the Today
 * or Progress tab fails to render. Today asks the shell to read again and
 * renders again (also when `resetKey` changes); Progress returns to Today.
 * Neither path writes or deletes anything itself.
 */
export function ShellTabErrorBoundary(props: ShellTabErrorBoundaryProps) {
  return (
    <RenderErrorBoundary
      fallback={(reset) => (
        <ScreenErrorFallback
          area={props.tab}
          onAction={props.tab === "home" ? () => { props.onRetry(); reset(); } : props.onBackToHome}
        />
      )}
      resetKey={props.resetKey}
    >
      {props.children}
    </RenderErrorBoundary>
  );
}
