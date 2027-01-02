import { create } from 'zustand';
import { BOROUGHS, type Borough } from '../data/boroughs.ts';
import type { PlaceType } from '../data/types.ts';
import { detectLanguage } from '../i18n/detect.ts';
import { MAX_COMPARED, type ComparedBlock } from '../logic/compare.ts';
import type { Concept } from '../logic/fit.ts';
import { rangesOf, type StatFilters, type StatName, type StatRange } from '../logic/stats.ts';
import { stored } from './storage.ts';

export type Highlight = 'noPlaces' | 'noSpecialty' | 'subway' | 'bus' | 'offices';
export type Language = 'en' | 'ru' | 'es';
export type Theme = 'light' | 'dark';
export type Dialog = 'contact' | 'sources' | 'notes' | 'blocks' | 'compare';

export const PLACE_TYPES: readonly PlaceType[] = ['specialty', 'regular', 'other'];
export const HIGHLIGHTS: readonly Highlight[] = [
  'noPlaces',
  'noSpecialty',
  'subway',
  'bus',
  'offices',
];
export const LANGUAGES: readonly Language[] = ['en', 'ru', 'es'];

export interface Filters {
  /** An empty list means all types. */
  types: PlaceType[];
  /** An empty list means all neighbourhoods. */
  neighbourhoods: string[];
  /** Ranges by social or economic figure. */
  stats: StatFilters;
  highlights: Highlight[];
}

interface Settings {
  borough: Borough;
  /** Null follows the browser. */
  language: Language | null;
  /** Null follows the system. */
  theme: Theme | null;
  menuOpen: boolean;
}

interface State {
  filters: Filters;
  borough: Borough;
  /** The language of all texts. */
  language: Language;
  /** Null until a language is chosen in the menu, so that a detected one is never saved as a choice. */
  chosenLanguage: Language | null;
  theme: Theme | null;
  menuOpen: boolean;
  showOverlays: boolean;
  showPlaces: boolean;
  placeId: string | null;
  blockId: string | null;
  dialog: Dialog | null;
  /** The order of the list of blocks. */
  concept: Concept | null;
  /** Blocks of all boroughs, until the page is closed. */
  compared: readonly ComparedBlock[];
  /** Closes what is open. The neighborhoods belong to the old borough, the other filters stay. */
  setBorough(borough: Borough): void;
  setTypes(types: PlaceType[]): void;
  setNeighbourhoods(ids: string[]): void;
  setStat(name: StatName, ranges: StatRange[]): void;
  toggleHighlight(highlight: Highlight): void;
  clearFilters(): void;
  setLanguage(language: Language): void;
  setTheme(theme: Theme): void;
  setMenuOpen(open: boolean): void;
  setShowOverlays(show: boolean): void;
  setShowPlaces(show: boolean): void;
  setConcept(concept: Concept | null): void;
  /** Adds the block, if there is room, or removes it. */
  toggleCompared(item: ComparedBlock): void;
  openPlace(id: string): void;
  openBlock(id: string): void;
  openDialog(dialog: Dialog): void;
  close(): void;
}

export const NO_FILTERS: Filters = {
  types: [],
  neighbourhoods: [],
  stats: {},
  highlights: [],
};

const isSettings = (v: unknown): v is Settings => {
  const s = v as Settings | null;
  return (
    typeof s === 'object' &&
    s !== null &&
    BOROUGHS.includes(s.borough) &&
    (s.language === null || LANGUAGES.includes(s.language)) &&
    (s.theme === null || s.theme === 'light' || s.theme === 'dark') &&
    typeof s.menuOpen === 'boolean'
  );
};

const settings = stored<Settings>({
  key: 'settings',
  version: 2,
  empty: { borough: 'manhattan', language: null, theme: null, menuOpen: true },
  isValid: isSettings,
  // Version 1 had only Manhattan.
  migrate: (old) => ({ borough: 'manhattan', ...(old as object) }),
});

export const initialState = () => {
  const saved = settings.read();
  return {
    ...saved,
    language: saved.language ?? detectLanguage(LANGUAGES),
    chosenLanguage: saved.language,
    filters: NO_FILTERS,
    showOverlays: true,
    showPlaces: false,
    placeId: null,
    blockId: null,
    dialog: null,
    concept: null,
    compared: [],
  };
};

export const useStore = create<State>()((set, get) => {
  const save = (change: Partial<State>) => {
    set(change);
    const { borough, chosenLanguage, theme, menuOpen } = get();
    settings.write({ borough, language: chosenLanguage, theme, menuOpen });
  };
  const filter = (change: Partial<Filters>) =>
    set((s) => ({ filters: { ...s.filters, ...change } }));
  return {
    ...initialState(),
    setBorough: (borough) => {
      if (borough === get().borough) return;
      filter({ neighbourhoods: [] });
      get().close();
      save({ borough });
    },
    setTypes: (types) => filter({ types: PLACE_TYPES.filter((t) => types.includes(t)) }),
    setNeighbourhoods: (neighbourhoods) => filter({ neighbourhoods }),
    setStat: (name, ranges) => {
      const { [name]: _old, ...others } = get().filters.stats;
      const chosen = rangesOf(name).filter((r) => ranges.includes(r));
      filter({ stats: chosen.length ? { ...others, [name]: chosen } : others });
    },
    toggleHighlight: (h) => {
      const { highlights } = get().filters;
      filter({
        highlights: HIGHLIGHTS.filter((x) =>
          x === h ? !highlights.includes(x) : highlights.includes(x),
        ),
      });
    },
    clearFilters: () => set({ filters: NO_FILTERS }),
    setLanguage: (language) => save({ language, chosenLanguage: language }),
    setTheme: (theme) => save({ theme }),
    setMenuOpen: (menuOpen) => save({ menuOpen }),
    setShowOverlays: (showOverlays) => set({ showOverlays }),
    setShowPlaces: (showPlaces) => set({ showPlaces }),
    setConcept: (concept) => set({ concept }),
    toggleCompared: (item) =>
      set(({ compared }) => {
        const others = compared.filter((c) => c.block.id !== item.block.id);
        if (others.length < compared.length) return { compared: others };
        return compared.length < MAX_COMPARED ? { compared: [...compared, item] } : {};
      }),
    openPlace: (placeId) => set({ placeId, blockId: null, dialog: null }),
    openBlock: (blockId) => set({ blockId, placeId: null, dialog: null }),
    openDialog: (dialog) => set({ dialog, placeId: null, blockId: null }),
    close: () => set({ placeId: null, blockId: null, dialog: null }),
  };
});

/** The number of chosen ranges of all social and economic figures. */
export const countStats = (stats: StatFilters) => Object.values(stats).flat().length;

/** The number of chosen filter values. */
export const countFilters = (f: Filters) =>
  f.types.length + f.neighbourhoods.length + countStats(f.stats) + f.highlights.length;
