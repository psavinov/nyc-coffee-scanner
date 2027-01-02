import { expect, test, vi } from 'vitest';
import { fileAt } from '../../tests/real-data.ts';
import { loadModel } from './load.ts';

const serve = (status = 200) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (url) => Response.json(fileAt(String(url)), { status }));

test.each([
  ['manhattan', 1184, 3900],
  ['brooklyn', 1431, 2700],
  ['queens', 525, 801],
] as const)('loads the files of %s and builds lookups', async (borough, blocks, places) => {
  const fetch = serve();
  const model = await loadModel(borough);
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(model.borough).toBe(borough);
  expect(model.placeById.size).toBe(places);
  expect(model.blockById.size).toBe(blocks);
  const all = [...model.placesByBlock.values()].reduce((n, x) => n + x.length, 0);
  expect(all).toBe(places);
});

test('a failed request is an error', async () => {
  serve(500);
  await expect(loadModel('brooklyn')).rejects.toThrow('500');
});
