import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { openApp } from '../../tests/app.tsx';
import { realModel as model } from '../../tests/real-data.ts';
import { useStore } from '../state/store.ts';
import { mapsUrl } from './links.ts';

const birch = model.places.find((p) => p.name === 'Birch Coffee' && p.address === '56 7th Ave')!;
const open = (id: string) => act(() => useStore.getState().openPlace(id));

test('the card shows name, type, address, map link and website', async () => {
  await openApp();
  open(birch.id);
  const card = screen.getByRole('dialog', { name: 'Birch Coffee' });
  expect(card).toHaveTextContent('Specialty coffee shop');
  expect(card).toHaveTextContent('56 7th Ave');
  expect(within(card).getByRole('link', { name: /Open in Google Maps/ })).toHaveAttribute(
    'href',
    'https://www.google.com/maps/search/?api=1&query=Birch+Coffee%2C+56+7th+Ave%2C+New+York%2C+NY',
  );
  const website = within(card).getByRole('link', { name: /birchcoffee.com/ });
  expect(website).toHaveAttribute('href', birch.website);
  expect(website).toHaveAttribute('rel', 'noopener noreferrer');
  expect(website).toHaveAccessibleName(/opens in a new tab/);
});

test('missing details: no address, no website', async () => {
  await openApp();
  const place = model.places.find((p) => !p.address)!;
  const block = model.blockById.get(place.blockId)!;
  open(place.id);
  expect(screen.getByRole('dialog')).toHaveTextContent(`Near ${block.streets.south}`);
  expect(new URL(mapsUrl(place, block)).searchParams.get('query')).toContain(
    `${block.streets.south} & ${block.streets.east}, New York`,
  );
  open(model.places.find((p) => p.address && !p.website)!.id);
  expect(screen.queryByText('Website')).not.toBeInTheDocument();
});

test('the card closes by the icon and Escape, and gives the focus back', async () => {
  const { user } = await openApp();
  const opener = screen.getByRole('button', { name: 'My notes' });
  opener.focus();
  open(birch.id);
  expect(screen.queryByTestId('backdrop')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() => expect(opener).toHaveFocus());
  open(birch.id);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('on a phone a tap outside closes the card', async () => {
  const { user } = await openApp({ phone: true });
  open(birch.id);
  expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  await user.click(screen.getByTestId('backdrop'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('the block summary shows transport, buildings and places', async () => {
  // No real block has everything, so one is completed here.
  const block = model.blocks.find(
    (b) => b.offices.length && model.placesByBlock.get(b.id)!.length,
  )!;
  const { subway, bus } = block;
  block.subway = { ...subway, path: '14th St' };
  block.bus = {
    stops: 2,
    items: [{ name: 'W 14 St', count: 2, routes: ['M14'], expressRoutes: ['X27'] }],
  };
  const { user } = await openApp();
  act(() => useStore.getState().openBlock(block.id));
  const panel = screen.getByRole('dialog');
  expect(panel).toHaveTextContent(`PATH train exit: ${block.subway.path}`);
  expect(panel).toHaveTextContent('sq ft');
  expect(panel).toHaveTextContent('W 14 St ×2: M14, X27');
  Object.assign(block, { subway, bus });
  const first = within(panel).getAllByRole('listitem')[0]!;
  await user.click(within(first).getByRole('button'));
  await user.click(screen.getByRole('button', { name: 'Show the block' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Subway exits');
});

test.each([
  [142_000, 'About $142,000 a year'],
  [250_000, '$250,000 or more'],
  [null, 'No data'],
])('the block summary shows an income of %s', async (income, text) => {
  const block = model.blocks[0]!;
  const old = block.medianIncome;
  block.medianIncome = income;
  await openApp();
  act(() => useStore.getState().openBlock(block.id));
  expect(screen.getByRole('dialog')).toHaveTextContent(`Median household income${text}`);
  block.medianIncome = old;
});

test('an empty block says so', async () => {
  await openApp();
  const empty = model.blocks.find((b) => !model.placesByBlock.get(b.id)!.length)!;
  act(() => useStore.getState().openBlock(empty.id));
  expect(screen.getByRole('dialog')).toHaveTextContent('No places in this block');
});

test('the list of blocks follows the filters and opens a block', async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole('switch', { name: 'Subway exit' }));
  await user.click(screen.getByRole('button', { name: 'List of blocks' }));
  const list = await screen.findByRole('dialog', { name: 'List of blocks' });
  expect(list).toHaveTextContent('320 blocks found');
  expect(within(list).getAllByRole('listitem')).toHaveLength(50);
  await user.click(within(list).getByRole('button', { name: 'Show more' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(100);
  await user.click(within(within(list).getAllByRole('listitem')[0]!).getByRole('button'));
  expect(await screen.findByRole('dialog', { name: /St – / })).toHaveTextContent('Subway exits');
});
