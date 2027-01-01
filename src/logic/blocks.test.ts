// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { realModel as model } from '../../tests/real-data.ts';
import {
  boundsOf,
  incomeRangeOf,
  isVisible,
  placesOf,
  rangeOf,
  viewBlocks,
  visiblePlaces,
  type BlockFilters,
  type HighlightName,
  type IncomeRange,
} from './blocks.ts';

const none: BlockFilters = { types: [], neighbourhoods: [], incomes: [], highlights: [] };
const count = (highlights: HighlightName[]) =>
  viewBlocks(model, { ...none, highlights }).filter((v) => v.highlighted).length;

test.each([
  [0, 0],
  [1, 1],
  [3, 1],
  [4, 2],
  [7, 2],
  [8, 3],
  [12, 3],
  [13, 4],
  [22, 4],
  [99, 4],
])('%i places are in range %i', (places, range) => expect(rangeOf(places)).toBe(range));

test('the blocks are spread over the ranges as planned', () => {
  const sizes = [0, 0, 0, 0, 0];
  for (const v of viewBlocks(model, none)) sizes[v.range]!++;
  expect(sizes).toEqual([238, 507, 308, 111, 20]);
  expect(viewBlocks(model, none).every((v) => v.highlighted === null)).toBe(true);
});

describe('highlights', () => {
  test.each<[HighlightName[], number]>([
    [['noPlaces'], 238],
    [['noPlaces', 'noSpecialty'], 238],
    [['noSpecialty'], 956],
    [['subway'], 320],
    [['bus'], 871],
    [['offices'], 311],
    [['noSpecialty', 'subway', 'offices'], 88],
    [['noSpecialty', 'subway', 'bus', 'offices'], 65],
  ])('%j marks %i blocks', (highlights, expected) => expect(count(highlights)).toBe(expected));

  test.each<[HighlightName, number]>([
    ['noPlaces', 238],
    ['noSpecialty', 956],
  ])('%s does not depend on the type filter', (name, expected) => {
    const views = viewBlocks(model, { ...none, types: ['regular'], highlights: [name] });
    expect(views.filter((v) => v.highlighted)).toHaveLength(expected);
  });
});

test('the type filter changes counts and places', () => {
  const filters: BlockFilters = { ...none, types: ['specialty'] };
  expect(visiblePlaces(model, filters)).toHaveLength(296);
  const views = viewBlocks(model, filters);
  expect(Math.max(...views.map((v) => v.count))).toBe(4);
  expect(views.every((v) => v.count === v.specialty)).toBe(true);
  expect(placesOf(model, 'unknown', [])).toEqual([]);
});

test('the neighbourhood filter limits blocks and places', () => {
  const filters: BlockFilters = { ...none, neighbourhoods: ['chelsea'] };
  expect(viewBlocks(model, filters)).toHaveLength(48);
  const places = visiblePlaces(model, filters);
  expect(places).toHaveLength(180);
  expect(isVisible(model, { ...filters, neighbourhoods: ['midtown'] }, places[0]!)).toBe(false);
});

test('bounds contain all blocks', () => {
  const [w, s, e, n] = boundsOf(model.blocks);
  expect([w < -74, s < 40.73, e > -73.95, n > 40.79]).toEqual([true, true, true, true]);
});

test.each<[number | null, IncomeRange]>([
  [null, 'unknown'],
  [11_000, '0'],
  [49_000, '0'],
  [50_000, '1'],
  [100_000, '2'],
  [199_000, '3'],
  [200_000, '4'],
  [250_000, '4'],
])('an income of %s is in range %s', (income, range) => expect(incomeRangeOf(income)).toBe(range));

describe('the income filter', () => {
  test.each<[IncomeRange[], number]>([
    [[], 1184],
    [['0'], 166],
    [['1'], 268],
    [['2'], 250],
    [['3'], 224],
    [['4'], 153],
    [['unknown'], 123],
    [['0', '4'], 319],
  ])('%j leaves %i blocks', (incomes, expected) =>
    expect(viewBlocks(model, { ...none, incomes })).toHaveLength(expected),
  );

  test('limits places too, and works together with the neighbourhood', () => {
    const filters: BlockFilters = { ...none, incomes: ['4'], neighbourhoods: ['tribeca'] };
    const places = visiblePlaces(model, filters);
    expect(places.length).toBeGreaterThan(0);
    for (const p of places) {
      const block = model.blockById.get(p.blockId)!;
      expect(block.neighbourhoodId).toBe('tribeca');
      expect(block.medianIncome).toBeGreaterThanOrEqual(200_000);
    }
  });
});
