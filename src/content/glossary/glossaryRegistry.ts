import codingInterviewDsa from "../../glossaries/coding-interview-dsa-problem-solving.json";
import frontendSystemDesign from "../../glossaries/frontend-system-design-interview.json";
import googleCloudAce from "../../glossaries/google-cloud-associate-cloud-engineer.json";
import azureAi901 from "../../glossaries/microsoft-azure-ai-fundamentals-ai-901.json";
import { assertTrackGlossary } from "./glossaryValidation";
import type { GlossaryTerm, TrackGlossary } from "./glossaryTypes";

/**
 * Bundled bank glossaries, synced from CONTENT `content/glossaries/<trackId>.json` by
 * `scripts/syncGlossaries.mjs`. A bank without a file simply has no glossary (nothing is underlined).
 * Add a bank by syncing its file and listing it here (Metro needs static imports).
 */
const BUNDLED: Readonly<Record<string, unknown>> = Object.freeze({
  "coding-interview-dsa-problem-solving": codingInterviewDsa,
  "frontend-system-design-interview": frontendSystemDesign,
  "google-cloud-associate-cloud-engineer": googleCloudAce,
  "microsoft-azure-ai-fundamentals-ai-901": azureAi901,
});

const cache = new Map<string, TrackGlossary | null>();

export function getTrackGlossary(trackId: string, source: Readonly<Record<string, unknown>> = BUNDLED): TrackGlossary | null {
  if (source === BUNDLED && cache.has(trackId)) return cache.get(trackId) ?? null;
  const raw = Object.hasOwn(source, trackId) ? source[trackId] : undefined;
  const glossary = raw === undefined ? null : assertTrackGlossary(raw, trackId);
  if (source === BUNDLED) cache.set(trackId, glossary);
  return glossary;
}

export function listBundledGlossaryTrackIds(): readonly string[] { return Object.keys(BUNDLED); }

/** Terms a question marks via `glossaryTermIds`; unknown ids are ignored (CONTENT checks guarantee they exist). */
export function resolveQuestionGlossaryTerms(trackId: string, termIds: readonly string[] | undefined, source?: Readonly<Record<string, unknown>>): readonly GlossaryTerm[] {
  if (!termIds || termIds.length === 0) return [];
  const glossary = getTrackGlossary(trackId, source);
  if (!glossary) return [];
  const byId = new Map(glossary.terms.map((term) => [term.termId, term]));
  return termIds.flatMap((id) => { const term = byId.get(id); return term ? [term] : []; });
}

/** Terms referenced from an open definition (`relatedTermIds`) resolve against the whole bank glossary. */
export function resolveGlossaryTerm(trackId: string, termId: string, source?: Readonly<Record<string, unknown>>): GlossaryTerm | null {
  return getTrackGlossary(trackId, source)?.terms.find((term) => term.termId === termId) ?? null;
}
