import brooklynBlocks from '../../data/brooklyn/blocks.json?url';
import brooklynMeta from '../../data/brooklyn/meta.json?url';
import brooklynNeighbourhoods from '../../data/brooklyn/neighbourhoods.json?url';
import brooklynPlaces from '../../data/brooklyn/places.json?url';
import brooklynStats from '../../data/brooklyn/stats.json?url';
import blocks from '../../data/blocks.json?url';
import meta from '../../data/meta.json?url';
import neighbourhoods from '../../data/neighbourhoods.json?url';
import places from '../../data/places.json?url';
import queensBlocks from '../../data/queens/blocks.json?url';
import queensMeta from '../../data/queens/meta.json?url';
import queensNeighbourhoods from '../../data/queens/neighbourhoods.json?url';
import queensPlaces from '../../data/queens/places.json?url';
import stats from '../../data/stats.json?url';
import queensStats from '../../data/queens/stats.json?url';
import type { Borough } from './boroughs.ts';
import { createModel, type DataFiles, type Model } from './model.ts';

/** Separate files with a hash in the name, so old and new data are never mixed. */
export const DATA_URLS: Record<Borough, Record<keyof DataFiles, string>> = {
  manhattan: { blocks, places, neighbourhoods, meta, stats },
  brooklyn: {
    blocks: brooklynBlocks,
    places: brooklynPlaces,
    neighbourhoods: brooklynNeighbourhoods,
    meta: brooklynMeta,
    stats: brooklynStats,
  },
  queens: {
    blocks: queensBlocks,
    places: queensPlaces,
    neighbourhoods: queensNeighbourhoods,
    meta: queensMeta,
    stats: queensStats,
  },
};

export async function loadModel(borough: Borough): Promise<Model> {
  const get = async <K extends keyof DataFiles>(name: K): Promise<DataFiles[K]> => {
    const r = await fetch(DATA_URLS[borough][name]);
    if (!r.ok) throw new Error(`${borough}, ${name}: ${r.status}`);
    return (await r.json()) as DataFiles[K];
  };
  const [blocks, places, neighbourhoods, meta, stats] = await Promise.all([
    get('blocks'),
    get('places'),
    get('neighbourhoods'),
    get('meta'),
    get('stats'),
  ]);
  return createModel(borough, { blocks, places, neighbourhoods, meta, stats });
}
