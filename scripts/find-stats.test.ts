// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { BlocksFile } from '../src/data/types.ts';
import {
  average,
  findStats,
  getCensusBlocks,
  getText,
  main,
  median,
  midweeks,
  parseJobs,
  parseSurvey,
  PERIODS,
  type CensusBlock,
  type Sources,
} from './find-stats.ts';
import { Areas, type Position } from './lib/areas.ts';

type Box = [number, number, number, number];
/** x and y are in steps of 0.001 degrees from a corner in Manhattan: about 84 and 111 metres. */
const at = (x: number, y: number): Position => [-73.98 + x / 1000, 40.75 + y / 1000];
const ring = ([x1, y1, x2, y2]: Box) => [at(x1, y1), at(x2, y1), at(x2, y2), at(x1, y2)];
const A = '36061000100';
const B = '36061000200';
const real = JSON.parse(readFileSync('data/blocks.json', 'utf8')) as BlocksFile;
const blocks = [
  { ...real[0]!, id: 'a_b_c', corners: ring([0, 0, 1, 1]) },
  { ...real[0]!, id: 'd_e_f', corners: ring([1, 0, 2, 1]) },
];
const census = (tract: string, homes: number, people: number, box: Box): CensusBlock => ({
  properties: {
    GEOID: `${tract}1000`,
    HU100: homes,
    POP100: people,
    INTPTLAT: '+40.7505',
    INTPTLON: '-73.9795',
  },
  geometry: { type: 'Polygon', coordinates: [ring(box)] },
});
const survey = (a: number, b: number) =>
  `GEO_ID|E|M\n0500000US36061|9|1\n1400000US${A}|${a}|9\n1400000US${B}|${b}|-3\n1400000US36047000100|7|1\n`;

afterEach(() => vi.unstubAllGlobals());

describe('areas', () => {
  const areas = new Areas(blocks);
  const divide = (...boxes: Box[]) =>
    [...areas.divide({ type: 'Polygon', coordinates: boxes.map(ring) }, at(0.5, 0.5))].map(
      ([id, share]) => [id, Math.round(share * 100)],
    );

  test('find the block of a position, and blocks near it', () => {
    expect(areas.find(at(0.5, 0.5))).toBe('a_b_c');
    expect(areas.find(at(5, 5))).toBeUndefined();
    expect(areas.near(at(0.5, 0.5), 10)).toEqual(['a_b_c']);
    expect(areas.near(at(0.95, 0.5), 10)).toEqual(['a_b_c', 'd_e_f']);
    // 0.5 steps north of the blocks are about 56 metres.
    expect(areas.near(at(0.2, 1.5), 50)).toEqual([]);
    expect(areas.near(at(0.2, 1.5), 60)).toEqual(['a_b_c']);
  });

  test('divide a shape, without slivers', () => {
    expect(divide([0, 0, 2, 1])).toEqual([
      ['a_b_c', 50],
      ['d_e_f', 50],
    ]);
    expect(divide([0, 0, 1.05, 1])).toEqual([['a_b_c', 95]]);
  });

  test('divide shapes with holes, with several parts and very narrow ones', () => {
    expect(divide([0, 0, 2, 1], [1, 0, 2, 1])).toEqual([['a_b_c', 100]]);
    expect(divide([0, 0, 1, 0])).toEqual([['a_b_c', 100]]);
    const parts = areas.divide(
      { type: 'MultiPolygon', coordinates: [[ring([0, 0, 1, 1])], [ring([1, 0, 2, 1])]] },
      at(0, 0),
    );
    expect([...parts.keys()]).toEqual(['a_b_c', 'd_e_f']);
  });
});

test('median', () => {
  expect(median([3, 1, 2])).toBe(2);
  expect(median([4, 1, 2, 3])).toBe(2.5);
});

