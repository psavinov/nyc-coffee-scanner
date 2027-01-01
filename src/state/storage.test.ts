import { expect, test, vi } from 'vitest';
import { PREFIX, stored } from './storage.ts';

const numbers = stored<number[]>({
  key: 'numbers',
  version: 2,
  empty: [],
  isValid: (v): v is number[] => Array.isArray(v) && v.every((x) => typeof x === 'number'),
  migrate: (v) => (typeof v === 'number' ? [v] : v),
});
const set = (text: string) => window.localStorage.setItem(`${PREFIX}numbers`, text);

test('keeps a value', () => {
  expect(numbers.read()).toEqual([]);
  expect(numbers.write([1, 2])).toBe(true);
  expect(numbers.read()).toEqual([1, 2]);
});

test.each([
  ['damaged text', '{"version":2,'],
  ['null', 'null'],
  ['no version', '{"value":[1]}'],
  ['a wrong value', '{"version":2,"value":["a"]}'],
  ['a newer version', '{"version":3,"value":[1]}'],
])('%s gives the empty value', (_name, text) => {
  set(text);
  expect(numbers.read()).toEqual([]);
});

test('migrates an older version', () => {
  set('{"version":1,"value":7}');
  expect(numbers.read()).toEqual([7]);
});

test('a full or blocked storage does not throw', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError');
  });
  expect(numbers.write([1])).toBe(false);
  expect(numbers.read()).toEqual([]);
});

test('reports changes of another tab until stopped', () => {
  const listener = vi.fn();
  const stop = numbers.watch(listener);
  const send = (key: string | null, newValue: string | null) =>
    window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
  send(`${PREFIX}numbers`, '{"version":2,"value":[5]}');
  send('other', '1');
  send(null, null);
  expect(listener.mock.calls).toEqual([[[5]], [[]]]);
  stop();
  send(null, null);
  expect(listener).toHaveBeenCalledTimes(2);
});
