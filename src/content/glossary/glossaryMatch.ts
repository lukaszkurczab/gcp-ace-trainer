import type { GlossaryTerm } from "./glossaryTypes";

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/**
 * Copy of CONTENT `aliasPattern` (scripts/content/glossary-contract.mjs); the APP and CONTENT must agree
 * on every match, so `glossaryMatch.test.ts` replays the same cases. Whole word (no letter or digit directly
 * before or after); an alias with at least two uppercase letters (an acronym) is case-sensitive.
 */
export function aliasPattern(alias: string): RegExp {
  const caseSensitive = (alias.match(/\p{Lu}/gu) ?? []).length >= 2;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(alias)}(?![\\p{L}\\p{N}])`, caseSensitive ? "u" : "iu");
}

export function findAliasOccurrence(text: string, alias: string): Readonly<{ index: number; length: number }> | null {
  const match = aliasPattern(alias).exec(text);
  return match ? { index: match.index, length: match[0].length } : null;
}

/** At most this many underlined terms per question (card risk: too many underlines distract). */
export const MAX_GLOSSARY_HIGHLIGHTS = 3;

export type GlossarySegment = Readonly<{ text: string; termId?: string }>;

type Candidate = Readonly<{ termId: string; textIndex: number; start: number; end: number }>;

/**
 * Plans underlines over the question's `prompt` and `constraints` (in this order, passed as `texts`):
 * only the first occurrence of each term, never in answer options, at most `max` terms for the whole
 * question (earliest first); overlapping matches keep the earlier, then the longer one.
 * Returns one segment list per input text; a segment with `termId` is touchable.
 */
export function planGlossarySegments(texts: readonly string[], terms: readonly GlossaryTerm[], max: number = MAX_GLOSSARY_HIGHLIGHTS): readonly (readonly GlossarySegment[])[] {
  const candidates: Candidate[] = [];
  for (const term of terms) {
    let best: Candidate | null = null;
    for (let textIndex = 0; textIndex < texts.length && best === null; textIndex += 1) {
      for (const alias of term.aliases) {
        const found = findAliasOccurrence(texts[textIndex] ?? "", alias);
        if (!found) continue;
        if (best === null || found.index < best.start || (found.index === best.start && found.index + found.length > best.end)) {
          best = { termId: term.termId, textIndex, start: found.index, end: found.index + found.length };
        }
      }
    }
    if (best) candidates.push(best);
  }
  candidates.sort((a, b) => a.textIndex - b.textIndex || a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const chosen: Candidate[] = [];
  for (const candidate of candidates) {
    if (chosen.length >= max) break;
    const last = chosen[chosen.length - 1];
    if (last && last.textIndex === candidate.textIndex && candidate.start < last.end) continue;
    chosen.push(candidate);
  }
  return texts.map((text, textIndex) => {
    const own = chosen.filter((candidate) => candidate.textIndex === textIndex);
    if (own.length === 0) return Object.freeze([{ text }]);
    const segments: GlossarySegment[] = [];
    let cursor = 0;
    for (const candidate of own) {
      if (candidate.start > cursor) segments.push({ text: text.slice(cursor, candidate.start) });
      segments.push({ text: text.slice(candidate.start, candidate.end), termId: candidate.termId });
      cursor = candidate.end;
    }
    if (cursor < text.length) segments.push({ text: text.slice(cursor) });
    return Object.freeze(segments);
  });
}
