import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { clickMap, features, openApp, openHighlights } from '../../tests/app.tsx';
import { fakeMap } from '../../tests/fake-map.tsx';
import { realModel } from '../../tests/real-data.ts';
import { useStore } from '../state/store.ts';
import { ANCHOR, fallbackStyle, prepareStyle } from './style.ts';

const marks = (mark: number) =>
  features('blocks').filter((f) => f.properties['mark'] === mark).length;
const paint = (layer: string) => fakeMap.layers.get(layer)?.['paint'] as Record<string, unknown>;
const birch = realModel.places.find((p) => p.name === 'Birch Coffee')!;

test('shows all blocks with colours and no place icons at first', async () => {
  await openApp();
  expect(features('blocks')).toHaveLength(1195);
  expect(paint('blocks')['fill-opacity']).not.toBe(0);
  expect(fakeMap.layers.get('blocks')?.['beforeId']).toBe(ANCHOR);
  expect(fakeMap.sources.has('places')).toBe(false);
  expect([...fakeMap.images].sort()).toEqual([
    'block-star',
    'place-note',
    'place-other',
    'place-regular',
    'place-specialty',
  ]);
});

test('hiding the colours keeps highlights and hides the legend', async () => {
  const { user } = await openApp();
  await openHighlights(user);
  await user.click(screen.getByRole('switch', { name: 'Subway exit' }));
  expect([marks(1), marks(-1)]).toEqual([321, 874]);
  expect(screen.getByText('321 blocks found')).toBeInTheDocument();
  await user.click(screen.getByRole('switch', { name: 'Show block colors' }));
  expect(paint('blocks')['fill-opacity']).toBe(0);
  expect(fakeMap.layers.has('highlight-inner')).toBe(true);
  expect(screen.queryByText('Places in the block')).not.toBeInTheDocument();
});

test('place icons can be shown, follow the filters and are grouped', async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole('switch', { name: /Show coffee places/ }));
  expect(features('places')).toHaveLength(3907);
  await user.click(screen.getByRole('checkbox', { name: /Specialty coffee/ }));
  expect(features('places')).toHaveLength(296);
  await clickMap({ layer: 'clusters', point: [1, 2] });
  await waitFor(() =>
    expect(fakeMap.easeTo).toHaveBeenCalledWith({ center: [1, 2], zoom: 15.2, duration: 500 }),
  );
});

test('a click opens a place, a block, or a list of places at the same spot', async () => {
  const { user } = await openApp();
  await clickMap({ layer: 'places', id: birch.id }, { layer: 'blocks', id: birch.blockId });
  expect(screen.getByRole('dialog', { name: 'Birch Coffee' })).toBeInTheDocument();
  expect(fakeMap.easeTo).toHaveBeenCalledWith(
    expect.objectContaining({ center: [birch.location.lon, birch.location.lat], zoom: 16.5 }),
  );
  await clickMap({ layer: 'blocks', id: birch.blockId });
  expect(screen.getByRole('dialog', { name: /St – / })).toBeInTheDocument();
  const other = realModel.places.find((p) => p.id !== birch.id)!;
  await clickMap({ layer: 'places', id: birch.id }, { layer: 'places', id: other.id });
  const list = screen.getByRole('group', { name: 'Places at this spot' });
  await user.click(within(list).getByRole('button', { name: 'Birch Coffee' }));
  expect(screen.getByRole('dialog', { name: 'Birch Coffee' })).toBeInTheDocument();
  expect(list).not.toBeInTheDocument();
  await clickMap();
  expect(screen.getByRole('dialog', { name: 'Birch Coffee' })).toBeInTheDocument();
});

test('goes to the chosen neighbourhood and back', async () => {
  await openApp();
  expect(fakeMap.fitBounds).not.toHaveBeenCalled();
  act(() => useStore.getState().setNeighbourhoods(['chelsea']));
  expect(features('blocks')).toHaveLength(48);
  expect(fakeMap.fitBounds).toHaveBeenCalledTimes(1);
  act(() => useStore.getState().clearFilters());
  expect(fakeMap.fitBounds).toHaveBeenCalledTimes(2);
});

test('uses the simple map when the provider fails at the start or later', async () => {
  await openApp({ offline: (url) => url.includes('openfreemap') });
  expect(fakeMap.props['mapStyle']).toEqual(fallbackStyle());
  expect(await screen.findByText(/A simpler map is shown/)).toBeInTheDocument();
  expect(fakeMap.layers.has('block-count')).toBe(false);
});

test('without WebGL there is a message, and search and lists still work', async () => {
  const { user } = await openApp({ webgl: false });
  expect(await screen.findByText(/WebGL is off/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'List of blocks' }));
  expect(await screen.findByText('1195 blocks found')).toBeInTheDocument();
});

test('the legend explains the ranges and can be closed', async () => {
  const { user } = await openApp();
  const title = screen.getByRole('button', { name: 'Places in the block' });
  for (const range of ['0 or unknown', '1–3', '4–7', '8–12', '13 or more'])
    expect(screen.getByText(range)).toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: /Regular/ }));
  expect(screen.getByText('Counted: Regular coffee shops')).toBeInTheDocument();
  fireEvent.click(title);
  expect(title).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText('13 or more')).not.toBeInTheDocument();
});

test('the dark theme uses its own map and colours', async () => {
  const { fetch } = await openApp({ dark: true });
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/styles/dark'), expect.anything());
  expect(JSON.stringify(paint('blocks')['fill-color'])).toContain('#FDFDBE');
});

test('labels move above the blocks, and only street names change colour', () => {
  const style = prepareStyle(
    {
      version: 8,
      sources: {},
      layers: [
        { id: 'street', type: 'symbol', source: 'a', layout: { 'text-field': 'x' } },
        { id: 'highway-shield', type: 'symbol', source: 'a', layout: { 'text-field': 'x' } },
        { id: 'building', type: 'fill', source: 'a' },
      ],
    },
    'dark',
  );
  expect(style.layers.map((l) => l.id)).toEqual(['building', ANCHOR, 'street', 'highway-shield']);
  expect(style.layers[2]).toMatchObject({ paint: { 'text-color': '#e8e8e8' } });
  expect(style.layers[3]).not.toHaveProperty('paint');
});
