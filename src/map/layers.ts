import type { LayerProps } from '@vis.gl/react-maplibre';
import type { ExpressionSpecification } from 'maplibre-gl';
import type { Theme } from '../state/store.ts';
import { ANCHOR } from './style.ts';
import { OUTLINE, OVERLAY } from './palette.ts';

export const BLOCK_ZOOM = 14.5;
export const CLUSTER_MAX_ZOOM = 15;
const FONT = ['Noto Sans Bold'];
const ALT_FONT = ['Noto Sans Regular'];

const colors = (theme: Theme): ExpressionSpecification => {
  const [first, ...rest] = OVERLAY[theme].colors;
  return [
    'step',
    ['get', 'range'],
    first!,
    ...rest.flatMap((c, i) => [i + 1, c]),
  ] as unknown as ExpressionSpecification;
};

/** Blocks without colours stay clickable, because their opacity is zero and not their visibility. */
export function blockLayers(theme: Theme, showOverlays: boolean): LayerProps[] {
  const { opacity, dimmed } = OVERLAY[theme];
  const { inner, outer } = OUTLINE[theme];
  const highlighted: ExpressionSpecification = ['==', ['get', 'mark'], 1];
  return [
    {
      id: 'blocks',
      type: 'fill',
      beforeId: ANCHOR,
      paint: {
        'fill-color': colors(theme),
        'fill-opacity': showOverlays ? ['case', ['==', ['get', 'mark'], -1], dimmed, opacity] : 0,
      },
    },
    {
      id: 'block-borders',
      type: 'line',
      beforeId: ANCHOR,
      paint: { 'line-color': outer, 'line-width': 1, 'line-opacity': showOverlays ? 0.9 : 0 },
    },
    {
      id: 'highlight-outer',
      type: 'line',
      beforeId: ANCHOR,
      filter: highlighted,
      paint: {
        'line-color': outer,
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 3, 15, 7],
      },
    },
    {
      id: 'highlight-inner',
      type: 'line',
      beforeId: ANCHOR,
      filter: highlighted,
      paint: {
        'line-color': inner,
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.6, 15, 4],
      },
    },
  ];
}

const textPaint = (theme: Theme) =>
  theme === 'light'
    ? { 'text-color': '#111111', 'text-halo-color': '#ffffff', 'text-halo-width': 2 }
    : { 'text-color': '#ffffff', 'text-halo-color': '#000000', 'text-halo-width': 2 };

/** Numbers at street zoom. Empty blocks have none. */
export function blockLabelLayers(theme: Theme): LayerProps[] {
  return [
    {
      id: 'block-count',
      type: 'symbol',
      minzoom: BLOCK_ZOOM,
      filter: ['>', ['get', 'count'], 0],
      layout: {
        'text-field': ['to-string', ['get', 'count']],
        'text-font': theme === 'light' ? FONT : ALT_FONT,
        'text-size': 16,
        'text-allow-overlap': true,
      },
      paint: textPaint(theme),
    },
    {
      id: 'block-star',
      type: 'symbol',
      minzoom: BLOCK_ZOOM,
      filter: ['>', ['get', 'specialty'], 0],
      layout: {
        'icon-image': 'block-star',
        'icon-size': 0.5,
        'icon-offset': [-20, 42],
        'icon-allow-overlap': true,
        'text-field': ['to-string', ['get', 'specialty']],
        'text-font': theme === 'light' ? FONT : ALT_FONT,
        'text-size': 13,
        'text-offset': [0.55, 1.5],
        'text-allow-overlap': true,
      },
      paint: textPaint(theme),
    },
  ];
}

const single: ExpressionSpecification = ['!', ['has', 'point_count']];

export function placeLayers(theme: Theme, withText: boolean): LayerProps[] {
  return [
    {
      id: 'clusters',
      type: 'circle',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': theme === 'light' ? '#3f2611' : '#f0e4d8',
        'circle-stroke-color': theme === 'light' ? '#ffffff' : '#000000',
        'circle-stroke-width': 2,
        'circle-radius': ['step', ['get', 'point_count'], 15, 20, 19, 100, 24],
      },
    },
    ...(withText
      ? [
          {
            id: 'cluster-count',
            type: 'symbol',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['to-string', ['get', 'point_count']],
              'text-font': theme === 'light' ? FONT : ALT_FONT,
              'text-size': 13,
              'text-allow-overlap': true,
            },
            paint: { 'text-color': theme === 'light' ? '#ffffff' : '#111111' },
          } satisfies LayerProps,
        ]
      : []),
    {
      id: 'places',
      type: 'symbol',
      filter: single,
      layout: {
        'icon-image': ['concat', 'place-', ['get', 'type']],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 17, 0.95],
        'icon-allow-overlap': true,
      },
    },
    {
      id: 'place-notes',
      type: 'symbol',
      filter: ['all', single, ['get', 'noted']],
      layout: {
        'icon-image': 'place-note',
        'icon-size': 0.4,
        'icon-offset': [36, -36],
        'icon-allow-overlap': true,
      },
    },
  ];
}
