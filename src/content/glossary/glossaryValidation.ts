import { GLOSSARY_SCHEMA_VERSION, type TrackGlossary } from "./glossaryTypes";

const TERM_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const TERM_KEYS = ["termId", "term", "aliases", "definition", "example", "sourceRef", "relatedTermIds"];
const REQUIRED = ["termId", "term", "aliases", "definition", "sourceRef"];

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const nonBlank = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

/** Runtime shape check of a bundled glossary (content-level checks live in CONTENT `glossary-contract.mjs`). */
export function validateGlossaryShape(value: unknown, trackId: string): readonly string[] {
  const errors: string[] = [];
  if (!isRecord(value)) return ["glossary: must be an object"];
  for (const key of Object.keys(value)) if (!["schemaVersion", "trackId", "terms"].includes(key)) errors.push(`glossary.${key}: is not allowed`);
  if (value.schemaVersion !== GLOSSARY_SCHEMA_VERSION) errors.push(`glossary.schemaVersion: must equal ${GLOSSARY_SCHEMA_VERSION}`);
  if (value.trackId !== trackId) errors.push(`glossary.trackId: must equal ${trackId}`);
  if (!Array.isArray(value.terms) || value.terms.length === 0) return [...errors, "glossary.terms: must be a non-empty array"];
  const ids = new Set<string>();
  const aliasOwners = new Map<string, string>();
  value.terms.forEach((term: unknown, index) => {
    const path = `glossary.terms[${index}]`;
    if (!isRecord(term)) { errors.push(`${path}: must be an object`); return; }
    for (const key of REQUIRED) if (!Object.hasOwn(term, key)) errors.push(`${path}.${key}: is required`);
    for (const key of Object.keys(term)) if (!TERM_KEYS.includes(key)) errors.push(`${path}.${key}: is not allowed`);
    if (typeof term.termId !== "string" || !TERM_ID.test(term.termId)) errors.push(`${path}.termId: must be a kebab-case id`);
    else if (ids.has(term.termId)) errors.push(`${path}.termId: duplicates ${term.termId}`);
    else ids.add(term.termId);
    for (const key of ["term", "definition"]) if (!nonBlank(term[key])) errors.push(`${path}.${key}: must be non-blank text`);
    if (Object.hasOwn(term, "example") && !nonBlank(term.example)) errors.push(`${path}.example: must be non-blank text`);
    if (typeof term.sourceRef !== "string" || !/^https:\/\/\S+$/u.test(term.sourceRef)) errors.push(`${path}.sourceRef: must be an https URL`);
    if (!Array.isArray(term.aliases) || term.aliases.length === 0) errors.push(`${path}.aliases: must be a non-empty array`);
    else term.aliases.forEach((alias: unknown, aliasIndex) => {
      if (!nonBlank(alias) || alias.trim() !== alias) { errors.push(`${path}.aliases[${aliasIndex}]: must be trim-clean text`); return; }
      const key = alias.toLowerCase();
      const owner = aliasOwners.get(key);
      if (owner !== undefined) errors.push(`${path}.aliases[${aliasIndex}]: duplicates an alias of ${owner}`);
      else aliasOwners.set(key, String(term.termId));
    });
    if (Object.hasOwn(term, "relatedTermIds") && (!Array.isArray(term.relatedTermIds) || term.relatedTermIds.length === 0 || term.relatedTermIds.some((id: unknown) => typeof id !== "string" || !TERM_ID.test(id)))) errors.push(`${path}.relatedTermIds: must be a non-empty array of term ids`);
  });
  for (const [index, term] of (value.terms as unknown[]).entries()) {
    if (isRecord(term) && Array.isArray(term.relatedTermIds)) for (const id of term.relatedTermIds) if (typeof id === "string" && !ids.has(id)) errors.push(`glossary.terms[${index}].relatedTermIds: unknown term ${id}`);
  }
  return errors;
}

export function assertTrackGlossary(value: unknown, trackId: string): TrackGlossary {
  const errors = validateGlossaryShape(value, trackId);
  if (errors.length > 0) throw new Error(`Invalid glossary for ${trackId}: ${errors.slice(0, 5).join("; ")}`);
  return value as TrackGlossary;
}
