import { Button, Group } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { Block } from '../data/types.ts';
import { MAX_COMPARED, toCompared } from '../logic/compare.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';

/** Opens the comparison. Nothing is shown until a block was added. */
export function OpenCompare({ onMap = false }: { onMap?: boolean }) {
  const { t } = useTranslation();
  const count = useStore((s) => s.compared.length);
  const openDialog = useStore((s) => s.openDialog);
  if (!count) return null;
  return (
    <Button
      size="sm"
      px="xs"
      className={onMap ? 'compare-on-map' : undefined}
      onClick={() => openDialog('compare')}
    >
      {t('compare.open', { number: count })}
    </Button>
  );
}

export function CompareButtons({ block }: { block: Block }) {
  const { t } = useTranslation();
  const model = useModel();
  const compared = useStore((s) => s.compared);
  const toggle = useStore((s) => s.toggleCompared);
  const isAdded = compared.some((c) => c.block.id === block.id);
  const isFull = !isAdded && compared.length >= MAX_COMPARED;
  return (
    <Group grow preventGrowOverflow={false} gap="xs">
      <Button
        variant="default"
        size="sm"
        px="xs"
        disabled={isFull}
        onClick={() => toggle(toCompared(model, block))}
      >
        {isFull
          ? t('compare.full', { max: MAX_COMPARED })
          : t(isAdded ? 'compare.remove' : 'compare.add')}
      </Button>
      <OpenCompare />
    </Group>
  );
}
