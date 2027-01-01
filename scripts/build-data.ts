/**
 * Turns the block files into the JSON of the application.
 * npm run data:build -- --source <folder with block files> [--accept-new]
 * npm run data:verify    checks the JSON in the repository without the block files
 * npm run data:touch     sets the update date to now
 */
import { parseArgs } from 'node:util';
import type {
  Block,
  BlocksFile,
  IncomeFile,
  LocationsFile,
  MetaFile,
  NeighbourhoodsFile,
  Place,
  PlaceIdsFile,
  PlacesFile,
  WebsitesFile,
} from '../src/data/types.ts';
import { needsLocation } from './find-locations.ts';
import { readData, writeData } from './lib/files.ts';
import { distance } from './lib/geo.ts';
import { load } from './lib/load.ts';
import { findNeighbourhood } from './lib/neighbourhoods.ts';

/** A larger change of the number of places must be confirmed with --accept-new. */
const MAX_CHANGE = 0.1;

/** Checks that need more than one file. */
export function verify(
  blocks: BlocksFile,
  places: PlacesFile,
  neighbourhoods: NeighbourhoodsFile,
  meta: MetaFile,
): string[] {
  const errors: string[] = [];
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const hoods = new Set(neighbourhoods.map((n) => n.id));
  const ids = new Set<string>();
  if (byId.size !== blocks.length) errors.push('Two blocks have the same id');
  for (const b of blocks)
    if (!hoods.has(b.neighbourhoodId))
      errors.push(`${b.id}: unknown neighbourhood ${b.neighbourhoodId}`);
  for (const p of places) {
    if (ids.has(p.id)) errors.push(`${p.id}: the id is used twice`);
    ids.add(p.id);
    const block = byId.get(p.blockId);
    if (!block) errors.push(`${p.id}: unknown block ${p.blockId}`);
    // The longest block, Stuyvesant Town, reaches about 470 m from its centre.
    else if (distance(p.location, block.centre) > 550)
      errors.push(`${p.id}: too far from its block`);
  }
  const t = meta.totals;
  const count = (type: Place['type']) => places.filter((p) => p.type === type).length;
  const pairs: [string, number, number][] = [
    ['blocks', t.blocks, blocks.length],
    ['places', t.places, places.length],
    ['specialty', t.specialty, count('specialty')],
    ['regular', t.regular, count('regular')],
    ['other', t.other, count('other')],
  ];
  for (const [name, stated, found] of pairs)
    if (stated !== found) errors.push(`${name}: meta.json says ${stated}, found ${found}`);
  return errors;
}

const fail = (errors: string[]) => {
  if (errors.length) throw new Error(`The data has problems:\n  ${errors.join('\n  ')}`);
};

const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');

