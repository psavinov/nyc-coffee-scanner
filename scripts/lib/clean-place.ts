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
