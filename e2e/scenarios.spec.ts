import { expect, isPhone, openHighlights, openMenu, openPlace, start, test } from './fixtures.ts';

test('first visit: defaults, title, update date, and only the map provider is contacted', async ({
  page,
  external,
}) => {
  const failed: string[] = [];
  page.on('response', (r) => r.status() >= 400 && failed.push(r.url()));
  await start(page);
  await expect(page).toHaveTitle('🗽 NYC Coffee Scanner ☕');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('🗽 NYC Coffee Scanner ☕');
  await openMenu(page);
  await expect(page.getByRole('switch', { name: 'Show block colors' })).toBeChecked();
  await expect(page.getByRole('switch', { name: /Show coffee places/ })).not.toBeChecked();
  await expect(page.getByText(/^Data updated: /)).toBeVisible();
  expect([...new Set(external.map((u) => new URL(u).host))]).toEqual(['tiles.openfreemap.org']);
  expect(failed).toEqual([]);
});

test('filters are combined and cleared', async ({ page }) => {
  await start(page);
  await openMenu(page);
  await openHighlights(page);
  await page.getByRole('switch', { name: 'No specialty coffee' }).click();
  await page.getByRole('switch', { name: 'Subway exit' }).click();
  await page.getByRole('switch', { name: /Large offices/ }).click();
  await expect(page.getByText('88 blocks found')).toBeVisible();
  await page.getByPlaceholder('All neighborhoods').click();
  await page.locator('[role=option]').filter({ hasText: 'Chelsea' }).first().click();
  await expect(page.getByText(/^\d+ blocks? found$/)).not.toHaveText('88 blocks found');
  await page.keyboard.press('Escape');
  await openMenu(page);
  await page.getByRole('button', { name: 'Clear all filters (4)' }).click();
  await expect(page.getByText(/blocks? found/)).toHaveCount(0);
  await expect(page.getByRole('switch', { name: 'Subway exit' })).not.toBeChecked();
});

test('search opens a card, and a note survives a reload', async ({ page }) => {
  await start(page);
  let card = await openPlace(page, 'birch 56 7', 'Birch Coffee');
  await expect(card.getByRole('link', { name: /Google Maps/ })).toHaveAttribute(
    'href',
    /google\.com\/maps\/search/,
  );
  await card.getByRole('button', { name: 'Add note' }).click();
  await card.getByRole('textbox', { name: 'Your note' }).fill('Good flat white');
  await card.getByRole('button', { name: 'Save' }).click();
  await expect(card.getByText('Good flat white')).toBeVisible();

  await page.reload();
  card = await openPlace(page, 'birch 56 7', 'Birch Coffee');
  await expect(card.getByText(/^Added /)).toBeVisible();
  await card.getByRole('button', { name: /^Delete note/ }).click();
  await expect(card.getByText('Good flat white')).toHaveCount(0);
  await card.getByRole('button', { name: 'Undo' }).click();
  await expect(card.getByText('Good flat white')).toBeVisible();
});

test('the card closes by the icon, by Escape, and by a tap outside only on a phone', async ({
  page,
}) => {
  await start(page);
  let card = await openPlace(page, 'birch 56 7', 'Birch Coffee');
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toHaveCount(0);
  card = await openPlace(page, 'birch 56 7', 'Birch Coffee');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  card = await openPlace(page, 'birch 56 7', 'Birch Coffee');
  if (isPhone(page)) {
    await page.getByTestId('backdrop').click({ position: { x: 100, y: 90 } });
    await expect(card).toHaveCount(0);
  } else await expect(page.getByTestId('backdrop')).toHaveCount(0);
});

test('a click on the map opens the block', async ({ page }) => {
  await start(page);
  const box = (await page.locator('.maplibregl-canvas').boundingBox())!;
  const panel = page.getByRole('dialog', { name: /St – / });
  // The data reaches the map a little after the map appears.
  await expect(async () => {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
    await expect(panel).toBeVisible({ timeout: 700 });
  }).toPass();
  await expect(panel).toContainText('Subway exits');
});

test('language and theme are remembered', async ({ page }) => {
  await start(page);
  await openMenu(page);
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ru');
  await page.getByRole('combobox', { name: 'Тема' }).selectOption('dark');
  await page.reload();
  await openMenu(page);
  await expect(page.getByRole('button', { name: 'Контакты' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
});

for (const [locale, lang, contact] of [
  ['es-MX', 'es', 'Contacto'],
  ['de-DE', 'en', 'Contact'],
] as const)
  test.describe(`a browser in ${locale}`, () => {
    test.use({ locale });
    test(`starts in ${lang}`, async ({ page }) => {
      await start(page);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await openMenu(page);
      await expect(page.getByRole('button', { name: contact, exact: true })).toBeVisible();
    });
  });

test('contact and sources windows', async ({ page }) => {
  await start(page);
  await openMenu(page);
  await page.getByRole('button', { name: 'Contact' }).click();
  await expect(page.getByRole('dialog', { name: 'Contact' })).toContainText(
    'me (at) pavelsavinov.info',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Contact' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sources' }).click();
  await expect(page.getByRole('dialog', { name: 'Sources' })).toContainText('updated monthly');
});

for (const [borough, query, place, address] of [
  ['Brooklyn', 'kos kaffe', 'Kos Kaffe', '251 5th Ave'],
  ['Queens', 'mighty oak', 'Mighty Oak Roasters', '28-01 24th Ave'],
] as const)
  test(`${borough} is chosen, searched and remembered`, async ({ page }) => {
    await start(page);
    await openMenu(page);
    await page.getByText(borough, { exact: true }).click();
    await expect(page.getByRole('main', { name: `Map of ${borough}` })).toBeVisible();
    const card = await openPlace(page, query, place);
    await expect(card).toContainText(address);
    await page.reload();
    await openMenu(page);
    await expect(page.getByRole('radio', { name: borough })).toBeChecked();
  });
