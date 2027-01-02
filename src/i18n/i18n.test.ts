import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, test } from 'vitest';
import neighbourhoods from '../../data/neighbourhoods.json';
import brooklyn from '../../data/brooklyn/neighbourhoods.json';
import queens from '../../data/queens/neighbourhoods.json';
import { LANGUAGES } from '../state/store.ts';
import {
  formatArea,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatPercent,
  formatStat,
  formatUpdate,
} from './format.ts';
import { applyLanguage, i18n } from './index.ts';
import en from './locales/en.json';
import es from './locales/es.json';
import ru from './locales/ru.json';

const files: Record<string, Record<string, string>> = { en, ru, es };
const PLURAL = /_(zero|one|two|few|many|other)$/;
const base = (file: Record<string, string>) =>
  [...new Set(Object.keys(file).map((k) => k.replace(PLURAL, '')))].sort();
const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort();

afterEach(() => applyLanguage('en'));

describe.each(LANGUAGES)('texts in %s', (language) => {
  const file = files[language]!;

  test('has the same keys as English, and no empty text', () => {
    expect(base(file)).toEqual(base(en));
    expect(Object.entries(file).filter(([, v]) => !v.trim())).toEqual([]);
  });

  test('has the same placeholders', () => {
    for (const [key, text] of Object.entries(file)) {
      const original = files['en']![key] ?? files['en']![key.replace(PLURAL, '_other')]!;
      expect([key, placeholders(text)]).toEqual([key, placeholders(original)]);
    }
  });

  test('has every plural form that the language needs', () => {
    const forms = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
    const plurals = new Set(
      Object.keys(en)
        .filter((k) => PLURAL.test(k))
        .map((k) => k.replace(PLURAL, '')),
    );
    for (const key of plurals)
      for (const form of forms) expect(file).toHaveProperty([`${key}_${form}`]);
  });

  test('has names of all neighbourhoods', () => {
    for (const n of [...neighbourhoods, ...brooklyn, ...queens])
      expect(n.name[language]).toBeTruthy();
  });
});

test('translations differ from English, except for patterns and names', () => {
  const names = { ru: [], es: ['borough.manhattan', 'borough.brooklyn', 'borough.queens'] };
  for (const language of ['ru', 'es'] as const)
    expect(
      Object.entries(files[language]!)
        .filter(([k, v]) => v === files['en']![k])
        .map(([k]) => k),
    ).toEqual([...names[language], 'legend.range']);
});

test.each([
  [0, '0 заведений', '0 places', '0 lugares'],
  [1, '1 заведение', '1 place', '1 lugar'],
  [2, '2 заведения', '2 places', '2 lugares'],
  [5, '5 заведений', '5 places', '5 lugares'],
  [11, '11 заведений', '11 places', '11 lugares'],
  [21, '21 заведение', '21 places', '21 lugares'],
  [22, '22 заведения', '22 places', '22 lugares'],
])('plural forms of %i', (count, russian, english, spanish) => {
  const text = (lng: string) => i18n.t('block.count', { lng, count });
  expect([text('ru'), text('en'), text('es')]).toEqual([russian, english, spanish]);
});

test('changing the language changes texts and the page', () => {
  applyLanguage('ru');
  expect(i18n.t('common.close')).toBe('Закрыть');
  expect(document.documentElement.lang).toBe('ru');
});

test('dates, numbers and areas', () => {
  const time = '2027-01-01T18:05:00Z';
  expect(formatUpdate(time, 'en')).toMatch(/Jan 1, 2027.*1:05.PM EST/);
  expect(formatUpdate(time, 'ru')).toMatch(/1 янв\. 2027.*13:05/);
  expect(formatDateTime(time, 'es', 'UTC')).toMatch(/ene/);
  expect(formatDateTime(time, 'en')).toMatch(/2027/);
  expect(formatNumber(2527, 'en')).toBe('2,527');
  expect(formatArea(9300, 'en')).toBe('100,000 sq ft');
  expect(formatArea(9300, 'ru')).toMatch(/9.?300 м²/);
  expect(formatArea(9300, 'es')).toMatch(/m²$/);
  expect(formatMoney(142_000, 'en')).toBe('$142,000');
  expect(formatMoney(142_000, 'ru')).toMatch(/142.000.\$/);
  expect(formatPercent(15, 'en')).toBe('15%');
});

test('limits and ranges of the socio-economic figures are short', () => {
  expect(formatStat('income', 'en', 50_000)).toBe('$50K');
  expect(formatStat('income', 'en', 50_000, 100_000)).toMatch(/^\$50.*100K$/);
  expect(formatStat('condo', 'ru', 12_000, 16_000)).toMatch(/^12–16.тыс\..\$$/);
  expect(formatStat('rent', 'en', 1500, 2500)).toMatch(/^\$1,500.*2,500$/);
  expect(formatStat('jobs', 'en', 1000, 3000)).toBe('1,000–3,000');
  expect(formatStat('age', 'en', 35, 40)).toBe('35–40');
  expect(formatStat('vacancy', 'en', 10, 20)).toMatch(/^10.*20%$/);
});

test('components contain no plain text', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
    (f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx') && f !== 'main.tsx',
  );
  const found: string[] = [];
  for (const file of files) {
    const text = readFileSync(`src/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    // Words directly between tags, or in an attribute that people read or hear.
    for (const m of text.matchAll(
      /<\/?[\w.]+(?:\s[^<>]*)?>\s*([A-Za-z][a-z]+(?: [A-Za-z]+)*)\s*<\//g,
    ))
      found.push(`${file}: ${m[1]}`);
    for (const m of text.matchAll(
      /(?:aria-label|title|placeholder|label|alt|description)="([^"]*[A-Za-z]{2}[^"]*)"/g,
    ))
      found.push(`${file}: ${m[1]}`);
  }
  expect(found).toEqual([]);
});

test('every text is used', () => {
  const code = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
    .map((f) => readFileSync(`src/${f}`, 'utf8'))
    .join('\n');
  const groups = [...code.matchAll(/t\(`(\w+\.)\$\{/g)].map((m) => m[1]!);
  const unused = base(en).filter(
    (k) => !code.includes(`'${k}'`) && !groups.some((g) => k.startsWith(g)),
  );
  expect(unused).toEqual([]);
});
