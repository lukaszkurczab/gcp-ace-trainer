import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getAlgorithmsPracticeSummaryProjection, type AlgorithmsSessionResultProjection } from "../../application/coding-interview";
import { describeOperationalFailure } from "../../application/operationalDiagnostics";
import { ROUTES } from "../../constants";
import type { RootStackParamList } from "../../navigation";
import { runtimeSelectors } from "../../testing/runtimeSelectors";
import { getAlgorithmMode } from "../../tracks/coding-interview/domain";
import { AnswerReviewList, type AnswerReviewListState } from "./AnswerReviewList";
import { answerReviewOutcomeLabel, normalizeAnswerReviewFilter, type AnswerReviewRow } from "./answerReviewModel";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.ALGORITHMS_PRACTICE_ANSWER_LIST>;
type ReadState =
  | Readonly<{ kind: "pending"; requestKey: string }>
  | Readonly<{ kind: "ready"; requestKey: string; result: AlgorithmsSessionResultProjection }>
  | Readonly<{ kind: "unavailable"; reason: string; requestKey: string }>;

/** Answer list of one finished Algorithms practice session; each row opens the read-only question review. */
export function AlgorithmsPracticeAnswerListScreen({ navigation, route }: Props) {
  const { t } = useTranslation("common");
  const { sessionId } = route.params;
  const filter = normalizeAnswerReviewFilter(route.params.filter);
  const [readState, setReadState] = useState<ReadState>({ kind: "pending", requestKey: sessionId });

  useEffect(() => {
    let live = true;
    setReadState({ kind: "pending", requestKey: sessionId });
    void getAlgorithmsPracticeSummaryProjection(sessionId)
      .then((result) => { if (live) setReadState({ kind: "ready", requestKey: sessionId, result }); })
      .catch((error) => {
        if (live) setReadState({ kind: "unavailable", requestKey: sessionId, reason: describeOperationalFailure(error, t("We couldn’t load the session result.")) });
      });
    return () => { live = false; };
  }, [sessionId, t]);

  const backToResult = () => navigation.popTo(ROUTES.ALGORITHMS_PRACTICE_SUMMARY, { sessionId });
  const ready = readState.requestKey === sessionId && readState.kind === "ready" ? readState.result : null;
  const state: AnswerReviewListState = readState.requestKey !== sessionId || readState.kind === "pending"
    ? { kind: "pending" }
    : readState.kind === "unavailable"
      ? { kind: "unavailable", description: t(readState.reason) }
      : { kind: "ready", rows: readState.result.feedbackItems.map((item): AnswerReviewRow => ({
        badges: [{ key: item.occurrenceId, label: t(answerReviewOutcomeLabel(item.correctness)), outcome: item.correctness }],
        key: item.occurrenceId,
        number: item.ordinal,
        onPress: () => navigation.navigate(ROUTES.ALGORITHMS_PRACTICE_REVIEW, { sessionId, occurrenceId: item.occurrenceId, filter }),
        testID: runtimeSelectors.answerReview.item(sessionId, item.occurrenceId),
        title: item.prompt,
      })) };

  return (
    <AnswerReviewList
      context={ready ? t(getAlgorithmMode(ready.modeId).title) : t("Coding Interview")}
      filter={filter}
      onBack={backToResult}
      onFilterChange={(next) => navigation.setParams({ filter: next })}
      rootTestID={runtimeSelectors.answerReview.root(sessionId)}
      state={state}
    />
  );
}
