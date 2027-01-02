import type { Borough } from './boroughs.ts';
import type {
  Block,
  BlocksFile,
  MetaFile,
  Neighbourhood,
  NeighbourhoodsFile,
  Place,
  PlacesFile,
  StatsFile,
  WalksFile,
} from './types.ts';

export interface DataFiles {
  blocks: BlocksFile;
  places: PlacesFile;
  neighbourhoods: NeighbourhoodsFile;
  meta: MetaFile;
  stats: StatsFile;
  walks: WalksFile;
}

/** All data with lookups that are built once. */
export interface Model extends DataFiles {
  borough: Borough;
  blockById: ReadonlyMap<string, Block>;
  placeById: ReadonlyMap<string, Place>;
  neighbourhoodById: ReadonlyMap<string, Neighbourhood>;
  placesByBlock: ReadonlyMap<string, readonly Place[]>;
}

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((x) => [x.id, x]));

export function createModel(borough: Borough, files: DataFiles): Model {
  const placesByBlock = new Map<string, Place[]>(files.blocks.map((b) => [b.id, []]));
  for (const p of files.places) placesByBlock.get(p.blockId)?.push(p);
  return {
    ...files,
    borough,
    blockById: byId(files.blocks),
    placeById: byId(files.places),
    neighbourhoodById: byId(files.neighbourhoods),
    placesByBlock,
  };
}
