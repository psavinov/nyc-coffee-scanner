import type { Block, Place } from '../data/types.ts';

/** A search by name and address needs no key and opens the business, not only a point. */
export function mapsUrl(place: Place, block: Block): string {
  const where = place.address ?? `${block.streets.south} & ${block.streets.east}`;
  const query = `${place.name}, ${where}, New York, NY`;
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`;
}

export const shortDomain = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export const blockTitle = (b: Block) =>
  `${b.streets.south} – ${b.streets.north}, ${b.streets.west} – ${b.streets.east}`;
