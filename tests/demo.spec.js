import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const views = ['/', '/page.html'].flatMap((path) => [320, 1280].flatMap((width) => (
  ['light', 'dark'].map((colorScheme) => ({ path, width, colorScheme }))
)));

for (const { path, width, colorScheme } of views) {
  test(`${path} fits and passes axe at ${width}px, ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme });
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });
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

test('the options open as a page preview', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'See the options' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'BoxerJS options' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('row')).toHaveCount(4);
});

test('the options preview does not scroll sideways at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('link', { name: 'See the options' }).click();
  await expect(page.getByRole('dialog').getByRole('table')).toBeVisible();
  const overflow = await page.locator('.boxer-content').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a missing photo shows the error message', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Open a photo that does not exist' }).click();
  await expect(page.getByRole('alert')).toHaveText('This image could not be loaded.');
});

test('Copy puts the code on the clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only grant clipboard reading in Chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy module setup' }).click();
  await expect(page.getByText('Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('boxer(".gallery", { gallery: true });');
});

test('the version 1 files are still served', async ({ request }) => {
  for (const file of ['boxer.js', 'boxer.min.js', 'boxer.css', 'boxer.min.css', 'boxer-slide-down.css', 'close.png']) {
    expect((await request.get(`/js/boxer/${file}`)).status()).toBe(200);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a photo link opens the photo itself', async ({ page }) => {
    await page.goto('/');
    await page.locator('.gallery a').first().click();
    await expect(page).toHaveURL(/photos\/portrait\.jpg$/);
  });
});
