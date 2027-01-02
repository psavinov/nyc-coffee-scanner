/** Stops the build in CI when a part of the application grows over its limit (compressed size). */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const LIMITS: { name: string; files: RegExp; kB: number }[] = [
  { name: 'Start (script and styles)', files: /^index-.*\.(js|css)$/, kB: 250 },
  { name: 'Map', files: /^(CoffeeMap|maplibre-gl)-(?!worker).*\.(js|css)$/, kB: 340 },
  { name: 'Map worker', files: /worker.*\.js$/, kB: 180 },
  // Only the data of one borough is loaded at a time.
  { name: 'Data of Manhattan', files: /^(?!brooklyn-|queens-).*\.json$/, kB: 360 },
  { name: 'Data of Brooklyn', files: /^brooklyn-.*\.json$/, kB: 390 },
  { name: 'Data of Queens', files: /^queens-.*\.json$/, kB: 140 },
];

export function measure(folder: string): { name: string; kB: number; limit: number }[] {
  const files = readdirSync(folder);
  return LIMITS.map(({ name, files: pattern, kB }) => ({
    name,
    kB: Math.round(
      files
        .filter((f) => pattern.test(f))
        .reduce((sum, f) => sum + gzipSync(readFileSync(join(folder, f))).length, 0) / 1000,
    ),
    limit: kB,
  }));
}

if (import.meta.main) {
  const folder = 'dist/assets';
  if (!existsSync(folder)) throw new Error('Run "npm run build" first');
  const result = measure(folder);
  console.table(result);
  if (result.some((r) => r.kB > r.limit || r.kB === 0)) process.exitCode = 1;
}
