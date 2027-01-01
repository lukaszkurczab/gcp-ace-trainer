import type { ReactNode } from "react";
import { Platform, Text } from "react-native";

export const INLINE_CODE_STYLE = { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" } as const;

/**
 * Question content marks code with single backticks. A span that holds a JavaScript template literal
 * (`${…}`) is left as written, because there the backticks are part of the code.
 */
export function splitInlineCode(text: string): readonly Readonly<{ code: boolean; text: string }>[] {
  return text.split(/(`[^`\n]+`)/u).flatMap((part, index) => {
    const code = index % 2 === 1 && !part.startsWith("`${");
    return part ? [{ code, text: code ? part.slice(1, -1) : part }] : [];
  });
}

/** Plain text for a screen-reader label: the same spans lose their backticks. */
export function inlineCodeLabel(text: string): string {
  return splitInlineCode(text).map((part) => part.text).join("");
}

/** Children for an existing `<Text>`: code spans lose their backticks and get a monospace font. */
export function withInlineCode(text: string): ReactNode {
  const parts = splitInlineCode(text);
  if (!parts.some((part) => part.code)) return text;
  return parts.map((part, index) => part.code ? <Text key={index} style={INLINE_CODE_STYLE}>{part.text}</Text> : part.text);
}
