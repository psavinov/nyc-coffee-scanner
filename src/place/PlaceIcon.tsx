import type { PlaceType } from '../data/types.ts';
import { iconSvg, iconUrl } from '../map/icons.ts';

const URLS: Record<PlaceType, string> = {
  specialty: iconUrl(iconSvg('specialty')),
  regular: iconUrl(iconSvg('regular')),
  other: iconUrl(iconSvg('other')),
};

/** The same picture as on the map. The type is always written next to it. */
export const PlaceIcon = ({ type, size = 22 }: { type: PlaceType; size?: number }) => (
  <img src={URLS[type]} width={size} height={size} alt="" />
);
