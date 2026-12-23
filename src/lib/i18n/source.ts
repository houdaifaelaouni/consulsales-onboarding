/**
 * Strings for the business dashboard, keyed by their English text: tr("Hello {name}", { name }).
 * To translate, add a dictionary per locale here; anything missing falls back to the English source.
 */
const dictionaries: Record<string, Record<string, string>> = {};

export function tr(source: string, vars?: Record<string, string | number>, locale = "en"): string {
  const raw = dictionaries[locale]?.[source] ?? source;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "")) : raw;
}
