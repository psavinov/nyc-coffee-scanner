import type {
  Block,
  BlocksFile,
  MetaFile,
  Neighbourhood,
  NeighbourhoodsFile,
  Place,
  PlacesFile,
  StatsFile,
} from './types.ts';

export interface DataFiles {
  blocks: BlocksFile;
  places: PlacesFile;
  neighbourhoods: NeighbourhoodsFile;
  meta: MetaFile;
  stats: StatsFile;
}

/** All data with lookups that are built once. */
export interface Model extends DataFiles {
  blockById: ReadonlyMap<string, Block>;
  placeById: ReadonlyMap<string, Place>;
  neighbourhoodById: ReadonlyMap<string, Neighbourhood>;
  placesByBlock: ReadonlyMap<string, readonly Place[]>;
}

const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((x) => [x.id, x]));

export function createModel(files: DataFiles): Model {
  const placesByBlock = new Map<string, Place[]>(files.blocks.map((b) => [b.id, []]));
  for (const p of files.places) placesByBlock.get(p.blockId)?.push(p);
  return {
    ...files,
    blockById: byId(files.blocks),
    placeById: byId(files.places),
    neighbourhoodById: byId(files.neighbourhoods),
    placesByBlock,
  };
}
