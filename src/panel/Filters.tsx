import {
  Button,
  Checkbox,
  Group,
  MultiSelect,
  SimpleGrid,
  Stack,
  Switch,
  Text,
} from '@mantine/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlaceType } from '../data/types.ts';
import { formatArea, formatMoneyRange, formatMoneyShort, formatNumber } from '../i18n/format.ts';
import { INCOME_LIMITS, INCOME_RANGES, viewBlocks, type IncomeRange } from '../logic/blocks.ts';
import { normalise } from '../logic/text.ts';
import { PlaceIcon } from '../place/PlaceIcon.tsx';
import { useModel } from '../state/context.ts';
import { countFilters, HIGHLIGHTS, PLACE_TYPES, useStore } from '../state/store.ts';

export function TypeFilter() {
  const { t } = useTranslation();
  const { meta } = useModel();
  const language = useStore((s) => s.language);
  const types = useStore((s) => s.filters.types);
  const setTypes = useStore((s) => s.setTypes);
  return (
    <Checkbox.Group
      label={t('filters.type')}
      value={types}
      onChange={(v) => setTypes(v as PlaceType[])}
    >
      <Stack gap="xs" mt={6}>
        {PLACE_TYPES.map((type) => (
          <Checkbox
            key={type}
            value={type}
            description={type === 'other' ? t('types.otherHint') : undefined}
            label={
              <Group gap={6} wrap="nowrap" component="span">
                <PlaceIcon type={type} size={20} />
                <span>
                  {t(`types.${type}`)} ({formatNumber(meta.totals[type], language)})
                </span>
              </Group>
            }
          />
        ))}
      </Stack>
    </Checkbox.Group>
  );
}

export function NeighbourhoodFilter() {
  const { t } = useTranslation();
  const { neighbourhoods } = useModel();
  const language = useStore((s) => s.language);
  const value = useStore((s) => s.filters.neighbourhoods);
  const setNeighbourhoods = useStore((s) => s.setNeighbourhoods);
  const data = useMemo(
    () =>
      neighbourhoods
        .map((n) => ({ value: n.id, label: n.name[language] }))
        .sort((a, b) => a.label.localeCompare(b.label, language)),
    [neighbourhoods, language],
  );
  return (
    <MultiSelect
      label={t('filters.neighborhood')}
      placeholder={value.length ? '' : t('filters.allNeighborhoods')}
      data={data}
      value={value}
      onChange={setNeighbourhoods}
      searchable
      hidePickedOptions
      nothingFoundMessage={t('filters.noNeighborhood')}
      // The English name also works, because street signs and maps use it.
      filter={({ options, search }) => {
        const text = normalise(search);
        return options.filter((o) => {
          if (!('value' in o)) return true;
          const n = neighbourhoods.find((x) => x.id === o.value);
          return [o.label, n?.name.en ?? ''].some((x) => normalise(x).includes(text));
        });
      }}
      comboboxProps={{ shadow: 'md', withinPortal: false }}
    />
  );
}

/** Fixed ranges and not a slider: easy to tap, to use with a keyboard and to combine. */
export function IncomeFilter() {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const value = useStore((s) => s.filters.incomes);
  const setIncomes = useStore((s) => s.setIncomes);
  const label = (range: IncomeRange) => {
    if (range === 'unknown') return t('income.unknown');
    const min = INCOME_LIMITS[Number(range)]!;
    const max = INCOME_LIMITS[Number(range) + 1];
    if (!max) return t('income.more', { min: formatMoneyShort(min, language) });
    return min
      ? formatMoneyRange(min, max, language)
      : t('income.under', { max: formatMoneyShort(max, language) });
  };
  return (
    <Checkbox.Group
      label={t('filters.income')}
      description={t('filters.incomeHint')}
      value={value}
      onChange={(v) => setIncomes(v as IncomeRange[])}
    >
      <SimpleGrid cols={2} spacing="xs" verticalSpacing="xs" mt={8}>
        {INCOME_RANGES.map((range) => (
          <Checkbox key={range} value={range} label={label(range)} />
        ))}
      </SimpleGrid>
    </Checkbox.Group>
  );
}

export function HighlightSwitches() {
  const { t } = useTranslation();
  const model = useModel();
  const language = useStore((s) => s.language);
  const filters = useStore((s) => s.filters);
  const toggle = useStore((s) => s.toggleHighlight);
  const { highlights, incomes } = filters;
  const found = useMemo(
    () =>
      highlights.length || incomes.length
        ? viewBlocks(model, filters).filter((v) => v.highlighted !== false).length
        : null,
    [model, filters, highlights, incomes],
  );
  return (
    <fieldset className="group">
      <legend>{t('filters.highlight')}</legend>
      <Stack gap="xs">
        {HIGHLIGHTS.map((h) => (
          <Switch
            key={h}
            checked={highlights.includes(h)}
            onChange={() => toggle(h)}
            label={t(`highlight.${h}`)}
            description={
              h === 'offices'
                ? t('highlight.officesHint', { area: formatArea(9300, language) })
                : undefined
            }
          />
        ))}
      </Stack>
      <Text size="sm" fw={600} mt="xs" role="status" mih={22}>
        {found === null ? '' : found ? t('filters.found', { count: found }) : t('filters.none')}
      </Text>
    </fieldset>
  );
}

export function ClearFilters() {
  const { t } = useTranslation();
  const count = useStore((s) => countFilters(s.filters));
  const clear = useStore((s) => s.clearFilters);
  return (
    <Button fullWidth variant="light" disabled={!count} onClick={clear}>
      {t('filters.clear')}
      {count > 0 && ` (${count})`}
    </Button>
  );
}
