import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { features, openApp } from '../../tests/app.tsx';
import { brooklynModel, realModel } from '../../tests/real-data.ts';
import { useStore } from '../state/store.ts';
import { MAX_LENGTH, sortNotes, useNotes, type Note } from './store.ts';

const [place, other] = realModel.places as [
  (typeof realModel.places)[0],
  (typeof realModel.places)[0],
];
const KEY = 'nyc-coffee-scanner.notes';
const saved = (): Note[] => JSON.parse(localStorage.getItem(KEY) ?? '{"value":[]}').value;
const open = (id = place.id) => act(() => useStore.getState().openPlace(id));
const note = (text: string, createdAt = '2026-12-31T10:00:00.000Z', placeId = place.id): Note => ({
  id: `${text}-id`,
  placeId,
  placeName: 'Old name',
  text,
  createdAt,
});
const have = (...notes: Note[]) =>
  act(() => {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, value: notes }));
    useNotes.setState({ notes });
  });

afterEach(() => vi.useRealTimers());

test('a note is added, shown with its date and kept in the browser', async () => {
  const { user } = await openApp();
  open();
  expect(screen.getByText('No notes yet. Add your first one.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Add note' }));
  const field = screen.getByRole('textbox', { name: 'Your note' });
  await waitFor(() => expect(field).toHaveFocus());
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await user.type(field, '  <b>Good</b> flat white  ');
  await user.click(screen.getByRole('button', { name: 'Save' }));
  // Shown as text, never as HTML.
  expect(screen.getByText('<b>Good</b> flat white')).toBeInTheDocument();
  expect(screen.getByText(/^Added .*202\d/)).toBeInTheDocument();
  expect(screen.getByText('1 note')).toBeInTheDocument();
  expect(saved()).toMatchObject([
    {
      placeId: place.id,
      borough: 'manhattan',
      placeName: place.name,
      text: '<b>Good</b> flat white',
    },
  ]);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Add note' })).toHaveFocus());
});

test('a note is saved with Ctrl and Enter, and the limit is shown near the end', async () => {
  const { user } = await openApp();
  open();
  await user.click(screen.getByRole('button', { name: 'Add note' }));
  const field = screen.getByRole('textbox', { name: 'Your note' });
  fireEvent.change(field, { target: { value: 'x'.repeat(MAX_LENGTH - 1) } });
  expect(screen.getByText('1 character left')).toBeInTheDocument();
  fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
  expect(saved()).toHaveLength(1);
});

test('notes are newest first, and only of this place', async () => {
  await openApp();
  have(
    note('old', '2026-01-01T00:00:00.000Z'),
    note('new'),
    note('elsewhere', undefined, other.id),
  );
  open();
  const items = within(screen.getByRole('region', { name: 'Notes' })).getAllByRole('listitem');
  expect(items.map((i) => i.textContent?.slice(0, 3))).toEqual(['new', 'old']);
});

test('a deleted note can be restored for some seconds', async () => {
  const { user } = await openApp();
  have(note('first'), note('second', '2026-01-01T00:00:00.000Z'));
  open();
  await user.click(screen.getAllByRole('button', { name: /^Delete note/ })[0]!);
  expect(saved().map((n) => n.text)).toEqual(['second']);
  await waitFor(() => expect(screen.getByRole('button', { name: /^Delete note/ })).toHaveFocus());
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(sortNotes(saved()).map((n) => n.text)).toEqual(['first', 'second']);
  vi.useFakeTimers();
  fireEvent.click(screen.getAllByRole('button', { name: /^Delete note/ })[0]!);
  const undo = screen.getByRole('button', { name: 'Undo' });
  // Waits while the button has the focus or the mouse.
  fireEvent.focus(undo);
  act(() => vi.advanceTimersByTime(20_000));
  expect(undo).toBeInTheDocument();
  fireEvent.blur(undo);
  fireEvent.mouseEnter(undo.parentElement!);
  fireEvent.mouseLeave(undo.parentElement!);
  act(() => vi.advanceTimersByTime(8_000));
  expect(undo).not.toBeInTheDocument();
});

