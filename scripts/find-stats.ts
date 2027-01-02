/**
 * Collects social and economic figures for every block from public sources.
 * npm run data:stats [-- --borough brooklyn|queens]
 *
 * Income, rent and age come from census tracts of about four blocks and not from the smaller block groups: those
 * have no value for a quarter of Manhattan and a typical margin of error of 46% (tracts: 30% for the income).
 */
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import type { BlocksFile, MetaFile, StatsFile } from '../src/data/types.ts';
import type { Borough } from '../src/data/boroughs.ts';
import { getJson } from './find-locations.ts';
import { Areas, type Position, type Shape } from './lib/areas.ts';
import { boroughOptions, CODES } from './lib/boroughs.ts';
import { readData, writeData } from './lib/files.ts';

/** The periods of the sources. Change them together with the texts `sources.*` of the application. */
export const PERIODS = {
  /** Last year of the five-year American Community Survey. */
  survey: 2024,
  jobs: 2024,
  storefronts: '2025',
  /** A usual month without many holidays. */
  riders: '2026-10',
  /** Newest column of the pedestrian counts. */
  pedestrians: 'may26_pm',
  /** Year and period (3: final) of the property tax roll with the sizes of condominiums. */
  taxRoll: { year: '2027', period: '3' },
  /** Condominiums sold in this period. */
  sales: { from: '2023-12-01', to: '2026-11-30' },
};

const SURVEY = `https://www2.census.gov/programs-surveys/acs/summary_file/${PERIODS.survey}/table-based-SF/data/5YRData/acsdt5y${PERIODS.survey}-`;
const CENSUS =
  'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2020/MapServer/10/query';
const JOBS = `https://lehd.ces.census.gov/data/lodes/LODES8/ny/wac/ny_wac_S000_JT00_${PERIODS.jobs}.csv.gz`;
const CITY = 'https://data.cityofnewyork.us/resource/';
const STATE = 'https://data.ny.gov/resource/';

/** With fewer homes the block is offices, a park or a campus, and the income of the neighbours says nothing. */
const MIN_HOMES = 20;
const MIN_RESIDENTS = 40;
const MIN_SALES = 5;
/** Dollars per square metre. Less is a gift or a part of an apartment, not a market price. */
const MIN_PRICE = 3000;
const MIN_STOREFRONTS = 5;
/** Metres from the border of the block to a subway exit. */
const WALK = 150;
/** The counts are made in the middle of a street, so the blocks on both sides get them. */
const STREET = 25;
/** The survey does not publish exact values above these. */
const TOP = { income: 250_000, rent: 3_500 };
const PAGE = 1000;
const M2_PER_SQ_FT = 0.092903;

type Row = Record<string, string | undefined>;
type Stats = StatsFile[string];
export interface Sources {
  json: (url: string) => Promise<unknown>;
  text: (url: string) => Promise<string>;
}
export interface CensusBlock {
  properties: {
    GEOID: string;
    HU100: number | null;
    POP100: number | null;
    INTPTLAT: string;
    INTPTLON: string;
  };
  geometry: Shape;
}

export const getText = async (url: string): Promise<string> => {
  const r = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  return (url.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8');
};

/** Rows of an open data portal. An empty answer means that the source changed. */
async function rows(json: Sources['json'], url: string, query: Record<string, string>) {
  const params = new URLSearchParams(
    Object.entries({ limit: '300000', ...query }).map(([k, v]) => [`$${k}`, v]),
  );
  const found = (await json(`${url}.json?${params}`)) as Row[];
  if (!found.length) throw new Error(`No data from ${url}`);
  return found;
}

const position = (r: Row, lat = 'latitude', lon = 'longitude'): Position | null =>
  Number(r[lat]) ? [Number(r[lon]), Number(r[lat])] : null;

const add = (map: Map<string, number>, key: string, value: number) =>
  map.set(key, (map.get(key) ?? 0) + value);

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2;
}

/** Values by census tract of a county. Negative values mean "not published". */
export function parseSurvey(text: string, county: string, top = Infinity): Map<string, number> {
  const map = new Map<string, number>();
  for (const [, tract, value] of text.matchAll(
    new RegExp(`^1400000US(36${county}\\d{6})\\|(-?[\\d.]*)\\|`, 'gm'),
  ))
    if (Number(value) > 0) map.set(tract!, Math.min(Number(value), top));
  if (!map.size) throw new Error('The survey has no values: has its format changed?');
  return map;
}

