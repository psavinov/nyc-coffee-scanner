/** Which blocks suit an idea for a coffee shop. A rule of thumb, no interface and no map here. */
import type { Model } from '../data/model.ts';
import type { BlockWalk } from '../data/types.ts';

export type Concept = 'commuter' | 'neighborhood' | 'office';
export const CONCEPTS: readonly Concept[] = ['commuter', 'neighborhood', 'office'];

type Customers = 'riders' | 'residents' | 'jobs';
/** The people who matter most. The texts `fit.how.*` explain the parts of the score. */
export const CUSTOMERS: Record<Concept, Customers> = {
  commuter: 'riders',
  neighborhood: 'residents',
  office: 'jobs',
};
const SECOND: Record<Concept, 'jobs' | 'income' | 'riders'> = {
  commuter: 'jobs',
  neighborhood: 'income',
  office: 'riders',
};
const WEIGHTS = { customers: 0.5, perShop: 0.3, second: 0.2 };

/** Bakeries, delis and diners are not competitors of the same kind, and they were not checked one by one. */
export const shopsOf = (walk: BlockWalk) => walk.specialty + walk.regular;

/** The share of the other values that are lower. Without a value: the middle. */
export function ranker(values: readonly (number | null)[]): (value: number | null) => number {
  const sorted = values.filter((x) => x !== null).sort((a, b) => a - b);
  const places = new Map<number, number>();
  sorted.forEach((x, i) => places.has(x) || places.set(x, i));
  return (value) => (value === null ? 0.5 : places.get(value)! / Math.max(1, sorted.length - 1));
}

/** 0 to 100 by block, compared with the other blocks of the borough. Null: there is no storefront to rent. */
export function scoreBlocks(model: Model, concept: Concept): Map<string, number | null> {
  const main = CUSTOMERS[concept];
  const second = SECOND[concept];
  const rows = model.blocks
    .filter(({ id }) => model.stats[id]?.storefronts && model.walks[id])
    .map(({ id }) => {
      const walk = model.walks[id]!;
      return {
        id,
        customers: walk[main],
        // With one more shop: the new one.
        perShop: walk[main] / (shopsOf(walk) + 1),
        second: second === 'income' ? model.stats[id]!.income : walk[second],
      };
    });
  const parts = (['customers', 'perShop', 'second'] as const).map((name) => ({
    name,
    rank: ranker(rows.map((r) => r[name])),
  }));
  const scores = new Map<string, number | null>(model.blocks.map((b) => [b.id, null]));
  for (const row of rows)
    scores.set(
      row.id,
      Math.round(100 * parts.reduce((sum, p) => sum + WEIGHTS[p.name] * p.rank(row[p.name]), 0)),
    );
  return scores;
}
