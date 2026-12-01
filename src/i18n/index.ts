import { it, type ChiaveTesto } from './it';

export type { ChiaveTesto };

/** Returns the visible string for `key`, with `{name}` placeholders replaced by `params`. */
export function t(key: ChiaveTesto, params?: Record<string, string | number>): string {
  const text: string = it[key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}
