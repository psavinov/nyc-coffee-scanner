/**
 * Replaces positions that came from Google by positions of the city: restaurant permits first, then the city geocoder.
 * npm run data:locate -- --source <folder with block files> [--borough brooklyn|queens]
 */
import { parseArgs } from 'node:util';
import type { LocationsFile, PlaceIdsFile } from '../src/data/types.ts';
import { normaliseAddress } from '../src/logic/text.ts';
import type { Borough } from '../src/data/boroughs.ts';
import { boroughOptions, CODES } from './lib/boroughs.ts';
import { readData, writeData } from './lib/files.ts';
import { distance, type Point } from './lib/geo.ts';
import { load, type LoadedPlace } from './lib/load.ts';

const PERMITS = 'https://data.cityofnewyork.us/resource/43nn-pn8j.json';
const GEOCODER = 'https://geosearch.planninglabs.nyc/v2/search';
/** Farther than this from the listed position, the address was probably understood wrongly. */
const LIMIT = 150;

type Get = (url: string) => Promise<unknown>;

export const needsLocation = (p: Pick<LoadedPlace, 'sources'>) => p.sources.includes('google-maps');

export const getJson: Get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};

export async function permitPositions(get: Get, borough: Borough): Promise<Map<string, Point>> {
  const columns = 'building,street,latitude,longitude';
  const query = new URLSearchParams({
    $select: columns,
    $where: `boro="${CODES[borough].name}"`,
    $group: columns,
    $limit: '50000',
  });
  const rows = (await get(`${PERMITS}?${query}`)) as Record<string, string | undefined>[];
  const map = new Map<string, Point>();
  for (const r of rows) {
    const point = { lat: Number(r['latitude']), lon: Number(r['longitude']) };
    if (r['building'] && r['street'] && point.lat)
      map.set(normaliseAddress(`${r['building']} ${r['street']}`), point);
  }
  return map;
}

async function geocode(address: string, get: Get, borough: Borough): Promise<Point | null> {
  const query = new URLSearchParams({
    text: `${address}, ${CODES[borough].name}, New York, NY`,
    size: '1',
  });
  const r = (await get(`${GEOCODER}?${query}`)) as {
    features?: { geometry: { coordinates: [number, number] } }[];
  };
  const c = r.features?.[0]?.geometry.coordinates;
  return c ? { lat: c[1], lon: c[0] } : null;
}

const round = (x: number) => Math.round(x * 1e6) / 1e6;

export async function findLocations(
  places: LoadedPlace[],
  known: LocationsFile,
  get: Get = getJson,
  borough: Borough = 'manhattan',
): Promise<{ locations: LocationsFile; missing: LoadedPlace[] }> {
  const locations: LocationsFile = {};
  const missing: LoadedPlace[] = [];
  const open: LoadedPlace[] = [];
  for (const p of places.filter(needsLocation)) {
    const old = known[p.id];
    // Places without an address are written by hand with a dash.
    if (old && old.address === (p.address ?? '–')) locations[p.id] = old;
    else open.push(p);
  }
  if (!open.length) return { locations, missing };

  const permits = await permitPositions(get, borough);
  const queue = [...open];
  const worker = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      const address = p.address;
      let source: 'doh' | 'geosearch' = 'doh';
      let point = address ? (permits.get(normaliseAddress(address)) ?? null) : null;
      if (address && (!point || distance(point, p) > LIMIT)) {
        source = 'geosearch';
        point = await geocode(address, get, borough);
      }
      if (address && point && distance(point, p) <= LIMIT)
        locations[p.id] = { lat: round(point.lat), lon: round(point.lon), source, address };
      else missing.push(p);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return {
    locations: Object.fromEntries(Object.entries(locations).sort(([a], [b]) => (a < b ? -1 : 1))),
    missing,
  };
}

export async function main(argv: string[], get: Get = getJson, log = console.log): Promise<void> {
  const { values } = parseArgs({
    args: argv,
    options: {
      source: { type: 'string' },
      borough: { type: 'string' },
      data: { type: 'string' },
    },
  });
  if (!values.source) throw new Error('Give the folder with the block files: --source <folder>');
  const { borough, data } = boroughOptions(values);
  const { places, registry } = load(values.source, data);
  const known = readData<LocationsFile>(data, 'locations', 'locations', {});
  const { locations, missing } = await findLocations(places, known, get, borough);
  writeData(data, 'place-ids', registry satisfies PlaceIdsFile);
  writeData(data, 'locations', locations);
  log(`${Object.keys(locations).length} positions, ${missing.length} missing`);
  for (const p of missing)
    log(`  ${p.id} ${p.name}, ${p.address} (block ${p.blockId}): add it to locations.json by hand`);
}

if (import.meta.main) await main(process.argv.slice(2));
