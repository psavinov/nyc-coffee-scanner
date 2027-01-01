import { Button, Modal, Stack, Text, UnstyledButton } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { viewBlocks } from '../logic/blocks.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { blockTitle } from './links.ts';

const STEP = 50;

/** The same blocks as on the map, as text: for screen readers, keyboards and browsers without WebGL. */
export function BlockList() {
  const { t } = useTranslation();
  const opened = useStore((s) => s.dialog === 'blocks');
  // When a card opens from here, the card takes the focus.
  const returnFocus = useStore((s) => !s.placeId && !s.blockId);
  const close = useStore((s) => s.close);
  return (
    <Modal
      opened={opened}
      onClose={close}
      returnFocus={returnFocus}
      size="lg"
      title={t('blocks.open')}
      closeButtonProps={{ 'aria-label': t('common.close') }}
    >
      <Rows />
    </Modal>
  );
}

function Rows() {
  const { t } = useTranslation();
  const model = useModel();
  const filters = useStore((s) => s.filters);
  const language = useStore((s) => s.language);
  const openBlock = useStore((s) => s.openBlock);
  const [limit, setLimit] = useState(STEP);
  const views = useMemo(
    () => viewBlocks(model, filters).filter((v) => v.highlighted !== false),
    [model, filters],
  );

  return (
    <Stack gap="xs">
      <Text>{views.length ? t('filters.found', { count: views.length }) : t('filters.none')}</Text>
      <ul className="plain-list">
        {views.slice(0, limit).map((v) => (
          <li key={v.block.id}>
            <UnstyledButton className="row" onClick={() => openBlock(v.block.id)}>
              <span>
                <Text span display="block">
                  {blockTitle(v.block)}
                </Text>
                <Text span size="sm" c="var(--muted)">
                  {model.neighbourhoodById.get(v.block.neighbourhoodId)?.name[language]} ·{' '}
                  {t('block.count', { count: v.count })}
                </Text>
              </span>
            </UnstyledButton>
          </li>
        ))}
      </ul>
      {views.length > limit && (
        <Button variant="light" onClick={() => setLimit(limit + STEP)}>
          {t('blocks.more')}
        </Button>
      )}
    </Stack>
  );
}
