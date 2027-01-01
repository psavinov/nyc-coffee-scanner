// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { assignIds, type PlaceKey } from './place-ids.ts';

const A = '001-003_A_B';
const B = '003-005_A_B';
const joe: PlaceKey = { name: "Joe's Café", address: '1 E 2nd St', blockId: A };
const starbucks1: PlaceKey = { name: 'Starbucks', address: '5 1st Ave', blockId: A };
const starbucks2: PlaceKey = { name: 'Starbucks', address: '9 1st Ave', blockId: A };

let n = 0;
const newId = () => `id-${++n}`;
const first = assignIds([joe, starbucks1, starbucks2], [], '2027-01-01', newId);
const again = (places: PlaceKey[], registry = first.registry) =>
  assignIds(places, registry, '2027-02-01', newId);

test('a second run changes nothing', () => {
  const run = again([joe, starbucks1, starbucks2]);
  expect(run.ids).toEqual(first.ids);
  expect(run.registry).toEqual(first.registry);
  expect(Object.values(run.report).flat()).toEqual([]);
});

test('other spelling keeps the id', () => {
  expect(again([{ ...joe, name: 'JOES CAFE', address: '1 East 2 Street' }]).ids).toEqual([
    first.ids[0],
  ]);
});

test('the same name in the same block keeps the id when the address changes', () => {
  const run = again([{ ...joe, address: '3 E 2nd St' }, starbucks1, starbucks2]);
  expect(run.ids).toEqual(first.ids);
  expect(run.report.changed).toHaveLength(1);
  expect(run.report.questions).toEqual([]);
});

describe('questions for a person', () => {
  test('a new name at the same address', () => {
    const run = again([{ ...joe, name: 'Moon Coffee' }, starbucks1, starbucks2]);
    expect(run.ids[0]).not.toBe(first.ids[0]);
    expect(run.report.questions).toMatchObject([
      { from: { id: first.ids[0] }, to: { name: 'Moon Coffee' } },
    ]);
  });

  test('a move to another block', () => {
    const run = again([{ ...joe, address: '77 E 4th St', blockId: B }, starbucks1, starbucks2]);
    expect(run.report.questions).toHaveLength(1);
  });
});

test('two branches of a chain are never mixed up', () => {
  const run = again([joe, starbucks2]);
  expect(run.ids).toEqual([first.ids[0], first.ids[2]]);
  expect(run.report.retired.map((e) => e.id)).toEqual([first.ids[1]]);
  const moved = again([joe, starbucks1, { ...starbucks2, address: '11 1st Ave' }]);
  expect(moved.ids.slice(0, 2)).toEqual(first.ids.slice(0, 2));
});

test('a closed place keeps its entry, and its id returns when it opens again', () => {
  const closed = again([starbucks1, starbucks2]);
  const entry = closed.registry.find((e) => e.id === first.ids[0]);
  expect(entry?.retiredOn).toBe('2027-02-01');
  const later = assignIds([starbucks1, starbucks2], closed.registry, '2027-03-01', newId);
  expect(later.registry.find((e) => e.id === first.ids[0])?.retiredOn).toBe('2027-02-01');
  const open = assignIds([joe, starbucks1, starbucks2], closed.registry, '2027-04-01', newId);
  expect(open.ids).toEqual(first.ids);
  expect(open.report.reopened).toHaveLength(1);
});

test('creates real UUIDs by default', () => {
  expect(assignIds([joe], [], '2027-01-01').ids[0]).toMatch(/^[0-9a-f-]{36}$/);
});
