import { Button, Group, Paper, Text } from '@mantine/core';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '../i18n/format.ts';
import { useStore } from '../state/store.ts';
import { useNotice } from '../ui/notice.ts';
import { useNotes, type Note } from './store.ts';

/** `onEmpty` receives the focus after the last note is deleted. */
export function NoteList({ notes, onEmpty }: { notes: Note[]; onEmpty: () => void }) {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const show = useNotice((s) => s.show);
  const list = useRef<HTMLUListElement>(null);

  const remove = (note: Note, index: number) => {
    if (!useNotes.getState().remove(note.id)) return show(t('notes.failed'));
    setTimeout(() => {
      const buttons = list.current?.querySelectorAll<HTMLButtonElement>('[data-delete]');
      const next = buttons?.[Math.min(index, buttons.length - 1)];
      if (next) next.focus();
      else onEmpty();
    });
  };

  return (
    <ul className="plain-list" ref={list}>
      {notes.map((note, i) => {
        const date = formatDateTime(note.createdAt, language);
        return (
          <li key={note.id}>
            <Paper withBorder p="xs" radius="md">
              <Text className="note-text">{note.text}</Text>
              <Group justify="space-between" mt={4}>
                <Text size="xs" c="var(--muted)">
                  <time dateTime={note.createdAt}>{t('notes.added', { date })}</time>
                </Text>
                <Button
                  data-delete
                  variant="subtle"
                  color="red"
                  size="compact-sm"
                  className="danger"
                  aria-label={t('notes.deleteOf', { date })}
                  onClick={() => remove(note, i)}
                >
                  {t('notes.delete')}
                </Button>
              </Group>
            </Paper>
          </li>
        );
      })}
    </ul>
  );
}
