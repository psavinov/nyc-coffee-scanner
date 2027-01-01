import { Stack, Text, Title, UnstyledButton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { Block } from '../data/types.ts';
import { formatArea, formatMoney } from '../i18n/format.ts';
import { INCOME_TOP, placesOf } from '../logic/blocks.ts';
import { useModel } from '../state/context.ts';
import { PLACE_TYPES, useStore } from '../state/store.ts';
import { blockTitle } from './links.ts';
import { PlaceIcon } from './PlaceIcon.tsx';
import { SidePanel } from './SidePanel.tsx';

export function BlockSummary({ block, isPhone }: { block: Block; isPhone: boolean }) {
  const { t } = useTranslation();
  const model = useModel();
  const language = useStore((s) => s.language);
  const types = useStore((s) => s.filters.types);
  const close = useStore((s) => s.close);
  const openPlace = useStore((s) => s.openPlace);
  const places = placesOf(model, block.id, types).sort(
    (a, b) =>
      PLACE_TYPES.indexOf(a.type) - PLACE_TYPES.indexOf(b.type) || a.name.localeCompare(b.name),
  );

  const buildings = (items: Block['offices']) =>
    items.map((b) =>
      [b.name, b.address, b.areaM2 && formatArea(b.areaM2, language)].filter(Boolean).join(', '),
    );
  const income = block.medianIncome;
  const money = income && formatMoney(income, language);
  const facts: [string, string[]][] = [
    [
      t('block.income'),
      [
        !money
          ? t('income.unknown')
          : income >= INCOME_TOP
            ? t('income.more', { min: money })
            : t('income.about', { value: money }),
      ],
    ],
    [
      t('block.subway'),
      [
        ...block.subway.stations.map(
          (s) => `${s.name} (${s.lines.join(' ')}): ${t('block.exits', { count: s.exits })}`,
        ),
        ...(block.subway.path ? [t('block.pathOnly', { station: block.subway.path })] : []),
      ],
    ],
    [
      t('block.bus'),
      block.bus.items.map(
        (s) =>
          `${s.name}${s.count > 1 ? ` ×${s.count}` : ''}: ${[...s.routes, ...s.expressRoutes].join(', ')}`,
      ),
    ],
    [t('block.offices'), buildings(block.offices)],
    [t('block.shopping'), buildings(block.shopping)],
  ];

  return (
    <SidePanel itemKey={block.id} title={blockTitle(block)} isPhone={isPhone} onClose={close}>
      <Stack gap="sm">
        <Text>
          {model.neighbourhoodById.get(block.neighbourhoodId)?.name[language]} ·{' '}
          {t('block.count', { count: places.length })}
        </Text>
        <section>
          <Title order={3} size="h4" mb={4}>
            {t('block.places')}
          </Title>
          {places.length ? (
            <ul className="plain-list">
              {places.map((p) => (
                <li key={p.id}>
                  <UnstyledButton className="row" onClick={() => openPlace(p.id)}>
                    <PlaceIcon type={p.type} />
                    <span>
                      <Text span display="block">
                        {p.name}
                      </Text>
                      <Text span size="sm" c="var(--muted)">
                        {[p.address, t(`type.${p.type}`)].filter(Boolean).join(' · ')}
                      </Text>
                    </span>
                  </UnstyledButton>
                </li>
              ))}
            </ul>
          ) : (
            <Text size="sm">{t('block.noPlaces')}</Text>
          )}
        </section>
        <dl className="facts">
          {facts.map(([name, items]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{items.length ? items.map((x) => <div key={x}>{x}</div>) : t('block.none')}</dd>
            </div>
          ))}
        </dl>
      </Stack>
    </SidePanel>
  );
}
