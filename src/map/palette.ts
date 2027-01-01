import type { Theme } from '../state/store.ts';

/** Checked for colour-blind viewers, see plans/reference/overlay-colours.md. One colour for each range of RANGES. */
export const OVERLAY: Record<
  Theme,
  { colors: readonly string[]; opacity: number; dimmed: number }
> = {
  light: {
    colors: ['#A5AFBF', '#F2CB00', '#FB6C09', '#F2136A', '#20043D'],
    opacity: 0.6,
    dimmed: 0.18,
  },
  dark: {
    colors: ['#828EA0', '#3B19AB', '#B70749', '#FF9905', '#FDFDBE'],
    opacity: 0.65,
    dimmed: 0.22,
  },
};

/** Inner and outer line of highlighted blocks. Two tones are visible on every colour. */
export const OUTLINE: Record<Theme, { inner: string; outer: string }> = {
  light: { inner: '#0B3D91', outer: '#FFFFFF' },
  dark: { inner: '#7FE7FF', outer: '#000000' },
};

/** Background of the map, for the legend. */
export const BASE: Record<Theme, string> = { light: '#F2F3F0', dark: '#0C0C0C' };
