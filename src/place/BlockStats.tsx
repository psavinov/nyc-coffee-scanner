import { Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { BlockStats as Stats } from '../data/types.ts';
import { formatMoney, formatNumber, formatPercent } from '../i18n/format.ts';
import { STAT_NAMES, STATS, type StatName } from '../logic/stats.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';

const SQ_FT_PER_M2 = 10.7639;

export function BlockStats({ blockId }: { blockId: string }) {
  const { t } = useTranslation();
  const stats = useModel().stats[blockId];
  const language = useStore((s) => s.language);
  if (!stats) return null;

  const money = (x: number) => formatMoney(x, language);
  const number = (x: number) => formatNumber(x, language);
  const texts: Record<StatName, (x: number, all: Stats) => string> = {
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
  const text = (name: StatName) => {
    const value = stats[name];
    const { top } = STATS[name];
    if (value === null) return t('range.unknown');
    if (top && value >= top) return t('range.more', { min: money(top) });
    return texts[name](value, stats);
  };
  return (
    <section>
      <Title order={3} size="h4" mb={8}>
        {t('block.stats')}
      </Title>
      <dl className="facts two-columns">
        {STAT_NAMES.map((name) => (
          <div key={name}>
            <dt>{t(`stat.${name}`)}</dt>
            <dd>{text(name)}</dd>
          </div>
        ))}
        {stats.pedestrians !== null && (
          <div>
            <dt>{t('block.pedestrians')}</dt>
            <dd>{t('value.pedestrians', { value: number(stats.pedestrians) })}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
