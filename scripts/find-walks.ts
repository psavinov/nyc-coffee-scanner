/**
 * Adds up what is within a five-minute walk of every block: residents, jobs, subway riders and coffee shops.
 * npm run data:walks
 *
 * It always works on all boroughs, because a walk does not end at the border of a borough. Run it after the
 * places or the figures of any borough changed.
 */
import type {
  BlocksFile,
  BlockWalk,
  MetaFile,
  PlacesFile,
  StatsFile,
  WalksFile,
} from '../src/data/types.ts';
import { BOROUGHS, type Borough } from '../src/data/boroughs.ts';
import { getJson } from './find-locations.ts';
import { getStations, type Sources, type Stations } from './find-stats.ts';
import { Areas, distanceBetween, gridPoints, type Position } from './lib/areas.ts';
import { CODES } from './lib/boroughs.ts';
import { readData, writeData } from './lib/files.ts';
import { distance } from './lib/geo.ts';

/** Metres in a straight line. City planners use a quarter of a mile for five minutes. */
export const RADIUS = 400;
/** Blocks with a wider gap are not neighbours: wider than every avenue, and narrower than the rivers. */
const GAP = 70;
/** Points in each direction that show which part of a block is within the walk. */
const GRID = 10;

export interface Area {
  blocks: BlocksFile;
  places: PlacesFile;
  stats: StatsFile;
}

const roundEstimate = (x: number) => {
  const to = x < 1000 ? 10 : 100;
  return Math.round(x / to) * to;
};
const toPoint = ([lon, lat]: Position) => ({ lat, lon });

export function findWalks(areas: readonly Area[], stations: Stations): WalksFile[] {
  const blocks = areas.flatMap((a) => a.blocks);
  const stats = Object.assign({}, ...areas.map((a) => a.stats)) as StatsFile;
  const index = new Areas(blocks);
  const byId = new Map(
    blocks.map((b) => [
      b.id,
      { ...b, points: gridPoints(b.corners, GRID, [b.centre.lon, b.centre.lat]).map(toPoint) },
    ]),
  );
  const neighbours = new Map(
    blocks.map((b) => [
      b.id,
      index
        .nearBox(b.corners, GAP)
        .filter((id) => id !== b.id && distanceBetween(b.corners, byId.get(id)!.corners) <= GAP),
    ]),
  );
  const shops = new Map<string, PlacesFile>();
  for (const p of areas.flatMap((a) => a.places))
    if (p.type !== 'other') shops.set(p.blockId, [...(shops.get(p.blockId) ?? []), p]);
  const exits = stations.exits.map(({ id, at }) => ({
    id,
    at: toPoint(at),
    blocks: index.near(at, GAP),
  }));

  const walkOf = (id: string): BlockWalk => {
    const { centre } = byId.get(id)!;
    const isNear = (p: { lat: number; lon: number }) => distance(centre, p) <= RADIUS;
    // From block to block, so that the other side of a river does not count.
    const shares = new Map([[id, 1]]);
    for (const current of shares.keys())
      for (const next of neighbours.get(current)!) {
        if (shares.has(next)) continue;
        const { points } = byId.get(next)!;
        const share = points.filter(isNear).length / points.length;
        if (share) shares.set(next, share);
      }
    let [residents, jobs, specialty, regular] = [0, 0, 0, 0];
    for (const [other, share] of shares) {
      residents += stats[other]!.residents * share;
      jobs += stats[other]!.jobs * share;
      for (const p of shops.get(other) ?? []) {
        if (other !== id && !isNear(p.location)) continue;
        if (p.type === 'specialty') specialty++;
        else regular++;
      }
    }
    const near = new Set(
      exits
        .filter((e) => isNear(e.at) && (!e.blocks.length || e.blocks.some((b) => shares.has(b))))
        .map((e) => e.id),
    );
    const riders = [...near].reduce((n, s) => n + (stations.riders.get(s) ?? 0), 0);
    return {
      residents: roundEstimate(residents),
      jobs: roundEstimate(jobs),
      riders: Math.round(riders / 100) * 100,
      specialty,
      regular,
    };
  };
  return areas.map((a) => Object.fromEntries(a.blocks.map((b) => [b.id, walkOf(b.id)])));
}

export const readArea = (folder: string): Area => ({
  blocks: readData<BlocksFile>(folder, 'blocks'),
  places: readData<PlacesFile>(folder, 'places'),
  stats: readData<StatsFile>(folder, 'stats'),
});

export async function main(
  json: Sources['json'] = getJson,
  folderOf: (borough: Borough) => string = (b) => CODES[b].folder,
  log = console.log,
): Promise<void> {
  const walks = findWalks(
    BOROUGHS.map((b) => readArea(folderOf(b))),
    await getStations(json),
  );
  const updatedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  BOROUGHS.forEach((borough, i) => {
    const folder = folderOf(borough);
    const changed = writeData(folder, 'walks', walks[i]);
    if (changed) writeData(folder, 'meta', { ...readData<MetaFile>(folder, 'meta'), updatedAt });
    log(`${CODES[borough].name}: ${changed ? 'file written' : 'nothing changed'}`);
  });
}

if (import.meta.main) {
  try {
    await main();
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}
