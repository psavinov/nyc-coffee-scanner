// @vitest-environment node
import { expect, test } from 'vitest';
import type { NeighbourhoodsFile } from '../../src/data/types.ts';
import { readData } from './files.ts';
import { avenuePosition, findNeighbourhood, isInside } from './neighbourhoods.ts';

const all = readData<NeighbourhoodsFile>('data', 'neighbourhoods');
const block = (id: string, west: string, east: string) => ({
  id,
  streets: { south: '', north: '', west, east },
  centre: { lat: 40.7, lon: -74.1 },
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

test.each([
  ['downtown_Wall-St_Pine-St_Pearl-St_William-St', 40.7063, -74.0085, 'financial-district'],
  ['121-123_2nd-Ave_3rd-Ave', 40.8006, -73.9364, 'east-harlem'],
  ['uptown_A_B_C_D', 40.8676, -73.9212, 'inwood'],
  ['uptown_A_B_C_D', 40.7, -74.1, null],
])('%s is found by its centre', (id, lat, lon, expected) => {
  const find = () => findNeighbourhood({ ...block(id, 'A', 'B'), centre: { lat, lon } }, all);
  if (expected) expect(find()).toBe(expected);
  else expect(find).toThrow('No neighbourhood');
});

test('a position is inside or outside a ring', () => {
  const ring = [[0, 0], [4, 0], [4, 4], [2, 1], [0, 4]]; // prettier-ignore
  expect(isInside([1, 1], ring)).toBe(true);
  expect(isInside([2, 3], ring)).toBe(false);
  expect(isInside([5, 1], ring)).toBe(false);
});

test('an unknown avenue is an error', () => {
  expect(() => avenuePosition('Main St')).toThrow('Unknown avenue');
});

test('ids are unique', () => {
  expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
});
