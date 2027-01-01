/** Keeps the UUID of every place between monthly updates, because notes of users refer to it. */
import { randomUUID } from 'node:crypto';
import type { PlaceIdEntry } from '../../src/data/types.ts';
import { normalise, normaliseAddress } from '../../src/logic/text.ts';

export interface PlaceKey {
  name: string;
  address: string | null;
  blockId: string;
}

export interface IdReport {
  added: PlaceKey[];
  retired: PlaceIdEntry[];
  reopened: PlaceIdEntry[];
  /** Same place with other text: matched automatically. */
  changed: { from: PlaceIdEntry; to: PlaceKey }[];
  /** A person must decide: is it the same place? */
  questions: { from: PlaceIdEntry; to: PlaceKey }[];
}

const exact = (p: PlaceKey) => `${normalise(p.name)}|${normaliseAddress(p.address ?? '')}`;
const nameInBlock = (p: PlaceKey) => `${normalise(p.name)}|${p.blockId}`;
const addressOnly = (p: PlaceKey) => (p.address ? normaliseAddress(p.address) : '');

/** Keys that appear exactly once. Repeated ones cannot be matched safely. */
function unique<T extends PlaceKey>(items: T[], key: (p: PlaceKey) => string): Map<string, T> {
  const map = new Map<string, T | null>();
  for (const x of items) {
    const k = key(x);
    if (k) map.set(k, map.has(k) ? null : x);
  }
  return new Map([...map].filter((e): e is [string, T] => e[1] !== null));
}

export function assignIds(
  places: PlaceKey[],
  registry: PlaceIdEntry[],
  today: string,
  newId: () => string = randomUUID,
): { ids: string[]; registry: PlaceIdEntry[]; report: IdReport } {
  const report: IdReport = { added: [], retired: [], reopened: [], changed: [], questions: [] };
  const found = new Map<PlaceKey, PlaceIdEntry>();
  const used = new Set<PlaceIdEntry>();

  const match = (entries: PlaceIdEntry[], key: (p: PlaceKey) => string) => {
    const old = unique(
      entries.filter((e) => !used.has(e)),
      key,
    );
    for (const [k, place] of unique(
      places.filter((p) => !found.has(p)),
      key,
    )) {
      const entry = old.get(k);
      if (!entry) continue;
      found.set(place, entry);
      used.add(entry);
    }
  };

  const open = registry.filter((e) => !e.retiredOn);
  match(open, exact);
  match(registry, exact);
  match(open, nameInBlock);

  // The same address with another name can be a new owner or a corrected name.
  const gone = open.filter((e) => !used.has(e));
  const fresh = places.filter((p) => !found.has(p));
  const goneByAddress = unique(gone, addressOnly);
  const goneByName = unique(gone, (p) => normalise(p.name));
  const freshByName = unique(fresh, (p) => normalise(p.name));
  for (const to of fresh) {
    const from =
      goneByAddress.get(addressOnly(to)) ??
      (freshByName.has(normalise(to.name)) ? goneByName.get(normalise(to.name)) : undefined);
    if (from) report.questions.push({ from, to });
  }

  const entries: PlaceIdEntry[] = places.map((p) => {
    const old = found.get(p);
    const key = { name: p.name, address: p.address, blockId: p.blockId };
    if (!old) {
      report.added.push(key);
      return { id: newId(), ...key, firstSeen: today, retiredOn: null };
    }
    if (old.retiredOn) report.reopened.push(old);
    else if (exact(old) !== exact(p)) report.changed.push({ from: old, to: key });
    return { ...old, ...key, retiredOn: null };
  });

  const closed = registry
    .filter((e) => !used.has(e))
    .map((e) => {
      if (e.retiredOn) return e;
      report.retired.push(e);
      return { ...e, retiredOn: today };
    });

  return {
    ids: entries.map((e) => e.id),
    registry: [...entries, ...closed].sort((a, b) => (a.id < b.id ? -1 : 1)),
    report,
  };
}
