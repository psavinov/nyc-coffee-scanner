import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { openApp, openHighlights } from '../../tests/app.tsx';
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

test('the block summary shows socio-economic figures', async () => {
  const { id } = model.blocks[0]!;
  const old = model.stats[id]!;
  model.stats[id] = {
    income: 142_000,
    rent: 3500,
    condo: 20_000,
    residents: 1335,
    age: null,
    jobs: 448,
    riders: 13_600,
    storefronts: 40,
    vacancy: 15,
    pedestrians: 5432,
  };
  await openApp();
  act(() => useStore.getState().openBlock(id));
  const panel = screen.getByRole('dialog');
  for (const text of [
    'Household incomeAbout $142,000 a year',
    'Apartment rent$3,500 or more',
    'Condo price per m²$20,000 ($1,858 per sq ft)',
    'Residents1,335',
    'Median ageNo data',
    'Jobs448',
    'Subway ridersAbout 13,600 on a weekday',
    'Empty storefronts15% of 40',
    'Pedestrians counted5,432 on a weekday from 4 to 7 p.m.',
  ])
    expect(panel).toHaveTextContent(text);
  model.stats[id] = old;
});

test('a block without a station and pedestrian counts says so', async () => {
  const [id] = Object.entries(model.stats).find(([, s]) => !s.riders && s.pedestrians === null)!;
  await openApp();
  act(() => useStore.getState().openBlock(id));
  const panel = screen.getByRole('dialog');
  expect(panel).toHaveTextContent('Subway ridersNo station nearby');
  expect(panel).not.toHaveTextContent('Pedestrians counted');
});

test('an empty block says so', async () => {
  await openApp();
  const empty = model.blocks.find((b) => !model.placesByBlock.get(b.id)!.length)!;
  act(() => useStore.getState().openBlock(empty.id));
  expect(screen.getByRole('dialog')).toHaveTextContent('No places in this block');
});

test('the list of blocks follows the filters and opens a block', async () => {
  const { user } = await openApp();
  await openHighlights(user);
  await user.click(screen.getByRole('switch', { name: 'Subway exit' }));
  await user.click(screen.getByRole('button', { name: 'List of blocks' }));
  const list = await screen.findByRole('dialog', { name: 'List of blocks' });
  expect(list).toHaveTextContent('321 blocks found');
  expect(within(list).getAllByRole('listitem')).toHaveLength(50);
  await user.click(within(list).getByRole('button', { name: 'Show more' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(100);
  await user.click(within(within(list).getAllByRole('listitem')[0]!).getByRole('button'));
  expect(await screen.findByRole('dialog', { name: /St – / })).toHaveTextContent('Subway exits');
});

test('the block card shows what is within a 5-minute walk', async () => {
  const { id } = model.blocks[0]!;
  const old = model.walks[id]!;
  model.walks[id] = { residents: 12_300, jobs: 4500, riders: 0, specialty: 2, regular: 5 };
  await openApp();
  act(() => useStore.getState().openBlock(id));
  const section = screen.getByRole('heading', { name: 'Within a 5-minute walk' }).parentElement!;
  for (const text of [
    'Residents12,300',
    'Jobs4,500',
    'Subway ridersNo station nearby',
    'Coffee shops7, of them 2 specialty',
  ])
    expect(section).toHaveTextContent(text);
  model.walks[id] = old;
});

test('the list of blocks puts the best ones for an idea first', async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole('button', { name: 'List of blocks' }));
  const list = await screen.findByRole('dialog', { name: 'List of blocks' });
  const rows = () => within(list).getAllByRole('listitem');
  const before = rows()[0]!.textContent;
  await user.selectOptions(within(list).getByRole('combobox', { name: 'Best for' }), 'commuter');
  expect(list).toHaveTextContent('Score: 50% subway riders');
  expect(list).toHaveTextContent('other blocks of Manhattan');
  const scores = rows().map((r) => Number(/Score (\d+) of 100/.exec(r.textContent)![1]));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  expect(rows()[0]).toHaveTextContent(/[\d,]+ subway riders · \d+ coffee shops?/);
  await user.selectOptions(within(list).getByRole('combobox', { name: 'Best for' }), '');
  expect(rows()[0]!.textContent).toBe(before);
});

test('on a phone the menu closes when a block is opened from the list', async () => {
  const { user } = await openApp({ phone: true });
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  await user.click(screen.getByRole('button', { name: 'List of blocks' }));
  const list = await screen.findByRole('dialog', { name: 'List of blocks' });
  await user.click(within(within(list).getAllByRole('listitem')[0]!).getByRole('button'));
  expect(await screen.findByRole('dialog', { name: / – / })).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});