export async function getCensusBlocks(
  json: Sources['json'],
  county: string,
): Promise<CensusBlock[]> {
  const all: CensusBlock[] = [];
  for (;;) {
    const query = new URLSearchParams({
      where: `STATE='36' AND COUNTY='${county}'`,
      outFields: 'GEOID,HU100,POP100,INTPTLAT,INTPTLON',
      outSR: '4326',
      geometryPrecision: '6',
      orderByFields: 'GEOID',
      resultOffset: String(all.length),
      resultRecordCount: String(PAGE),
      f: 'geojson',
    });
    const page = (await json(`${CENSUS}?${query}`)) as { features?: CensusBlock[] };
    if (!page.features) throw new Error('The census did not send any blocks');
    all.push(...page.features);
    if (page.features.length < PAGE) return all;
  }
}

/** Jobs by census block: the first two columns are the block and all jobs. */
export const parseJobs = (text: string, county: string) =>
  new Map(
    [...text.matchAll(new RegExp(`^(36${county}\\d{10}),(\\d+),`, 'gm'))].map(([, block, jobs]) => [
      block!,
      Number(jobs),
    ]),
  );

/** The average of the tracts of a block, by the number of homes or people that the block has in each. */
export function average(
  weights: ReadonlyMap<string, number>,
  values: ReadonlyMap<string, number>,
  min: number,
): number | null {
  let all = 0;
  let known = 0;
  let sum = 0;
  for (const [tract, weight] of weights) {
    const value = values.get(tract);
    all += weight;
    if (value === undefined) continue;
    known += weight;
    sum += weight * value;
  }
  return all >= min && known >= all / 2 ? sum / known : null;
}

async function fromCensus({ json, text }: Sources, areas: Areas, borough: Borough) {
  const { county } = CODES[borough];
  const [census, income, rent, age, jobsByBlock] = await Promise.all([
    getCensusBlocks(json, county),
    text(`${SURVEY}b19013.dat`).then((x) => parseSurvey(x, county, TOP.income)),
    text(`${SURVEY}b25064.dat`).then((x) => parseSurvey(x, county, TOP.rent)),
    text(`${SURVEY}b01002.dat`).then((x) => parseSurvey(x, county)),
    text(JOBS).then((x) => parseJobs(x, county)),
  ]);
  const homes = new Map<string, Map<string, number>>();
  const people = new Map<string, Map<string, number>>();
  const jobs = new Map<string, number>();
  for (const { geometry, properties: p } of census) {
    const tract = p.GEOID.slice(0, 11);
    for (const [id, share] of areas.divide(geometry, [Number(p.INTPTLON), Number(p.INTPTLAT)])) {
      for (const [map, count] of [
        [homes, p.HU100],
        [people, p.POP100],
      ] as const) {
        if (!map.has(id)) map.set(id, new Map());
        if (count) add(map.get(id)!, tract, count * share);
      }
      add(jobs, id, (jobsByBlock.get(p.GEOID) ?? 0) * share);
    }
  }
  const none = new Map<string, number>();
  const round = (x: number | null, to: number) => (x === null ? null : Math.round(x / to) * to);
  return (id: string) => {
    const [h, p] = [homes.get(id) ?? none, people.get(id) ?? none];
    return {
      income: round(average(h, income, MIN_HOMES), 1000),
      rent: round(average(h, rent, MIN_HOMES), 50),
      residents: Math.round([...p.values()].reduce((a, b) => a + b, 0)),
      age: round(average(p, age, MIN_RESIDENTS), 1),
      jobs: Math.round(jobs.get(id) ?? 0),
    };
  };
}

/** Tuesdays to Thursdays of a month, as pairs of the first day and the day after the last. */
export function midweeks(month: string): [string, string][] {
  const found: [string, string][] = [];
  for (let d = new Date(`${month}-01T00:00:00Z`); ; d = new Date(+d + 86_400_000)) {
    const end = new Date(+d + 3 * 86_400_000).toISOString().slice(0, 10);
    const day = d.toISOString().slice(0, 10);
    if (!end.startsWith(month)) return found;
    if (d.getUTCDay() === 2) found.push([day, end]);
  }
}

