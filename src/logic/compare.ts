/** Blocks side by side. No interface and no map here. */
import type { Borough } from '../data/boroughs.ts';
import type { Model } from '../data/model.ts';
import type { Block, BlockStats, BlockWalk, Neighbourhood } from '../data/types.ts';

export const MAX_COMPARED = 3;

/** With a copy of its figures, because only one borough is loaded at a time. */
export interface ComparedBlock {
  borough: Borough;
  block: Block;
  neighbourhood: Neighbourhood['name'] | undefined;
  stats: BlockStats | undefined;
  walk: BlockWalk | undefined;
}

export const toCompared = (model: Model, block: Block): ComparedBlock => ({
  borough: model.borough,
  block,
  neighbourhood: model.neighbourhoodById.get(block.neighbourhoodId)?.name,
  stats: model.stats[block.id],
  walk: model.walks[block.id],
});

/** Which values are the best. None, if all are the same or only one is known. */
export function bestOf(values: readonly (number | null)[], goal: 'high' | 'low'): boolean[] {
  const known = values.filter((x) => x !== null);
  const best = goal === 'high' ? Math.max(...known) : Math.min(...known);
  const differ = new Set(known).size > 1;
  return values.map((x) => differ && x === best);
}