test('closing asks before an unsaved note is lost', async () => {
  const { user } = await openApp();
  open();
  await user.click(screen.getByRole('button', { name: 'Add note' }));
  await user.type(screen.getByRole('textbox', { name: 'Your note' }), 'draft');
  const close = () =>
    within(screen.getByRole('dialog', { name: place.name })).getByRole('button', { name: 'Close' });
  await user.click(close());
  await user.click(await screen.findByRole('button', { name: 'Keep writing' }));
  expect(screen.getByDisplayValue('draft')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText(/Discard the unsaved/)).not.toBeInTheDocument());
  await user.click(close());
  await user.click(await screen.findByRole('button', { name: 'Discard' }));
  expect(useStore.getState().placeId).toBeNull();
  expect(saved()).toEqual([]);
  open();
  await user.click(screen.getByRole('button', { name: 'Add note' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('textbox', { name: 'Your note' })).not.toBeInTheDocument();
});

test('a full storage keeps the text and says so', async () => {
  const { user } = await openApp();
  have(note('kept'));
  open();
  await user.click(screen.getByRole('button', { name: 'Add note' }));
  await user.type(screen.getByRole('textbox', { name: 'Your note' }), 'important');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
  expect(screen.getByDisplayValue('important')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^Delete note/ }));
  expect(screen.getByText('kept')).toBeInTheDocument();
});

test('the store refuses empty text and unknown notes', () => {
  useNotes.setState({ notes: [], deleted: null });
  expect(useNotes.getState().add(place, 'manhattan', '   ')).toBe(false);
  expect(useNotes.getState().remove('unknown')).toBe(false);
  expect(useNotes.getState().undo()).toBe(false);
});

test('notes of another tab appear and are not overwritten', async () => {
  await openApp();
  const value = JSON.stringify({ version: 1, value: [note('from the other tab')] });
  localStorage.setItem(KEY, value);
  expect(useNotes.getState().add(place, 'manhattan', 'mine')).toBe(true);
  expect(saved()).toHaveLength(2);
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: value })));
  expect(useNotes.getState().notes).toHaveLength(1);
});

test('places with notes are marked on the map and listed in "My notes"', async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole('button', { name: 'My notes' }));
  expect(await screen.findByText('No notes yet. Open a place to add one.')).toBeInTheDocument();
  have(note('here'), note('lost', undefined, 'place-that-was-closed'));
  const list = screen.getByRole('dialog', { name: 'My notes' });
  expect(list).toHaveTextContent('This place is no longer in the data.');
  await user.click(within(list).getAllByRole('button', { name: /^Delete note/ })[1]!);
  expect(list).not.toHaveTextContent('lost');
  await user.click(within(list).getByRole('button', { name: 'Undo' }));
  expect(list).toHaveTextContent('lost');
  await user.click(within(list).getByRole('button', { name: new RegExp(place.name) }));
  expect(await screen.findByRole('dialog', { name: place.name })).toHaveTextContent('here');
  act(() => useStore.getState().setShowPlaces(true));
  expect(features('places').filter((f) => f.properties['noted'])).toHaveLength(1);
});

test('a note of the other borough opens its place there', async () => {
  const { user } = await openApp();
  const far = brooklynModel.places[0]!;
  have({ ...note('over the bridge', undefined, far.id), borough: 'brooklyn' }, note('here'));
  await user.click(screen.getByRole('button', { name: 'My notes' }));
  const list = await screen.findByRole('dialog', { name: 'My notes' });
  expect(list).not.toHaveTextContent('no longer in the data');
  await user.click(within(list).getByRole('button', { name: 'Old name, Brooklyn' }));
  expect(await screen.findByRole('dialog', { name: far.name })).toHaveTextContent(
    'over the bridge',
  );
  expect(useStore.getState().borough).toBe('brooklyn');
  // Notes from before Brooklyn belong to Manhattan.
  await user.click(screen.getByRole('button', { name: 'My notes' }));
  const again = await screen.findByRole('dialog', { name: 'My notes' });
  await user.click(within(again).getByRole('button', { name: 'Old name, Manhattan' }));
  expect(await screen.findByRole('dialog', { name: place.name })).toHaveTextContent('here');
});
