// @vitest-environment node
import { expect, test } from 'vitest';
import { cleanPlace, normalise, normaliseAddress } from './clean-place.ts';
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
