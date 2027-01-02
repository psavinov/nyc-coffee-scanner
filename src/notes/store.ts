import { create } from 'zustand';
import { BOROUGHS, type Borough } from '../data/boroughs.ts';
import { stored } from '../state/storage.ts';

export interface Note {
  id: string;
  placeId: string;
  /** Missing in notes from the time when there was only Manhattan. */
  borough?: Borough;
  /** Kept for the case that the place leaves the data. */
  placeName: string;
  text: string;
  /** UTC. */
  createdAt: string;
}

export const MAX_LENGTH = 1000;

const isNote = (v: unknown): v is Note => {
  const n = v as Record<keyof Note, unknown> | null;
  return (
    typeof n === 'object' &&
    n !== null &&
    [n.id, n.placeId, n.placeName, n.text, n.createdAt].every((x) => typeof x === 'string') &&
    (n.borough === undefined || BOROUGHS.includes(n.borough as Borough)) &&
    !Number.isNaN(Date.parse(n.createdAt as string))
  );
};

const storage = stored<Note[]>({
  key: 'notes',
  version: 1,
  empty: [],
  isValid: (v): v is Note[] => Array.isArray(v) && v.every(isNote),
});

interface NotesState {
  notes: Note[];
  /** The last deleted note, while it can be restored. */
  deleted: Note | null;
  /** Text that is not saved yet, by place. */
  drafts: Record<string, string>;
  /** False when the browser refused to save. Nothing changes then. */
  add(place: { id: string; name: string }, borough: Borough, text: string): boolean;
  remove(id: string): boolean;
  /** Brings the last deleted note back. */
  undo(): boolean;
  forgetDeleted(): void;
  setDraft(placeId: string, text: string | null): void;
}

export const useNotes = create<NotesState>()((set, get) => {
  /** Reads first, so that notes of another tab are never overwritten. */
  const change = (edit: (notes: Note[]) => Note[]) => {
    const notes = edit(storage.read());
    if (!storage.write(notes)) return false;
    set({ notes });
    return true;
  };
  return {
    notes: storage.read(),
    deleted: null,
    drafts: {},
    add: (place, borough, text) => {
      const clean = text.trim().slice(0, MAX_LENGTH);
      if (!clean) return false;
      const note: Note = {
        id: crypto.randomUUID(),
        placeId: place.id,
        borough,
        placeName: place.name,
        text: clean,
        createdAt: new Date().toISOString(),
      };
      return change((notes) => [...notes, note]);
    },
    remove: (id) => {
      const note = get().notes.find((n) => n.id === id);
      if (!note || !change((notes) => notes.filter((n) => n.id !== id))) return false;
      set({ deleted: note });
      return true;
    },
    undo: () => {
      const note = get().deleted;
      if (!note || !change((notes) => [...notes.filter((n) => n.id !== note.id), note]))
        return false;
      set({ deleted: null });
      return true;
    },
    forgetDeleted: () => set({ deleted: null }),
    setDraft: (placeId, text) => {
      const { [placeId]: _old, ...rest } = get().drafts;
      set({ drafts: text === null ? rest : { ...rest, [placeId]: text } });
    },
  };
});

storage.watch((notes) => useNotes.setState({ notes }));

/** Newest first. */
export const sortNotes = (notes: readonly Note[]) =>
  [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
