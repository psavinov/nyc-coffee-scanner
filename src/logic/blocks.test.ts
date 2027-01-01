// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { realModel as model } from '../../tests/real-data.ts';
import {
  boundsOf,
  isVisible,
  placesOf,
  rangeOf,
  viewBlocks,
  visiblePlaces,
  type BlockFilters,
  type HighlightName,
} from './blocks.ts';

const none: BlockFilters = { types: [], neighbourhoods: [], highlights: [] };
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
  expect(sizes).toEqual([116, 244, 184, 81, 20]);
  expect(viewBlocks(model, none).every((v) => v.highlighted === null)).toBe(true);
});

describe('highlights', () => {
  test.each<[HighlightName[], number]>([
    [['noSpecialty'], 489],
    [['subway'], 164],
    [['bus'], 450],
    [['offices'], 221],
    [['noSpecialty', 'subway', 'offices'], 62],
    [['noSpecialty', 'subway', 'bus', 'offices'], 45],
  ])('%j marks %i blocks', (highlights, expected) => expect(count(highlights)).toBe(expected));

  test('"no specialty" does not depend on the type filter', () => {
    const views = viewBlocks(model, { ...none, types: ['other'], highlights: ['noSpecialty'] });
    expect(views.filter((v) => v.highlighted)).toHaveLength(489);
  });
});

test('the type filter changes counts and places', () => {
  const filters: BlockFilters = { ...none, types: ['specialty'] };
  expect(visiblePlaces(model, filters)).toHaveLength(201);
  const views = viewBlocks(model, filters);
  expect(Math.max(...views.map((v) => v.count))).toBe(4);
  expect(views.every((v) => v.count === v.specialty)).toBe(true);
  expect(placesOf(model, 'unknown', [])).toEqual([]);
});

test('the neighbourhood filter limits blocks and places', () => {
  const filters: BlockFilters = { ...none, neighbourhoods: ['chelsea'] };
  expect(viewBlocks(model, filters)).toHaveLength(48);
  const places = visiblePlaces(model, filters);
  expect(places).toHaveLength(198);
  expect(isVisible(model, { ...filters, neighbourhoods: ['midtown'] }, places[0]!)).toBe(false);
});

test('bounds contain all blocks', () => {
  const [w, s, e, n] = boundsOf(model.blocks);
  expect([w < -74, s < 40.73, e > -73.95, n > 40.79]).toEqual([true, true, true, true]);
});
