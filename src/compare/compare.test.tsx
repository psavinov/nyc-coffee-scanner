import { act, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { openApp } from '../../tests/app.tsx';
import { realModel as model } from '../../tests/real-data.ts';
import { useStore } from '../state/store.ts';

const open = (i: number) => act(() => useStore.getState().openBlock(model.blocks[i]!.id));
const press = (name: string | RegExp) => screen.getByRole('button', { name });

test('the block card adds up to three blocks, and removes them', async () => {
  const { user } = await openApp();
  expect(screen.queryByRole('button', { name: /^Compare/ })).not.toBeInTheDocument();
  for (const i of [0, 1, 2]) {
    open(i);
    await user.click(press('Add to comparison'));
  }
  open(3);
  expect(press('Already 3 blocks to compare')).toBeDisabled();
  open(2);
  await user.click(press('Remove from comparison'));
  expect(press('Add to comparison')).toBeEnabled();
  // On the card and on the map.
  expect(screen.getAllByRole('button', { name: 'Compare (2)' })).toHaveLength(2);
});

test.each([false, true])('the comparison marks the best values (phone: %s)', async (phone) => {
  const ids = model.blocks.slice(0, 2).map((b) => b.id);
  const old = ids.map((id) => model.walks[id]!);
  const walk = { residents: 1200, jobs: 50, riders: 0, specialty: 1, regular: 2 };
  model.walks[ids[0]!] = walk;
  model.walks[ids[1]!] = { ...walk, residents: 3400, regular: 5 };
  const { user } = await openApp({ phone });
  for (const i of [0, 1]) {
    open(i);
    await user.click(press('Add to comparison'));
  }
  await user.click(screen.getAllByRole('button', { name: 'Compare (2)' })[0]!);
  const dialog = await screen.findByRole('dialog', { name: 'Compare blocks' });
  const cells = within(dialog)
    .getAllByRole('cell')
    .map((c) => c.textContent);
  expect(cells).toEqual(
    expect.arrayContaining(['1,200', '3,400 ✓, best value', '3 ✓, best value', '6']),
  );
  expect(cells.filter((c) => c === '50')).toHaveLength(2);
  expect(dialog).toHaveTextContent('You can compare up to 3 blocks');

  const remove = () => within(dialog).getAllByRole('button', { name: /^Remove from/ })[0]!;
  await user.click(remove());
  expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
  await user.click(remove());
  expect(dialog).toHaveTextContent('No blocks yet');
  ids.forEach((id, i) => (model.walks[id] = old[i]!));
});

test('blocks of different boroughs are compared, and open in their borough', async () => {
  const { user } = await openApp();
  open(0);
  await user.click(press('Add to comparison'));
  act(() => useStore.getState().setBorough('queens'));
  await screen.findByRole('main', { name: /Map of Queens/ });
  await user.click(press('Compare (1)'));
  const dialog = await screen.findByRole('dialog', { name: 'Compare blocks' });
  expect(dialog).toHaveTextContent(', Manhattan');
  await user.click(within(dialog).getAllByRole('button', { name: / – / })[0]!);
  expect(await screen.findByRole('button', { name: 'Remove from comparison' })).toBeVisible();
  expect(useStore.getState()).toMatchObject({
    borough: 'manhattan',
    blockId: model.blocks[0]!.id,
  });
});
