import type { FeatureCollection, Point, Polygon } from 'geojson';
import type { Place } from '../data/types.ts';
import type { BlockView } from '../logic/blocks.ts';

export interface BlockProperties {
  id: string;
  range: number;
  count: number;
  specialty: number;
  /** 1 highlighted, -1 dimmed, 0 no highlight is on. */
  mark: -1 | 0 | 1;
}

const properties = (v: BlockView): BlockProperties => ({
  id: v.block.id,
  range: v.range,
  count: v.count,
  specialty: v.specialty,
  mark: v.highlighted === null ? 0 : v.highlighted ? 1 : -1,
});

export const blockPolygons = (views: BlockView[]): FeatureCollection<Polygon, BlockProperties> => ({
  type: 'FeatureCollection',
  features: views.map((v) => ({
    type: 'Feature',
    properties: properties(v),
    geometry: { type: 'Polygon', coordinates: [[...v.block.corners, v.block.corners[0]!]] },
  })),
});

export const blockLabels = (views: BlockView[]): FeatureCollection<Point, BlockProperties> => ({
  type: 'FeatureCollection',
  features: views.map((v) => ({
    type: 'Feature',
    properties: properties(v),
    geometry: { type: 'Point', coordinates: [v.block.centre.lon, v.block.centre.lat] },
  })),
});

export interface PlaceProperties {
  id: string;
  type: Place['type'];
  noted: boolean;
}

export const placePoints = (
  places: readonly Place[],
  noted: ReadonlySet<string>,
): FeatureCollection<Point, PlaceProperties> => ({
  type: 'FeatureCollection',
  features: places.map((p) => ({
    type: 'Feature',
    properties: { id: p.id, type: p.type, noted: noted.has(p.id) },
    geometry: { type: 'Point', coordinates: [p.location.lon, p.location.lat] },
  })),
});
