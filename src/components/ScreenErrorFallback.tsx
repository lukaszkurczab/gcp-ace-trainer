import { useTranslation } from "react-i18next";

import { ErrorState } from "./ErrorState";
import { Screen } from "./Screen";

/** Where the failed render happened; selects the reassurance and the single recovery action. */
export type ScreenErrorArea = "session" | "home" | "progress";

const COPY = {
  session: { reassurance: "Your saved answers stay on this device. You can resume an unfinished session from Today.", action: "Back to Today" },
  home: { reassurance: "Your saved progress is safe on this device.", action: "Try again" },
  progress: { reassurance: "Your saved progress is safe on this device.", action: "Back to Today" },
} as const satisfies Record<ScreenErrorArea, { reassurance: string; action: string }>;

/**
 * ERR-01 local crash screen inside the providers. It renders copy and one
 * action only; it saves, deletes and reports nothing. A session crash keeps
 * the session's journal untouched, so Today offers it for resume. That is why
 * the reassurance line is true here (UI-35).
 */
export function ScreenErrorFallback({ area, framed = area === "session", onAction, onRestart }: Readonly<{ area: ScreenErrorArea; framed?: boolean; onAction: () => void; onRestart?: () => void }>) {
  const { t } = useTranslation("common");
  const copy = COPY[area];
  const content = (
    <ErrorState
      actionLabel={t(copy.action)}
      actionTestID={`patternly:error:screen:${area}:action`}
      description={t("We couldn’t show this screen.")}
      onActionPress={onAction}
      onSecondaryActionPress={onRestart}
      reassurance={t(copy.reassurance)}
      secondaryActionLabel={onRestart ? t("Restart Patternly") : undefined}
      secondaryActionTestID={`patternly:error:screen:${area}:restart`}
      testID={`patternly:error:screen:${area}`}
      title={t("Something went wrong")}
    />
  );
  // Shell tabs already sit inside the Home screen's Screen; a whole route owns its own.
  return framed ? <Screen edges={["top", "bottom"]}>{content}</Screen> : content;
}
