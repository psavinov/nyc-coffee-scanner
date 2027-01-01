// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import {
  estimateIncome,
  getCensusBlocks,
  getText,
  main,
  parseSurvey,
  type CensusBlock,
} from './find-income.ts';

type Box = [number, number, number, number];
/** A rectangle; x and y are in steps of 0.001 degrees from a corner in Manhattan. */
const ring = ([x1, y1, x2, y2]: Box) =>
  [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ].map(([x, y]): [number, number] => [-73.98 + x! / 1000, 40.75 + y! / 1000]);
const census = (tract: string, homes: number | null, ...rings: Box[]): CensusBlock => ({
  properties: { GEOID: `${tract}1000`, HU100: homes, INTPTLAT: '+40.7505', INTPTLON: '-73.9795' },
  geometry: { type: 'Polygon', coordinates: rings.map(ring) },
});
const [A, B, EMPTY] = ['36061000100', '36061000200', '36061000300'];
const survey = `GEO_ID|B19013_E001|B19013_M001
0500000US36061|103931|1490
1400000US${A}|40000|9000
1400000US${B}|250001|-333333333
1400000US${EMPTY}|-666666666|-222222222
1400000US36047000100|70000|1
1500000US${A}1|99000|1
`;
const income = parseSurvey(survey);
const blocks = [
  { id: 'a_b_c', corners: ring([0, 0, 1, 1]) },
  { id: 'd_e_f', corners: ring([1, 0, 2, 1]) },
];
const estimate = (...c: CensusBlock[]) => Object.values(estimateIncome(blocks, c, income));

afterEach(() => vi.unstubAllGlobals());

test('reads only tracts of Manhattan with a value, and cuts the top', () => {
  expect([...income]).toEqual([
    [A, 40_000],
    [B, 250_000],
  ]);
});

test('weights tracts by homes', () => {
  expect(estimate(census(A, 300, [0, 0, 0.5, 1]), census(B, 100, [0.5, 0, 1, 1]))).toEqual([
    93_000,
    null,
  ]);
});

test('divides a census block between the blocks that it covers, without slivers', () => {
  expect(estimate(census(A, 100, [0, 0, 2, 1]))).toEqual([40_000, 40_000]);
  expect(estimate(census(A, 1000, [0, 0, 1.05, 1]))).toEqual([40_000, null]);
});

test('few homes, or mostly homes without a value, mean no data', () => {
  expect(estimate(census(A, 19, [0, 0, 1, 1]), census(B, null, [0, 0, 1, 1]))[0]).toBeNull();
  expect(estimate(census(A, 40, [0, 0, 1, 1]), census(EMPTY, 60, [0, 0, 1, 1]))[0]).toBeNull();
  expect(estimate(census(A, 60, [0, 0, 1, 1]), census(EMPTY, 40, [0, 0, 1, 1]))[0]).toBe(40_000);
});

test('holes, several parts and very narrow shapes', () => {
  // The whole second block is a hole.
  expect(estimate(census(A, 100, [0, 0, 3, 1], [1, 0, 2, 1]))).toEqual([40_000, null]);
  const parts: CensusBlock = {
    ...census(A, 100),
    geometry: { type: 'MultiPolygon', coordinates: [[ring([0, 0, 1, 1])], [ring([1, 0, 2, 1])]] },
  };
  expect(estimate(parts)).toEqual([40_000, 40_000]);
  // Without an inner point of the grid, the official point counts.
  expect(estimate(census(A, 100, [0, 0, 1, 0]))).toEqual([40_000, null]);
});

test('reads all pages of the census', async () => {
  const page = (n: number) => ({ features: Array.from({ length: n }, () => census(A, 1)) });
  const get = vi.fn().mockResolvedValueOnce(page(1000)).mockResolvedValueOnce(page(3));
  expect(await getCensusBlocks(get)).toHaveLength(1003);
  expect(get.mock.calls[1]![0]).toContain('resultOffset=1000');
  await expect(getCensusBlocks(async () => ({ error: {} }))).rejects.toThrow(/did not send/);
});

test('writes the file once, and stops when the format changed', async () => {
  const data = mkdtempSync(join(tmpdir(), 'ncs-'));
  const all = JSON.parse(readFileSync('data/blocks.json', 'utf8')) as { corners: number[][] }[];
  const block = { ...all[0]!, corners: ring([0, 0, 1, 1]) };
  writeFileSync(join(data, 'blocks.json'), JSON.stringify([block]));
  const get = async () => ({ features: [census(A, 100, [0, 0, 1, 1])] });
  const log = vi.fn();
  await main(['--data', data], get, async () => survey, log);
  await main(['--data', data], get, async () => survey, log);
  expect(log.mock.calls.flat()).toEqual([
    '1 blocks with income, 0 without. File written: build the data again',
    '1 blocks with income, 0 without. Nothing changed',
  ]);
  expect(readFileSync(join(data, 'income.json'), 'utf8')).toContain(': 40000');
  await expect(main(['--data', data], get, async () => 'x', log)).rejects.toThrow(/No block/);
});

test('a failed download is an error', async () => {
  vi.stubGlobal('fetch', async () => new Response('ok'));
  expect(await getText('https://example.com')).toBe('ok');
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
  await expect(getText('https://example.com')).rejects.toThrow(/404/);
});
