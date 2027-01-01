import type { Place } from '../data/types.ts';
import { normalise, normaliseAddress } from './text.ts';

interface Entry {
  place: Place;
  name: string;
  words: string[];
  address: string;
}

export type SearchIndex = Entry[];

export const createSearchIndex = (places: readonly Place[]): SearchIndex =>
  places.map((place) => {
    const name = normalise(place.name);
    return { place, name, words: name.split(' '), address: normaliseAddress(place.address ?? '') };
  });

/** Lower is better. Null means no match. */
function rank(e: Entry, text: string, address: string): number | null {
  if (e.name === text) return 0;
  if (e.name.startsWith(text)) return 1;
  if (e.address.startsWith(address)) return 2;
  const words = text.split(' ');
  if (words.every((w) => e.words.some((x) => x.startsWith(w)))) return 3;
  if (` ${e.address}`.includes(` ${address}`)) return 4;
  // A name together with a part of the address, such as "starbucks 8 ave".
  const all = [...e.words, ...e.address.split(' ')];
  if (address.split(' ').every((w) => all.some((x) => x.startsWith(w)))) return 5;
  return e.name.includes(text) ? 6 : null;
}

export function search(index: SearchIndex, query: string, limit = 8): Place[] {
  const text = normalise(query);
  if (!text) return [];
  const address = normaliseAddress(query);
  return index
    .flatMap((e) => {
      const r = rank(e, text, address);
      return r === null ? [] : [{ e, r }];
    })
    .sort(
      (a, b) =>
        a.r - b.r ||
        a.e.name.localeCompare(b.e.name) ||
        a.e.address.localeCompare(b.e.address, 'en', { numeric: true }),
    )
    .slice(0, limit)
    .map((x) => x.e.place);
}
