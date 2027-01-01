/** Counting places, colour ranges and filters. No interface and no map here. */
import type { Model } from '../data/model.ts';
import type { Block, Place, PlaceType } from '../data/types.ts';

export type HighlightName = 'noPlaces' | 'noSpecialty' | 'subway' | 'bus' | 'offices';

/** Lower limits of the income ranges in dollars a year. Wide, because the census gives only estimates. */
export const INCOME_LIMITS = [0, 50_000, 100_000, 150_000, 200_000] as const;
/** The census does not publish exact values above this. */
export const INCOME_TOP = 250_000;
/** The number of a range, or "unknown" for blocks with too few homes. */
export type IncomeRange = '0' | '1' | '2' | '3' | '4' | 'unknown';
export const INCOME_RANGES: readonly IncomeRange[] = ['0', '1', '2', '3', '4', 'unknown'];

export const incomeRangeOf = (income: number | null): IncomeRange =>
  income === null
    ? 'unknown'
    : INCOME_RANGES[INCOME_LIMITS.findLastIndex((limit) => income >= limit)]!;

export interface BlockFilters {
  types: readonly PlaceType[];
  neighbourhoods: readonly string[];
  incomes: readonly IncomeRange[];
  highlights: readonly HighlightName[];
}

/** Lower limits of the five colour ranges: 0, 1-3, 4-7, 8-12, 13 and more. They never change with filters. */
export const RANGES = [0, 1, 4, 8, 13] as const;

export function rangeOf(count: number): number {
  let range = 0;
  while (range < RANGES.length - 1 && count >= RANGES[range + 1]!) range++;
  return range;
}

const isType = (types: readonly PlaceType[], p: Place) => !types.length || types.includes(p.type);

export const placesOf = (model: Model, blockId: string, types: readonly PlaceType[]): Place[] =>
  (model.placesByBlock.get(blockId) ?? []).filter((p) => isType(types, p));

const CONDITIONS: Record<HighlightName, (model: Model, block: Block) => boolean> = {
  // All data counts here, not only the chosen types.
  noPlaces: (model, b) => !model.placesByBlock.get(b.id)?.length,
  noSpecialty: (model, b) => !model.placesByBlock.get(b.id)?.some((p) => p.type === 'specialty'),
  subway: (_, b) => b.subway.exits > 0,
  bus: (_, b) => b.bus.stops > 0,
  offices: (_, b) => b.offices.length + b.shopping.length > 0,
};

/** True when the block meets all conditions. */
export const isHighlighted = (model: Model, block: Block, highlights: readonly HighlightName[]) =>
  highlights.every((h) => CONDITIONS[h](model, block));

const isChosen = (filters: BlockFilters, b: Block | undefined) =>
  b !== undefined &&
  (!filters.neighbourhoods.length || filters.neighbourhoods.includes(b.neighbourhoodId)) &&
  (!filters.incomes.length || filters.incomes.includes(incomeRangeOf(b.medianIncome)));

export interface BlockView {
  block: Block;
  /** Places of the chosen types. */
  count: number;
  /** Specialty shops among them. */
  specialty: number;
  range: number;
  /** Null when no highlight is on. */
  highlighted: boolean | null;
}

export function viewBlocks(model: Model, filters: BlockFilters): BlockView[] {
  return model.blocks
    .filter((b) => isChosen(filters, b))
    .map((block) => {
      const places = placesOf(model, block.id, filters.types);
      return {
        block,
        count: places.length,
        specialty: places.filter((p) => p.type === 'specialty').length,
        range: rangeOf(places.length),
        highlighted: filters.highlights.length
          ? isHighlighted(model, block, filters.highlights)
          : null,
      };
    });
}

export const isVisible = (model: Model, filters: BlockFilters, place: Place) =>
  isType(filters.types, place) && isChosen(filters, model.blockById.get(place.blockId));

export const visiblePlaces = (model: Model, filters: BlockFilters): Place[] =>
  model.places.filter((p) => isVisible(model, filters, p));

/** West, south, east, north of the given blocks. */
export function boundsOf(blocks: readonly Block[]): [number, number, number, number] {
  const xs = blocks.flatMap((b) => b.corners.map((c) => c[0]!));
  const ys = blocks.flatMap((b) => b.corners.map((c) => c[1]!));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
