/**
 * Requests every website and sorts the results. Changes no data, because many sites block scripts.
 * npm run data:check-links [-- --out <file>] [--borough brooklyn|queens]
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { PlacesFile } from '../src/data/types.ts';
import { boroughOptions } from './lib/boroughs.ts';
import { readData } from './lib/files.ts';

export type LinkState = 'works' | 'moved' | 'taken' | 'blocked' | 'dead';
export interface LinkResult {
  url: string;
  state: LinkState;
  detail: string;
}

/** Expired domains of cafes are often bought for gambling pages or offered for sale. */
const TAKEN_TITLE = /\b(slots?|casino|gacor|togel|judi|betting|viagra|porn|escort)\b/i;
const TAKEN_TEXT =
  /domain (is|may be) for sale|buy this domain|parked (free|domain)|hugedomains|sedoparking/i;

export function isTaken(html: string): boolean {
  const title = /<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? '';
  const description = /<meta[^>]*description[^>]*>/i.exec(html)?.[0] ?? '';
  return TAKEN_TITLE.test(title + description) || TAKEN_TEXT.test(html);
}

const site = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export async function checkLink(url: string, get: typeof fetch = fetch): Promise<LinkResult> {
  const attempt = async (address: string): Promise<LinkResult> => {
    const r = await get(address, {
      signal: AbortSignal.timeout(12_000),
      headers: { 'user-agent': 'Mozilla/5.0 (link check)', accept: 'text/html' },
    });
    const html = (await r.text()).slice(0, 300_000);
    if (r.ok && isTaken(html)) return { url, state: 'taken', detail: r.url };
    if (r.ok)
      return !r.url || site(r.url) === site(url)
        ? { url, state: 'works', detail: '' }
        : { url, state: 'moved', detail: r.url };
    const gone = r.status === 404 || r.status === 410;
    return { url, state: gone ? 'dead' : 'blocked', detail: String(r.status) };
  };
  try {
    return await attempt(url);
  } catch (e) {
    const code = ((e as Error).cause as { code?: string } | undefined)?.code ?? (e as Error).name;
    // No such domain and refused connections are certain. A timeout can be a slow or strict server.
    return { url, state: /ENOTFOUND|ECONNREFUSED/.test(code) ? 'dead' : 'blocked', detail: code };
  }
}

export async function checkLinks(urls: string[], get: typeof fetch = fetch): Promise<LinkResult[]> {
  const queue = [...new Set(urls)].sort();
  const results: LinkResult[] = [];
  await Promise.all(
    Array.from({ length: 30 }, async () => {
      for (let u = queue.shift(); u; u = queue.shift()) results.push(await checkLink(u, get));
    }),
  );
  return results.sort((a, b) => a.state.localeCompare(b.state) || a.url.localeCompare(b.url));
}

export async function main(argv: string[], get: typeof fetch = fetch, log = console.log) {
  const { values } = parseArgs({
    args: argv,
    options: { out: { type: 'string' }, borough: { type: 'string' }, data: { type: 'string' } },
  });
  const places = readData<PlacesFile>(boroughOptions(values).data, 'places');
  const results = await checkLinks(
    places.flatMap((p) => (p.website ? [p.website] : [])),
    get,
  );
  for (const state of ['works', 'moved', 'taken', 'blocked', 'dead'] as const)
    log(`${state}: ${results.filter((r) => r.state === state).length}`);
  const text = results.map((r) => `${r.state}\t${r.url}\t${r.detail}`).join('\n');
  if (values.out) writeFileSync(values.out, `${text}\n`);
  else
    log(
      results
        .filter((r) => r.state === 'dead' || r.state === 'taken')
        .map((r) => `  ${r.url} ${r.detail}`)
        .join('\n'),
    );
}

if (import.meta.main) await main(process.argv.slice(2));
