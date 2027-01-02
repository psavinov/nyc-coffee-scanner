/**
 * Finds websites of places in the chain list, OpenStreetMap and Overture Places.
 * npm run data:websites -- --source <folder with block files> --overture <file.ndjson> [--review <file>]
 *   [--borough brooklyn|queens]
 * docs/monthly-update.md explains how to get the Overture file.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { ChainsFile, WebsitesFile } from '../src/data/types.ts';
import { boroughOptions, CODES, readChains } from './lib/boroughs.ts';
import { readData, today, writeData } from './lib/files.ts';
import { load, type LoadedPlace } from './lib/load.ts';
import {
  cleanUrl,
  domainConfirms,
  findChain,
  matchWebsite,
  pageConfirms,
  type Candidate,
  type Match,
} from './lib/match-website.ts';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const query = (box: string) =>
  `[out:json][timeout:100];nwr(${box})["name"][~"^(website|contact:website)$"~"."];out center tags;`;

interface OsmElement {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags: Record<string, string | undefined>;
}

interface OvertureRow {
  name: string | null;
  websites: string[] | null;
  address: string | null;
  lat: number;
  lon: number;
}

export function fromOsm(elements: OsmElement[]): Candidate[] {
  return elements.flatMap((e) => {
    const t = e.tags;
    const url = cleanUrl(t['website'] ?? t['contact:website'] ?? '');
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    if (!url || !t['name'] || lat === undefined || lon === undefined) return [];
    const address =
      t['addr:housenumber'] && t['addr:street']
        ? `${t['addr:housenumber']} ${t['addr:street']}`
        : null;
    return [{ name: t['name'], url, address, lat, lon, source: 'osm' as const }];
  });
}

export function fromOverture(ndjson: string): Candidate[] {
  return ndjson
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      const r = JSON.parse(line) as OvertureRow;
      const url = (r.websites ?? []).map(cleanUrl).find((u) => u !== null);
      if (!url || !r.name) return [];
      return [
        {
          name: r.name,
          url,
          address: r.address,
          lat: r.lat,
          lon: r.lon,
          source: 'overture' as const,
        },
      ];
    });
}

/** Cells of about 200 m, so that each place is compared only with its surroundings. */
function grid(candidates: Candidate[]) {
  const cells = new Map<string, Candidate[]>();
  const index = (lat: number, lon: number): [number, number] => [
    Math.round(lat / 0.002),
    Math.round(lon / 0.002),
  ];
  for (const c of candidates) {
    const key = index(c.lat, c.lon).join();
    const cell = cells.get(key);
    if (cell) cell.push(c);
    else cells.set(key, [c]);
  }
  return (lat: number, lon: number) => {
    const [a, b] = index(lat, lon);
    return [-1, 0, 1].flatMap((i) =>
      [-1, 0, 1].flatMap((j) => cells.get(`${a + i},${b + j}`) ?? []),
    );
  };
}

/** Overture often joins a neighbour's website to a place. Such links must be confirmed by the page. */
export async function findWebsites(
  places: LoadedPlace[],
  chains: ChainsFile,
  candidates: Candidate[],
  known: WebsitesFile,
  date: string,
  readPage: (url: string) => Promise<string>,
): Promise<{ websites: WebsitesFile; review: string[] }> {
  const open: { p: LoadedPlace; match: Match }[] = [];
  const near = grid(candidates);
  const websites: WebsitesFile = {};
  const review: string[] = [];
  const set = (id: string, url: string, source: 'chain' | 'osm' | 'overture') => {
    const old = known[id];
    websites[id] =
      old?.url === url && old.source === source ? old : { url, source, checkedOn: date };
  };
  for (const p of places) {
    const chain = findChain(p.name, chains);
    if (chain) {
      set(p.id, chain.website, 'chain');
      continue;
    }
    const match = matchWebsite(p, near(p.lat, p.lon));
    if (!match) continue;
    const { url, source } = match.candidate;
    if (match.sure && (source === 'osm' || known[p.id]?.url === url || domainConfirms(p.name, url)))
      set(p.id, url, source);
    else open.push({ p, match });
  }
  const queue = [...open];
  const worker = async () => {
    for (let x = queue.shift(); x; x = queue.shift()) {
      const { p, match } = x;
      const c = match.candidate;
      if (pageConfirms(p.name, await readPage(c.url))) set(p.id, c.url, c.source);
      else
        review.push(
          [p.id, p.type, p.name, p.address, c.name, c.address, c.url, `${match.metres} m`].join(
            '\t',
          ),
        );
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
  return {
    websites: Object.fromEntries(Object.entries(websites).sort(([a], [b]) => (a < b ? -1 : 1))),
    review: review.sort(),
  };
}

/** The text of a page, or an empty text when it cannot be read. */
export async function readPage(url: string, get: typeof fetch = fetch): Promise<string> {
  try {
    const r = await get(url, {
      signal: AbortSignal.timeout(12_000),
      headers: { 'user-agent': 'Mozilla/5.0' },
    });
    return r.ok && /html/.test(r.headers.get('content-type') ?? '') ? await r.text() : '';
  } catch {
    return '';
  }
}

export async function downloadOsm(
  get: typeof fetch = fetch,
  box = CODES.manhattan.box,
): Promise<OsmElement[]> {
  const r = await get(OVERPASS, {
    method: 'POST',
    body: new URLSearchParams({ data: query(box) }),
    signal: AbortSignal.timeout(120_000),
    headers: { 'user-agent': 'osm-website-lookup/1.0' },
  });
  if (!r.ok) throw new Error(`OpenStreetMap: ${r.status}`);
  return ((await r.json()) as { elements: OsmElement[] }).elements;
}

export async function main(argv: string[], get: typeof fetch = fetch, log = console.log) {
  const { values } = parseArgs({
    args: argv,
    options: {
      source: { type: 'string' },
      overture: { type: 'string' },
      review: { type: 'string' },
      borough: { type: 'string' },
      data: { type: 'string' },
    },
  });
  if (!values.source) throw new Error('Give the folder with the block files: --source <folder>');
  const { borough, data } = boroughOptions(values);
  const { places, registry } = load(values.source, data);
  const candidates = [
    ...fromOsm(await downloadOsm(get, CODES[borough].box)),
    ...(values.overture ? fromOverture(readFileSync(values.overture, 'utf8')) : []),
  ];
  const { websites, review } = await findWebsites(
    places,
    readChains(data),
    candidates,
    readData<WebsitesFile>(data, 'websites', 'websites', {}),
    today(),
    (url) => readPage(url, get),
  );
  writeData(data, 'place-ids', registry);
  writeData(data, 'websites', websites);
  if (values.review) writeFileSync(values.review, `${review.join('\n')}\n`);
  for (const type of ['specialty', 'regular', 'other'] as const) {
    const all = places.filter((p) => p.type === type);
    log(`${type}: ${all.filter((p) => websites[p.id]).length} of ${all.length}`);
  }
  log(`${review.length} doubtful matches${values.review ? ` in ${values.review}` : ''}`);
}

if (import.meta.main) await main(process.argv.slice(2));
