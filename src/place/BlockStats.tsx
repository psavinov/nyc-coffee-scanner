import { Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../i18n/format.ts';
import { STAT_NAMES } from '../logic/stats.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { useStatText } from './useStatText.ts';

export function BlockStats({ blockId }: { blockId: string }) {
  const { t } = useTranslation();
  const stats = useModel().stats[blockId];
  const language = useStore((s) => s.language);
  const text = useStatText();
  if (!stats) return null;
  return (
    <section>
      <Title order={3} size="h4" mb={8}>
        {t('block.stats')}
      </Title>
      <dl className="facts two-columns">
        {STAT_NAMES.map((name) => (
          <div key={name}>
            <dt>{t(`stat.${name}`)}</dt>
            <dd>{text(name, stats)}</dd>
          </div>
        ))}
        {stats.pedestrians !== null && (
          <div>
            <dt>{t('block.pedestrians')}</dt>
            <dd>{t('value.pedestrians', { value: formatNumber(stats.pedestrians, language) })}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
