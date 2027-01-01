import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { openApp, prepare } from '../tests/app.tsx';
import { App } from './App.tsx';
import { useModel } from './state/context.ts';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';
import { useNotice } from './ui/notice.ts';
import { Providers } from './ui/Providers.tsx';

afterEach(() => vi.useRealTimers());

test('shows loading, then the application', async () => {
  prepare();
  render(<App />);
  expect(screen.getByText('Loading…')).toBeInTheDocument();
  expect(await screen.findByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
  expect(screen.getByRole('main')).toBeInTheDocument();
});

test('a failed download can be repeated', async () => {
  let offline = true;
  prepare({ offline: () => offline });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
  offline = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
});

test('a broken component shows a message instead of an empty page', () => {
  prepare();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // Outside of the data, this hook throws.
  const Broken = () => <>{useModel().places.length}</>;
  render(
    <Providers>
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>
    </Providers>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Your notes are safe');
});

test('a message disappears after eight seconds, but not under the mouse', async () => {
  await openApp();
  vi.useFakeTimers();
  act(() => useNotice.getState().show('Hello'));
  const text = screen.getByText('Hello');
  fireEvent.mouseEnter(text.closest('.notice')!);
  act(() => vi.advanceTimersByTime(20_000));
  expect(text).toBeInTheDocument();
  fireEvent.mouseLeave(text.closest('.notice')!);
  act(() => vi.advanceTimersByTime(8_000));
  expect(text).not.toBeInTheDocument();
});
