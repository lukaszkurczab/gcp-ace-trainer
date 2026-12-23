import { resolveQuestionGlossaryTerms } from "../../content/glossary/glossaryRegistry";
import { planGlossarySegments, type GlossarySegment } from "../../content/glossary/glossaryMatch";
import type { GlossaryTerm } from "../../content/glossary/glossaryTypes";
import type { GlossaryOccurrence } from "../../application/glossary/glossaryPeeks";

/**
 * Where the glossary may appear (LEARN-GLOSSARY-01 table). Learning modes and answer reviews: yes, before and
 * after answering. Exam Simulation, the Coding/Design interview simulation and the Diagnostic Baseline: no -
 * there an unknown term is the signal being measured. Screens opt in explicitly; this is the second guard.
 */
const BLOCKED_MODE_PATTERN = /simulation|diagnostic|(?:^|-)exam(?:-|$)|mock/u;

export function isGlossaryAllowedForMode(modeId: string | null | undefined): boolean {
  if (typeof modeId !== "string" || modeId.length === 0) return false;
  return !BLOCKED_MODE_PATTERN.test(modeId);
}

export type PracticeGlossaryInput = Readonly<{
  trackId: string;
  termIds: readonly string[];
  /** The answer this question is waiting for; a definition opened before it counts as help (G4). */
  occurrence?: GlossaryOccurrence;
  /** Set by the practice surface only before the answer: the sheet says so and the look-up is recorded. */
  showReviewNotice?: boolean;
}>;

/** Screen helper: the input for `PracticeQuestionCard`, or undefined when the mode forbids the glossary or the question has no terms. */
export function buildPracticeGlossaryInput(args: Readonly<{ trackId: string; modeId: string | null | undefined; termIds: readonly string[] | undefined; occurrence?: GlossaryOccurrence }>): PracticeGlossaryInput | undefined {
  if (!isGlossaryAllowedForMode(args.modeId) || !args.termIds || args.termIds.length === 0) return undefined;
  return Object.freeze({ trackId: args.trackId, termIds: args.termIds, ...(args.occurrence ? { occurrence: args.occurrence } : {}) });
}

/** Answer review (after a session or a mock exam/interview) is learning after the fact and never affects a result. */
export function buildReviewGlossaryInput(args: Readonly<{ trackId: string; termIds: readonly string[] | undefined }>): PracticeGlossaryInput | undefined {
  return buildPracticeGlossaryInput({ ...args, modeId: "answer-review" });
}

export type GlossaryPresentation = Readonly<{ terms: readonly GlossaryTerm[]; segmentsByText: readonly (readonly GlossarySegment[])[]; underlinedTermIds: readonly string[] }>;

/** Terms of the question and the underline plan for its visible texts (`prompt`, then `constraints`). */
export function buildGlossaryPresentation(input: PracticeGlossaryInput, texts: readonly string[]): GlossaryPresentation | null {
  const terms = resolveQuestionGlossaryTerms(input.trackId, input.termIds);
  if (terms.length === 0) return null;
  const segmentsByText = planGlossarySegments(texts, terms);
  const underlined = new Set(segmentsByText.flatMap((segments) => segments.flatMap((segment) => segment.termId ? [segment.termId] : [])));
  if (underlined.size === 0) return null;
  return Object.freeze({ terms, segmentsByText, underlinedTermIds: Object.freeze(terms.filter((term) => underlined.has(term.termId)).map((term) => term.termId)) });
}
