import { useTranslation } from "react-i18next";

import { LoadingState } from "../../components/LoadingState";

// The logo belongs to application start only; the profile transition after sign-in has none (owner decision O7, 10.12.2026).
export function AccountProfileTransitionLoadingState({ showLogo = false }: Readonly<{ showLogo?: boolean }> = {}) {
  const { t } = useTranslation("common");
  return <LoadingState showLogo={showLogo} testID="account-profile-transition-loading" title={t("Preparing Patternly")} />;
}
