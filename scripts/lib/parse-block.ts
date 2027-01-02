/** Reads one block file (Markdown) into typed data. Anything that is not understood is an error. */
import { readdirSync, readFileSync } from 'node:fs';
import type { Block, PlaceType } from '../../src/data/types.ts';

export type Source = 'doh' | 'nys' | 'osm' | 'google-maps';

export interface ParsedPlace {
  name: string;
  type: PlaceType;
  address: string;
  lat: number;
  lon: number;
  sources: Source[];
}

export type ParsedBlock = Omit<Block, 'neighbourhoodId'> & {
  places: ParsedPlace[];
  notes: string[];
};

const TYPES: Record<string, PlaceType> = {
  'Specialty coffee shop': 'specialty',
  'Regular coffee shop': 'regular',
  'Likely sells coffee': 'other',
};

const SOURCES: Record<string, Source[]> = {
  'Google Maps + DOH': ['google-maps', 'doh'],
  'DOH + Google Maps lookup': ['doh', 'google-maps'],
  'Google Maps': ['google-maps'],
  DOH: ['doh'],
  'NYS retail licence': ['nys'],
  'OSM + DOH permit': ['osm', 'doh'],
  OSM: ['osm'],
};

const SUMMARY: Record<string, PlaceType> = {
  'Specialty coffee shops': 'specialty',
  'Regular coffee shops': 'regular',
  'Not coffee shops, but very likely sell coffee': 'other',
};

const number = (text: string) => Number(text.replaceAll(',', ''));
const list = (details: string) => details.split('; ');

/** "Yes (3)" is 3 and "No" is 0. */
export function parseCount(text: string): number {
  if (text === 'No') return 0;
  const m = /^Yes \((\d+)\)$/.exec(text);
  if (!m) throw new Error(`Unknown count: ${text}`);
  return Number(m[1]);
}

export function parseStation(text: string): Block['subway']['stations'][number] {
  const m = /^(.+) \(([^()]+)\): (\d+) exits?(?:, (?:(\d+) of them )?(through a building))?$/.exec(
    text,
  );
  if (!m) throw new Error(`Unknown subway exit: ${text}`);
  const exits = Number(m[3]);
  return {
    name: m[1]!,
    lines: m[2]!.split(' '),
    exits,
    throughBuilding: m[4] ? Number(m[4]) : m[5] ? exits : 0,
  };
}

export function parseBusStop(text: string): Block['bus']['items'][number] {
  const m = /^(.+?)(?: ×(\d+))?: (?:(?!express )(.+?))?(?:(?:^| \+ |(?<=: ))express (.+))?$/.exec(
    text,
  );
  if (!m || (!m[3] && !m[4])) throw new Error(`Unknown bus stop: ${text}`);
  return {
    name: m[1]!,
    count: Number(m[2] ?? 1),
    routes: m[3]?.split(', ') ?? [],
    expressRoutes: m[4]?.split(', ') ?? [],
  };
}

export function parseBuilding(text: string): Block['offices'][number] {
  const m =
    /^(.+) \((?:(.+), )?(?:([\d,]+) m²(?: of retail space)?|area not in the registry)\)$/.exec(
      text,
    );
  if (!m) throw new Error(`Unknown building: ${text}`);
  return { name: m[1]!, address: m[2] ?? null, areaM2: m[3] ? number(m[3]) : null };
}

function parsePoint(text: string): { lat: number; lon: number } {
  const m = /^(-?\d+\.\d+), (-?\d+\.\d+)$/.exec(text);
  if (!m) throw new Error(`Unknown position: ${text}`);
  return { lat: Number(m[1]), lon: Number(m[2]) };
}

function parsePlace(c: string[]): ParsedPlace {
  const [, name, category, address, lat, lon, , source] = c;
  const type = TYPES[category ?? ''];
  const sources = SOURCES[source ?? ''];
  if (c.length !== 8 || !name || !type || !sources || address === undefined)
    throw new Error(`Unknown place: ${c.join(' | ')}`);
  return { name, type, address, ...parsePoint(`${lat}, ${lon}`), sources };
}

const HEADERS = ['Boundary', 'Feature', 'Category', '#'];
const SECTIONS = [
  'Transit and large buildings',
  'Summary',
  'Coffee shops',
  'Very likely sell coffee',
];

