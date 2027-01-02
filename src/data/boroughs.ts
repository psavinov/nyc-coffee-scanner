/** Every borough has its own data files, and only one is loaded at a time. */
export type Borough = 'manhattan' | 'brooklyn' | 'queens';
export const BOROUGHS: readonly Borough[] = ['manhattan', 'brooklyn', 'queens'];
