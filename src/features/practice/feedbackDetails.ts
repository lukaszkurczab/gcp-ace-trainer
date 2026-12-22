import type { JsonValue } from "../../content/canonical";

export type FeedbackImageDetail = Readonly<{ type: "image"; assetId: string; alt: string }>;

// These keys describe the block (its kind, code language, step identifiers), not the lesson.
const DETAIL_METADATA_KEYS: ReadonlySet<string> = new Set(["type", "language", "relation"]);

/** Readable lines and images of structured feedback in authored order; schema metadata is never rendered. */
export function detailItems(value: JsonValue): readonly (string | FeedbackImageDetail)[] {
  if (value === null || typeof value === "number" || typeof value === "boolean") return [String(value)];
  if (typeof value === "string") return value.trim() ? [value] : [];
  if (Array.isArray(value)) return (value as readonly JsonValue[]).flatMap(detailItems);
  const record = value as Readonly<Record<string, JsonValue>>;
  if (record.type === "image") {
    // An image without a description cannot be shown to everyone, so it is treated as missing.
    return typeof record.assetId === "string" && typeof record.alt === "string" && record.alt.trim() ? [{ type: "image", assetId: record.assetId, alt: record.alt }] : [];
  }
  if (typeof record.text === "string" && record.text.trim()) return [record.text];
  return Object.entries(record).flatMap(([key, child]) => DETAIL_METADATA_KEYS.has(key) ? [] : detailItems(child));
}

export function detailLines(value: JsonValue): readonly string[] {
  return detailItems(value).filter((item): item is string => typeof item === "string");
}

/** Q1 uses exact authored Details; old empty lessons keep the pinned method explanation. */
export function approachChallengeDetailLines(feedback: Readonly<{
  reason: string;
  details: JsonValue;
  approachExplanation: Readonly<{ reason: string; options: readonly Readonly<{ text: string; reason: string }>[] }> | null;
}>): readonly string[] {
  if (!feedback.approachExplanation) return detailLines(feedback.details);
  const authored = feedback.details === null ? [] : detailLines(feedback.details);
  if (authored.length) return authored.filter(line => line !== feedback.reason);
  return [feedback.approachExplanation.reason, ...feedback.approachExplanation.options.flatMap((option) => [option.text, option.reason])]
    .filter((line) => line !== feedback.reason);
}

export type FeedbackMessage = Readonly<{ kind: string; targetId: string; text: string }>;

/**
 * Owner decision 04.12.2026 (learning-guidance discovery, opportunity 2): after an incorrect or
 * partial answer the authored choice messages (why the selected option is wrong, why a missed
 * required option matters) are shown at once under Reason; otherwise they stay inside Details.
 * Text, order and identities are the authored ones; nothing is generated.
 */
export function splitFeedbackMessages(result: string, messages: readonly FeedbackMessage[] | undefined): Readonly<{ inline: readonly FeedbackMessage[]; details: readonly FeedbackMessage[] }> {
  const authored = messages ?? [];
  return result === "incorrect" || result === "partial" ? { inline: authored, details: [] } : { inline: [], details: authored };
}
