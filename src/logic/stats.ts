/** Ranges of the social and economic figures of a block. No interface and no map here. */
import type { BlockStats } from '../data/types.ts';

export type StatName =
  'income' | 'rent' | 'condo' | 'residents' | 'age' | 'jobs' | 'riders' | 'vacancy';
/** The number of a range, or "unknown" for blocks without enough data. */
export type StatRange = '0' | '1' | '2' | '3' | '4' | 'unknown';

interface Stat {
  /** Lower limits. Wide, because most figures are estimates. */
  limits: readonly [number, number, number, number, number];
  /** The first range means exactly zero. */
  hasZero?: boolean;
  /** Some blocks have no value. */
  hasUnknown?: boolean;
  /** The source gives no exact values from here. */
  top?: number;
}

export const STATS: Record<StatName, Stat> = {
  income: { limits: [0, 50_000, 100_000, 150_000, 200_000], hasUnknown: true, top: 250_000 },
  rent: { limits: [0, 1500, 2500, 3000, 3500], hasUnknown: true, top: 3500 },
  condo: { limits: [0, 12_000, 16_000, 20_000, 25_000], hasUnknown: true },
  residents: { limits: [0, 500, 1000, 2000, 3000] },
  age: { limits: [0, 35, 40, 45, 50], hasUnknown: true },
  jobs: { limits: [0, 250, 1000, 3000, 10_000] },
  riders: { limits: [0, 1, 10_000, 25_000, 50_000], hasZero: true },
  vacancy: { limits: [0, 1, 10, 20, 30], hasZero: true, hasUnknown: true },
};
export const STAT_NAMES = Object.keys(STATS) as StatName[];

export const rangesOf = (name: StatName): StatRange[] => [
  ...(['0', '1', '2', '3', '4'] as const),
  ...(STATS[name].hasUnknown ? (['unknown'] as const) : []),
];

export const statRangeOf = (name: StatName, value: number | null): StatRange =>
  value === null
    ? 'unknown'
    : (String(STATS[name].limits.findLastIndex((limit) => value >= limit)) as StatRange);

/** Only figures with chosen ranges are in the object. */
export type StatFilters = { readonly [name in StatName]?: readonly StatRange[] };

export const matchesStats = (filters: StatFilters, stats: BlockStats | undefined) =>
  (Object.entries(filters) as [StatName, readonly StatRange[]][]).every(([name, ranges]) =>
    ranges.includes(statRangeOf(name, stats?.[name] ?? null)),
  );
