import { Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../i18n/format.ts';
import { shopsOf } from '../logic/fit.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';

/** Customers and competitors do not stop at the border of the block. */
export function BlockWalk({ blockId }: { blockId: string }) {
  const { t } = useTranslation();
  const walk = useModel().walks[blockId];
  const language = useStore((s) => s.language);
  if (!walk) return null;
  const number = (x: number) => formatNumber(x, language);
  const facts: [string, string][] = [
    [t('stat.residents'), number(walk.residents)],
    [t('stat.jobs'), number(walk.jobs)],
    [
      t('stat.riders'),
      walk.riders ? t('value.riders', { value: number(walk.riders) }) : t('statZero.riders'),
    ],
    [
      t('walk.shops'),
      t('walk.shopsValue', { all: number(shopsOf(walk)), specialty: number(walk.specialty) }),
    ],
  ];
  return (
    <section>
      <Title order={3} size="h4" mb={8}>
        {t('walk.title')}
      </Title>
      <dl className="facts two-columns">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