test('reads only tracts of Manhattan with a value, and cuts the top', () => {
  expect([...parseSurvey(survey(40_000, 250_001), '061', 250_000)]).toEqual([
    [A, 40_000],
    [B, 250_000],
  ]);
  expect([...parseSurvey(survey(38.5, -666_666_666), '061')]).toEqual([[A, 38.5]]);
  expect(() => parseSurvey('x', '061')).toThrow(/format/);
});

test('averages need enough homes, most of them with a value', () => {
  const values = new Map([
    ['a', 10],
    ['b', 20],
  ]);
  const of = (weights: Record<string, number>) =>
    average(new Map(Object.entries(weights)), values, 20);
  expect(of({ a: 30, b: 10 })).toBe(12.5);
  expect(of({ a: 19 })).toBeNull();
  expect(of({ a: 40, x: 60 })).toBeNull();
  expect(of({ a: 60, x: 40 })).toBe(10);
  expect(of({})).toBeNull();
});

test('jobs by census block of Manhattan', () => {
  const text = `w_geocode,C000,CA01\n${A}1000,12,3\n360470001001000,5,1\n`;
  expect([...parseJobs(text, '061')]).toEqual([[`${A}1000`, 12]]);
});

test('Tuesdays to Thursdays of a month', () => {
  expect(midweeks('2026-10')).toEqual([
    ['2026-10-06', '2026-10-09'],
    ['2026-10-13', '2026-10-16'],
    ['2026-10-20', '2026-10-23'],
    ['2026-10-27', '2026-10-30'],
  ]);
});

test('reads all pages of the census', async () => {
  const page = (n: number) => ({
    features: Array.from({ length: n }, () => census(A, 1, 1, [0, 0, 1, 1])),
  });
  const json = vi.fn().mockResolvedValueOnce(page(1000)).mockResolvedValueOnce(page(3));
  expect(await getCensusBlocks(json, '061')).toHaveLength(1003);
  expect(json.mock.calls[1]![0]).toContain('resultOffset=1000');
  await expect(getCensusBlocks(async () => ({ error: {} }), '061')).rejects.toThrow(/did not send/);
});

const where = (x: number, y: number) => {
  const [longitude, latitude] = at(x, y);
  return { latitude: String(latitude), longitude: String(longitude) };
};
const sale = (lot: number, price: number, day = lot % 28) => ({
  block: '10',
  lot: String(lot),
  sale_price: String(price),
  sale_date: `2025-01-${String(day + 1).padStart(2, '0')}T00:00:00.000`,
});
/** 1000 square feet are 92.9 square metres. */
const LOTS = [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009];
const answers: Record<string, unknown[]> = {
  'i9wp-a4ja': [
    { complex_id: '1', entrance_latitude: '40.7505', entrance_longitude: '-73.9795' },
    { complex_id: '1', entrance_latitude: '40.7506', entrance_longitude: '-73.9795' },
    { complex_id: '2', entrance_latitude: '40.7505', entrance_longitude: '-73.9765' },
    { complex_id: '3' },
  ],
  '5wq4-mkjj': [
    { station_complex_id: '1', riders: '30000' },
    { station_complex_id: '2', riders: '6000' },
  ],
  '92iy-9c3n': [
    ...['YES', 'Y', 'NO', 'NO', 'NO'].map((x) => ({ ...where(0.5, 0.5), vacant_on_12_31: x })),
    { ...where(1.5, 0.5), vacant_on_12_31: 'YES' },
    { ...where(9, 9), vacant_on_12_31: 'YES' },
    { vacant_on_12_31: 'YES' },
  ],
  'w2pb-icbu': [
    ...[1, 2, 3, 4].map((n) => ({ ...sale(1000 + n, n * 1_000_000), ...where(0.5, 0.5) })),
    // Two apartments for one price, a gift, and one without a size.
    { ...sale(1006, 9_000_000, 20), ...where(0.5, 0.5) },
    { ...sale(1007, 9_000_000, 20), ...where(0.5, 0.5) },
    { ...sale(1008, 1000), ...where(0.5, 0.5) },
    { ...sale(1999, 9_000_000), ...where(0.5, 0.5) },
  ],
  // The same sale again, and a new one without a position.
  'usep-8jbt': [sale(1001, 1_000_000), { ...sale(1005, 5_000_000), sale_price: '5,000,000' }],
  '8y4t-faws': LOTS.map((lot) => ({ block: '10', lot: String(lot), gross_sqft: '1000' })),
  '64uk-42ks': [{ block: '10', lat: '40.7505', lon: '-73.9785' }],
  'cqsj-cfgu': [
    { the_geom: { coordinates: at(1, 0.5) }, [PERIODS.pedestrians]: '5432' },
    { the_geom: { coordinates: at(0.9, 0.5) }, [PERIODS.pedestrians]: '100' },
  ],
};
const sources: Sources = {
  json: async (url) => {
    if (url.includes('tigerweb'))
      return {
        features: [census(A, 300, 600, [0, 0, 0.5, 1]), census(B, 100, 200, [0.5, 0, 1, 1])],
      };
    return answers[/resource\/([\w-]+)\.json/.exec(url)![1]!];
  },
  text: async (url) => {
    if (url.includes('b19013')) return survey(40_000, 250_001);
    if (url.includes('b25064')) return survey(2000, 3501);
    if (url.includes('b01002')) return survey(30.2, 50);
    return `${A}1000,120,1\n${B}1000,30,1\n`;
  },
};

