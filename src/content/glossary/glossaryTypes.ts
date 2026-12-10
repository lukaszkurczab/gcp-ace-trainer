/** One authored glossary term (CONTENT `patternly-glossary-v1`). Definitions are English, like the question banks. */
export type GlossaryTerm = Readonly<{
  termId: string;
  term: string;
  aliases: readonly string[];
  definition: string;
  example?: string;
  sourceRef: string;
  relatedTermIds?: readonly string[];
}>;

export type TrackGlossary = Readonly<{
  schemaVersion: "patternly-glossary-v1";
  trackId: string;
  terms: readonly GlossaryTerm[];
}>;

export const GLOSSARY_SCHEMA_VERSION = "patternly-glossary-v1";
