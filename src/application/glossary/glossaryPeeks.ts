import type { TrainingAttempt } from "../../domain/learning/trainingAttempt";

/**
 * Definitions opened before an answer was submitted (LEARN-GLOSSARY-01 G4), per session occurrence, until
 * the attempt is built from them.
 * shortcut: memory only, so a look-up followed by an app restart before answering is forgotten; persist it
 * with the session draft if that turns out to matter.
 */
const peeks = new Map<string, Set<string>>();
const key = (sessionId: string, occurrenceId: string) => `${sessionId}\0${occurrenceId}`;

export type GlossaryOccurrence = Readonly<{ sessionId: string; occurrenceId: string }>;

export function recordGlossaryPeek(occurrence: GlossaryOccurrence, termId: string): void {
  const id = key(occurrence.sessionId, occurrence.occurrenceId);
  peeks.set(id, (peeks.get(id) ?? new Set()).add(termId));
}

export function readGlossaryAssist(sessionId: string, occurrenceId: string): TrainingAttempt["glossaryAssist"] {
  const termIds = peeks.get(key(sessionId, occurrenceId));
  return termIds ? Object.freeze({ termIds: Object.freeze([...termIds]), openedBeforeAnswer: true }) : undefined;
}
