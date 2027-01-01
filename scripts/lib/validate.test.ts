// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { generateTypes } from '../generate-types.ts';
import { validate } from './validate.ts';

const id = '9b2f6c1a-0d7e-4c43-8a55-2f1f6f1f7a10';
const place = {
  id,
  name: 'Matto Espresso',
  type: 'regular',
  address: '8 W 46th St',
  blockId: '045-047_5th-Ave_6th-Ave',
  location: { lat: 40.756182, lon: -73.979782 },
  sources: ['google-maps', 'doh'],
  website: 'https://example.com/',
};
const block = {
  id: '045-047_5th-Ave_6th-Ave',
  streets: { south: 'W 45th St', north: 'W 47th St', west: '6th Ave', east: '5th Ave' },
  neighbourhoodId: 'midtown',
  areaM2: 49500,
  medianIncome: 153000,
  centre: { lat: 40.756715, lon: -73.980638 },
  corners: [
    [-73.982712, 40.756771],
    [-73.979489, 40.755414],
    [-73.978557, 40.756659],
    [-73.981797, 40.758016],
  ],
  subway: {
    exits: 2,
    stations: [{ name: '47-50 Sts', lines: ['B', 'D'], exits: 2, throughBuilding: 0 }],
    path: null,
  },
  bus: {
    stops: 1,
    items: [{ name: '5 Av / W 46 St', count: 1, routes: ['M4'], expressRoutes: [] }],
  },
  offices: [{ name: '1166 6th Ave', address: null, areaM2: 111900 }],
  shopping: [],
};

describe('schemas', () => {
  test('accept correct data', () => {
    expect(validate('places', [place, { ...place, address: null, website: null }])).toHaveLength(2);
    expect(validate('blocks', [block])).toHaveLength(1);
  });

  test.each([
    ['an unknown field', { extra: 1 }],
    ['a wrong type', { type: 'bar' }],
    ['a wrong id', { id: '1' }],
    ['an empty name', { name: '' }],
    ['a position outside Manhattan', { location: { lat: 41, lon: -73.9 } }],
    ['a website without http', { website: 'javascript:alert(1)' }],
    ['no source', { sources: [] }],
    ['a wrong block id', { blockId: 'x' }],
  ])('reject a place with %s', (_name, change) => {
    expect(() => validate('places', [{ ...place, ...change }])).toThrow(/places\.json: \/0/);
  });

  test.each([
    ['three corners', { corners: block.corners.slice(1) }],
    ['a negative number of exits', { subway: { ...block.subway, exits: -1 } }],
    ['a missing neighbourhood', { neighbourhoodId: undefined }],
  ])('reject a block with %s', (_name, change) => {
    expect(() =>
      validate('blocks', [JSON.parse(JSON.stringify({ ...block, ...change }))]),
    ).toThrow();
  });

  test('the types in the source folder are up to date', async () => {
    expect(readFileSync('src/data/types.ts', 'utf8')).toBe(await generateTypes('data/schema'));
  });
});
