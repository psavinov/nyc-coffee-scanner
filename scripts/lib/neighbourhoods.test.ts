// @vitest-environment node
import { expect, test } from 'vitest';
import type { NeighbourhoodsFile } from '../../src/data/types.ts';
import { readData } from './files.ts';
import { avenuePosition, findNeighbourhood } from './neighbourhoods.ts';

const all = readData<NeighbourhoodsFile>('data', 'neighbourhoods');
const block = (id: string, west: string, east: string) => ({
  id,
  streets: { south: '', north: '', west, east },
});

test.each([
  ['001-003', 'Lafayette St', 'Bowery', 'noho'],
  ['013-015', '10th Ave', '9th Ave', 'west-village'],
  ['013-015', '8th Ave', '7th Ave', 'chelsea'],
  ['035-037', '5th Ave', 'Madison Ave', 'midtown-south'],
  ['035-037', 'Madison Ave', 'Park Ave', 'murray-hill'],
  ['201-203', '8th Ave', '7th Ave', null],
  ['073-075', 'Riverside Dr', 'West End Ave', 'upper-west-side'],
  ['087-089', '3rd Ave', '2nd Ave', 'yorkville'],
  ['099-101', '1st Ave', 'FDR Dr', 'east-harlem'],
])('%s between %s and %s is %s', (streets, west, east, expected) => {
  const find = () => findNeighbourhood(block(`${streets}_a_b`, west, east), all);
  if (expected) expect(find()).toBe(expected);
  else expect(find).toThrow('No neighbourhood');
});

test('an unknown avenue is an error', () => {
  expect(() => avenuePosition('Main St')).toThrow('Unknown avenue');
});

test('ids are unique', () => {
  expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
});
