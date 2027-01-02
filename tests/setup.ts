import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// The first test of a file also loads the map code, which takes over a second on a busy machine.
configure({ asyncUtilTimeout: 5_000 });

vi.mock('@vis.gl/react-maplibre', () => import('./fake-map.tsx'));
vi.mock('maplibre-gl', () => ({ setWorkerUrl: () => {} }));

// Mantine asks for these browser functions, which jsdom does not have.
if (typeof window !== 'undefined') {
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
}

afterEach(() => {
  cleanup();
  if (typeof window !== 'undefined') window.localStorage.clear();
  vi.restoreAllMocks();
});
