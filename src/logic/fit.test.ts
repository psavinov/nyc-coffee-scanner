import { expect, test } from 'vitest';
import { brooklynModel, queensModel, realModel } from '../../tests/real-data.ts';
import type { Model } from '../data/model.ts';
import { CONCEPTS, ranker, scoreBlocks } from './fit.ts';

test('ranks by the share of lower values', () => {
  const rank = ranker([0, 0, 10, 20, null]);
  expect([0, 10, 20].map(rank)).toEqual([0, 2 / 3, 1]);
  expect(rank(null)).toBe(0.5);
  expect(ranker([7])(7)).toBe(0);
});

test('more customers and fewer coffee shops give a better score', () => {
  const walk = (riders: number, regular: number) => ({
    riders,
    regular,
    specialty: 0,
    jobs: 100,
    residents: 100,
  });
  const walks = { a: walk(9000, 9), b: walk(9000, 0), c: walk(100, 0), d: walk(99_000, 0) };
  const stats = Object.fromEntries(
    Object.keys(walks).map((id) => [id, { income: null, storefronts: id === 'd' ? 0 : 5 }]),
  );
  const blocks = Object.keys(walks).map((id) => ({ id }));
  const scores = scoreBlocks({ blocks, walks, stats } as unknown as Model, 'commuter');
  expect(scores.get('b')).toBeGreaterThan(scores.get('a')!);
  expect(scores.get('a')).toBeGreaterThan(scores.get('c')!);
  // Nothing can be rented there.
  expect(scores.get('d')).toBeNull();
});

test.each([realModel, brooklynModel, queensModel])('scores all blocks of $borough', (model) => {
  for (const concept of CONCEPTS) {
    const scores = scoreBlocks(model, concept);
    expect(scores.size).toBe(model.blocks.length);
    const known = [...scores.values()].filter((x) => x !== null);
    expect(known.length).toBeGreaterThan(model.blocks.length * 0.6);
    expect(Math.min(...known)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...known)).toBeLessThanOrEqual(100);
    expect(Math.max(...known)).toBeGreaterThan(85);
  }
});
