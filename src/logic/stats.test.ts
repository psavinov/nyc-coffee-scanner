// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { realModel as model } from '../../tests/real-data.ts';
import { viewBlocks, visiblePlaces, type BlockFilters } from './blocks.ts';
import {
  matchesStats,
  rangesOf,
  STAT_NAMES,
  statRangeOf,
  type StatName,
  type StatRange,
} from './stats.ts';

const none: BlockFilters = { types: [], neighbourhoods: [], stats: {}, highlights: [] };
const count = (stats: BlockFilters['stats']) => viewBlocks(model, { ...none, stats }).length;

test.each<[StatName, number | null, StatRange]>([
  ['income', null, 'unknown'],
  ['income', 11_000, '0'],
  ['income', 49_000, '0'],
  ['income', 50_000, '1'],
  ['income', 250_000, '4'],
  ['riders', 0, '0'],
  ['riders', 100, '1'],
  ['vacancy', 0, '0'],
  ['vacancy', 9, '1'],
  ['vacancy', 10, '2'],
])('%s of %s is in range %s', (name, value, range) => expect(statRangeOf(name, value)).toBe(range));

describe('with the real data', () => {
  test.each(STAT_NAMES)(
    'every block is in exactly one range of %s, and no range is empty',
    (name) => {
      const sizes = rangesOf(name).map((range) => count({ [name]: [range] }));
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(1184);
      expect(Math.min(...sizes)).toBeGreaterThan(20);
    },
  );

  test('ranges of one figure add up, and different figures work together', () => {
    const rich = count({ income: ['4'] });
    expect(rich).toBe(153);
    expect(count({ income: ['0', '4'] })).toBe(rich + count({ income: ['0'] }));
    const filters: BlockFilters = { ...none, stats: { income: ['4'], jobs: ['3', '4'] } };
    const blocks = viewBlocks(model, filters);
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.length).toBeLessThan(rich);
    for (const p of visiblePlaces(model, filters)) {
      expect(model.stats[p.blockId]!.income).toBeGreaterThanOrEqual(200_000);
      expect(model.stats[p.blockId]!.jobs).toBeGreaterThanOrEqual(3000);
    }
  });
});

test('a block without figures matches only "no data"', () => {
  expect(matchesStats({}, undefined)).toBe(true);
  expect(matchesStats({ jobs: ['0'] }, undefined)).toBe(false);
  expect(matchesStats({ income: ['unknown'] }, undefined)).toBe(true);
});
