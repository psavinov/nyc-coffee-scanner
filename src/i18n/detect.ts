import type { Language } from '../state/store.ts';

/**
 * The first language of the browser that the application has: "es-MX" is "es".
 * English, if there is none or the browser does not tell its languages.
 */
export function detectLanguage(
  supported: readonly Language[],
  wanted: readonly string[] | undefined = globalThis.navigator?.languages,
): Language {
  for (const tag of wanted ?? []) {
    const code = tag.toLowerCase().split(/[-_]/)[0];
    const found = supported.find((l) => l === code);
    if (found) return found;
  }
  return 'en';
}
