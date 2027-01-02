import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { features, openApp, openHighlights } from '../../tests/app.tsx';
import { useStore } from '../state/store.ts';

const box = () => screen.getByRole('combobox', { name: 'Search by name or address' });
/** The choice of a neighbourhood is a text field with a list. */
const neighbourhood = () => screen.getByPlaceholderText('All neighborhoods');

test('the menu has the name, the update date and can be collapsed', async () => {
  const { user } = await openApp();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('🗽 NYC Coffee Scanner ☕');
  expect(screen.getByText(/^Data updated: .*202\d.* E[SD]T$/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close menu' }));
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  const open = screen.getByRole('button', { name: 'Open menu' });
  expect(open).toHaveFocus();
  await user.click(open);
  expect(screen.getByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
});

test('on a phone the menu starts closed and closes by Escape or a tap outside', async () => {
  const { user } = await openApp({ phone: true });
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  await user.click(screen.getByTestId('menu-backdrop'));
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});

test('Escape closes only the window above the menu', async () => {
  const { user } = await openApp({ phone: true });
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  await user.click(screen.getByRole('button', { name: 'Contact' }));
  await screen.findByRole('dialog', { name: 'Contact' });
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('navigation')).toBeInTheDocument();
});

test('filters work together and are cleared together, without changing the tools', async () => {
  const { user } = await openApp();
  const clear = screen.getByRole('button', { name: /Clear all filters/ });
  expect(clear).toBeDisabled();
  await user.click(screen.getByRole('switch', { name: /Show coffee places/ }));
  await user.click(screen.getByRole('checkbox', { name: /Other places/ }));
  await user.click(neighbourhood());
  await user.click(await screen.findByRole('option', { name: 'Chelsea' }));
  await openHighlights(user);
  await user.click(screen.getByRole('switch', { name: 'Bus stop' }));
  expect(features('blocks')).toHaveLength(48);
  expect(features('places').every((f) => f.properties['type'] === 'other')).toBe(true);
  expect(clear).toHaveTextContent('Clear all filters (3)');
  await user.click(clear);
  expect(features('blocks')).toHaveLength(1195);
  expect(features('places')).toHaveLength(3907);
  expect(screen.getByRole('switch', { name: 'Bus stop' })).not.toBeChecked();
  expect(screen.getByRole('switch', { name: /Show coffee places/ })).toBeChecked();
});

test('the highlights are in a closed group, and "no coffee places at all" is the first', async () => {
  const { user } = await openApp();
  const button = screen.getByRole('button', { name: 'Highlight blocks' });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('switch', { name: 'Bus stop' })).not.toBeInTheDocument();
  await user.click(button);
  const group = await screen.findByRole('region', { name: 'Highlight blocks' });
  const first = within(group).getAllByRole('switch')[0]!;
  expect(first).toHaveAccessibleName('No coffee places at all');
  await user.click(first);
  expect(screen.getByText('244 blocks found')).toBeInTheDocument();
  expect(button).toHaveTextContent('Highlight blocks (1)');
});

test('chosen highlights are open when the menu opens again', async () => {
  const { user } = await openApp();
  act(() => useStore.getState().toggleHighlight('bus'));
  await user.click(screen.getByRole('button', { name: 'Close menu' }));
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  expect(screen.getByRole('switch', { name: 'Bus stop' })).toBeChecked();
});

test('socio-economic filters are in a closed group and can be combined', async () => {
  const { user } = await openApp();
  const group = screen.getByRole('button', { name: 'Socio-economic filters' });
  expect(group).toHaveAttribute('aria-expanded', 'false');
  await user.click(group);
  const income = await screen.findByRole('button', { name: 'Household income' });
  expect(income).toHaveAttribute('aria-expanded', 'false');
  await user.click(income);
  await user.click(await screen.findByRole('checkbox', { name: 'Under $50K' }));
  expect(features('blocks')).toHaveLength(166);
  expect(screen.getByText('166 blocks found')).toBeInTheDocument();
  expect(income).toHaveTextContent('Household incomeUnder $50K');
  expect(group).toHaveTextContent('Socio-economic filters (1)');

  await user.click(screen.getByRole('button', { name: 'Subway riders' }));
  await user.click(await screen.findByRole('checkbox', { name: 'No station nearby' }));
  await user.click(screen.getByRole('checkbox', { name: '50,000 or more' }));
  expect(features('blocks').length).toBeLessThan(166);
  await user.click(screen.getByRole('button', { name: 'Clear all filters (3)' }));
  expect(features('blocks')).toHaveLength(1195);
  expect(income).toHaveTextContent(/^Household income$/);
});

test('chosen socio-economic filters are open when the menu opens again', async () => {
  const { user } = await openApp();
  act(() => useStore.getState().setStat('vacancy', ['0']));
  await user.click(screen.getByRole('button', { name: 'Close menu' }));
  await user.click(screen.getByRole('button', { name: 'Open menu' }));
  expect(screen.getByRole('checkbox', { name: 'None empty' })).toBeChecked();
});

test('says when no block matches', async () => {
  const { user } = await openApp();
  await openHighlights(user);
  for (const name of ['Subway exit', 'Bus stop', /Large offices/, 'No specialty coffee'])
    await user.click(screen.getByRole('switch', { name }));
  expect(screen.getByText('65 blocks found')).toBeInTheDocument();
  useStore.getState().setNeighbourhoods(['yorkville']);
  expect(await screen.findByText('No blocks match all conditions.')).toBeInTheDocument();
});

test('neighbourhoods are found by the translated and the English name', async () => {
  const { user } = await openApp();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'ru');
  expect(document.documentElement).toHaveAttribute('lang', 'ru');
  const field = screen.getByPlaceholderText('Все районы');
  for (const text of ['челси', 'chelsea']) {
    await user.clear(field);
    await user.type(field, text);
    expect(await screen.findByRole('option', { name: 'Челси' })).toBeInTheDocument();
  }
  await user.clear(field);
  await user.type(field, 'qqq');
  expect(await screen.findByText('Такого района нет')).toBeInTheDocument();
});

