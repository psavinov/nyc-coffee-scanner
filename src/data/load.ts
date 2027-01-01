import blocksUrl from '../../data/blocks.json?url';
import metaUrl from '../../data/meta.json?url';
import neighbourhoodsUrl from '../../data/neighbourhoods.json?url';
import placesUrl from '../../data/places.json?url';
import statsUrl from '../../data/stats.json?url';
import { createModel, type DataFiles, type Model } from './model.ts';

/** Separate files with a hash in the name, so old and new data are never mixed. */
export const DATA_URLS: Record<keyof DataFiles, string> = {
  blocks: blocksUrl,
  places: placesUrl,
  neighbourhoods: neighbourhoodsUrl,
  meta: metaUrl,
  stats: statsUrl,
};

async function get<K extends keyof DataFiles>(name: K): Promise<DataFiles[K]> {
  const r = await fetch(DATA_URLS[name]);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return (await r.json()) as DataFiles[K];
}

export async function loadModel(): Promise<Model> {
  const [blocks, places, neighbourhoods, meta, stats] = await Promise.all([
    get('blocks'),
    get('places'),
    get('neighbourhoods'),
    get('meta'),
    get('stats'),
  ]);
  return createModel({ blocks, places, neighbourhoods, meta, stats });
}
