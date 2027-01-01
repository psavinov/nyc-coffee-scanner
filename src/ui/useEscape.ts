import { useEffect, useEffectEvent } from 'react';

/** True when something above the menu or the card closes itself with Escape. */
const isCovered = () =>
  document.querySelector('[role=combobox][aria-expanded=true]') !== null ||
  // A window that is fading out has already given the focus back.
  (document.querySelector('.mantine-Modal-content') !== null &&
    !document.activeElement?.closest('.menu, .side-panel'));

/**
 * Noted before any other listener runs: a window above is already gone when its own listener has
 * finished, and one key press would close both.
 */
let wasCovered = false;
window.addEventListener(
  'keydown',
  () => {
    wasCovered = isCovered();
  },
  { capture: true },
);

/** Closes the menu or the card with Escape, unless something above it is open. */
export function useEscape(active: boolean, onEscape: () => void): void {
  const handle = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !wasCovered) onEscape();
  });
  useEffect(() => {
    if (!active) return;
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [active]);
}
