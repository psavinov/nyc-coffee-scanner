import type { PlaceIdsFile } from '../../src/data/types.ts';
import { cleanPlace, type CleanPlace } from './clean-place.ts';
import { readData, today } from './files.ts';
import { readSource } from './parse-block.ts';
import { assignIds } from './place-ids.ts';

export type LoadedPlace = CleanPlace & { id: string; blockId: string };

/** Block files with clean names and permanent ids. Writes nothing. */
export function load(source: string, dataFolder: string, date = today()) {
  const { blocks, totals } = readSource(source);
  const places = blocks.flatMap((b) => b.places.map((p) => ({ ...cleanPlace(p), blockId: b.id })));
  const old = readData<PlaceIdsFile>(dataFolder, 'place-ids', 'place-ids', []);
  const { ids, registry, report } = assignIds(places, old, date);
  return {
    blocks,
    totals,
    places: places.map((p, i): LoadedPlace => ({ ...p, id: ids[i]! })),
    registry,
    report,
  };
}
