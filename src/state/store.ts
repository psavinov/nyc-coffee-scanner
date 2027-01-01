import { create } from 'zustand';
import type { PlaceType } from '../data/types.ts';
import { INCOME_RANGES, type IncomeRange } from '../logic/blocks.ts';
import { stored } from './storage.ts';

export type Highlight = 'noPlaces' | 'noSpecialty' | 'subway' | 'bus' | 'offices';
export type Language = 'en' | 'ru' | 'es';
export type Theme = 'light' | 'dark';
export type Dialog = 'contact' | 'sources' | 'notes' | 'blocks';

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
  /** An empty list means all incomes. */
  incomes: IncomeRange[];
  highlights: Highlight[];
}

interface Settings {
  language: Language;
  /** Null follows the system. */
  theme: Theme | null;
  menuOpen: boolean;
}

interface State {
  filters: Filters;
  language: Language;
  theme: Theme | null;
  menuOpen: boolean;
  showOverlays: boolean;
  showPlaces: boolean;
  placeId: string | null;
  blockId: string | null;
  dialog: Dialog | null;
  setTypes(types: PlaceType[]): void;
  setNeighbourhoods(ids: string[]): void;
  setIncomes(incomes: IncomeRange[]): void;
  toggleHighlight(highlight: Highlight): void;
  clearFilters(): void;
  setLanguage(language: Language): void;
  setTheme(theme: Theme): void;
  setMenuOpen(open: boolean): void;
  setShowOverlays(show: boolean): void;
  setShowPlaces(show: boolean): void;
  openPlace(id: string): void;
  openBlock(id: string): void;
  openDialog(dialog: Dialog): void;
  close(): void;
}

export const NO_FILTERS: Filters = {
  types: [],
  neighbourhoods: [],
  incomes: [],
  highlights: [],
};

const isSettings = (v: unknown): v is Settings => {
  const s = v as Settings | null;
  return (
    typeof s === 'object' &&
    s !== null &&
    LANGUAGES.includes(s.language) &&
    (s.theme === null || s.theme === 'light' || s.theme === 'dark') &&
    typeof s.menuOpen === 'boolean'
  );
};

const settings = stored<Settings>({
  key: 'settings',
  version: 1,
  empty: { language: 'en', theme: null, menuOpen: true },
  isValid: isSettings,
});

export const initialState = () => ({
  ...settings.read(),
  filters: NO_FILTERS,
  showOverlays: true,
  showPlaces: false,
  placeId: null,
  blockId: null,
  dialog: null,
});

export const useStore = create<State>()((set, get) => {
  const save = (change: Partial<Settings>) => {
    set(change);
    const { language, theme, menuOpen } = get();
    settings.write({ language, theme, menuOpen });
  };
  const filter = (change: Partial<Filters>) =>
    set((s) => ({ filters: { ...s.filters, ...change } }));
  return {
    ...initialState(),
    setTypes: (types) => filter({ types: PLACE_TYPES.filter((t) => types.includes(t)) }),
    setNeighbourhoods: (neighbourhoods) => filter({ neighbourhoods }),
    setIncomes: (incomes) => filter({ incomes: INCOME_RANGES.filter((r) => incomes.includes(r)) }),
    toggleHighlight: (h) => {
      const { highlights } = get().filters;
      filter({
        highlights: HIGHLIGHTS.filter((x) =>
          x === h ? !highlights.includes(x) : highlights.includes(x),
        ),
      });
    },
    clearFilters: () => set({ filters: NO_FILTERS }),
    setLanguage: (language) => save({ language }),
    setTheme: (theme) => save({ theme }),
    setMenuOpen: (menuOpen) => save({ menuOpen }),
    setShowOverlays: (showOverlays) => set({ showOverlays }),
    setShowPlaces: (showPlaces) => set({ showPlaces }),
    openPlace: (placeId) => set({ placeId, blockId: null, dialog: null }),
    openBlock: (blockId) => set({ blockId, placeId: null, dialog: null }),
    openDialog: (dialog) => set({ dialog, placeId: null, blockId: null }),
    close: () => set({ placeId: null, blockId: null, dialog: null }),
  };
});

/** The number of chosen filter values. */
export const countFilters = (f: Filters) =>
  f.types.length + f.neighbourhoods.length + f.incomes.length + f.highlights.length;
