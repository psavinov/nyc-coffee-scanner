import { expect, test } from 'vitest';
import { normalise, normaliseAddress } from './text.ts';

test('compares names without case, accents and punctuation', () => {
  expect(normalise('Pavé & Joe’s  Café')).toBe('pave and joes cafe');
});

test.each([
  ['1166 Avenue of the Americas', '1166 6 ave'],
  ['1166 6th Ave', '1166 6 ave'],
  ['8 WEST   46 STREET', '8 w 46 st'],
  ['20 Avenue A', '20 avenue a'],
  ['115 Loisaida Ave', '115 avenue c'],
  ['40 Saint Marks Place', '40 st marks pl'],
])('writes the address %s as %s', (address, expected) => {
  expect(normaliseAddress(address)).toBe(expected);
});
