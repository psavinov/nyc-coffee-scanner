import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, isPhone, openMenu, start, test } from './fixtures.ts';

const check = async (page: Page, name: string) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target).join(', ')}`),
  ).toEqual([]);
};

for (const theme of ['light', 'dark'] as const)
  for (const language of ['en', 'ru', 'es'])
    test(`every screen passes axe: ${theme}, ${language}`, async ({ page, browserName }) => {
      test.skip(
        browserName !== 'chromium' && language !== 'ru',
        'The rules do not depend on the browser',
      );
      test.slow();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(
        ([l, t]) =>
          localStorage.setItem(
            'nyc-coffee-scanner.settings',
            JSON.stringify({ version: 1, value: { language: l, theme: t, menuOpen: true } }),
          ),
        [language, theme],
      );
      await start(page);
      await check(page, 'start');
      await openMenu(page);
      // The highlights, the figures, and the eight parts of the figures.
      const parts = page.locator('.foldable button');
      for (let i = 0; i < 10; i++) await parts.nth(i).click();
      await page.getByRole('switch').nth(1).click();
      await page.locator('.foldable .foldable input').first().click();
      await check(page, 'menu');
      const windows = page
        .locator('.menu .mantine-Button-root:not([disabled])')
        .filter({ hasNotText: '(' });
      const count = await windows.count();
      expect(count).toBe(4);
      for (let i = 0; i < count; i++) {
        await windows.nth(i).click();
        await expect(page.locator('.mantine-Modal-content')).toBeVisible();
        await check(page, `window ${i}`);
        await page.keyboard.press('Escape');
        await expect(page.locator('.mantine-Modal-content')).toHaveCount(0);
      }
      const search = page.locator('.menu input[role=combobox]').first();
      await search.click();
      await search.fill('birch 56 7');
      await expect(page.locator('[role=option]').filter({ hasText: 'Birch' })).toBeVisible();
      await check(page, 'suggestions');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      const card = page.getByRole('dialog', { name: 'Birch Coffee' });
      await card.locator('.notes button').click();
      await card.locator('textarea').fill('x');
      await check(page, 'writing a note');
      await card.locator('button[type=submit]').click();
      await expect(card.locator('time')).toBeVisible();
      await check(page, 'card');
      await card.locator('button').last().click();
      await expect(page.getByRole('dialog', { name: /St – / })).toBeVisible();
      await check(page, 'block');
      await page.locator('.side-panel .mantine-Button-root').first().click();
      await page.locator('.side-panel .mantine-Button-root').nth(1).click();
      await expect(page.locator('.compare')).toBeVisible();
      await check(page, 'comparison');
      await page.keyboard.press('Escape');
      await expect(page.locator('.compare')).toHaveCount(0);
      // The focus is not lost, although the card that opened the comparison is closed.
      await expect(page.locator('button:focus')).toHaveCount(1);
      await check(page, 'map with a comparison');
      await openMenu(page);
      await windows.first().click();
      await page.locator('.mantine-Modal-content select').selectOption('office');
      await check(page, 'ranking');
    });

test('everything works with the keyboard only', async ({ page, browserName }) => {
  test.skip(
    isPhone(page) || browserName === 'webkit',
    'Desktop keyboard; Safari does not tab to buttons by default',
  );
  await start(page);
  const reach = async (name: string | RegExp, role: 'switch' | 'button' | 'combobox' | 'link') => {
    const target = page.getByRole(role, { name }).first();
    for (let i = 0; i < 60; i++) {
      if (await target.evaluate((e) => e === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`${name} cannot be reached`);
  };
  await reach('Highlight blocks', 'button');
  await page.keyboard.press('Enter');
  await reach('Subway exit', 'switch');
  await page.keyboard.press('Space');
  await expect(page.getByText('321 blocks found')).toBeVisible();
  await reach('List of blocks', 'button');
  await page.keyboard.press('Enter');
  const list = page.getByRole('dialog', { name: 'List of blocks' });
  await expect(list).toBeVisible();
  await reach(/St – /, 'button');
  await page.keyboard.press('Enter');
  const block = page.getByRole('dialog', { name: /St – / });
  await expect(block.getByRole('heading').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(block).toHaveCount(0);
  await reach(/Clear all filters/, 'button');
  await page.keyboard.press('Enter');
  await expect(page.getByText('321 blocks found')).toHaveCount(0);
});
