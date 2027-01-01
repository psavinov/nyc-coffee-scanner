/**
 * Estimates the median household income of every block from the American Community Survey of the US Census Bureau.
 * npm run data:income
 *
 * Census tracts are used and not the smaller block groups: those have no value for a quarter of Manhattan, and a
 * typical margin of error of 46% (tracts: 30%). A tract is about four blocks of the application. Where a block lies
 * in several tracts, each tract counts by the number of homes that the block has in it.
 */
import { parseArgs } from 'node:util';
import type { Block, BlocksFile, IncomeFile } from '../src/data/types.ts';
import { getJson } from './find-locations.ts';
import { readData, writeData } from './lib/files.ts';
import { isInside } from './lib/neighbourhoods.ts';

/** The last year of the five-year survey. Change it together with the texts `sources.acs`. */
const YEAR = 2024;
const SURVEY = `https://www2.census.gov/programs-surveys/acs/summary_file/${YEAR}/table-based-SF/data/5YRData/acsdt5y${YEAR}-b19013.dat`;
const HOMES =
  'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2020/MapServer/10/query';
const PAGE = 1000;
/** With fewer homes the block is offices, a park or a campus, and the income of the neighbours says nothing. */
const MIN_HOMES = 20;
/** The survey does not publish exact values above this. */
const TOP = 250_000;
/** Points in each direction that show how a census block is divided between our blocks. */
const GRID = 20;
/** A smaller part of a census block is only a border drawn on the other side of the street. */
const MIN_SHARE = 0.1;

type Ring = [number, number][];
export interface CensusBlock {
  properties: { GEOID: string; HU100: number | null; INTPTLAT: string; INTPTLON: string };
  geometry:
    { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };
}

export const getText = async (url: string): Promise<string> => {
  const r = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
};

/** Median household income by census tract of Manhattan. Negative values mean "not published". */
export function parseSurvey(text: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const [, tract, value] of text.matchAll(/^1400000US(36061\d{6})\|(-?\d*)\|/gm))
    if (Number(value) > 0) map.set(tract!, Math.min(Number(value), TOP));
  return map;
}

export async function getCensusBlocks(get = getJson): Promise<CensusBlock[]> {
  const all: CensusBlock[] = [];
  for (;;) {
    const query = new URLSearchParams({
      where: "STATE='36' AND COUNTY='061'",
      outFields: 'GEOID,HU100,INTPTLAT,INTPTLON',
      outSR: '4326',
      geometryPrecision: '6',
      orderByFields: 'GEOID',
      resultOffset: String(all.length),
      resultRecordCount: String(PAGE),
      f: 'geojson',
    });
    const page = (await get(`${HOMES}?${query}`)) as { features?: CensusBlock[] };
    if (!page.features) throw new Error('The census did not send any blocks');
    all.push(...page.features);
    if (page.features.length < PAGE) return all;
  }
}

/** Evenly spread points inside the census block; its official inner point when it is very narrow. */
function pointsOf({ geometry, properties }: CensusBlock): [number, number][] {
  const rings = geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat();
  const xs = rings.flat().map((p) => p[0]);
  const ys = rings.flat().map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [dx, dy] = [(Math.max(...xs) - x) / GRID, (Math.max(...ys) - y) / GRID];
  const points: [number, number][] = [];
  for (let i = 0.5; i < GRID; i++)
    for (let j = 0.5; j < GRID; j++) {
      const p: [number, number] = [x + i * dx, y + j * dy];
      // Inside an odd number of rings: in the outline and not in a hole.
      if (rings.filter((r) => isInside(p, r)).length % 2) points.push(p);
    }
  return points.length ? points : [[Number(properties.INTPTLON), Number(properties.INTPTLAT)]];
}

export function estimateIncome(
  blocks: Pick<Block, 'id' | 'corners'>[],
  census: CensusBlock[],
  income: ReadonlyMap<string, number>,
): IncomeFile {
  const areas = blocks.map((b) => {
    const xs = b.corners.map((c) => c[0]!);
    const ys = b.corners.map((c) => c[1]!);
    const box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
    return { ...b, box, homes: new Map<string, number>() };
  });
  for (const c of census) {
    const homes = c.properties.HU100 ?? 0;
    if (!homes) continue;
    const tract = c.properties.GEOID.slice(0, 11);
    const points = pointsOf(c);
    const hits = new Map<(typeof areas)[number], number>();
    for (const p of points) {
      const area = areas.find(
        ({ box: [west, east, south, north], corners }) =>
          p[0] >= west && p[0] <= east && p[1] >= south && p[1] <= north && isInside(p, corners),
      );
      if (area) hits.set(area, (hits.get(area) ?? 0) + 1);
    }
    for (const [area, count] of hits) {
      const share = count / points.length;
      if (share >= MIN_SHARE) area.homes.set(tract, (area.homes.get(tract) ?? 0) + homes * share);
    }
  }
  return Object.fromEntries(
    areas.map(({ id, homes }) => {
      let all = 0;
      let known = 0;
      let sum = 0;
      for (const [tract, count] of homes) {
        const value = income.get(tract);
        all += count;
        if (value === undefined) continue;
        known += count;
        sum += count * value;
      }
      const isKnown = all >= MIN_HOMES && known >= all / 2;
      return [id, isKnown ? Math.round(sum / known / 1000) * 1000 : null];
    }),
  );
}

export async function main(
  argv: string[],
  get = getJson,
  text = getText,
  log = console.log,
): Promise<void> {
  const { values } = parseArgs({
    args: argv,
    options: { data: { type: 'string', default: 'data' } },
  });
  const blocks = readData<BlocksFile>(values.data, 'blocks');
  const [survey, census] = await Promise.all([text(SURVEY), getCensusBlocks(get)]);
  const income = estimateIncome(blocks, census, parseSurvey(survey));
  const known = Object.values(income).filter((x) => x !== null).length;
  if (!known) throw new Error('No block has an income: has the format of the census changed?');
  const changed = writeData(values.data, 'income', income);
  log(
    `${known} blocks with income, ${blocks.length - known} without. ${changed ? 'File written: build the data again' : 'Nothing changed'}`,
  );
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}
