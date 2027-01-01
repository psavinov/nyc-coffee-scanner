import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { validate, type SchemaName } from './validate.ts';

/** Every entry on its own line, so that changes are easy to review. */
export function toJson(data: unknown): string {
  if (Array.isArray(data))
    return data.length ? `[\n${data.map((x) => JSON.stringify(x)).join(',\n')}\n]\n` : '[]\n';
  const lines = Object.entries(data as object).map(
    ([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`,
  );
  return lines.length ? `{\n${lines.join(',\n')}\n}\n` : '{}\n';
}

export function readData<T>(folder: string, name: SchemaName, file = name as string, empty?: T): T {
  const path = `${folder}/${file}.json`;
  if (empty !== undefined && !existsSync(path)) return empty;
  return validate<T>(name, JSON.parse(readFileSync(path, 'utf8')));
}

/** Validates, then writes. Returns false when the file already has this content. */
export function writeData(
  folder: string,
  name: SchemaName,
  data: unknown,
  file = name as string,
): boolean {
  const path = `${folder}/${file}.json`;
  const text = toJson(validate(name, data));
  if (existsSync(path) && readFileSync(path, 'utf8') === text) return false;
  writeFileSync(path, text);
  return true;
}

export const today = () => new Date().toISOString().slice(0, 10);
