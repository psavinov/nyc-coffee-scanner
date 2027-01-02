// @vitest-environment node
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { BOROUGHS } from '../src/data/boroughs.ts';
import type { BlocksFile, WalksFile } from '../src/data/types.ts';
import { findWalks, main, readArea, type Area } from './find-walks.ts';
import { CODES } from './lib/boroughs.ts';
import { readData, writeData } from './lib/files.ts';
import type { Position } from './lib/areas.ts';

/** In metres from a corner in Manhattan. */
const at = (x: number, y: number): Position => [-73.98 + x / 84_320, 40.75 + y / 111_320];
const real = JSON.parse(readFileSync('data/blocks.json', 'utf8')) as BlocksFile;
const stats = Object.values(readArea('data').stats)[0]!;

/** A borough with square blocks of 200 m, by their south-west corners. */
function area(name: string, corners: [number, number][]): Area {
  const blocks = corners.map(([x, y], i) => {
    const [lon, lat] = at(x + 100, y + 100);
    return {
      ...real[0]!,
      id: `${name}_${i}_x`,
      centre: { lat, lon },
      corners: [at(x, y), at(x + 200, y), at(x + 200, y + 200), at(x, y + 200)],
    };
  });
  return {
    blocks,
    places: blocks.flatMap((b) =>
      (['specialty', 'regular', 'other'] as const).map((type) => ({
        id: `${b.id}-${type}`,
        name: type,
        type,
        address: null,
        blockId: b.id,
        location: b.centre,
        sources: ['osm' as const],
        website: null,
      })),
    ),
    stats: Object.fromEntries(blocks.map((b) => [b.id, { ...stats, residents: 1000, jobs: 100 }])),
  };
}
const exit = (id: string, x: number, y: number) => ({ id, at: at(x, y) });

test('counts other boroughs, parts of blocks, and every station once', () => {
  const [one, two] = findWalks(
    [
      area('a', [
        [0, 0],
        [220, 0],
        [440, 0],
      ]),
      area('b', [[-220, 0]]),
    ],
    {
      exits: [exit('s', 0, 0), exit('s', 50, 0), exit('t', 300, 100), exit('far', 900, 100)],
      riders: new Map([
        ['s', 1000],
        ['t', 500],
        ['far', 9000],
      ]),
    },
  );
  const first = one!['a_0_x']!;
  // The block itself, both neighbours, and a part of the third block.
  expect(first.residents).toBeGreaterThan(3000);
  expect(first.residents).toBeLessThan(4000);
  expect(first).toMatchObject({ riders: 1500, specialty: 3, regular: 3 });
  expect(two!['b_0_x']).toMatchObject({ riders: 1000, specialty: 2 });
});

test('the other side of a river does not count', () => {
  const [walks] = findWalks(
    [
      area('a', [
        [0, 0],
        [0, 300],
      ]),
    ],
    { exits: [exit('s', 100, 350)], riders: new Map([['s', 1000]]) },
  );
  expect(walks!['a_0_x']).toEqual({
    residents: 1000,
    jobs: 100,
    riders: 0,
    specialty: 1,
    regular: 1,
  });
});

test('the files belong to the current blocks, places and figures. If not: npm run data:walks', () => {
  const walks = findWalks(
    BOROUGHS.map((b) => readArea(CODES[b].folder)),
    { exits: [], riders: new Map() },
  );
  const noRiders = (file: WalksFile) =>
    Object.fromEntries(Object.entries(file).map(([id, w]) => [id, { ...w, riders: 0 }]));
  BOROUGHS.forEach((b, i) =>
    expect(noRiders(readData<WalksFile>(CODES[b].folder, 'walks'))).toEqual(walks[i]),
  );
});

test('writes the files once', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'ncs-'));
  for (const b of BOROUGHS) {
    const from = CODES[b].folder;
    const all = readArea(from);
    // A few blocks are enough here.
    const blocks = all.blocks.slice(0, 20);
    const ids = new Set(blocks.map((x) => x.id));
    mkdirSync(join(folder, b));
    writeData(join(folder, b), 'blocks', blocks);
    writeData(
      join(folder, b),
      'places',
      all.places.filter((p) => ids.has(p.blockId)),
    );
    writeData(
      join(folder, b),
      'stats',
      Object.fromEntries(Object.entries(all.stats).filter(([id]) => ids.has(id))),
    );
    cpSync(`${from}/meta.json`, join(folder, b, 'meta.json'));
  }
  const answers = async (url: string) =>
    url.includes('i9wp')
      ? [{ complex_id: '1', entrance_latitude: '40.7505', entrance_longitude: '-73.9795' }]
      : [{ station_complex_id: '1', riders: '30000' }];
  const log = vi.fn();
  const run = () => main(answers, (b) => join(folder, b), log);
  const meta = join(folder, 'queens', 'meta.json');
  const old = JSON.parse(readFileSync(meta, 'utf8')) as object;
  writeFileSync(meta, JSON.stringify({ ...old, updatedAt: '2020-01-01T00:00:00Z' }));
  await run();
  expect(log).toHaveBeenLastCalledWith('Queens: file written');
  expect(readFileSync(meta, 'utf8')).not.toContain('2020-01-01');
  await run();
  expect(log).toHaveBeenLastCalledWith('Queens: nothing changed');
});
