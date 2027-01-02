/** Starts the whole application with the real data and the fake map. */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { App } from '../src/App.tsx';
import { applyLanguage } from '../src/i18n/index.ts';
import { useNotes } from '../src/notes/store.ts';
import { initialState, useStore } from '../src/state/store.ts';
import { useNotice } from '../src/ui/notice.ts';
import { fakeMap } from './fake-map.tsx';
import { fileAt } from './real-data.ts';

export interface Options {
  phone?: boolean;
  dark?: boolean;
  webgl?: boolean;
  /** Which addresses fail. */
  offline?: (url: string) => boolean;
}

const STYLE = {
  version: 8,
  sources: {},
  layers: [
    { id: 'street', type: 'symbol', layout: { 'text-field': 'x' }, paint: {} },
    { id: 'shield', type: 'symbol', layout: { 'text-field': 'x' } },
    { id: 'land', type: 'background' },
  ],
};

export function prepare({
  phone = false,
  dark = false,
  webgl = true,
  offline = () => false,
}: Options = {}) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query.includes('max-width') ? phone : query.includes('dark') ? dark : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue((webgl ? {} : null) as never);
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (offline(url)) return new Response('', { status: 503 });
    return Response.json(fileAt(url) ?? STYLE);
  });
  fakeMap.images.clear();
  fakeMap.easeTo.mockClear();
  fakeMap.fitBounds.mockClear();
  useStore.setState(initialState());
  useNotes.setState({ notes: [], drafts: {}, deleted: null });
  useNotice.setState({ notice: null });
  applyLanguage('en');
  return { fetch };
}

export async function openApp(options: Options = {}) {
  const mocks = prepare(options);
  const user = userEvent.setup();
  const view = render(<App />);
  await screen.findByRole('button', { name: /^(Open|Close) menu$/ });
  if (options.webgl !== false) {
    await screen.findByTestId('map');
    // The data of the map is recorded after the first picture.
    await waitFor(() => expect(fakeMap.sources.has('blocks')).toBe(true));
  }
  return { user, ...mocks, ...view };
}

/** The highlights are in a closed part of the menu. */
export async function openHighlights(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /^Highlight blocks/ }));
  await screen.findByRole('switch', { name: 'Bus stop' });
}

/** Clicks the map where the given features are. */
export const clickMap = (...features: { layer: string; id?: string; point?: number[] }[]) =>
  act(async () =>
    (fakeMap.props['onClick'] as (e: unknown) => void)({
      features: features.map((f) => ({
        layer: { id: f.layer },
        properties: { id: f.id, cluster_id: 1 },
        geometry: { type: 'Point', coordinates: f.point ?? [0, 0] },
      })),
    }),
  );

interface Feature {
  properties: Record<string, unknown>;
}
export const features = (source: string) =>
  (fakeMap.sources.get(source)?.['data'] as { features: Feature[] } | undefined)?.features ?? [];
