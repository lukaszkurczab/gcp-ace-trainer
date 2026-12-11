/** Bank labels that repeat the dimension identifier (UI-17) are shown humanized until the bank names them. */
export function dimensionTitle(dimension: Readonly<{ id: string; label?: string }>): string {
  const label = dimension.label?.trim();
  return label && label !== dimension.id && !/[a-z0-9]_[a-z0-9]/u.test(label) ? label : humanizeDimension(dimension.id);
}

export function humanizeDimension(value: string): string {
  return value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}
