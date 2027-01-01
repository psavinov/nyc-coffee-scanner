import type { StatName } from '../logic/stats.ts';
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

const MONEY: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
};
export const formatMoney = (value: number, language: Language) =>
  new Intl.NumberFormat(LOCALES[language], MONEY).format(value);
export const formatPercent = (value: number, language: Language) =>
  new Intl.NumberFormat(LOCALES[language], { style: 'percent' }).format(value / 100);

/** One limit or a range of a social or economic figure, as short as possible: $50–100K. */
export function formatStat(name: StatName, language: Language, min: number, max = min): string {
  const isPercent = name === 'vacancy';
  const format = new Intl.NumberFormat(
    LOCALES[language],
    isPercent
      ? { style: 'percent' }
      : name === 'income' || name === 'condo'
        ? { ...MONEY, notation: 'compact' }
        : name === 'rent'
          ? MONEY
          : {},
  );
  const [from, to] = isPercent ? [min / 100, max / 100] : [min, max];
  return min === max ? format.format(from) : format.formatRange(from, to);
}

/** Square metres, and square feet for English. */
export function formatArea(m2: number, language: Language): string {
  if (language !== 'en') return `${formatNumber(m2, language)} ${language === 'ru' ? 'м²' : 'm²'}`;
  const feet = Math.round((m2 * 10.7639) / 1000) * 1000;
  return `${formatNumber(feet, language)} sq ft`;
}
