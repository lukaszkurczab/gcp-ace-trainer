// Hermes ships no Intl.PluralRules, so i18next gives every number except 1 the "other" form ("10 pytania").
// shortcut: cardinal rules of the app's seven languages for everyday counts, only what i18next reads;
// use @formatjs/intl-pluralrules if a language or a full Intl.PluralRules is needed.
type Category = "one" | "few" | "many" | "other";

function category(language: string, count: number): Category {
  if (language === "fr") return count >= 0 && count < 2 ? "one" : "other";
  if (count === 1) return "one";
  if (language !== "pl" || !Number.isInteger(count)) return "other";
  const last = Math.abs(count) % 10;
  const lastTwo = Math.abs(count) % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "few" : "many";
}

class FallbackPluralRules {
  private readonly language: string;
  constructor(locale = "en") { this.language = locale.split(/[-_]/u)[0]!; }
  select(count: number): Category { return category(this.language, count); }
  resolvedOptions(): { pluralCategories: Category[] } {
    return { pluralCategories: this.language === "pl" ? ["one", "few", "many", "other"] : ["one", "other"] };
  }
}

/** Installed only where the engine has no `Intl.PluralRules`; a real implementation always wins. */
export function installPluralRulesFallback(intl: object = Intl): void {
  const target = intl as { PluralRules?: unknown };
  target.PluralRules ??= FallbackPluralRules;
}
