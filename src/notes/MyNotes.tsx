import { Anchor, Modal, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { NoteList } from './NoteList.tsx';
import { sortNotes, useNotes, type Note } from './store.ts';
import { UndoDelete } from './UndoDelete.tsx';

const focusClose = () => document.querySelector<HTMLElement>('.mantine-Modal-close')?.focus();

/** All notes by place, also of places that are no longer in the data. */
export function MyNotes() {
  const { t } = useTranslation();
  const model = useModel();
  const opened = useStore((s) => s.dialog === 'notes');
  // When a card opens from here, the card takes the focus.
  const returnFocus = useStore((s) => !s.placeId && !s.blockId);
  const close = useStore((s) => s.close);
  const openPlace = useStore((s) => s.openPlace);
  const setBorough = useStore((s) => s.setBorough);
  const notes = useNotes((s) => s.notes);
  const groups = new Map<string, Note[]>();
  for (const n of sortNotes(notes)) groups.set(n.placeId, [...(groups.get(n.placeId) ?? []), n]);

  return (
    <Modal
      opened={opened}
      onClose={close}
      returnFocus={returnFocus}
      title={t('notes.mine')}
      closeButtonProps={{ 'aria-label': t('common.close') }}
    >
      <Stack>
        <UndoDelete onDone={focusClose} />
        {groups.size === 0 && <Text>{t('notes.emptyAll')}</Text>}
        {[...groups].map(([id, list]) => {
          const place = model.placeById.get(id);
          const borough = list[0]!.borough ?? 'manhattan';
          return (
            <section key={id} aria-label={place?.name ?? list[0]!.placeName}>
              {place ? (
                <Anchor
                  component="button"
                  type="button"
                  fw={600}
                  ta="left"
                  onClick={() => openPlace(id)}
                >
                  {place.name}
                  {place.address && `, ${place.address}`}
                </Anchor>
              ) : borough !== model.borough ? (
                <Anchor
                  component="button"
                  type="button"
                  fw={600}
                  ta="left"
                  onClick={() => {
                    setBorough(borough);
                    openPlace(id);
                  }}
                >
                  {list[0]!.placeName}, {t(`borough.${borough}`)}
                </Anchor>
              ) : (
                <>
                  <Text fw={600}>{list[0]!.placeName}</Text>
                  <Text size="sm">{t('notes.gone')}</Text>
                </>
              )}
              <NoteList notes={list} onEmpty={focusClose} />
            </section>
          );
        })}
        <Text size="xs" c="var(--muted)">
          {t('notes.local')}
        </Text>
      </Stack>
    </Modal>
  );
}
