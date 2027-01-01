// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { ChainsFile } from '../../src/data/types.ts';
import { readData } from './files.ts';
import {
  cleanUrl,
  domainConfirms,
  findChain,
  matchWebsite,
  pageConfirms,
  similarity,
  type Candidate,
} from './match-website.ts';

describe('cleanUrl', () => {
  test.each([
    ['https://birchcoffee.com/?utm_source=google&utm_medium=x#top', 'https://birchcoffee.com/'],
    ['birchcoffee.com', 'https://birchcoffee.com/'],
    ['https://a.com/menu?id=5&ref=x', 'https://a.com/menu?id=5'],
    ['https://www.instagram.com/birch', null],
    ['https://maps.google.com/?cid=1', null],
    ['https://www.toasttab.com/x', null],
    ['ftp://a.com', null],
    ['https://user:pass@a.com', null],
    ['not a url at all', null],
    ['', null],
  ])('%s', (input, expected) => {
    expect(cleanUrl(input)).toBe(expected);
  });
});

test('compares names without common words', () => {
  expect(similarity('Birch Coffee', 'Birch')).toBe(1);
  expect(similarity('Bluestone Lane', 'Bluestone Lane Chelsea Cafe')).toBe(0.9);
  expect(similarity('Birch Coffee', 'Starbucks Coffee')).toBeLessThan(0.5);
  expect(similarity('Kona', '')).toBe(0);
});

test('finds chains by name, other spelling and branch name', () => {
  const chains = readData<ChainsFile>('data', 'chains');
  expect(findChain('Dunkin’', chains)?.name).toBe("Dunkin'");
  expect(findChain('{petite} maman', chains)?.name).toBe('maman');
  expect(findChain('Bluestone Lane Bryant Park Coffee Shop', chains)?.name).toBe('Bluestone Lane');
  expect(findChain('Subway Deli', chains)).toBeUndefined();
});

describe('matchWebsite', () => {
  const place = { name: 'Moon Coffee Lab', address: '45 E 1st St', lat: 40.724, lon: -73.99 };
  const near = (change: Partial<Candidate>): Candidate => ({
    name: 'Moon Coffee Lab',
    url: 'https://moon.com/',
    address: null,
    lat: 40.7241,
    lon: -73.99,
    source: 'overture',
    ...change,
  });

  test('accepts the same name nearby', () => {
    expect(matchWebsite(place, [near({})])).toMatchObject({ sure: true, metres: 11, score: 1 });
  });
  test('ignores the same name far away and other names', () => {
    expect(matchWebsite(place, [near({ lat: 40.73 }), near({ name: 'Sun Bakery' })])).toBeNull();
  });
  test('accepts a similar name only at the same address', () => {
    const similar = { name: 'Moon Labs NY' };
    expect(matchWebsite(place, [near(similar)])?.sure ?? false).toBe(true);
    const other = { name: 'Moonlit La' };
    expect(matchWebsite(place, [near(other)])?.sure).toBe(false);
    expect(matchWebsite(place, [near({ ...other, address: '45 East 1 Street' })])?.sure).toBe(true);
  });
  test('prefers the closest of equal names', () => {
    const far = near({ url: 'https://far.com/', lat: 40.7249 });
    expect(matchWebsite(place, [far, near({})])?.candidate.url).toBe('https://moon.com/');
  });
});

test.each([
  ['Blue Bottle Coffee', 'https://bluebottlecoffee.com/', true],
  ['C&b', 'http://www.candbnyc.com/', false],
  ['West Village Deli', 'http://parkright.com/', false],
  ['Gumption Coffee', 'http://healthycoffeelover.com/', false],
  ['Olive Tree Cafe', 'http://www.comedycellar.com/', false],
])('the domain confirms %s in %s: %s', (name, url, expected) => {
  expect(domainConfirms(name, url)).toBe(expected);
});

test('the page confirms the name only as visible text or title', () => {
  expect(pageConfirms('Cafe 2 (MoMA)', '<title>Café 2 – MoMA</title>')).toBe(true);
  expect(pageConfirms("Joe's", '<p>Welcome to <b>Joe’s</b></p>')).toBe(true);
  expect(pageConfirms('Joe', '<script>var joe</script><p>Joey</p>')).toBe(false);
});
