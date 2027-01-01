// @vitest-environment node
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import type { LocationsFile } from '../src/data/types.ts';
import { findLocations, getJson, main, needsLocation } from './find-locations.ts';
import type { LoadedPlace } from './lib/load.ts';

const place = (
  id: string,
  address: string | null,
  sources: LoadedPlace['sources'] = ['google-maps'],
) =>
  ({
    id,
    name: id,
    address,
    sources,
    lat: 40.75,
    lon: -73.98,
    blockId: 'b',
    type: 'regular',
    isHotel: false,
  }) satisfies LoadedPlace;

const permits = [
  { building: '8', street: 'WEST   46 STREET', latitude: '40.7501', longitude: '-73.98' },
  { building: '1', street: 'FAR STREET', latitude: '40.79', longitude: '-73.98' },
  { building: '2', street: 'EMPTY STREET' },
];
const get = vi.fn(async (url: string) => {
  if (url.includes('cityofnewyork')) return permits;
  if (url.includes('Nowhere')) return { features: [] };
  return { features: [{ geometry: { coordinates: [-73.9801, 40.7502] } }] };
});

test('uses permits first, then the geocoder, and reports the rest', async () => {
  const { locations, missing } = await findLocations(
    [
      place('a', '8 W 46th St'),
      place('b', '1 Far St'),
      place('c', '5 Nowhere'),
      place('d', null),
      place('e', '1 X St', ['doh']),
    ],
    {},
    get,
  );
  expect(locations['a']).toEqual({
    lat: 40.7501,
    lon: -73.98,
    source: 'doh',
    address: '8 W 46th St',
  });
  expect(locations['b']?.source).toBe('geosearch');
  expect(missing.map((p) => p.id).sort()).toEqual(['c', 'd']);
  expect(needsLocation(place('e', 'x', ['osm']))).toBe(false);
});

test('known positions are kept without a request while the address is the same', async () => {
  const known: LocationsFile = { a: { lat: 40.7, lon: -73.9, source: 'manual', address: 'x' } };
  get.mockClear();
  expect((await findLocations([place('a', 'x')], known, get)).locations).toEqual(known);
  expect(get).not.toHaveBeenCalled();
});

test('the command writes both files', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'ncs-'));
  const log = vi.fn();
  const nothing = async (url: string) => (url.includes('cityofnewyork') ? [] : { features: [] });
  await main(['--source', 'tests/fixtures/blocks', '--data', folder], nothing, log);
  expect(JSON.parse(readFileSync(join(folder, 'place-ids.json'), 'utf8'))).toHaveLength(33);
  expect(log.mock.calls[0]?.[0]).toMatch(/^0 positions, \d+ missing/);
  await expect(main([], nothing, log)).rejects.toThrow('--source');
});

test('a failed request is an error', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
  await expect(getJson('https://x.test')).rejects.toThrow('503');
  vi.stubGlobal('fetch', async () => Response.json([1]));
  expect(await getJson('https://x.test')).toEqual([1]);
  vi.unstubAllGlobals();
});
