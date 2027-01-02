import { readFileSync } from 'node:fs';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export type SchemaName =
  | 'blocks'
  | 'places'
  | 'neighbourhoods'
  | 'chains'
  | 'meta'
  | 'place-ids'
  | 'websites'
  | 'locations'
  | 'stats'
  | 'walks';

const SCHEMAS = new URL('../../data/schema/', import.meta.url);
const ajv = new Ajv2020({ allErrors: false, allowUnionTypes: true });
(addFormats as unknown as (a: Ajv2020) => void)(ajv);
const cache = new Map<SchemaName, ValidateFunction>();

/** Returns the data unchanged, or throws with the place of the first problem. */
export function validate<T>(name: SchemaName, data: unknown): T {
  let check = cache.get(name);
  if (!check) {
    check = ajv.compile(JSON.parse(readFileSync(new URL(`${name}.schema.json`, SCHEMAS), 'utf8')));
    cache.set(name, check);
  }
  if (!check(data)) {
    const e = check.errors?.[0];
    throw new Error(
      `${name}.json: ${e?.instancePath || '/'} ${e?.message} ${JSON.stringify(e?.params)}`,
    );
  }
  return data as T;
}
