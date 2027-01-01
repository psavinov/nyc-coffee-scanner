import type { Chain } from '../../src/data/types.ts';
import { normalise, normaliseAddress } from '../../src/logic/text.ts';
import { distance, type Point } from './geo.ts';

export interface Candidate extends Point {
  name: string;
  url: string;
  address: string | null;
  source: 'osm' | 'overture';
}

/** Social networks, delivery, directories and link lists are not the website of a place. */
const NOT_A_WEBSITE =
  /(^|\.)(facebook|instagram|twitter|x|tiktok|youtube|linkedin|yelp|google|goo|bit|linktr|linkin|tripadvisor|foursquare|grubhub|seamless|doordash|ubereats|postmates|caviar|trycaviar|opentable|resy|slicelife|menupages|allmenus|wikipedia|libertyx|t|wa|beacons|order|snackpass|ritual|amazon|apple|citysnap|eater|timeout|infatuation|restaurantji|restaurantguru|zmenu|mapquest|yellowpages|olo|allsetnow|toasttab|easywayordering|zabihah|groupon|hub|beermenus|mercato|delivery|grocery|tumblr|nymag|usatoday|posts|business|amazonaws|getsauce|parkright|bmo|chownow|menufy|clover|square|squareup|ubereats|edan|surge|dine|nyc\.gov|nycgovparks|mta)\.[a-z.]{2,6}$/;

/** A clean address of a website, or null when the link leads to something else. */
export function cleanUrl(text: string): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text.trim() : `https://${text.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!/^https?:$/.test(url.protocol) || !host.includes('.') || NOT_A_WEBSITE.test(host))
    return null;
  if (url.username || url.password) return null;
  for (const key of [...url.searchParams.keys()])
    if (/^(utm_|y_|gclid|fbclid|gad|igsh|ref$|source$|cid$|sc_cid|campaign|extcmp|lsft)/i.test(key))
      url.searchParams.delete(key);
  url.hash = '';
  return url.href;
}

const COMMON = new Set(
  'the a an and of at on in coffee cafe caffe espresso bar shop house company co inc llc corp nyc new york ny restaurant deli market bakery kitchen roasters'.split(
    ' ',
  ),
);

/** The part of a name that tells places apart. */
export function coreName(name: string): string {
  const words = normalise(name.replace(/\(.*?\)/g, '')).split(' ');
  return words.filter((w) => !COMMON.has(w)).join(' ') || words.join(' ');
}

/** 0 for different and 1 for equal names. */
export function similarity(a: string, b: string): number {
  const x = coreName(a).replaceAll(' ', '');
  const y = coreName(b).replaceAll(' ', '');
  if (!x || !y) return 0;
  if (x === y) return 1;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  if (short.length >= 5 && long.startsWith(short)) return 0.9;
  const pairs = (s: string) => Array.from({ length: s.length - 1 }, (_, i) => s.slice(i, i + 2));
  const rest = pairs(y);
  let same = 0;
  for (const p of pairs(x)) {
    const i = rest.indexOf(p);
    if (i >= 0) {
      same++;
      rest.splice(i, 1);
    }
  }
  return (2 * same) / Math.max(1, x.length + y.length - 2);
}

/** An alias with * at the end also covers names of branches, such as "Bluestone Lane Chelsea". */
export function findChain(name: string, chains: Chain[]): Chain | undefined {
  const n = normalise(name);
  return chains.find((c) =>
    [c.name, ...c.aliases].some((a) =>
      a.endsWith('*') ? `${n} `.startsWith(`${normalise(a)} `) : normalise(a) === n,
    ),
  );
}

export interface PlaceToMatch extends Point {
  name: string;
  address: string | null;
}

export interface Match {
  candidate: Candidate;
  score: number;
  metres: number;
  sure: boolean;
}

/** The best candidate near a place. Not sure means that a person should look at it. */
export function matchWebsite(place: PlaceToMatch, nearby: Candidate[]): Match | null {
  let best: (Match & { rank: number }) | null = null;
  const address = place.address ? normaliseAddress(place.address) : null;
  for (const candidate of nearby) {
    const metres = distance(place, candidate);
    if (metres > 120) continue;
    const score = similarity(place.name, candidate.name);
    const sameAddress =
      address !== null &&
      candidate.address !== null &&
      normaliseAddress(candidate.address) === address;
    if (score < 0.5) continue;
    const sure = score >= 0.85 || (sameAddress && score >= 0.65);
    const rank = score + (sameAddress ? 0.2 : 0) - metres / 1000;
    if (!best || rank > best.rank)
      best = { candidate, score, metres: Math.round(metres), sure, rank };
  }
  if (!best) return null;
  const { rank: _rank, ...match } = best;
  return match;
}

/** True when the domain itself confirms the name, for example bluebottlecoffee.com for "Blue Bottle". */
export function domainConfirms(name: string, url: string): boolean {
  const labels = new URL(url).hostname.replace(/^www\./, '').split('.');
  const host = labels.join('').replace(/[^a-z0-9]/g, '');
  const words = coreName(name).split(' ');
  const joined = words.join('');
  return (
    (joined.length >= 3 && host.includes(joined)) ||
    (words.length > 1 &&
      words[0]!.length + words[1]!.length >= 6 &&
      host.includes(words[0]! + words[1]!)) ||
    words.some((w) => w.length >= 6 && host.includes(w)) ||
    similarity(name, labels.at(-2) ?? '') >= 0.7
  );
}

/** True when the text of a page contains the name. */
export function pageConfirms(name: string, html: string): boolean {
  const text = normalise(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&[a-z]+;|&#\d+;/gi, ' '),
  );
  const title = normalise(/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? '');
  const full = normalise(name.replace(/\(.*?\)/g, ''));
  return ` ${text} ${title} `.includes(` ${full} `);
}
