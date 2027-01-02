/** The data of the repository, for tests that check real totals. */
import { readFileSync } from 'node:fs';
import { BOROUGHS, type Borough } from '../src/data/boroughs.ts';
import { DATA_URLS } from '../src/data/load.ts';
import { createModel, type DataFiles } from '../src/data/model.ts';

const readFolder = (folder: string): DataFiles => {
  const read = (name: string) => JSON.parse(readFileSync(`${folder}/${name}.json`, 'utf8'));
  return {
    blocks: read('blocks'),
    places: read('places'),
    neighbourhoods: read('neighbourhoods'),
    meta: read('meta'),
    stats: read('stats'),
    walks: read('walks'),
  };
};
export const filesOf: Record<Borough, DataFiles> = {
  manhattan: readFolder('data'),
  brooklyn: readFolder('data/brooklyn'),
  queens: readFolder('data/queens'),
};
export const files = filesOf.manhattan;
export const realModel = createModel('manhattan', files);
export const brooklynModel = createModel('brooklyn', filesOf.brooklyn);
export const queensModel = createModel('queens', filesOf.queens);

/** The data file at an address of the built application. */
export function fileAt(url: string) {
  for (const borough of BOROUGHS)
    for (const name of Object.keys(DATA_URLS[borough]) as (keyof DataFiles)[])
      if (DATA_URLS[borough][name] === url) return filesOf[borough][name];
  return undefined;
}
