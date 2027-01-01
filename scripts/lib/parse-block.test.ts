// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  parseBlock,
  parseBuilding,
  parseBusStop,
  parseCount,
  parseIndex,
  parseStation,
  readSource,
} from './parse-block.ts';

const FOLDER = 'tests/fixtures/blocks';
const ID = '045-047_5th-Ave_6th-Ave';
const text = readFileSync(`${FOLDER}/${ID}.md`, 'utf8');

test('reads borders, transit, buildings and places', () => {
  const b = parseBlock(ID, text);
  expect(b.streets).toEqual({
    south: 'W 45th St',
    north: 'W 47th St',
    west: '6th Ave',
    east: '5th Ave',
  });
  expect(b.areaM2).toBe(49500);
  expect(b.corners[0]).toEqual([-73.982712, 40.756771]);
  expect(b.subway.exits).toBe(2);
  expect(b.bus.stops).toBe(5);
  expect(b.offices).toHaveLength(8);
  expect(b.shopping).toEqual([]);
  expect(b.places).toHaveLength(13);
  expect(b.places[0]).toEqual({
    name: 'Ground Central Coffee Company',
    type: 'regular',
    address: '1166 6th Ave',
    lat: 40.756669,
    lon: -73.982183,
    sources: ['google-maps', 'doh'],
  });
});

test('an outline replaces the four corners', () => {
  const row = '| Outline | 40.1, -74.1; 40.1, -74.0; 40.2, -74.0; 40.3, -74.05; 40.2, -74.1 |\n';
  const b = parseBlock('downtown_A_B_C_D', text.replace('| SW corner', `${row}| SW corner`));
  expect(b.corners).toHaveLength(5);
  expect(b.corners[3]).toEqual([-74.05, 40.3]);
});

test('reads a folder with its control totals', () => {
  const { blocks, totals } = readSource(FOLDER);
  expect(blocks).toHaveLength(totals.blocks);
  expect(totals).toEqual({
    blocks: 7,
    specialty: 2,
    regular: 11,
    other: 18,
    checkedOn: '2027-01-01',
  });
  expect(blocks.find((b) => b.id.startsWith('003-005'))?.subway.path).toBe(
    'Christopher St station',
  );
  expect(blocks.find((b) => b.id.startsWith('001-003'))?.notes).toHaveLength(1);
  expect(blocks.find((b) => b.id.startsWith('073-075'))?.places).toEqual([]);
});

describe('details', () => {
  test.each([
    ['28 St (6): 2 exits, through a building', 2, 2],
    ['14 St/8 Av (A C E L): 3 exits, 1 of them through a building', 3, 1],
    ['W 4 St-Wash Sq (A C E B D F M): 1 exit', 1, 0],
  ])('station %s', (line, exits, throughBuilding) => {
    expect(parseStation(line)).toMatchObject({ exits, throughBuilding });
  });

  test.each([
    ['5 Av / W 46 St ×2: M4, M5 + express SIM23, SIM24', 2, ['M4', 'M5'], ['SIM23', 'SIM24']],
    ['6 Av / W 46 St: express BxM2', 1, [], ['BxM2']],
    ['Avenue A / East Houston St: M14A-SBS', 1, ['M14A-SBS'], []],
  ])('bus stop %s', (line, count, routes, expressRoutes) => {
    expect(parseBusStop(line)).toMatchObject({ count, routes, expressRoutes });
  });

  test.each([
    ['1166 6th Ave (111,900 m²)', { name: '1166 6th Ave', address: null, areaM2: 111900 }],
    [
      'MetLife Building (200 Park Ave, area not in the registry)',
      { name: 'MetLife Building', address: '200 Park Ave', areaM2: null },
    ],
    [
      'Chelsea Market (75 9th Ave, 10,600 m² of retail space)',
      { name: 'Chelsea Market', address: '75 9th Ave', areaM2: 10600 },
    ],
  ])('building %s', (line, building) => {
    expect(parseBuilding(line)).toEqual(building);
  });

  test('unknown text is an error', () => {
    expect(() => parseCount('Maybe')).toThrow('Unknown count');
    expect(() => parseStation('Station')).toThrow('Unknown subway exit');
    expect(() => parseBusStop('Stop')).toThrow('Unknown bus stop');
    expect(() => parseBuilding('House')).toThrow('Unknown building');
    expect(() => parseIndex('')).toThrow('INDEX.md');
  });
});

describe('damaged files name the file and the line', () => {
  test.each([
    ['an unknown category', 'Regular coffee shop | 1166', 'Bar | 1166', /\.md:\d+: Unknown place/],
    ['an unknown section', '## Summary', '## Totals', /\.md:\d+: Unknown section/],
    ['an unknown summary row', '| Specialty coffee shops', '| Shops', /\.md:\d+: Unknown category/],
    [
      'a wrong count',
      '| Regular coffee shops | 4',
      '| Regular coffee shops | 5',
      /says 5, found 4/,
    ],
    ['a missing row', '| South | W 45th St |\n', '', /Missing row: South/],
    ['a bad position', '40.756715, -73.980638 |', 'here |', /Unknown position/],
  ])('%s', (_name, from, to, message) => {
    expect(text).toContain(from);
    expect(() => parseBlock(ID, text.replace(from, to))).toThrow(message);
  });
});
