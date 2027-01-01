import type { Block } from '../../src/data/types.ts';
import { isInside } from './neighbourhoods.ts';

export type Position = [lon: number, lat: number];
type Ring = Position[];
export interface Shape {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: Ring[] | Ring[][];
}

/** Points in each direction that show how a shape is divided between the blocks. */
const GRID = 20;
/** A smaller part of a shape is only a border that is drawn on the other side of the street. */
const MIN_SHARE = 0.1;
const METRES = 111_320;
const NARROW = Math.cos((40.78 * Math.PI) / 180);

const boxOf = (points: readonly number[][]) => {
  const xs = points.map((p) => p[0]!);
  const ys = points.map((p) => p[1]!);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
};

function distanceToLine([x, y]: Position, a: number[], b: number[]): number {
  const [ax, ay] = [(a[0]! - x) * METRES * NARROW, (a[1]! - y) * METRES];
  const [dx, dy] = [(b[0]! - a[0]!) * METRES * NARROW, (b[1]! - a[1]!) * METRES];
  const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + along * dx, ay + along * dy);
}

/** Answers which block a position or a shape belongs to. */
export class Areas {
  private readonly items;
  constructor(blocks: readonly Pick<Block, 'id' | 'corners'>[]) {
    this.items = blocks.map((b) => ({ ...b, box: boxOf(b.corners) }));
  }

  find(p: Position): string | undefined {
    return this.within(p, 0).find(({ corners }) => isInside(p, corners))?.id;
  }

  /** Blocks that contain the position or have a border nearer than the given metres. */
  near(p: Position, metres: number): string[] {
    return this.within(p, metres)
      .filter(
        ({ corners }) =>
          isInside(p, corners) ||
          corners.some((c, i) => distanceToLine(p, c, corners[(i + 1) % corners.length]!) < metres),
      )
      .map((b) => b.id);
  }

  /** How a shape is divided between the blocks. `inner` is used when the shape is very narrow. */
  divide(shape: Shape, inner: Position): Map<string, number> {
    const rings = (
      shape.type === 'Polygon' ? shape.coordinates : (shape.coordinates as Ring[][]).flat()
    ) as Ring[];
    const [west, east, south, north] = boxOf(rings.flat());
    const points: Position[] = [];
    for (let i = 0.5; i < GRID; i++)
      for (let j = 0.5; j < GRID; j++) {
        const p: Position = [
          west + (i * (east - west)) / GRID,
          south + (j * (north - south)) / GRID,
        ];
        // Inside an odd number of rings: in the outline and not in a hole.
        if (rings.filter((r) => isInside(p, r)).length % 2) points.push(p);
      }
    if (!points.length) points.push(inner);
    const nearby = this.items.filter(
      ({ box }) => box[0] <= east && box[1] >= west && box[2] <= north && box[3] >= south,
    );
    const counts = new Map<string, number>();
    for (const p of points) {
      const id = nearby.find(({ corners }) => isInside(p, corners))?.id;
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return new Map(
      [...counts]
        .map(([id, count]): [string, number] => [id, count / points.length])
        .filter(([, share]) => share >= MIN_SHARE),
    );
  }

  private within([x, y]: Position, metres: number) {
    const dy = metres / METRES;
    const dx = dy / NARROW;
    return this.items.filter(
      ({ box: [west, east, south, north] }) =>
        x >= west - dx && x <= east + dx && y >= south - dy && y <= north + dy,
    );
  }
}
