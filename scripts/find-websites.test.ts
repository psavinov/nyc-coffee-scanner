// @vitest-environment node
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, expect, test, vi } from 'vitest';
import type { WebsitesFile } from '../src/data/types.ts';
import { downloadOsm, fromOsm, fromOverture, main, readPage } from './find-websites.ts';

const SOURCE = 'tests/fixtures/blocks';
let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ncs-'));
  cpSync('data/chains.json', join(folder, 'chains.json'));
});

const html = (text: string) =>
  new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } });
const osm = {
  elements: [
    { lat: 40.756344, lon: -73.980337, tags: { name: 'Pavé', website: 'https://www.pavenyc.com' } },
    { center: { lat: 40.7, lon: -73.9 }, tags: { name: 'Far', 'contact:website': 'far.com' } },
    { lat: 40.7, lon: -73.9, tags: { name: 'Social', website: 'https://instagram.com/x' } },
  ],
};
const row = (name: string, url: string, lat: number, lon: number) =>
  JSON.stringify({ name, websites: [url], address: null, lat, lon });

test('reads candidates of both sources', () => {
  expect(fromOsm(osm.elements)).toHaveLength(2);
  const withAddress = {
    name: 'A',
    website: 'a.com',
    'addr:housenumber': '5',
    'addr:street': 'Main St',
  };
  expect(fromOsm([{ lat: 1, lon: 2, tags: withAddress }])[0]?.address).toBe('5 Main St');
  expect(
    fromOverture(`${row('A', 'https://a.com', 1, 2)}\n{"name":"B","websites":null}\n`),
  ).toHaveLength(1);
});

test('writes sure matches, checks doubtful pages, and a second run changes nothing', async () => {
  const overture = join(folder, 'o.ndjson');
  writeFileSync(
    overture,
    [
      row('Antalia', 'https://antalianyc.com/', 40.755767, -73.980332),
      row('Fabrique', 'https://host.com/fabrique', 40.755619, -73.979336),
      row('Grab and Go', 'https://neighbour.com/', 40.757147, -73.979845),
    ].join('\n'),
  );
  const get = vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    if (u.includes('overpass')) return Response.json(osm);
    return html(u.includes('fabrique') ? '<h1>Fabrique</h1>' : '<h1>Dentist</h1>');
  });
  const log = vi.fn();
  const review = join(folder, 'review.tsv');
  const args = ['--source', SOURCE, '--data', folder, '--overture', overture, '--review', review];
  await main(args, get as typeof fetch, log);
  const read = () => readFileSync(join(folder, 'websites.json'), 'utf8');
  const first = read();
  const urls = Object.values(JSON.parse(first) as WebsitesFile).map((w) => w.url);
  expect(urls).toContain('https://www.pavenyc.com/');
  expect(urls).toContain('https://antalianyc.com/');
  expect(urls).toContain('https://host.com/fabrique');
  expect(urls).toContain('https://www.mcdonalds.com/');
  expect(urls).not.toContain('https://neighbour.com/');
  expect(readFileSync(review, 'utf8')).toContain('https://neighbour.com/');
  await main(args.slice(0, 6), get as typeof fetch, log);
  expect(read()).toBe(first);
  await expect(main([], get as typeof fetch, log)).rejects.toThrow('--source');
});

test('unreadable pages and a failing service are handled', async () => {
  expect(await readPage('https://a.com', async () => new Response('x', { status: 500 }))).toBe('');
  expect(await readPage('https://a.com', () => Promise.reject(new Error('no')))).toBe('');
  await expect(downloadOsm(async () => new Response('', { status: 504 }))).rejects.toThrow('504');
});
