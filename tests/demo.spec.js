import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const width of [320, 1280]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`the page fits and passes axe at ${width}px, ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    });
  }
}

test('thumbnails stay small, so a preview shows something new', async ({ page }) => {
  await page.goto('/');
  for (const thumb of await page.locator('main img').all()) {
    expect((await thumb.boundingBox()).width).toBeLessThanOrEqual(160);
  }
});

test('the normal link leaves the page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Normal link' }).click();
  await expect(page).toHaveURL(/photos\/stairs\.jpg$/);
});

test('every photo opens by keyboard and loads in full', async ({ page }) => {
  await page.goto('/');
  const photos = page.locator(':is(.boxer, .gallery) a:has(img)');
  expect(await photos.count()).toBe(4);
  for (const photo of await photos.all()) {
    await photo.focus();
    await page.keyboard.press('Enter');
    const image = page.getByRole('dialog').getByRole('img');
    await expect.poll(() => image.evaluate((el) => el.naturalWidth)).toBe(1920);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(photo).toBeFocused();
  }
});

test('the gallery moves through all three photos', async ({ page }) => {
  await page.goto('/');
  await page.locator('.gallery a').first().click();
  const status = page.getByRole('dialog').getByRole('status');
  for (const text of ['Posing 1 of 3', 'One paw 2 of 3', 'On the rocks 3 of 3']) {
    await expect(status).toHaveText(text);
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await expect(status).toHaveText('Posing 1 of 3');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a photo link opens the photo itself', async ({ page }) => {
    await page.goto('/');
    await page.locator('.gallery a').first().click();
    await expect(page).toHaveURL(/photos\/portrait\.jpg$/);
  });
});
