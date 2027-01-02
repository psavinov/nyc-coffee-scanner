import { expect, test } from 'vitest';
import { bestOf } from './compare.ts';

test('marks the best values, if there is a difference', () => {
  expect(bestOf([1, 3, 3], 'high')).toEqual([false, true, true]);
  expect(bestOf([1, 3, null], 'low')).toEqual([true, false, false]);
  expect(bestOf([2, 2], 'high')).toEqual([false, false]);
  expect(bestOf([2, null], 'high')).toEqual([false, false]);
  expect(bestOf([null, null], 'low')).toEqual([false, false]);
});
