import type { Block, Neighbourhood } from '../../src/data/types.ts';

/** Avenues from west to east. Avenues that continue each other share a position. */
const ORDER = [
  ['West St', '12th Ave', 'Riverside Dr', 'Riverside Blvd'],
  ['11th Ave', 'West End Ave'],
  ['10th Ave', 'Amsterdam Ave'],
  ['9th Ave', 'Columbus Ave', 'Hudson St'],
  ['8th Ave', 'Central Park West'],
  ['7th Ave', '7th Ave S'],
  ['6th Ave'],
  ['5th Ave', 'LaGuardia Pl'],
  ['Madison Ave'],
  ['Park Ave', 'Park Ave S', '4th Ave'],
  ['Lexington Ave', 'Lafayette St'],
  ['3rd Ave', 'Bowery'],
  ['2nd Ave'],
  ['1st Ave'],
  ['York Ave', 'Avenue A'],
  ['East End Ave', 'Avenue B'],
  ['Avenue C'],
  ['Avenue D'],
  ['FDR Dr'],
];

export function avenuePosition(name: string): number {
  const i = ORDER.findIndex((names) => names.includes(name));
  if (i < 0) throw new Error(`Unknown avenue: ${name}`);
  return i;
}

/** The first matching rule wins, so the order of the file matters. */
export function findNeighbourhood(
  block: Pick<Block, 'id' | 'streets'>,
  neighbourhoods: Neighbourhood[],
): string {
  const street = Number(block.id.slice(0, 3));
  const west = avenuePosition(block.streets.west);
  const east = avenuePosition(block.streets.east);
  const found = neighbourhoods.find((n) =>
    n.rules.some(
      (r) =>
        street >= r.fromStreet &&
        street <= r.toStreet &&
        west >= avenuePosition(r.west) &&
        east <= avenuePosition(r.east),
    ),
  );
  if (!found) throw new Error(`No neighbourhood for block ${block.id}`);
  return found.id;
}
