/** The data of the repository, for tests that check real totals. */
import { readFileSync } from 'node:fs';
import { createModel, type DataFiles } from '../src/data/model.ts';

const read = (name: string) => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));
export const files: DataFiles = {
  blocks: read('blocks'),
  places: read('places'),
  neighbourhoods: read('neighbourhoods'),
  meta: read('meta'),
  stats: read('stats'),
};
export const realModel = createModel(files);
