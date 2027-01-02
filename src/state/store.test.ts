import { beforeEach, expect, test, vi } from 'vitest';
import { PREFIX } from './storage.ts';
import { countFilters, initialState, NO_FILTERS, useStore } from './store.ts';

beforeEach(() => useStore.setState(initialState()));
const s = () => useStore.getState();

test('starts as requested: no filters, overlays shown, places hidden, English', () => {
  expect(s().filters).toEqual({ types: [], neighbourhoods: [], stats: {}, highlights: [] });
  expect(s()).toMatchObject({ showOverlays: true, showPlaces: false, language: 'en', theme: null });
});

test('highlights can be combined', () => {
  s().toggleHighlight('bus');
  s().toggleHighlight('noSpecialty');
  expect(s().filters.highlights).toEqual(['noSpecialty', 'bus']);
  s().toggleHighlight('bus');
  expect(s().filters.highlights).toEqual(['noSpecialty']);
});

test('clearing resets only the filters', () => {
  s().setTypes(['other', 'specialty']);
  s().setNeighbourhoods(['chelsea']);
  s().setStat('income', ['unknown', '0']);
  s().setStat('jobs', ['1']);
  s().setStat('jobs', []);
  s().toggleHighlight('subway');
  s().setLanguage('ru');
  s().setTheme('dark');
  s().setShowOverlays(false);
  s().setShowPlaces(true);
  expect(s().filters.types).toEqual(['specialty', 'other']);
  expect(s().filters.stats).toEqual({ income: ['0', 'unknown'] });
  expect(countFilters(s().filters)).toBe(6);
  s().clearFilters();
  expect(s().filters).toEqual(NO_FILTERS);
  expect(s()).toMatchObject({
    language: 'ru',
    theme: 'dark',
    showOverlays: false,
    showPlaces: true,
  });
});

test('language, theme and menu are remembered', () => {
  s().setLanguage('es');
  s().setTheme('dark');
  s().setMenuOpen(false);
  expect(initialState()).toMatchObject({ language: 'es', theme: 'dark', menuOpen: false });
  window.localStorage.setItem(`${PREFIX}settings`, '{"version":1,"value":{"language":"xx"}}');
  expect(initialState()).toMatchObject({ language: 'en', theme: null, menuOpen: true });
});

test('the language of the browser is used until one is chosen', () => {
  const browser = vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['es-MX', 'en']);
  expect(initialState()).toMatchObject({ language: 'es', chosenLanguage: null });
  useStore.setState(initialState());
  // Saving another setting does not make the detected language a choice.
  s().setTheme('dark');
  browser.mockReturnValue(['ru-RU']);
  expect(initialState()).toMatchObject({ language: 'ru', theme: 'dark' });
  s().setLanguage('en');
  expect(initialState()).toMatchObject({ language: 'en', chosenLanguage: 'en', theme: 'dark' });
});

test('the borough is remembered, and settings from before Brooklyn are kept', () => {
  expect(s().borough).toBe('manhattan');
  s().setNeighbourhoods(['chelsea']);
  s().toggleHighlight('bus');
  s().openPlace('p');
  s().setBorough('brooklyn');
  expect(s()).toMatchObject({ borough: 'brooklyn', placeId: null });
  expect(s().filters).toMatchObject({ neighbourhoods: [], highlights: ['bus'] });
  expect(initialState().borough).toBe('brooklyn');
  window.localStorage.setItem(
    `${PREFIX}settings`,
    '{"version":1,"value":{"language":"ru","theme":"dark","menuOpen":false}}',
  );
  expect(initialState()).toMatchObject({
    borough: 'manhattan',
    language: 'ru',
    theme: 'dark',
    menuOpen: false,
  });
});

test('only one thing is open at a time', () => {
  s().openPlace('p');
  s().openBlock('b');
  expect(s()).toMatchObject({ placeId: null, blockId: 'b' });
  s().openDialog('contact');
  expect(s()).toMatchObject({ blockId: null, dialog: 'contact' });
  s().close();
  expect(s().dialog).toBeNull();
});