export interface Stations {
  exits: { id: string; at: Position }[];
  /** People who enter a station on an average day, by the id of the station. */
  riders: Map<string, number>;
}

/** The subway stations of one borough, or of the whole city. */
export async function getStations(json: Sources['json'], borough?: Borough): Promise<Stations> {
  const weeks = midweeks(PERIODS.riders);
  const [exits, ...counts] = await Promise.all([
    rows(json, `${STATE}i9wp-a4ja`, {
      select: 'complex_id,entrance_latitude,entrance_longitude',
      ...(borough && { where: `borough='${CODES[borough].subway}'` }),
    }),
    ...weeks.map(([from, to]) =>
      rows(json, `${STATE}5wq4-mkjj`, {
        select: 'station_complex_id,sum(ridership) as riders',
        where: `${borough ? `borough='${CODES[borough].name}' AND ` : ''}transit_mode='subway' AND transit_timestamp>='${from}T00:00:00' AND transit_timestamp<'${to}T00:00:00'`,
        group: 'station_complex_id',
      }),
    ),
  ]);
  const riders = new Map<string, number>();
  for (const r of counts.flat())
    add(riders, r['station_complex_id']!, Number(r['riders']) / (weeks.length * 3));
  return {
    exits: exits!.flatMap((e) => {
      const at = position(e, 'entrance_latitude', 'entrance_longitude');
      return at ? [{ id: e['complex_id']!, at }] : [];
    }),
    riders,
  };
}

async function fromSubway({ json }: Sources, areas: Areas, borough: Borough) {
  const { exits, riders } = await getStations(json, borough);
  const stations = new Map<string, Set<string>>();
  for (const e of exits)
    for (const id of areas.near(e.at, WALK))
      stations.set(id, (stations.get(id) ?? new Set()).add(e.id));
  return (id: string) => {
    const sum = [...(stations.get(id) ?? [])].reduce((n, s) => n + (riders.get(s) ?? 0), 0);
    return { riders: Math.round(sum / 100) * 100 };
  };
}

async function fromStorefronts({ json }: Sources, areas: Areas, borough: Borough) {
  const found = await rows(json, `${CITY}92iy-9c3n`, {
    select: 'latitude,longitude,vacant_on_12_31',
    where: `borough='${CODES[borough].name.toUpperCase()}' AND reporting_year='${PERIODS.storefronts}' AND vacant_on_12_31 IS NOT NULL`,
  });
  const all = new Map<string, number>();
  const empty = new Map<string, number>();
  for (const r of found) {
    const at = position(r);
    const id = at && areas.find(at);
    if (!id) continue;
    add(all, id, 1);
    // The answers are YES, NO and sometimes Y.
    if (r['vacant_on_12_31']!.startsWith('Y')) add(empty, id, 1);
  }
  return (id: string) => {
    const storefronts = all.get(id) ?? 0;
    return {
      storefronts,
      vacancy:
        storefronts < MIN_STOREFRONTS
          ? null
          : Math.round(((empty.get(id) ?? 0) / storefronts) * 100),
    };
  };
}

