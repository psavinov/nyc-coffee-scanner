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
    box: '40.6050,-74.0450,40.7400,-73.8900',
  },
  queens: {
    folder: 'data/queens',
    name: 'Queens',
    county: '081',
    number: '4',
    lots: 'QN',
    subway: 'Q',
    box: '40.6850,-73.9700,40.7950,-73.8800',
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
