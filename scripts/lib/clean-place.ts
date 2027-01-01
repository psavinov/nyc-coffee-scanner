import type { ParsedPlace } from './parse-block.ts';

export type CleanPlace = Omit<ParsedPlace, 'address'> & {
  address: string | null;
  isHotel: boolean;
};

const HOTEL = / \(hotel(?:, food service on site)?\)$/;

const ordinal = (n: string) => {
  const last = /1[1-3]$/.test(n) ? '' : n.at(-1)!;
  return n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[last] ?? 'th');
};

/** Repairs a few addresses: "134 1 2 E 62 St" is "134 1/2 E 62nd St", and a postcode can stand first. */
const cleanAddress = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^1\d{4} (?=\d+ [EW] )/, '')
    .replace(/^(\d+) 1 2 (?=[EW] )/, '$1 1/2 ')
    .replace(/\b([EW]) (\d+) St\b/, (_, side: string, n: string) => `${side} ${ordinal(n)} St`);

/** Moves the hotel remark out of the name and turns an empty address into null. */
export function cleanPlace(place: ParsedPlace): CleanPlace {
  const name = place.name.replace(HOTEL, '').replace(/\s+/g, ' ').trim();
  const address = cleanAddress(place.address);
  return {
    ...place,
    name,
    address: address && address !== '–' ? address : null,
    isHotel: HOTEL.test(place.name),
  };
}
