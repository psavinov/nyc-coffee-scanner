// @vitest-environment node
import { expect, test, vi } from 'vitest';
import { findLocations } from '../find-locations.ts';
import { downloadOsm } from '../find-websites.ts';
import { boroughOptions, CODES, readChains } from './boroughs.ts';

test('the borough decides the folder, unless another one is given', () => {
  expect(boroughOptions({})).toEqual({ borough: 'manhattan', data: 'data' });
  expect(boroughOptions({ borough: 'brooklyn' })).toEqual({
    borough: 'brooklyn',
    data: 'data/brooklyn',
  });
  expect(boroughOptions({ borough: 'brooklyn', data: 'x' }).data).toBe('x');
  expect(() => boroughOptions({ borough: 'bronx' })).toThrow('manhattan or brooklyn or queens');
});

test('all boroughs use the same chains', () => {
  expect(readChains('data/queens')).toEqual(readChains('data'));
  expect(readChains('data/brooklyn')).toEqual(readChains('data'));
});

test('services are asked for the right borough', async () => {
  const get = vi.fn(async (url: string) =>
    url.includes('cityofnewyork')
      ? []
      : { features: [{ geometry: { coordinates: [-73.98, 40.67] } }] },
  );
  const place = {
    id: 'a',
    name: 'a',
    address: '251 5th Ave',
    sources: ['google-maps' as const],
    lat: 40.67,
    lon: -73.98,
    blockId: 'b',
    type: 'regular' as const,
  };
  await findLocations([place], {}, get, 'brooklyn');
  const urls = get.mock.calls.map(([u]) => decodeURIComponent(u.replaceAll('+', ' ')));
  expect(urls[0]).toContain('boro="Brooklyn"');
  expect(urls[1]).toContain('251 5th Ave, Brooklyn, New York, NY');

  const osm = vi.fn(async (_url: string, _options: { body: URLSearchParams }) =>
    Response.json({ elements: [] }),
  );
  await downloadOsm(osm as unknown as typeof fetch, CODES.brooklyn.box);
  expect(osm.mock.calls[0]![1].body.get('data')).toContain('nwr(40.6050,-74.0450');
});