export function parseBlock(id: string, text: string): ParsedBlock {
  const fields = new Map<string, string[]>();
  const counts = new Map<PlaceType, number>();
  const places: ParsedPlace[] = [];
  const notes: string[] = [];
  let section = '';

  text.split('\n').forEach((line, i) => {
    try {
      if (line.startsWith('## ')) {
        section = line.slice(3).trim();
        if (section !== 'Notes' && !SECTIONS.includes(section))
          throw new Error(`Unknown section: ${section}`);
      } else if (section === 'Notes' && line.startsWith('- ')) {
        notes.push(line.slice(2).trim());
      } else if (line.startsWith('|') && !line.startsWith('|---')) {
        const cells = line
          .slice(1, line.lastIndexOf('|'))
          .split('|')
          .map((c) => c.trim());
        const first = cells[0]!;
        if (HEADERS.includes(first)) return;
        if (section === 'Coffee shops' || section === 'Very likely sell coffee')
          places.push(parsePlace(cells));
        else if (section === 'Summary') {
          const type = SUMMARY[first];
          if (!type) throw new Error(`Unknown category: ${first}`);
          counts.set(type, number(cells[1]!));
        } else fields.set(first, cells.slice(1));
      }
    } catch (e) {
      throw new Error(`${id}.md:${i + 1}: ${(e as Error).message}`);
    }
  });

  try {
    const get = (name: string) => {
      const value = fields.get(name);
      if (!value) throw new Error(`Missing row: ${name}`);
      return value;
    };
    const value = (name: string) => get(name)[0]!;
    const items = <T>(name: string, parse: (text: string) => T): T[] => {
      const [count, details] = get(name);
      return parseCount(count!) ? list(details!).map(parse) : [];
    };
    const corner = (name: string): [number, number] => {
      const p = parsePoint(value(`${name} corner`));
      return [p.lon, p.lat];
    };

    const outline = fields.get('Outline')?.[0];
    const corners = outline
      ? list(outline).map((text): [number, number] => {
          const p = parsePoint(text);
          return [p.lon, p.lat];
        })
      : ['SW', 'SE', 'NE', 'NW'].map(corner);
    const stations = items('Subway exit', parseStation);
    const stops = items('Bus stop', parseBusStop);
    const offices = items('Large office building', parseBuilding);
    const shopping = items('Shopping centre or large store', parseBuilding);
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    const exits = parseCount(value('Subway exit'));
    const subwayText = get('Subway exit')[1]!;

    const checks: [string, number, number][] = [
      ['subway exits', exits, sum(stations.map((s) => s.exits))],
      ['bus stops', parseCount(value('Bus stop')), sum(stops.map((s) => s.count))],
      ['offices', parseCount(value('Large office building')), offices.length],
      ['shopping', parseCount(value('Shopping centre or large store')), shopping.length],
      ...Object.values(TYPES).map((t): [string, number, number] => [
        `places (${t})`,
        counts.get(t) ?? -1,
        places.filter((p) => p.type === t).length,
      ]),
    ];
    for (const [name, stated, found] of checks)
      if (stated !== found) throw new Error(`${name}: the file says ${stated}, found ${found}`);

    return {
      id,
      streets: {
        south: value('South'),
        north: value('North'),
        west: value('West'),
        east: value('East'),
      },
      areaM2: number(value('Area').split(' ')[0]!),
      centre: parsePoint(value('Centre')),
      corners,
      subway: {
        exits,
        stations,
        path:
          exits === 0 && subwayText !== '–'
            ? subwayText.replace(/^PATH train exit only: /, '')
            : null,
      },
      bus: { stops: parseCount(value('Bus stop')), items: stops },
      offices,
      shopping,
      places,
      notes,
    };
  } catch (e) {
    throw new Error(`${id}.md: ${(e as Error).message}`);
  }
}

export interface IndexTotals {
  blocks: number;
  specialty: number;
  regular: number;
  other: number;
  checkedOn: string;
}

/** Control totals from INDEX.md. */
export function parseIndex(text: string): IndexTotals {
  const find = (pattern: RegExp) => {
    const m = pattern.exec(text);
    if (!m) throw new Error(`INDEX.md: not found: ${pattern.source}`);
    return m[1]!;
  };
  return {
    blocks: number(find(/^([\d,]+) blocks/m)),
    specialty: number(find(/^\| Specialty coffee shops \| ([\d,]+) \|/m)),
    regular: number(find(/^\| Regular coffee shops[^|]*\| ([\d,]+) \|/m)),
    other: number(find(/^\| Not coffee shops[^|]*\| ([\d,]+) \|/m)),
    checkedOn: find(/Data checked (\d{4}-\d{2}-\d{2})/),
  };
}

export function readSource(folder: string): { blocks: ParsedBlock[]; totals: IndexTotals } {
  const blocks = readdirSync(folder)
    .filter((f) =>
      /^(\d{3}-\d{3}|downtown|uptown|roosevelt-island|brooklyn|queens)_.+\.md$/.test(f),
    )
    .sort()
    .map((f) => parseBlock(f.slice(0, -3), readFileSync(`${folder}/${f}`, 'utf8')));
  return { blocks, totals: parseIndex(readFileSync(`${folder}/INDEX.md`, 'utf8')) };
}
