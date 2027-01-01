import type { Language } from '../state/store.ts';

const LOCALES: Record<Language, string> = { en: 'en-US', ru: 'ru-RU', es: 'es-US' };

/** Date and time in the time zone of the user, or in the given one. */
export function formatDateTime(iso: string, language: Language, timeZone?: string): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}

/** The update time is the same for everybody: New York time. */
export function formatUpdate(iso: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
    timeZoneName: 'short',
  }).format(new Date(iso));
}

export const formatNumber = (value: number, language: Language) =>
  new Intl.NumberFormat(LOCALES[language]).format(value);

/** Square metres, and square feet for English. */
export function formatArea(m2: number, language: Language): string {
  if (language !== 'en') return `${formatNumber(m2, language)} ${language === 'ru' ? 'м²' : 'm²'}`;
  const feet = Math.round((m2 * 10.7639) / 1000) * 1000;
  return `${formatNumber(feet, language)} sq ft`;
}
