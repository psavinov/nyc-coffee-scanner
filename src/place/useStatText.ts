import { useTranslation } from 'react-i18next';
import type { BlockStats } from '../data/types.ts';
import { formatMoney, formatNumber, formatPercent } from '../i18n/format.ts';
import { STATS, type StatName } from '../logic/stats.ts';
import { useStore } from '../state/store.ts';

const SQ_FT_PER_M2 = 10.7639;

/** Writes a social or economic figure of a block with its unit. */
export function useStatText() {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const money = (x: number) => formatMoney(x, language);
  const number = (x: number) => formatNumber(x, language);
  const texts: Record<StatName, (x: number, all: BlockStats) => string> = {
    income: (x) => t('value.income', { value: money(x) }),
    rent: (x) => t('value.rent', { value: money(x) }),
    condo: (x) => t('value.condo', { m2: money(x), foot: money(x / SQ_FT_PER_M2) }),
    residents: number,
    age: number,
    jobs: number,
    riders: (x) => (x ? t('value.riders', { value: number(x) }) : t('statZero.riders')),
    vacancy: (x, all) =>
      t('value.vacancy', { value: formatPercent(x, language), all: number(all.storefronts) }),
  };
  return (name: StatName, stats: BlockStats) => {
    const value = stats[name];
    const { top } = STATS[name];
    if (value === null) return t('range.unknown');
    if (top && value >= top) return t('range.more', { min: money(top) });
    return texts[name](value, stats);
  };
}
