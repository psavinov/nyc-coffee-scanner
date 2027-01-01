import type { StyleSpecification } from 'maplibre-gl';
import type { Theme } from '../state/store.ts';

/** All map providers. None of them needs a key. */
export const PROVIDERS = {
  main: {
    light: 'https://tiles.openfreemap.org/styles/positron',
    dark: 'https://tiles.openfreemap.org/styles/dark',
  },
  fallback: {
    tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  },
} as const;

/** Empty layer below all labels. Blocks are added before it. */
export const ANCHOR = 'below-labels';

const LABEL: Record<Theme, { color: string; halo: string }> = {
  light: { color: '#2b2b2b', halo: '#ffffff' },
  dark: { color: '#e8e8e8', halo: '#111111' },
};

/**
 * Moves all labels to the top and makes them stronger, so that they stay readable above the blocks.
 * In the original dark style, buildings and roads are drawn above street names.
 */
export function prepareStyle(style: StyleSpecification, theme: Theme): StyleSpecification {
  const { color, halo } = LABEL[theme];
  const labels = style.layers
    .filter((l) => l.type === 'symbol')
    .map((l) =>
      l.layout?.['text-field'] && !/shield/.test(l.id)
        ? {
            ...l,
            paint: {
              ...l.paint,
              'text-color': color,
              'text-halo-color': halo,
              'text-halo-width': 1.6,
            },
          }
        : l,
    );
  return {
    ...style,
    layers: [
      ...style.layers.filter((l) => l.type !== 'symbol'),
      { id: ANCHOR, type: 'background', layout: { visibility: 'none' } },
      ...labels,
    ],
  };
}

export const fallbackStyle = (): StyleSpecification => ({
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: [PROVIDERS.fallback.tiles],
      tileSize: 256,
      maxzoom: 19,
      attribution: PROVIDERS.fallback.attribution,
    },
  },
  layers: [
    { id: 'osm', type: 'raster', source: 'osm' },
    { id: ANCHOR, type: 'background', layout: { visibility: 'none' } },
  ],
});

export async function loadStyle(theme: Theme): Promise<StyleSpecification> {
  const r = await fetch(PROVIDERS.main[theme], { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`Map style: ${r.status}`);
  return prepareStyle((await r.json()) as StyleSpecification, theme);
}