test('puts all sources together', async () => {
  const stats = await findStats(blocks, sources);
  expect(stats['a_b_c']).toEqual({
    income: 93_000,
    rent: 2400,
    // The middle one of five sales: 3,000,000 for 92.9 square metres.
    condo: 32_300,
    residents: 800,
    age: 35,
    jobs: 150,
    // Station 2 is too far away. Two exits of one station count once.
    riders: 10_000,
    storefronts: 5,
    vacancy: 40,
    pedestrians: 5432,
  });
  expect(stats['d_e_f']).toEqual({
    income: null,
    rent: null,
    condo: null,
    residents: 0,
    age: null,
    jobs: 0,
    riders: 12_000,
    storefronts: 1,
    vacancy: null,
    pedestrians: 5432,
  });
});

test('writes the file once, and stops when a source is empty', async () => {
  const data = mkdtempSync(join(tmpdir(), 'ncs-'));
  writeFileSync(join(data, 'blocks.json'), JSON.stringify(blocks));
  const meta = JSON.parse(readFileSync('data/meta.json', 'utf8')) as { updatedAt: string };
  writeFileSync(
    join(data, 'meta.json'),
    JSON.stringify({ ...meta, updatedAt: '2020-01-01T00:00:00Z' }),
  );
  const log = vi.fn();
  await main(['--data', data], sources, log);
  expect(log.mock.calls.flat()).toContain('income: 1 of 2 blocks');
  expect(log).toHaveBeenLastCalledWith('File written');
  expect(readFileSync(join(data, 'meta.json'), 'utf8')).not.toContain('2020-01-01');
  await main(['--data', data], sources, log);
  expect(log).toHaveBeenLastCalledWith('Nothing changed');

  const without = (id: string, rows: unknown[]): Sources => ({
    ...sources,
    json: async (url) => (url.includes(id) ? rows : sources.json(url)),
  });
  await expect(main(['--data', data], without('92iy', []), log)).rejects.toThrow(/No data from/);
  const far = [{ ...where(9, 9), vacant_on_12_31: 'NO' }];
  await expect(main(['--data', data], without('92iy', far), log)).rejects.toThrow(/"storefronts"/);
});

test('downloads text, also compressed', async () => {
  vi.stubGlobal(
    'fetch',
    async (url: string) => new Response(url.endsWith('.gz') ? gzipSync('ok') : 'ok'),
  );
  expect(await getText('https://example.com/a')).toBe('ok');
  expect(await getText('https://example.com/a.gz')).toBe('ok');
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  await expect(getText('https://example.com')).rejects.toThrow(/404/);
});
