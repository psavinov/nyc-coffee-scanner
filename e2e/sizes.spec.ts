import { expect, openMenu, openPlace, start, test } from './fixtures.ts';

/** Phones upright and sideways, a tablet, a small laptop, and 400% zoom (320 x 256). */
const SIZES = [
  [320, 568],
  [360, 740],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1280, 720],
  [320, 256],
] as const;

test.describe('screen sizes', () => {
  test.skip(({ isMobile }) => isMobile, 'Sizes are set here');
  for (const [width, height] of SIZES)
    test(`${width} x ${height}: nothing is cut off, and buttons are large enough`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await start(page);
      const noSidewaysScroll = async () =>
        expect(
          await page.evaluate(() =>
            [
              document.documentElement,
              ...document.querySelectorAll(
                '.menu, .menu-body, .side-panel, .mantine-Modal-content',
              ),
            ]
              .filter((e) => e.scrollWidth > e.clientWidth + 1)
              .map((e) => e.className || e.tagName),
          ),
        ).toEqual([]);
      await noSidewaysScroll();
      await openMenu(page);
      await noSidewaysScroll();
      for (const name of ['Contact', 'Sources', 'My notes', 'List of blocks']) {
        const button = page.getByRole('button', { name });
        await button.scrollIntoViewIfNeeded();
        await button.click({ trial: true });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      }
      const card = await openPlace(page, 'birch 56 7', 'Birch Coffee');
      await noSidewaysScroll();
      const box = (await card.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      expect(box.y).toBeGreaterThanOrEqual(0);
      const close = (await card.getByRole('button', { name: 'Close' }).boundingBox())!;
      expect([close.width, close.height].map(Math.round)).toEqual([44, 44]);
      await card.getByRole('button', { name: 'Show the block' }).click();
      await noSidewaysScroll();
      await page.getByRole('button', { name: 'Add to comparison' }).click();
      await noSidewaysScroll();
      await page.locator('.side-panel').getByRole('button', { name: 'Compare (1)' }).click();
      await expect(page.locator('.compare')).toBeVisible();
      await noSidewaysScroll();
    });
});
