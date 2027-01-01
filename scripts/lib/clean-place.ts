import type { ParsedPlace } from './parse-block.ts';

export type CleanPlace = Omit<ParsedPlace, 'address'> & {
  address: string | null;
  isHotel: boolean;
};

const HOTEL = / \(hotel(?:, food service on site)?\)$/;

/** Moves the hotel remark out of the name and turns an empty address into null. */
export function cleanPlace(place: ParsedPlace): CleanPlace {
  const name = place.name.replace(HOTEL, '').replace(/\s+/g, ' ').trim();
  const address = place.address.replace(/\s+/g, ' ').trim();
  return {
    ...place,
    name,
    address: address && address !== '–' ? address : null,
    isHotel: HOTEL.test(place.name),
  };
}

/** Lower case, without accents, apostrophes and punctuation. */
export function normalise(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`´]/g, '')
    .toLowerCase()
    .replaceAll('&', ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const WORDS: Record<string, string> = {
  street: 'st',
  avenue: 'ave',
  av: 'ave',
  place: 'pl',
  square: 'sq',
  boulevard: 'blvd',
  drive: 'dr',
  west: 'w',
  east: 'e',
  south: 's',
  north: 'n',
  first: '1',
  second: '2',
  third: '3',
  fourth: '4',
  fifth: '5',
  sixth: '6',
  seventh: '7',
  eighth: '8',
  ninth: '9',
  tenth: '10',
  eleventh: '11',
  saint: 'st',
};

/** One spelling for an address: "1166 Avenue of the Americas" and "1166 Sixth Av." are both "1166 6 ave". */
export function normaliseAddress(text: string): string {
  return normalise(text)
    .replace(/\bave(nue)? of the americas\b/, '6 ave')
    .replace(/\bloisaida ave(nue)?\b/, 'ave c')
    .split(' ')
    .map((w) => WORDS[w] ?? w.replace(/^(\d+)(st|nd|rd|th)$/, '$1'))
    .join(' ')
    .replace(/\bave ([a-d])\b/, 'avenue $1');
}
