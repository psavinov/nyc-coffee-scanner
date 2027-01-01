/** Local storage with a version, validation on read and a clear result on write. It never throws. */
export interface Stored<T> {
  read(): T;
  /** False when the browser refused to save. */
  write(value: T): boolean;
  /** Calls back when another tab changes the value. Returns a function that stops it. */
  watch(listener: (value: T) => void): () => void;
}

export interface StoredOptions<T> {
  key: string;
  version: number;
  empty: T;
  isValid: (value: unknown) => value is T;
  /** Turns the value of an older version into the current form. */
  migrate?: (value: unknown, version: number) => unknown;
}

export const PREFIX = 'nyc-coffee-scanner.';

export function stored<T>({ key, version, empty, isValid, migrate }: StoredOptions<T>): Stored<T> {
  const name = PREFIX + key;

  const parse = (text: string | null): T => {
    if (!text) return empty;
    try {
      const data = JSON.parse(text) as { version?: unknown; value?: unknown } | null;
      if (!data || typeof data.version !== 'number') return empty;
      const value =
        data.version === version
          ? data.value
          : migrate && data.version < version
            ? migrate(data.value, data.version)
            : undefined;
      return isValid(value) ? value : empty;
    } catch {
      return empty;
    }
  };

  return {
    read() {
      try {
        return parse(window.localStorage.getItem(name));
      } catch {
        return empty;
      }
    },
    write(value) {
      try {
        window.localStorage.setItem(name, JSON.stringify({ version, value }));
        return true;
      } catch {
        return false;
      }
    },
    watch(listener) {
      const handle = (e: StorageEvent) => {
        if (e.key === name || e.key === null) listener(parse(e.newValue));
      };
      window.addEventListener('storage', handle);
      return () => window.removeEventListener('storage', handle);
    },
  };
}
