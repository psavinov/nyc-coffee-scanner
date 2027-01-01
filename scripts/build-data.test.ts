// @vitest-environment node
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { BlocksFile, LocationsFile, MetaFile, PlacesFile } from '../src/data/types.ts';
import { build, main, verifyFolder } from './build-data.ts';
import { needsLocation } from './find-locations.ts';
import { toJson } from './lib/files.ts';
import { load } from './lib/load.ts';

let root: string;
let source: string;
let data: string;
const log = vi.fn();
const read = (file: string) => readFileSync(join(data, file), 'utf8');
const places = () => JSON.parse(read('places.json')) as PlacesFile;
const meta = () => JSON.parse(read('meta.json')) as MetaFile;
const output = () => log.mock.calls.flat().join('\n');

/** City positions for all places that need one. */
function locate() {
  const { places: loaded, registry } = load(source, data);
  writeFileSync(join(data, 'place-ids.json'), toJson(registry));
  const locations: LocationsFile = {};
  for (const p of loaded.filter(needsLocation))
    locations[p.id] = { lat: p.lat + 0.0001, lon: p.lon, source: 'doh', address: p.address ?? '–' };
  writeFileSync(join(data, 'locations.json'), toJson(locations));
}

beforeEach(() => {
  log.mockClear();
  root = mkdtempSync(join(tmpdir(), 'ncs-'));
  source = join(root, 'blocks');
  data = join(root, 'data');
  cpSync('tests/fixtures/blocks', source, { recursive: true });
  cpSync('data/neighbourhoods.json', join(data, 'neighbourhoods.json'));
  cpSync('data/chains.json', join(data, 'chains.json'));
});

/** The same income for all blocks of the fixtures. */
const writeIncome = (income: number | null) => {
  const ids = (JSON.parse(read('blocks.json')) as BlocksFile).map((b) => b.id);
  writeFileSync(
    join(data, 'income.json'),
    JSON.stringify(Object.fromEntries(ids.map((id) => [id, income]))),
  );
};

const change = (file: string, from: string, to: string) => {
  const path = join(source, file);
  const text = readFileSync(path, 'utf8');
  expect(text).toContain(from);
  writeFileSync(path, text.replaceAll(from, to));
};
const BLOCK = '045-047_5th-Ave_6th-Ave.md';

test('needs city positions for places that came from Google', () => {
  expect(() => build(source, data, false, log)).toThrow(/have no city position/);
});

