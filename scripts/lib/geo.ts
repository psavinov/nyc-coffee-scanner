export interface Point {
  lat: number;
  lon: number;
}

/** Distance in metres. Exact enough inside Manhattan. */
export function distance(a: Point, b: Point): number {
  const k = Math.cos((40.76 * Math.PI) / 180);
  return Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * 111_320 * k);
}
