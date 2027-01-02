import { expect, test } from 'vitest';
import { LANGUAGES } from '../state/store.ts';
import { detectLanguage } from './detect.ts';

test.each([
  [['ru'], 'ru'],
  [['es-MX', 'en-US'], 'es'],
  [['RU_ru'], 'ru'],
  // The first one that is supported, in the order of the visitor.
  [['uk', 'ru', 'en'], 'ru'],
  [['de-DE', 'en', 'es'], 'en'],
  [['de-DE', 'fr'], 'en'],
  [['est'], 'en'],
  [[''], 'en'],
  [[], 'en'],
] as const)('a browser with %j gets %s', (wanted, expected) =>
  expect(detectLanguage(LANGUAGES, wanted)).toBe(expected),
);
