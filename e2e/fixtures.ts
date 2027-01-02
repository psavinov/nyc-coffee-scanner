import { test as base, expect, type Page } from '@playwright/test';

/** A small map style without tiles, so that tests never load public servers. */
const STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {},
  layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#dddddd' } }],
};

export const test = base.extend<{ external: string[]; problems: string[] }>({
  /** Addresses outside of the site that the page asked for. */
  external: [
    async ({ page, baseURL }, use) => {
      const urls: string[] = [];
      await page.route(
        (url) => url.origin !== new URL(baseURL!).origin && url.protocol.startsWith('http'),
        (route) => {
          const url = route.request().url();
          urls.push(url);
          const headers = { 'access-control-allow-origin': '*' };
          if (url.includes('/styles/')) return route.fulfill({ json: STYLE, headers });
          if (url.includes('/fonts/')) return route.fulfill({ body: '', headers });
          return route.abort();
        },
      );
      await use(urls);
    },
    { auto: true },
  ],
  /** Errors of the page fail every test. */
  problems: [
    async ({ page }, use) => {
      const list: string[] = [];
      page.on('pageerror', (e) => list.push(e.message));
      page.on('console', (m) => m.type() === 'error' && list.push(m.text()));
      await use(list);
      expect(list).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const isPhone = (page: Page) => page.viewportSize()!.width <= 768;

export async function start(page: Page) {
  await page.goto('./');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
}

/** On phones the menu is closed at first. */
export async function openMenu(page: Page) {
  const button = page.locator('[data-menu-button]');
  await button.waitFor();
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
  await expect(page.getByRole('navigation')).toBeVisible();
}

/** The highlights are in a closed part of the menu. */
export const openHighlights = (page: Page) =>
  page.getByRole('button', { name: /^Highlight blocks/ }).click();

export async function openPlace(page: Page, text: string, name: string) {
  await openMenu(page);
  const field = page.getByRole('combobox', { name: 'Search by name or address' });
  // The list is hidden while the field is scrolled away, and only Chromium scrolls by filling.
  await field.click();
  await field.fill(text);
  await page.locator('[role=option]').filter({ hasText: name }).first().click();
  const card = page.getByRole('dialog', { name });
  await expect(card).toBeVisible();
  return card;
}
