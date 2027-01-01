// @vitest-environment node
import { expect, test } from 'vitest';
import { cleanPlace } from './clean-place.ts';
import type { ParsedPlace } from './parse-block.ts';

const place: ParsedPlace = {
  name: 'X',
  type: 'other',
  address: '1 E 1st St',
  lat: 40.7,
  lon: -73.9,
  sources: ['doh'],
};

test.each([
  ['Hilton Garden Inn (hotel, food service on site)', 'Hilton Garden Inn', true],
  ['The Jane (hotel)', 'The Jane', true],
  ['Blue Bottle (Chelsea)', 'Blue Bottle (Chelsea)', false],
  ['Hotel Chelsea', 'Hotel Chelsea', false],
])('cleans the name %s', (name, clean, isHotel) => {
  expect(cleanPlace({ ...place, name })).toMatchObject({ name: clean, isHotel });
});

test('an empty address becomes null', () => {
  expect(cleanPlace({ ...place, address: '' }).address).toBeNull();
  expect(cleanPlace({ ...place, address: '–' }).address).toBeNull();
  expect(cleanPlace(place).address).toBe('1 E 1st St');
});
