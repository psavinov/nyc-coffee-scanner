import type { PlaceType } from '../data/types.ts';

const CUP =
  '<path d="M13 18h13v7a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5z" fill="#fff"/><path d="M26 20h2a3 3 0 0 1 0 6h-2" fill="none" stroke="#fff" stroke-width="2"/>';
const star = (cx: number, cy: number, r: number) =>
  `<path fill="#ffd60a" stroke="#3b2200" stroke-width="1" d="M${Array.from(
    { length: 10 },
    (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const d = i % 2 ? r * 0.45 : r;
      return `${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`;
    },
  ).join('L')}z"/>`;

/** Each type has its own shape, so colour is not the only difference. */
const SHAPES: Record<PlaceType, { color: string; shape: string; content: string }> = {
  specialty: {
    color: '#5b21b6',
    shape: '<circle cx="20" cy="20" r="17"',
    content: `<g transform="translate(0 3)">${CUP}</g>${star(20, 12, 7)}`,
  },
  regular: {
    color: '#7a4419',
    shape: '<rect x="4" y="4" width="32" height="32" rx="7"',
    content: `<g transform="translate(0 -3)">${CUP}</g>`,
  },
  other: {
    color: '#0f5f6b',
    shape: '<path d="M20 2 38 20 20 38 2 20z" stroke-linejoin="round"',
    content:
      '<path d="M14 15h12l-1.5 13h-9z" fill="#fff"/><path d="M17 15v-3h6v3" fill="none" stroke="#fff" stroke-width="2"/>',
  },
};

export function iconSvg(type: PlaceType): string {
  const { color, shape, content } = SHAPES[type];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">${shape} fill="${color}" stroke="#fff" stroke-width="2.5"/>${content}</svg>`;
}

export const starSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">${star(20, 21, 18)}</svg>`;
export const noteSvg = () =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><path d="M6 4h28v22l-10 10H6z" fill="#ffe066" stroke="#3b2200" stroke-width="3"/><path d="M12 13h16M12 20h12" stroke="#3b2200" stroke-width="3"/></svg>';

export const iconUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export const ICONS: Record<string, string> = {
  'place-specialty': iconSvg('specialty'),
  'place-regular': iconSvg('regular'),
  'place-other': iconSvg('other'),
  // The map style has its own "star", so the names must differ.
  'block-star': starSvg(),
  'place-note': noteSvg(),
};

export type Images = ReadonlyMap<string, HTMLImageElement>;

/** Draws the icons at double size, for sharp pictures on phones. */
export async function loadIcons(): Promise<Images> {
  const entries = await Promise.all(
    Object.entries(ICONS).map(async ([id, svg]): Promise<[string, HTMLImageElement]> => {
      const image = new Image(80, 80);
      image.src = iconUrl(svg);
      await image.decode();
      return [id, image];
    }),
  );
  return new Map(entries);
}

interface ImageTarget {
  hasImage(id: string): boolean;
  addImage(id: string, image: HTMLImageElement, options: { pixelRatio: number }): unknown;
}

/** A new map style forgets all images, so this runs after every style change. */
export function addIcons(map: ImageTarget, images: Images): void {
  for (const [id, image] of images)
    if (!map.hasImage(id)) map.addImage(id, image, { pixelRatio: 2 });
}
