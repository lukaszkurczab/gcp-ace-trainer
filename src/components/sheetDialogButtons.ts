/** Same shape as a React Native alert button, so call sites keep their buttons unchanged. */
export type SheetDialogButton = Readonly<{ text: string; style?: "default" | "cancel" | "destructive"; isPreferred?: boolean; onPress?: () => void }>;

export type SheetDialogAction = Readonly<{ button: SheetDialogButton; danger: boolean; variant: "primary" | "secondary" | "ghost" }>;

/**
 * UI-55: our bottom sheet instead of the native alert. Order and weight follow "Delete this goal?" (W13):
 * the main action is the preferred button, or "keep/cancel" when something destructive is offered, or the
 * first ordinary action; other ordinary actions are secondary; the destructive action is secondary with red
 * text (no red fill); a cancel that is not the main action is the quiet last button.
 */
export function arrangeSheetDialogButtons(buttons: readonly SheetDialogButton[]): readonly SheetDialogAction[] {
  const cancel = buttons.find((button) => button.style === "cancel");
  const destructive = buttons.filter((button) => button.style === "destructive");
  const ordinary = buttons.filter((button) => button.style !== "cancel" && button.style !== "destructive");
  const main = buttons.find((button) => button.isPreferred) ?? (destructive.length > 0 ? cancel : undefined) ?? ordinary[0] ?? cancel ?? destructive[0];
  const rest = (list: readonly SheetDialogButton[]) => list.filter((button) => button !== main);
  return [
    ...(main ? [{ button: main, danger: main.style === "destructive", variant: "primary" as const }] : []),
    ...rest(ordinary).map((button) => ({ button, danger: false, variant: "secondary" as const })),
    ...rest(destructive).map((button) => ({ button, danger: true, variant: "secondary" as const })),
    ...(cancel && cancel !== main ? [{ button: cancel, danger: false, variant: "ghost" as const }] : []),
  ];
}