describe('with positions', () => {
  beforeEach(() => {
    locate();
    build(source, data, false, log);
  });

  test('writes correct files with city positions', () => {
    expect(places()).toHaveLength(31);
    expect(places().find((p) => p.name === 'Matto Espresso')?.location.lat).toBeCloseTo(
      40.756282,
      6,
    );
    expect(read('blocks.json')).toContain('"neighbourhoodId":"midtown"');
    expect(meta().totals).toEqual({ blocks: 7, places: 31, specialty: 2, regular: 11, other: 18 });
    writeFileSync(join(data, 'websites.json'), '{}');
    writeFileSync(join(data, 'websites.manual.json'), '{}');
    writeIncome(null);
    verifyFolder(data, log);
  });

  test('a second run changes no file, not even the date', () => {
    const before = ['meta.json', 'places.json', 'blocks.json', 'place-ids.json'].map(read);
    vi.useFakeTimers({ now: new Date('2030-01-01') });
    build(source, data, false, log);
    vi.useRealTimers();
    expect(['meta.json', 'places.json', 'blocks.json', 'place-ids.json'].map(read)).toEqual(before);
    expect(output()).toContain('Nothing changed');
  });

  test('takes the income from its own file, and verify compares both', () => {
    expect(output()).toContain('7 blocks are not in income.json');
    expect(read('blocks.json')).toContain('"medianIncome":null');
    writeIncome(120_000);
    for (const f of ['websites', 'websites.manual']) writeFileSync(join(data, `${f}.json`), '{}');
    expect(() => verifyFolder(data, log)).toThrow(/the income differs from income\.json/);
    log.mockClear();
    build(source, data, false, log);
    expect(output()).not.toContain('income.json');
    expect(read('blocks.json')).toContain('"medianIncome":120000');
    verifyFolder(data, log);
  });

  test('a manual website wins, and "not found" removes one', () => {
    const [a, b] = places();
    const entry = (url: string | null, by: string) => ({
      url,
      source: by,
      checkedOn: '2027-01-01',
    });
    writeFileSync(
      join(data, 'websites.json'),
      toJson({
        [a!.id]: entry('https://auto.com/', 'osm'),
        [b!.id]: entry('https://wrong.com/', 'osm'),
      }),
    );
    writeFileSync(
      join(data, 'websites.manual.json'),
      toJson({ [a!.id]: entry('https://hand.com/', 'manual'), [b!.id]: entry(null, 'manual') }),
    );
    build(source, data, false, log);
    expect(places()[0]?.website).toBe('https://hand.com/');
    expect(places()[1]?.website).toBeNull();
  });

  test('a renamed place needs a decision', () => {
    change(BLOCK, 'Antalia', 'Bosphorus');
    expect(() => build(source, data, false, log)).toThrow(
      /Are these the same places[\s\S]*Bosphorus/,
    );
    build(source, data, true, log);
    expect(output()).toContain('+ Bosphorus');
    expect(output()).toContain('- Antalia');
  });

  test('reports a changed type and a changed address', () => {
    change(
      BLOCK,
      '| Fabrique | Likely sells coffee | 550 5th Ave',
      '| Fabrique | Likely sells coffee | 552 5th Ave',
    );
    build(source, data, false, log);
    expect(output()).toContain('~ Fabrique, 550 5th Ave -> Fabrique, 552 5th Ave');
  });

  test('stops when many places disappear', () => {
    const text = readFileSync(join(source, BLOCK), 'utf8');
    const empty = text
      .replace(/^\| \d+ \|.*\n/gm, '')
      .replace('| Regular coffee shops | 4', '| Regular coffee shops | 0')
      .replace('sell coffee | 9', 'sell coffee | 0');
    writeFileSync(join(source, BLOCK), empty);
    expect(() => build(source, data, false, log)).toThrow(/changes from 31 to 18/);
    expect(() => build(source, data, true, log)).toThrow(/meta\.json says 31, found 18/);
  });

  test('verify finds damaged files', () => {
    for (const f of ['websites', 'websites.manual']) writeFileSync(join(data, `${f}.json`), '{}');
    writeIncome(null);
    const good = places();
    const check = (change: (p: PlacesFile) => void) => {
      const copy = structuredClone(good);
      change(copy);
      writeFileSync(join(data, 'places.json'), toJson(copy));
      return () => main(['verify', '--data', data], log);
    };
    expect(check((p) => (p[1]!.id = p[0]!.id))).toThrow('used twice');
    expect(check((p) => (p[0]!.blockId = '200-202_a_b'))).toThrow('unknown block');
    expect(check((p) => (p[0]!.location.lat += 0.05))).toThrow('too far');
    expect(check((p) => p.pop())).toThrow('found 30');
    expect(check((p) => (p[0]!.id = '9b2f6c1a-0d7e-4c43-8a55-2f1f6f1f7a10'))).toThrow(
      'not in place-ids',
    );
  });

  test('touch changes only the date', () => {
    const before = meta();
    vi.useFakeTimers({ now: new Date('2030-01-02T03:04:05.678Z') });
    main(['touch', '--data', data], log);
    vi.useRealTimers();
    expect(meta()).toEqual({ ...before, updatedAt: '2030-01-02T03:04:05Z' });
  });
});

test('the command needs a source', () => {
  expect(() => main([], log)).toThrow('--source');
  expect(() => main(['--source', source, '--data', data], log)).toThrow('data:locate');
});