test('language and theme change at once and are remembered', async () => {
  const { user } = await openApp();
  const language = screen.getByRole('combobox', { name: 'Language' });
  expect(
    within(language)
      .getAllByRole('option')
      .map((o) => o.textContent),
  ).toEqual(['🇺🇸 English', '🇷🇺 Русский', '🇪🇸 Español']);
  await user.selectOptions(language, 'es');
  expect(screen.getByRole('button', { name: 'Contacto' })).toBeInTheDocument();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Tema' }), 'dark');
  expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'dark');
  expect(localStorage.getItem('nyc-coffee-scanner.settings')).toContain(
    '"language":"es","theme":"dark"',
  );
});

test('search suggests places and opens one with the keyboard', async () => {
  const { user } = await openApp();
  await user.type(box(), 'pave');
  expect(await screen.findByRole('option', { name: /Pavé/ })).toBeInTheDocument();
  await user.keyboard('{ArrowDown}{Enter}');
  const card = await screen.findByRole('dialog', { name: 'Pavé' });
  expect(within(card).getByRole('heading', { name: 'Pavé' })).toHaveFocus();
  expect(box()).toHaveValue('Pavé');
  await user.click(within(card).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(box()).toHaveFocus());
  // The list stays closed when the focus comes back.
  expect(box()).toHaveAttribute('aria-expanded', 'false');
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(box()).toHaveValue('');
});

test('search says when nothing is found, and when a filter hides the result', async () => {
  const { user } = await openApp();
  await user.type(box(), 'qqqqzz');
  expect(await screen.findByText('Nothing found')).toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: /Other places/ }));
  await user.clear(box());
  await user.type(box(), '1166 6th');
  await user.click(await screen.findByRole('option', { name: /Ground Central/ }));
  expect(await screen.findByText(/hidden by the filters/)).toBeInTheDocument();
  await user.click(
    within(screen.getByRole('region', { name: 'Notifications' })).getByRole('button', {
      name: 'Close',
    }),
  );
  expect(screen.queryByText(/hidden by the filters/)).not.toBeInTheDocument();
});

test('the contact window shows the author', async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole('button', { name: 'Contact' }));
  const window = await screen.findByRole('dialog', { name: 'Contact' });
  expect(window).toHaveTextContent('Pavel Savinov');
  expect(window).toHaveTextContent('me (at) pavelsavinov.info');
  expect(within(window).getByRole('link')).toHaveAttribute('href', 'https://www.pavelsavinov.info');
  await user.click(within(window).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('the sources window explains the data', async () => {
  const { user } = await openApp();
  await user.click(screen.getByRole('button', { name: 'Sources' }));
  const window = await screen.findByRole('dialog', { name: 'Sources' });
  for (const text of [
    'updated monthly',
    'Google Maps',
    'MTA',
    'OpenStreetMap',
    'ODbL',
    'no tracking',
  ])
    expect(window).toHaveTextContent(text);
});
