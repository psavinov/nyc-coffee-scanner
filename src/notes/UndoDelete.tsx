import { Button, Group, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotes } from './store.ts';

const SECONDS = 8;

/** Inside the window with the notes, so that it can be reached with the keyboard there. */
export function UndoDelete({ placeId, onDone }: { placeId?: string; onDone: () => void }) {
  const { t } = useTranslation();
  const deleted = useNotes((s) => s.deleted);
  const { undo, forgetDeleted } = useNotes.getState();
  const [paused, setPaused] = useState(false);
  const shown = deleted !== null && (placeId === undefined || placeId === deleted.placeId);

  useEffect(() => {
    if (!deleted || paused) return;
    const timer = setTimeout(forgetDeleted, SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [deleted, paused, forgetDeleted]);

  return (
    <div role="status">
      {shown && (
        <Group
          gap="xs"
          my="xs"
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <Text size="sm">{t('notes.deleted')}</Text>
          <Button
            size="compact-sm"
            variant="light"
            onClick={() => {
              setPaused(false);
              if (undo()) onDone();
            }}
          >
            {t('notes.undo')}
          </Button>
        </Group>
      )}
    </div>
  );
}
