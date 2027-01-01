// @vitest-environment node
import { expect, test } from 'vitest';
import { realModel } from '../../tests/real-data.ts';
import { createSearchIndex, search } from './search.ts';

const index = createSearchIndex(realModel.places);
const find = (q: string) => search(index, q).map((p) => `${p.name}, ${p.address}`);

test.each([
  ['pave', 'Pavé, 20 W 46th St'],
  ['ground central 1166', 'Ground Central Coffee Company, 1166 6th Ave'],
  ['1166 avenue of the americas', 'Ground Central Coffee Company, 1166 6th Ave'],
  ['8 west 46 street', 'Matto Espresso, 8 W 46th St'],
  ['ROBUSTA', 'Robusta Espresso Bar, 50 W 47th St'],
  ['espresso robusta', 'Robusta Espresso Bar, 50 W 47th St'],
])('"%s" finds %s', (query, expected) => {
  expect(find(query)).toContain(expected);
});

test('names that start with the text come first', () => {
  expect(find('birch')[0]).toMatch(/^Birch/);
  expect(find('mcdonalds')).toHaveLength(8);
});

test('nothing for empty or unknown text', () => {
  expect(search(index, '  ')).toEqual([]);
  expect(search(index, 'qqqqzz')).toEqual([]);
});

test('is fast', () => {
  const start = performance.now();
  for (let i = 0; i < 10; i++) search(index, 'sta');
  expect((performance.now() - start) / 10).toBeLessThan(50);
});