export function build(source: string, folder: string, acceptNew: boolean, log = console.log): void {
  const { blocks: parsed, places: loaded, totals, registry, report } = load(source, folder);
  const neighbourhoods = readData<NeighbourhoodsFile>(folder, 'neighbourhoods');
  const locations = readData<LocationsFile>(folder, 'locations', 'locations', {});
  const automatic = readData<WebsitesFile>(folder, 'websites', 'websites', {});
  const manual = readData<WebsitesFile>(folder, 'websites', 'websites.manual', {});
  const income = readData<IncomeFile>(folder, 'income', 'income', {});
  const before = readData<PlacesFile>(folder, 'places', 'places', []);

  const name = (p: { name: string; address: string | null }) =>
    `${p.name}, ${p.address ?? 'no address'}`;
  log(
    `Added ${report.added.length}, retired ${report.retired.length}, reopened ${report.reopened.length}, changed text ${report.changed.length}`,
  );
  if (before.length) {
    for (const p of report.added) log(`  + ${name(p)}`);
    for (const p of report.retired) log(`  - ${name(p)}`);
    for (const c of report.changed) log(`  ~ ${name(c.from)} -> ${name(c.to)}`);
    const types = new Map(before.map((p) => [p.id, p.type]));
    for (const p of loaded) {
      const old = types.get(p.id);
      if (old && old !== p.type) log(`  type: ${name(p)}: ${old} -> ${p.type}`);
    }
  }
  if (!acceptNew) {
    if (report.questions.length)
      throw new Error(
        `Are these the same places? If yes, change the text in place-ids.json. If no, use --accept-new.\n${report.questions
          .map((q) => `  ${q.from.id} ${name(q.from)} -> ${name(q.to)}`)
          .join('\n')}`,
      );
    if (before.length && Math.abs(loaded.length - before.length) / before.length > MAX_CHANGE)
      throw new Error(
        `The number of places changes from ${before.length} to ${loaded.length}. Use --accept-new if this is correct.`,
      );
  }

  const missing = loaded.filter((p) => needsLocation(p) && !locations[p.id]);
  if (missing.length)
    throw new Error(
      `${missing.length} places have no city position. Run data:locate first.\n  ${missing.map(name).join('\n  ')}`,
    );

  const blocks: Block[] = parsed.map(({ places: _places, notes: _notes, ...b }) => ({
    id: b.id,
    streets: b.streets,
    neighbourhoodId: findNeighbourhood(b, neighbourhoods),
    areaM2: b.areaM2,
    medianIncome: income[b.id] ?? null,
    centre: b.centre,
    corners: b.corners,
    subway: b.subway,
    bus: b.bus,
    offices: b.offices,
    shopping: b.shopping,
  }));
  const unknown = blocks.filter((b) => income[b.id] === undefined).length;
  if (unknown) log(`${unknown} blocks are not in income.json. Run data:income, then build again`);
  const places: Place[] = loaded.map((p) => {
    const at = locations[p.id] ?? p;
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      address: p.address,
      blockId: p.blockId,
      location: { lat: at.lat, lon: at.lon },
      sources: p.sources,
      website: (manual[p.id] ?? automatic[p.id])?.url ?? null,
    };
  });
  const meta: MetaFile = {
    schemaVersion: 1,
    updatedAt: now(),
    sourcesCheckedOn: totals.checkedOn,
    totals: {
      blocks: totals.blocks,
      places: totals.specialty + totals.regular + totals.other,
      specialty: totals.specialty,
      regular: totals.regular,
      other: totals.other,
    },
  };
  fail(verify(blocks, places, neighbourhoods, meta));

  writeData(folder, 'place-ids', registry);
  const changed = [writeData(folder, 'blocks', blocks), writeData(folder, 'places', places)].some(
    Boolean,
  );
  const old = readData<MetaFile | null>(folder, 'meta', 'meta', null);
  if (changed || !old || old.sourcesCheckedOn !== meta.sourcesCheckedOn)
    writeData(folder, 'meta', meta);
  log(
    `${blocks.length} blocks, ${places.length} places, ${places.filter((p) => p.website).length} websites. ${changed ? 'Files written' : 'Nothing changed'}`,
  );
}

export function verifyFolder(folder: string, log = console.log): void {
  const places = readData<PlacesFile>(folder, 'places');
  const registry = new Set(
    readData<PlaceIdsFile>(folder, 'place-ids')
      .filter((e) => !e.retiredOn)
      .map((e) => e.id),
  );
  readData(folder, 'chains');
  readData(folder, 'locations');
  readData(folder, 'websites');
  readData(folder, 'websites', 'websites.manual');
  const blocks = readData<BlocksFile>(folder, 'blocks');
  const income = readData<IncomeFile>(folder, 'income');
  fail([
    ...verify(
      blocks,
      places,
      readData<NeighbourhoodsFile>(folder, 'neighbourhoods'),
      readData<MetaFile>(folder, 'meta'),
    ),
    ...blocks
      .filter((b) => b.medianIncome !== income[b.id])
      .map((b) => `${b.id}: the income differs from income.json`),
    ...places.filter((p) => !registry.has(p.id)).map((p) => `${p.id}: not in place-ids.json`),
  ]);
  log(`${places.length} places are correct`);
}

export function main(argv: string[], log = console.log): void {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      source: { type: 'string' },
      data: { type: 'string', default: 'data' },
      'accept-new': { type: 'boolean', default: false },
    },
  });
  if (positionals[0] === 'verify') return verifyFolder(values.data, log);
  if (positionals[0] === 'touch') {
    writeData(values.data, 'meta', {
      ...readData<MetaFile>(values.data, 'meta'),
      updatedAt: now(),
    });
    return log(`Update date: ${now()}`);
  }
  if (!values.source) throw new Error('Give the folder with the block files: --source <folder>');
  build(values.source, values.data, values['accept-new'], log);
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
}
