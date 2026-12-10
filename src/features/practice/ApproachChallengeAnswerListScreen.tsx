import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getApproachChallengeDetailedHistory, type ApproachChallengeDetailedHistory } from "../../application/coding-interview/approachChallengeSessionFacade";
import { captureProfileReadFence } from "../../application/profileReadFence";
import { ROUTES } from "../../constants";
import type { RootStackParamList } from "../../navigation";
import { AnswerReviewList, type AnswerReviewListState } from "./AnswerReviewList";
import { normalizeAnswerReviewFilter, type AnswerReviewRow } from "./answerReviewModel";
import { parseApproachChallengePrompt } from "./approachChallengePrompt";
import { resultTitle } from "./approachChallengePresentation";

type Props = NativeStackScreenProps<RootStackParamList, typeof ROUTES.APPROACH_CHALLENGE_ANSWER_LIST>;
type ReadState =
  | Readonly<{ key: string; kind: "pending" }>
  | Readonly<{ key: string; kind: "unavailable" }>
  | Readonly<{ detail: ApproachChallengeDetailedHistory; key: string; kind: "ready" }>;

/** Exact terminal history only: one row per problem, with its approach and complexity outcomes. */
export function ApproachChallengeAnswerListScreen({ navigation, route }: Props) {
  const { t } = useTranslation("common");
  const { sessionId } = route.params;
  const filter = normalizeAnswerReviewFilter(route.params.filter);
  const [read, setRead] = useState<ReadState>({ key: sessionId, kind: "pending" });

  useEffect(() => {
    let live = true;
    setRead({ key: sessionId, kind: "pending" });
    void (async () => {
      try {
        const assertCurrent = captureProfileReadFence();
        const detail = await getApproachChallengeDetailedHistory(sessionId);
        assertCurrent();
        if (!live) return;
        setRead(detail.kind === "ready" && detail.sessionId === sessionId ? { key: sessionId, kind: "ready", detail } : { key: sessionId, kind: "unavailable" });
      } catch { if (live) setRead({ key: sessionId, kind: "unavailable" }); }
    })();
    return () => { live = false; };
  }, [sessionId]);

  const backToResult = () => navigation.popTo(ROUTES.APPROACH_CHALLENGE, { sessionId });
  const state: AnswerReviewListState = read.key !== sessionId || read.kind === "pending"
    ? { kind: "pending" }
    : read.kind === "unavailable"
      ? { kind: "unavailable", description: t("This session or its saved content is unavailable. Your saved answers have not been changed.") }
      : { kind: "ready", rows: read.detail.problems.map((problem, index): AnswerReviewRow => {
        const approachOccurrenceId = problem.stages[0].occurrenceId;
        return {
          badges: problem.stages.map((stage) => ({
            key: stage.occurrenceId,
            label: `${t(stage.stage === "approach" ? "Approach" : "Complexity")}: ${t(stage.result ? resultTitle(stage.result.kind) : "Unanswered")}`,
            outcome: stage.result?.kind ?? "unanswered",
          })),
          key: approachOccurrenceId,
          number: index + 1,
          onPress: () => navigation.navigate(ROUTES.APPROACH_CHALLENGE_REVIEW, { sessionId, approachOccurrenceId, filter }),
          testID: `acm-answer-list-item-${approachOccurrenceId}`,
          title: parseApproachChallengePrompt(problem.stages[0].prompt).title ?? problem.stages[0].prompt,
        };
      }) };

  return (
    <AnswerReviewList
      context={t("Approach Challenge")}
      filter={filter}
      onBack={backToResult}
      onFilterChange={(next) => navigation.setParams({ filter: next })}
      rootTestID={`acm-answer-list-${sessionId}`}
      state={state}
    />
  );
}
