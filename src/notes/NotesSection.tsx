import { Alert, Button, Group, Stack, Text, Textarea, Title } from '@mantine/core';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModel } from '../state/context.ts';
import { useNotice } from '../ui/notice.ts';
import { NoteList } from './NoteList.tsx';
import { MAX_LENGTH, sortNotes, useNotes } from './store.ts';
import { UndoDelete } from './UndoDelete.tsx';

export function NotesSection({ place }: { place: { id: string; name: string } }) {
  const { t } = useTranslation();
  const { borough } = useModel();
  const all = useNotes((s) => s.notes);
  const draft = useNotes((s) => s.drafts[place.id]);
  const { add, setDraft } = useNotes.getState();
  const show = useNotice((s) => s.show);
  const [failed, setFailed] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const notes = sortNotes(all.filter((n) => n.placeId === place.id));
  const writing = draft !== undefined;
  const left = MAX_LENGTH - (draft?.length ?? 0);

  const start = () => {
    setDraft(place.id, '');
    setTimeout(() => field.current?.focus());
  };
  const finish = () => {
    setDraft(place.id, null);
    setFailed(false);
    setTimeout(() => addButton.current?.focus());
  };
  const save = () => {
    if (!draft?.trim()) return;
    if (!add(place, borough, draft)) return setFailed(true);
    show(t('notes.saved'));
    finish();
  };

  return (
    <section className="notes" aria-labelledby="notes-title">
      <Group gap="xs" mb="xs">
        <Title order={3} size="h4" id="notes-title">
          {t('notes.title')}
        </Title>
        {notes.length > 0 && (
          <Text size="sm" c="var(--muted)">
            {t('notes.count', { count: notes.length })}
          </Text>
        )}
      </Group>
      {notes.length > 0 ? (
        <NoteList notes={notes} onEmpty={() => addButton.current?.focus()} />
      ) : (
        !writing && <Text size="sm">{t('notes.empty')}</Text>
      )}
      <UndoDelete placeId={place.id} onDone={() => addButton.current?.focus()} />
      {writing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Stack gap="xs" mt="sm">
            <Textarea
              label={t('notes.field')}
              autosize
              minRows={3}
              maxRows={8}
              maxLength={MAX_LENGTH}
              ref={field}
              value={draft}
              onChange={(e) => setDraft(place.id, e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
              }}
              description={left <= 100 ? t('notes.left', { count: left }) : undefined}
            />
            {failed && (
              <Alert color="red" role="alert">
                {t('notes.failed')}
              </Alert>
            )}
            <Group gap="xs">
              <Button type="submit" disabled={!draft.trim()}>
                {t('notes.save')}
              </Button>
              <Button variant="default" onClick={finish}>
                {t('notes.cancel')}
              </Button>
            </Group>
          </Stack>
        </form>
      ) : (
        <Button mt="sm" variant="light" ref={addButton} onClick={start}>
          {t('notes.add')}
        </Button>
      )}
      <Text size="xs" mt="xs" c="var(--muted)">
        {t('notes.local')}
      </Text>
    </section>
  );
}
