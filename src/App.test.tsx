import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { features, openApp, prepare } from '../tests/app.tsx';
import { brooklynModel, queensModel, realModel } from '../tests/real-data.ts';
import { fakeMap } from '../tests/fake-map.tsx';
import { App } from './App.tsx';
import { DATA_URLS } from './data/load.ts';
import { useModel } from './state/context.ts';
import { useStore } from './state/store.ts';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';
import { useNotice } from './ui/notice.ts';
import { Providers } from './ui/Providers.tsx';

afterEach(() => vi.useRealTimers());

test('shows loading, then the application', async () => {
  prepare();
  render(<App />);
  expect(screen.getByText('Loading…')).toBeInTheDocument();
  expect(await screen.findByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
  expect(screen.getByRole('main')).toBeInTheDocument();
});

test('a failed download can be repeated', async () => {
  let offline = true;
  prepare({ offline: () => offline });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
  offline = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
});

test('a broken component shows a message instead of an empty page', () => {
  prepare();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // Outside of the data, this hook throws.
  const Broken = () => <>{useModel().places.length}</>;
  render(
    <Providers>
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>
    </Providers>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Your notes are safe');
});

test('a message disappears after eight seconds, but not under the mouse', async () => {
  await openApp();
  vi.useFakeTimers();
  act(() => useNotice.getState().show('Hello'));
  const text = screen.getByText('Hello');
  fireEvent.mouseEnter(text.closest('.notice')!);
  act(() => vi.advanceTimersByTime(20_000));
  expect(text).toBeInTheDocument();
  fireEvent.mouseLeave(text.closest('.notice')!);
  act(() => vi.advanceTimersByTime(8_000));
  expect(text).not.toBeInTheDocument();
});

const inBrooklyn = (lon: number, lat: number) => lon < -73.89 && lat < 40.745 && lat > 40.6;

test('the other borough replaces the map, the search and the lists', async () => {
  const { user, fetch } = await openApp();
  const loaded = (b: 'manhattan' | 'brooklyn') =>
    fetch.mock.calls.filter(([url]) => Object.values(DATA_URLS[b]).includes(String(url))).length;
  expect([loaded('manhattan'), loaded('brooklyn')]).toEqual([5, 0]);
  act(() => useStore.getState().setNeighbourhoods(['chelsea']));
  fakeMap.fitBounds.mockClear();
  await user.click(screen.getByRole('radio', { name: 'Brooklyn' }));
  await waitFor(() => expect(features('blocks')).toHaveLength(brooklynModel.blocks.length));
  expect([loaded('manhattan'), loaded('brooklyn')]).toEqual([5, 5]);
  const [w, south, east, n] = fakeMap.fitBounds.mock.lastCall![0] as number[];
  expect(inBrooklyn(w!, south!) && inBrooklyn(east!, n!)).toBe(true);
  expect(
    screen.getByRole('main', { name: 'Map of Brooklyn with coffee places by block' }),
  ).toBeInTheDocument();
  await user.type(screen.getByRole('combobox', { name: 'Search by name or address' }), 'kos kaffe');
  expect(await screen.findByRole('option', { name: /Kos Kaffe/ })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Manhattan' }));
  await waitFor(() => expect(features('blocks')).toHaveLength(realModel.blocks.length));
  expect(screen.getByRole('combobox', { name: 'Search by name or address' })).toHaveValue('');
});

test('the old borough stays when the new one cannot be loaded', async () => {
  const brooklyn = Object.values(DATA_URLS.brooklyn);
  const { user } = await openApp({ offline: (url) => brooklyn.includes(url) });
  await user.click(screen.getByRole('radio', { name: 'Brooklyn' }));
  expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Manhattan' })).toBeChecked();
  expect(features('blocks')).toHaveLength(realModel.blocks.length);
  expect(useStore.getState().borough).toBe('manhattan');
});

test.each([
  ['brooklyn', brooklynModel, 'Sunset Park and Bay Ridge'],
  ['queens', queensModel, 'Long Island City, Sunnyside and Ridgewood'],
] as const)('the sources describe %s when it is shown', async (borough, model, area) => {
  const { user } = await openApp();
  act(() => useStore.getState().setBorough(borough));
  await waitFor(() => expect(features('blocks')).toHaveLength(model.blocks.length));
  await user.click(screen.getByRole('button', { name: 'Sources' }));
  const dialog = await screen.findByRole('dialog', { name: 'Sources' });
  expect(dialog).toHaveTextContent(area);
  expect(dialog).toHaveTextContent('Web search');
  expect(dialog).not.toHaveTextContent('all of Manhattan');
  expect(dialog).not.toHaveTextContent('Google Maps: checking');
});
