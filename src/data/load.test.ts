import { expect, test, vi } from 'vitest';
import { files } from '../../tests/real-data.ts';
import { DATA_URLS, loadModel } from './load.ts';
import type { DataFiles } from './model.ts';

const serve = (status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const name = (Object.keys(DATA_URLS) as (keyof DataFiles)[]).find((k) => DATA_URLS[k] === url)!;
    return Response.json(files[name], { status });
  });

test('loads the files and builds lookups', async () => {
  serve();
  const model = await loadModel();
  expect(model.placeById.size).toBe(3900);
  expect(model.blockById.size).toBe(1184);
  const all = [...model.placesByBlock.values()].reduce((n, x) => n + x.length, 0);
  expect(all).toBe(3900);
});

test('a failed request is an error', async () => {
  serve(500);
  await expect(loadModel()).rejects.toThrow('500');
});
