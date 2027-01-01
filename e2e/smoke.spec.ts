import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('opens from a subfolder with the title and no accessibility problems', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (r) => r.status() >= 400 && failed.push(r.url()));
  await page.goto('./');
  await expect(page).toHaveTitle('🗽 NYC Coffee Scanner ☕');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(failed).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
