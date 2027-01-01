// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { checkLink, isTaken, main } from './check-websites.ts';

const answer = (status: number, url = '') =>
  vi.fn(async () => Object.defineProperty(new Response('x', { status }), 'url', { value: url }));
const error = (code: string) => () =>
  Promise.reject(Object.assign(new TypeError('failed'), { cause: { code } }));

test.each([
  ['works', answer(200, 'https://www.a.com/home'), 'works'],
  ['moves to another site', answer(200, 'https://b.com/'), 'moved'],
  ['is gone', answer(404), 'dead'],
  ['blocks scripts', answer(403), 'blocked'],
  ['has no domain', error('ENOTFOUND'), 'dead'],
  ['is slow', error('UND_ERR_CONNECT_TIMEOUT'), 'blocked'],
])('a website that %s', async (_name, get, state) => {
  expect((await checkLink('https://a.com/', get as unknown as typeof fetch)).state).toBe(state);
});

test('the command reads places and writes a report', async () => {
  const data = mkdtempSync(join(tmpdir(), 'ncs-'));
  const place = JSON.parse(readFileSync('data/places.json', 'utf8'))[0];
  const list = ['https://a.com/', 'https://a.com/', null].map((website) => ({ ...place, website }));
  writeFileSync(join(data, 'places.json'), JSON.stringify(list));
  const log = vi.fn();
  const out = join(data, 'links.tsv');
  const get = answer(404) as unknown as typeof fetch;
  await main(['--data', data, '--out', out], get, log);
  expect(readFileSync(out, 'utf8')).toBe('dead\thttps://a.com/\t404\n');
  expect(log).toHaveBeenCalledWith('dead: 1');
  await main(['--data', data], get, log);
  expect(log.mock.lastCall?.[0]).toContain('https://a.com/ 404');
});

test('recognises domains that were taken over', async () => {
  expect(isTaken('<title>Cafe Bravo | DT68 casino</title>')).toBe(true);
  expect(isTaken('<p>This domain is for sale</p>')).toBe(true);
  expect(isTaken('<title>Cafe</title><p>We sell beans</p>')).toBe(false);
  const get = async () => new Response('<title>Situs judi online</title>');
  expect((await checkLink('https://a.com/', get)).state).toBe('taken');
});
