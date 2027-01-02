import { existsSync } from 'node:fs';
import { BOROUGHS, type Borough } from '../../src/data/boroughs.ts';
import type { ChainsFile } from '../../src/data/types.ts';
import { readData } from './files.ts';

/** How the public sources call a borough. */
export const CODES: Record<
  Borough,
  {
    folder: string;
    name: string;
    county: string;
    number: string;
    lots: string;
    subway: string;
    /** South, west, north, east. */
    box: string;
  }
> = {
  manhattan: {
    folder: 'data',
    name: 'Manhattan',
    county: '061',
    number: '1',
    lots: 'MN',
    subway: 'M',
    box: '40.6995,-74.0205,40.8805,-73.9060',
  },
  brooklyn: {
    folder: 'data/brooklyn',
    name: 'Brooklyn',
    county: '047',
    number: '3',
    lots: 'BK',
    subway: 'B',
    box: '40.6340,-74.0350,40.7400,-73.9200',
  },
};

/** The option --borough, and --data for another folder than the usual one. */
export function boroughOptions(values: { borough?: string; data?: string }) {
  const borough = BOROUGHS.find((b) => b === (values.borough ?? 'manhattan'));
  if (!borough) throw new Error(`Unknown borough: ${values.borough}. Use ${BOROUGHS.join(' or ')}`);
  return { borough, data: values.data ?? CODES[borough].folder };
}

/** The chains are the same in all boroughs, so there is one list. */
export const readChains = (folder: string) =>
  readData<ChainsFile>(
    existsSync(`${folder}/chains.json`) ? folder : CODES.manhattan.folder,
    'chains',
  );