/** Sales have no size, and the tax roll has. Both name the tax block and the lot. */
async function fromSales({ json }: Sources, areas: Areas, borough: Borough) {
  const { from, to } = PERIODS.sales;
  const { number: code, lots } = CODES[borough];
  const where = `borough='${code}' AND (building_class_category like '%CONDOS - %APARTMENTS%' OR building_class_category like '15 CONDOS%') AND sale_date>='${from}' AND sale_date<='${to}T23:59:59'`;
  const columns = 'block,lot,sale_price,sale_date';
  const [older, newer, sizes, taxBlocks] = await Promise.all([
    rows(json, `${CITY}w2pb-icbu`, { select: `${columns},latitude,longitude`, where }),
    rows(json, `${CITY}usep-8jbt`, { select: columns, where }),
    rows(json, `${CITY}8y4t-faws`, {
      select: 'block,lot,gross_sqft',
      where: `boro='${code}' AND year='${PERIODS.taxRoll.year}' AND period='${PERIODS.taxRoll.period}' AND lot>='1001' AND lot<='9999' AND gross_sqft>'0'`,
    }),
    rows(json, `${CITY}64uk-42ks`, {
      select: 'block,avg(latitude) as lat,avg(longitude) as lon',
      where: `borough='${lots}' AND latitude IS NOT NULL`,
      group: 'block',
    }),
  ]);
  const key = (r: Row) => `${Number(r['block'])}/${Number(r['lot'])}`;
  const number = (x: string | undefined) => Number((x ?? '').replaceAll(',', ''));
  const size = new Map(sizes.map((r) => [key(r), number(r['gross_sqft']) * M2_PER_SQ_FT]));
  const places = new Map(taxBlocks.map((r) => [Number(r['block']), position(r, 'lat', 'lon')]));
  // The newest sales come without a position. The same building was often sold in before.
  for (const r of older) {
    const at = position(r);
    if (at) places.set(Number(r['block']), at);
  }
  const sales = new Map<string, Row>();
  const packages = new Map<string, number>();
  const pack = (r: Row) => `${r['block']} ${r['sale_date']} ${number(r['sale_price'])}`;
  for (const r of [...older, ...newer]) {
    const id = `${key(r)} ${r['sale_date']?.slice(0, 10)}`;
    if (sales.has(id)) continue;
    sales.set(id, r);
    add(packages, pack(r), 1);
  }
  const prices = new Map<string, number[]>();
  for (const r of sales.values()) {
    const price = number(r['sale_price']);
    const m2 = size.get(key(r)) ?? 0;
    // Storage rooms, and several apartments that were sold together for one price.
    if (m2 < 15 || price / m2 < MIN_PRICE || packages.get(pack(r))! > 1) continue;
    const at = position(r) ?? places.get(Number(r['block']));
    const id = at && areas.find(at);
    if (id) prices.set(id, [...(prices.get(id) ?? []), price / m2]);
  }
  return (id: string) => {
    const found = prices.get(id) ?? [];
    return { condo: found.length < MIN_SALES ? null : Math.round(median(found) / 100) * 100 };
  };
}

async function fromStreets({ json }: Sources, areas: Areas, borough: Borough) {
  const column = PERIODS.pedestrians;
  const found = (await rows(json, `${CITY}cqsj-cfgu`, {
    select: `the_geom,${column}`,
    where: `borough='${CODES[borough].name}' AND ${column} IS NOT NULL`,
  })) as unknown as { the_geom: { coordinates: Position }; [column: string]: unknown }[];
  const people = new Map<string, number>();
  for (const r of found)
    for (const id of areas.near(r.the_geom.coordinates, STREET))
      people.set(id, Math.max(people.get(id) ?? 0, Number(r[column])));
  return (id: string) => ({ pedestrians: people.get(id) ?? null });
}

export async function findStats(
  blocks: BlocksFile,
  sources: Sources,
  borough: Borough = 'manhattan',
): Promise<StatsFile> {
  const areas = new Areas(blocks);
  const [census, subway, storefronts, sales, streets] = await Promise.all([
    fromCensus(sources, areas, borough),
    fromSubway(sources, areas, borough),
    fromStorefronts(sources, areas, borough),
    fromSales(sources, areas, borough),
    fromStreets(sources, areas, borough),
  ]);
  return Object.fromEntries(
    blocks.map(({ id }): [string, Stats] => {
      const { residents, age, jobs, ...money } = census(id);
      return [
        id,
        {
          ...money,
          ...sales(id),
          residents,
          age,
          jobs,
          ...subway(id),
          ...storefronts(id),
          ...streets(id),
        },
      ];
    }),
  );
}

export async function main(
  argv: string[],
  sources: Sources = { json: getJson, text: getText },
  log = console.log,
): Promise<void> {
  const { values } = parseArgs({
    args: argv,
    options: { borough: { type: 'string' }, data: { type: 'string' } },
  });
  const { borough, data } = boroughOptions(values);
  const blocks = readData<BlocksFile>(data, 'blocks');
  const stats = await findStats(blocks, sources, borough);
  const all = Object.values(stats);
  for (const name of Object.keys(all[0]!) as (keyof Stats)[]) {
    const known = all.filter((s) => s[name] !== null && s[name] !== 0).length;
    if (!known) throw new Error(`No block has a value for "${name}": has the source changed?`);
    log(`${name}: ${known} of ${blocks.length} blocks`);
  }
  if (!writeData(data, 'stats', stats)) return log('Nothing changed');
  const updatedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  writeData(data, 'meta', { ...readData<MetaFile>(data, 'meta'), updatedAt });
  log('File written');
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}
