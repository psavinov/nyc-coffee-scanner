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

test.each([
  ['134 1 2 E 62 St', '134 1/2 E 62nd St'],
  ['10036 326 W 47 St', '326 W 47th St'],
  ['5 W 11 St', '5 W 11th St'],
  ['5 W 21 St Lbby', '5 W 21st St Lbby'],
  ['5 W 83 St', '5 W 83rd St'],
])('repairs the address %s', (address, expected) => {
  expect(cleanPlace({ ...place, address }).address).toBe(expected);
});
