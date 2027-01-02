// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { measure } from './check-size.ts';

test('adds up the compressed size of each part', () => {
  const folder = mkdtempSync(join(tmpdir(), 'size-'));
  const random = (n: number) =>
    Buffer.from(Array.from({ length: n }, () => Math.floor(Math.random() * 256)));
  writeFileSync(join(folder, 'index-a.js'), random(20_000));
  writeFileSync(join(folder, 'index-a.css'), random(10_000));
  writeFileSync(join(folder, 'places-a.json'), 'a'.repeat(100_000));
  writeFileSync(join(folder, 'brooklyn-places-a.json'), random(7_000));
  writeFileSync(join(folder, 'queens-places-a.json'), random(3_000));
  writeFileSync(join(folder, 'maplibre-gl-worker-a.js'), random(5_000));
  const size = Object.fromEntries(measure(folder).map((r) => [r.name, r.kB]));
  expect(size).toEqual({
    'Start (script and styles)': 30,
    Map: 0,
    'Map worker': 5,
    'Data of Manhattan': 0,
    'Data of Brooklyn': 7,
    'Data of Queens': 3,
  });
  rmSync(folder, { recursive: true });
});
