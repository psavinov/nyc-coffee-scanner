import { Group, Paper, Stack, Text, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RANGES } from '../logic/blocks.ts';
import { useStore } from '../state/store.ts';
import { useTheme } from '../ui/Providers.tsx';
import { iconUrl, starSvg } from './icons.ts';
import { BASE, OVERLAY } from './palette.ts';

export function Legend({ isPhone }: { isPhone: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const types = useStore((s) => s.filters.types);
  const [open, setOpen] = useState(!isPhone);
  const { colors, opacity } = OVERLAY[theme];

  const label = (i: number) => {
    const min = RANGES[i]!;
    const next = RANGES[i + 1];
    if (min === 0) return t('legend.none');
    if (next === undefined) return t('legend.more', { min });
    return t('legend.range', { min, max: next - 1 });
  };

  return (
    <Paper className="legend" shadow="md" radius="md" withBorder>
      <UnstyledButton className="legend-title" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Text size="sm" fw={600} span>
          {t('legend.title')}
        </Text>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </UnstyledButton>
      {open && (
        <Stack gap={4} px="sm" pb="xs">
          {types.length > 0 && (
            <Text size="xs" maw={190}>
              {t('legend.only', { types: types.map((x) => t(`types.${x}`)).join(', ') })}
            </Text>
          )}
          <ul className="plain-list">
            {colors.map((color, i) => (
              <li key={color}>
                <Group gap="xs">
                  <span className="swatch" style={{ background: BASE[theme] }}>
                    <span style={{ background: color, opacity }} />
                  </span>
                  <Text size="sm">{label(i)}</Text>
                </Group>
              </li>
            ))}
            <li>
              <Group gap="xs" wrap="nowrap">
                <img src={iconUrl(starSvg())} width={22} height={22} alt="" />
                <Text size="sm" maw={170}>
                  {t('legend.star')}
                </Text>
              </Group>
            </li>
          </ul>
        </Stack>
      )}
    </Paper>
  );
}
