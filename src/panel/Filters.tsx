import {
  Accordion,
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
import { formatArea, formatNumber, formatStat } from '../i18n/format.ts';
import { viewBlocks } from '../logic/blocks.ts';
import { rangesOf, STAT_NAMES, STATS, type StatName, type StatRange } from '../logic/stats.ts';
import { normalise } from '../logic/text.ts';
import { PlaceIcon } from '../place/PlaceIcon.tsx';
import { useModel } from '../state/context.ts';
import { countFilters, countStats, HIGHLIGHTS, PLACE_TYPES, useStore } from '../state/store.ts';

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
function StatFilter({ name, label }: { name: StatName; label: (range: StatRange) => string }) {
  const { t } = useTranslation();
  const value = useStore((s) => s.filters.stats[name]);
  const setStat = useStore((s) => s.setStat);
  return (
    <Checkbox.Group
      aria-label={t(`stat.${name}`)}
      description={t(`statHint.${name}`)}
      value={[...(value ?? [])]}
      onChange={(v) => setStat(name, v as StatRange[])}
    >
      <SimpleGrid cols={2} spacing="xs" verticalSpacing="xs" mt={8}>
        {rangesOf(name).map((range) => (
          <Checkbox key={range} value={range} label={label(range)} />
        ))}
      </SimpleGrid>
    </Checkbox.Group>
  );
}

/** One closed group, and in it one closed part for each figure that shows what is chosen. */
export function StatFilters() {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const chosen = useStore((s) => s.filters.stats);
  const count = countStats(chosen);
  const label = (name: StatName, range: StatRange) => {
    if (range === 'unknown') return t('range.unknown');
    const { limits, hasZero } = STATS[name];
    const i = Number(range);
    if (hasZero && !i) return t(`statZero.${name as 'riders' | 'vacancy'}`);
    const [min, max] = [limits[i]!, limits[i + 1]];
    if (!max) return t('range.more', { min: formatStat(name, language, min) });
    return i > (hasZero ? 1 : 0)
      ? formatStat(name, language, min, max)
      : t('range.under', { max: formatStat(name, language, max) });
  };
  return (
    <Accordion
      className="foldable"
      order={3}
      // Closed parts are not built: 47 hidden checkboxes would make the menu slow.
      keepMounted={false}
      // After the menu was closed on a phone, chosen filters are visible again.
      defaultValue={count ? 'stats' : null}
    >
      <Accordion.Item value="stats">
        <Accordion.Control>
          {t('filters.stats')}
          {count > 0 && ` (${count})`}
        </Accordion.Control>
        <Accordion.Panel>
          <Accordion
            className="foldable"
            multiple
            keepMounted={false}
            order={4}
            defaultValue={Object.keys(chosen)}
          >
            {STAT_NAMES.map((name) => (
              <Accordion.Item key={name} value={name}>
                <Accordion.Control>
                  {t(`stat.${name}`)}
                  {chosen[name] && (
                    <Text span display="block" size="xs" c="var(--muted)">
                      {chosen[name].map((range) => label(name, range)).join(', ')}
                    </Text>
                  )}
                </Accordion.Control>
                <Accordion.Panel>
                  <StatFilter name={name} label={(range) => label(name, range)} />
                </Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}

/** How many blocks are left. Announced by screen readers. */
export function FoundBlocks() {
  const { t } = useTranslation();
  const model = useModel();
  const filters = useStore((s) => s.filters);
  const found = useMemo(
    () =>
      filters.highlights.length || countStats(filters.stats)
        ? viewBlocks(model, filters).filter((v) => v.highlighted !== false).length
        : null,
    [model, filters],
  );
  return (
    <Text size="sm" fw={600} role="status">
      {found === null ? '' : found ? t('filters.found', { count: found }) : t('filters.none')}
    </Text>
  );
}

export function HighlightSwitches() {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const highlights = useStore((s) => s.filters.highlights);
  const toggle = useStore((s) => s.toggleHighlight);
  return (
    <Accordion
      className="foldable"
      order={3}
      keepMounted={false}
      // After the menu was closed on a phone, chosen filters are visible again.
      defaultValue={highlights.length ? 'highlights' : null}
    >
      <Accordion.Item value="highlights">
        <Accordion.Control>
          {t('filters.highlight')}
          {highlights.length > 0 && ` (${highlights.length})`}
        </Accordion.Control>
        <Accordion.Panel>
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
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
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
