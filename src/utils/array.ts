export function shuffleArray<T>(items: readonly T[]): T[] {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = shuffled[index];
    const replacement = shuffled[swapIndex];

    if (current !== undefined && replacement !== undefined) {
      shuffled[index] = replacement;
      shuffled[swapIndex] = current;
    }
  }

  return shuffled;
}

export function areOptionSetsEqual(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }

  const counts = new Map<string, number>();
  for (const optionId of left) {
    counts.set(optionId, (counts.get(optionId) ?? 0) + 1);
  }

  for (const optionId of right) {
    const remaining = counts.get(optionId);
    if (!remaining) {
      return false;
    }
    counts.set(optionId, remaining - 1);
  }

  return true;
}
