import assert from "node:assert/strict";
import test from "node:test";

import { ROUTES } from "../../constants/routes";
import { getBackDestinationTranslation } from "../../navigation/backDestination";
import {
  answerReviewOutcomeLabel,
  filterAnswerReviewRows,
  isToRevisitOutcome,
  normalizeAnswerReviewFilter,
  reviewNavigationSequence,
  rowNeedsRevisit,
  type AnswerReviewOutcome,
  type AnswerReviewRow,
} from "./answerReviewModel";

const row = (key: string, ...outcomes: AnswerReviewOutcome[]): AnswerReviewRow => ({
  badges: outcomes.map((outcome, index) => ({ key: `${key}:${index}`, label: outcome, outcome })),
  key,
  number: Number(key),
  onPress: () => undefined,
  title: `Question ${key}`,
});

test("To revisit is incorrect or partial, the same definition as the result's mistake count", () => {
  assert.deepEqual((["correct", "partial", "incorrect", "unanswered"] as const).map(isToRevisitOutcome), [false, true, true, false]);
  assert.equal(isToRevisitOutcome(null), false);
  assert.equal(isToRevisitOutcome(undefined), false);
});

test("the answer list filter keeps every row for All and only rows with a mistake for To revisit", () => {
  const rows = [row("1", "correct"), row("2", "incorrect"), row("3", "partial"), row("4", "unanswered"), row("5", "correct", "partial"), row("6", "correct", "correct")];
  assert.deepEqual(filterAnswerReviewRows(rows, "all").map(({ key }) => key), ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(filterAnswerReviewRows(rows, "toRevisit").map(({ key }) => key), ["2", "3", "5"], "a paired problem is to revisit when any stage is");
  assert.deepEqual(filterAnswerReviewRows([row("1", "correct"), row("2", "unanswered")], "toRevisit"), [], "an all-correct session has an empty To revisit list");
  assert.equal(rowNeedsRevisit(row("7", "unanswered", "unanswered")), false);
});

test("an unknown route filter falls back to every answer", () => {
  assert.equal(normalizeAnswerReviewFilter("toRevisit"), "toRevisit");
  assert.equal(normalizeAnswerReviewFilter("all"), "all");
  assert.equal(normalizeAnswerReviewFilter(undefined), "all");
  assert.equal(normalizeAnswerReviewFilter("mistakes"), "all");
});

test("Previous/Next walk the list the question was opened from", () => {
  const items = [{ id: "a", miss: false }, { id: "b", miss: true }, { id: "c", miss: false }, { id: "d", miss: true }];
  const walk = (filter: "all" | "toRevisit", current: string) => reviewNavigationSequence(items, filter, current, (item) => item.id, (item) => item.miss).map(({ id }) => id);
  assert.deepEqual(walk("all", "b"), ["a", "b", "c", "d"]);
  assert.deepEqual(walk("toRevisit", "b"), ["b", "d"]);
  assert.deepEqual(walk("toRevisit", "c"), ["a", "b", "c", "d"], "a question outside the filter falls back to every question");
});

test("outcome labels are existing locale keys", () => {
  assert.deepEqual((["correct", "partial", "incorrect", "unanswered"] as const).map(answerReviewOutcomeLabel), ["Correct", "Partial", "Incorrect", "Unanswered"]);
});

test("both answer lists return as Answer review in the back link", () => {
  for (const name of [ROUTES.ALGORITHMS_PRACTICE_ANSWER_LIST, ROUTES.APPROACH_CHALLENGE_ANSWER_LIST]) {
    assert.deepEqual(getBackDestinationTranslation({ name, params: { sessionId: "s", filter: "toRevisit" } }), { namespace: "common", key: "Answer review" });
  }
});
