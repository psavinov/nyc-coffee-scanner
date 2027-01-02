import { Anchor, Button, Modal, Stack, Table, Text, VisuallyHidden } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../i18n/format.ts';
import { bestOf, MAX_COMPARED, type ComparedBlock } from '../logic/compare.ts';
import { shopsOf } from '../logic/fit.ts';
import type { StatName } from '../logic/stats.ts';
import { blockTitle } from '../place/links.ts';
import { useStatText } from '../place/useStatText.ts';
import { useStore } from '../state/store.ts';

interface Row {
  name: string;
  value: (c: ComparedBlock) => number | null | undefined;
  text?: (c: ComparedBlock, value: number) => string;
  /** Without it no value is better: a low rent is good for guests and a high one for prices. */
  goal?: 'high' | 'low';
}

/** The card with the button that opened the comparison is closed, so the focus would be lost. */
const focusAfterClose = () =>
  // After this render, because the window is still in the page now.
  setTimeout(() => {
    if (!document.activeElement || document.activeElement === document.body)
      (
        document.querySelector<HTMLElement>('.compare-on-map') ??
        document.querySelector<HTMLElement>('[data-menu-button]')
      )?.focus();
  }, 50);

export function Compare({ isPhone }: { isPhone: boolean }) {
  const { t } = useTranslation();
  const opened = useStore((s) => s.dialog === 'compare');
  // When a card opens from here, the card takes the focus.
  const returnFocus = useStore((s) => !s.placeId && !s.blockId);
  const close = useStore((s) => s.close);
  return (
    <Modal
      opened={opened}
      onClose={close}
      returnFocus={returnFocus}
      onExitTransitionEnd={focusAfterClose}
      size="xl"
      title={t('compare.title')}
      closeButtonProps={{ 'aria-label': t('common.close') }}
    >
      <Content isPhone={isPhone} />
    </Modal>
  );
}

function Content({ isPhone }: { isPhone: boolean }) {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const compared = useStore((s) => s.compared);
  const toggle = useStore((s) => s.toggleCompared);
  const setBorough = useStore((s) => s.setBorough);
  const openBlock = useStore((s) => s.openBlock);
  const statText = useStatText();

  const stat = (name: StatName, goal?: Row['goal']): Row => ({
    name: t(`stat.${name}`),
    value: (c) => c.stats?.[name],
    text: (c) => statText(name, c.stats!),
    ...(goal && { goal }),
  });
  const groups: [string, Row[]][] = [
    [
      t('walk.title'),
      [
        { name: t('stat.residents'), value: (c) => c.walk?.residents, goal: 'high' },
        { name: t('stat.jobs'), value: (c) => c.walk?.jobs, goal: 'high' },
        { name: t('stat.riders'), value: (c) => c.walk?.riders, goal: 'high' },
        { name: t('walk.shops'), value: (c) => c.walk && shopsOf(c.walk), goal: 'low' },
        { name: t('types.specialty'), value: (c) => c.walk?.specialty, goal: 'low' },
      ],
    ],
    [
      t('compare.inBlock'),
      [stat('income', 'high'), stat('rent'), stat('condo'), stat('age'), stat('vacancy')],
    ],
  ];

  const open = (c: ComparedBlock) => {
    setBorough(c.borough);
    openBlock(c.block.id);
  };
  const remove = (c: ComparedBlock) => {
    toggle(c);
    // The button is gone, so the focus needs a new place.
    document.querySelector<HTMLElement>('.mantine-Modal-close')?.focus();
  };

  if (!compared.length) return <Text>{t('compare.empty')}</Text>;
  const columns = compared.length + (isPhone ? 0 : 1);
  return (
    <Stack gap="sm">
      <Table className="compare" layout="fixed" horizontalSpacing={isPhone ? 6 : 'sm'}>
        <Table.Thead>
          <Table.Tr className="compare-name">
            {!isPhone && <Table.Td />}
            {compared.map((c) => (
              <Table.Th key={c.block.id} scope="col">
                <Anchor component="button" type="button" ta="left" fw={600} onClick={() => open(c)}>
                  {blockTitle(c.block)}
                </Anchor>
                <Text size="sm" c="var(--muted)">
                  {c.neighbourhood?.[language]}, {t(`borough.${c.borough}`)}
                </Text>
              </Table.Th>
            ))}
          </Table.Tr>
          {/* An own row, so that the buttons are on one level under titles of different length. */}
          <Table.Tr>
            {!isPhone && <Table.Td />}
            {compared.map((c) => (
              <Table.Td key={c.block.id} pt={6}>
                <Button
                  variant="default"
                  size="compact-sm"
                  px={6}
                  aria-label={t('compare.removeOf', { block: blockTitle(c.block) })}
                  onClick={() => remove(c)}
                >
                  {t('compare.removeShort')}
                </Button>
              </Table.Td>
            ))}
          </Table.Tr>
        </Table.Thead>
        {groups.map(([title, rows]) => (
          <Table.Tbody key={title}>
            <Table.Tr>
              <Table.Th colSpan={columns} scope="rowgroup" className="compare-group">
                {title}
              </Table.Th>
            </Table.Tr>
            {rows.map((row) => {
              const values = compared.map((c) => row.value(c) ?? null);
              const best = row.goal ? bestOf(values, row.goal) : [];
              const cells = compared.map((c, i) => {
                const value = values[i]!;
                return (
                  <Table.Td key={c.block.id} className={best[i] ? 'best' : undefined}>
                    {value === null
                      ? t('range.unknown')
                      : (row.text?.(c, value) ?? formatNumber(value, language))}
                    {best[i] && (
                      <>
                        <span aria-hidden="true"> ✓</span>
                        <VisuallyHidden>, {t('compare.best')}</VisuallyHidden>
                      </>
                    )}
                  </Table.Td>
                );
              });
              // Three blocks and the names do not fit side by side on a phone.
              return isPhone ? (
                [
                  <Table.Tr key={row.name} className="compare-name">
                    <Table.Th colSpan={columns} scope="rowgroup">
                      {row.name}
                    </Table.Th>
                  </Table.Tr>,
                  <Table.Tr key={`${row.name} values`}>{cells}</Table.Tr>,
                ]
              ) : (
                <Table.Tr key={row.name}>
                  <Table.Th scope="row">{row.name}</Table.Th>
                  {cells}
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        ))}
      </Table>
      {compared.length < MAX_COMPARED && (
        <Text size="sm">{t('compare.more', { max: MAX_COMPARED })}</Text>
      )}
      <Text size="sm" c="var(--muted)">
        {t('compare.hint')}
      </Text>
    </Stack>
  );
}
