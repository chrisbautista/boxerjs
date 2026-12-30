import { readFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// These tests use the built files in dist/, on a small page of their own.
const dist = (file) => readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8');
const image = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="teal"/></svg>`;

const files = {
  '/boxer.js': ['text/javascript', () => dist('boxer.js')],
  '/boxer.global.js': ['text/javascript', () => dist('boxer.global.js')],
  '/boxer.css': ['text/css', () => dist('boxer.css')],
  '/photo.svg': ['image/svg+xml', () => image],
  '/tall.svg': ['image/svg+xml', () => image.replace('width="400" height="300"', 'width="200" height="900"')],
  '/page.html': ['text/html', () => `<!doctype html><title>Page</title><body>
    <h2>Loaded page</h2><p>Some text</p><a href="/target.html">Inner link</a>
    <script>window.scriptRan = true;</script>`],
  '/long.html': ['text/html', () => `<h2>Long page</h2>${'<p>Line</p>'.repeat(100)}`],
  '/folder/page.html': ['text/html', () => `<h2>In a folder</h2><a href="inner.html">Inner</a> <a href="#part">Part</a>
    <a href="http://[bad">Bad address</a> <img src="inner.svg" alt="Relative">`],
  '/folder/inner.html': ['text/html', () => '<h1>Inner</h1>'],
  '/folder/inner.svg': ['image/svg+xml', () => image],
  '/target.html': ['text/html', () => '<!doctype html><title>Target</title><h1>Target</h1>'],
};

const links = `
  <a id="titled" href="/photo.svg" title="A teal photo"><img src="/photo.svg" alt="Teal square" width="80"></a>
  <a id="nested" href="/tall.svg"><picture><img src="/photo.svg" alt="Nested" width="80"></picture></a>
  <p><a id="page" href="/page.html" data-type="ajax">Open the page</a></p>
  <a id="long" href="/long.html" data-type="ajax">Long page</a>
  <a id="folder" href="/folder/page.html" data-type="ajax">Page in a folder</a>
  <a id="missing" href="/missing.png">Missing photo</a>
  <a id="missing-page" href="/missing.html" data-type="ajax">Missing page</a>
  <a id="other-site" href="http://other.test/page.html" data-type="ajax">Other site</a>
  <a id="unknown" href="/target.html" data-type="video">Unknown type</a>
  <button id="plain" type="button">Not a link</button>`;

// `options` and `setup` are JavaScript source, so a test can pass functions to the page.
async function open(page, { tag = 'div', options = '{}', setup = '' } = {}) {
  const html = `<!doctype html><html lang="en"><head><title>Test</title><link rel="stylesheet" href="/boxer.css"></head>
    <body><main><h1>Test page</h1><${tag} class="boxer">${links}</${tag}></main>
    <script type="module">
      import { boxer } from '/boxer.js';
      ${setup}
      boxer('.boxer', ${options});
      window.ready = true;
    </script></body></html>`;
  await page.context().route(/^http:\/\/(boxer|other)\.test\//, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
    const file = files[pathname];
    if (!file) return route.fulfill({ status: 404, contentType: 'text/html', body: 'Not found' });
    return route.fulfill({ contentType: file[0], body: file[1]() });
  });
  await page.goto('http://boxer.test/');
  await page.waitForFunction(() => window.ready);
}

const dialog = (page) => page.getByRole('dialog');

test('the built scripts keep the version and licence header', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const file of ['boxer.js', 'boxer.global.js']) {
    expect(dist(file)).toContain(`/*! BoxerJS ${version} | MIT License |`);
  }
});

test.describe('opening', () => {
  test('a click on a thumbnail opens the full image', async ({ page }) => {
    await open(page);
    await page.locator('#titled img').click();
    await expect(dialog(page)).toHaveAccessibleName('A teal photo');
    const img = dialog(page).getByRole('img', { name: 'Teal square' });
    await expect(img).toBeVisible();
    expect(await img.evaluate((el) => el.src)).toBe('http://boxer.test/photo.svg');
  });

  test('the image title is shown as text', async ({ page }) => {
    await open(page);
    await page.locator('#titled').click();
    await expect(dialog(page).getByText('A teal photo')).toBeVisible();
  });

  test('Enter opens a preview and moves focus into it', async ({ page }) => {
    await open(page);
    await page.locator('#titled').focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page).getByRole('button', { name: 'Close' })).toBeFocused();
  });

  test('markup nested inside a link still opens the preview', async ({ page }) => {
    await open(page);
    await page.locator('#nested img').click();
    await expect(dialog(page)).toHaveAccessibleName('Nested');
  });

  test('blocks that are not a div work', async ({ page }) => {
    await open(page, { tag: 'section' });
    await page.locator('#titled').click();
    await expect(dialog(page)).toBeVisible();
  });

  test('beforeShow runs before the preview is shown', async ({ page }) => {
    await open(page, {
      options: `{ beforeShow: () => { window.dialogsBefore = document.querySelectorAll('dialog[open]').length; } }`,
    });
    await page.locator('#titled').click();
    expect(await page.evaluate(() => window.dialogsBefore)).toBe(0);
  });

  test('the script-tag file adds a global boxer function', async ({ page }) => {
    await open(page);
    await page.goto('http://boxer.test/target.html');
    await page.setContent(`<div class="boxer">${links}</div>`);
    await page.addScriptTag({ url: '/boxer.global.js' });
    await page.evaluate(() => window.boxer('.boxer'));
    await page.locator('#titled').click();
    await expect(dialog(page)).toBeVisible();
  });
});

test.describe('leaving other behaviour alone', () => {
  test('Ctrl or Cmd click opens a new tab', async ({ page, context }) => {
    await open(page);
    const tab = context.waitForEvent('page');
    await page.locator('#titled').click({ modifiers: ['ControlOrMeta'] });
    await tab;
    await expect(dialog(page)).toHaveCount(0);
  });

  test('existing click handlers still run', async ({ page }) => {
    await open(page, { setup: `document.querySelector('#titled').addEventListener('click', () => { window.hit = true; });` });
    await page.locator('#titled').click();
    expect(await page.evaluate(() => window.hit)).toBe(true);
    await expect(dialog(page)).toBeVisible();
  });

  test('a click that another handler cancelled is ignored', async ({ page }) => {
    await open(page, { setup: `document.querySelector('#titled').addEventListener('click', (e) => e.preventDefault());` });
    await page.locator('#titled').click();
    await expect(dialog(page)).toHaveCount(0);
  });

  test('an unknown type works as a normal link', async ({ page }) => {
    await open(page);
    await page.locator('#unknown').click();
    await expect(page).toHaveURL('http://boxer.test/target.html');
  });

  test('a page on another site works as a normal link', async ({ page }) => {
    await open(page);
    await page.locator('#other-site').click();
    await expect(page).toHaveURL('http://other.test/page.html');
  });

  test('a click outside any link does nothing', async ({ page }) => {
    await open(page);
    await page.locator('#plain').click();
    await expect(dialog(page)).toHaveCount(0);
  });
});

test.describe('page previews', () => {
  test('load the page content without running its scripts', async ({ page }) => {
    await open(page);
    await page.locator('#page').click();
    await expect(dialog(page).getByRole('heading', { name: 'Loaded page' })).toBeVisible();
    expect(await page.evaluate(() => window.scriptRan)).toBeUndefined();
  });

  test('relative addresses in a page from another folder still work', async ({ page }) => {
    await open(page);
    await page.locator('#folder').click();
    const image = dialog(page).getByRole('img', { name: 'Relative' });
    await expect.poll(() => image.evaluate((el) => el.naturalWidth)).toBe(400);
    await expect(dialog(page).getByRole('link', { name: 'Part' })).toHaveAttribute('href', '#part');
    await dialog(page).getByRole('link', { name: 'Inner' }).click();
    await expect(page).toHaveURL('http://boxer.test/folder/inner.html');
  });

  test('a long page can be scrolled by keyboard', async ({ page }) => {
    await open(page);
    await page.locator('#long').click();
    const content = dialog(page).getByRole('group', { name: 'Long page' });
    await content.focus();
    await page.keyboard.press('End');
    await expect.poll(() => content.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });

  test('a short page adds no extra Tab stop', async ({ page }) => {
    await open(page);
    await page.locator('#page').click();
    await expect(dialog(page).getByText('Some text')).toBeVisible();
    await expect(dialog(page).locator('[tabindex]')).toHaveCount(0);
  });

  test('clicking the content does not close the preview', async ({ page }) => {
    await open(page);
    await page.locator('#page').click();
    await dialog(page).getByText('Some text').click();
    await expect(dialog(page)).toBeVisible();
  });

  test('links inside the content work', async ({ page }) => {
    await open(page);
    await page.locator('#page').click();
    await dialog(page).getByRole('link', { name: 'Inner link' }).click();
    await expect(page).toHaveURL('http://boxer.test/target.html');
  });
});

test.describe('errors', () => {
  for (const [id, message] of [
    ['missing', 'This image could not be loaded.'],
    ['missing-page', 'This page could not be loaded.'],
  ]) {
    test(`${id} shows a message and can be closed`, async ({ page }) => {
      await open(page);
      await page.locator(`#${id}`).click();
      await expect(dialog(page).getByRole('alert')).toHaveText(message);
      await page.keyboard.press('Escape');
      await expect(dialog(page)).toHaveCount(0);
    });
  }
});

for (const fadeDuration of [0, 200]) {
  test.describe(`closing with fadeDuration ${fadeDuration}`, () => {
    const closers = {
      'Escape': (page) => page.keyboard.press('Escape'),
      'the Close button': (page) => dialog(page).getByRole('button', { name: 'Close' }).click(),
      'a click on the backdrop': (page) => page.mouse.click(5, 5),
    };

    for (const [name, close] of Object.entries(closers)) {
      test(`${name} removes the preview and returns focus`, async ({ page }) => {
        await open(page, { options: `{ fadeDuration: ${fadeDuration} }` });
        await page.locator('#titled').click();
        await expect(dialog(page).getByRole('img')).toBeVisible();
        await close(page);
        await expect(page.locator('dialog')).toHaveCount(0);
        await expect(page.locator('#titled')).toBeFocused();
      });
    }

    test('a drag from the content to the backdrop keeps it open', async ({ page }) => {
      await open(page, { options: `{ fadeDuration: ${fadeDuration} }` });
      await page.locator('#page').click();
      await dialog(page).getByText('Some text').hover();
      await page.mouse.down();
      await page.mouse.move(5, 5);
      await page.mouse.up();
      await page.waitForTimeout(fadeDuration + 100);
      await expect(dialog(page)).toBeVisible();
    });
  });
}

test.describe('gallery', () => {
  const button = (page, name) => dialog(page).getByRole('button', { name });
  const shown = (page) => dialog(page).getByRole('img');

  test('a preview has no Previous or Next button by default', async ({ page }) => {
    await open(page);
    await page.locator('#titled').click();
    await expect(dialog(page).getByRole('button')).toHaveCount(1);
  });

  test('a single image has no Previous or Next button', async ({ page }) => {
    await open(page, { options: '{ gallery: true }', setup: `document.querySelectorAll('#nested, #missing').forEach((el) => el.remove());` });
    await page.locator('#titled').click();
    await expect(dialog(page).getByRole('button')).toHaveCount(1);
  });

  test('the buttons move through the images and wrap around', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    await expect(dialog(page).getByRole('status')).toHaveText('A teal photo 1 of 3');
    await button(page, 'Next').click();
    await expect(shown(page)).toHaveAccessibleName('Nested');
    await expect(dialog(page)).toHaveAccessibleName('Nested');
    await expect(dialog(page).getByRole('status')).toHaveText('2 of 3');
    await expect(button(page, 'Next')).toBeFocused();
    await button(page, 'Previous').click();
    await expect(shown(page)).toHaveAccessibleName('Teal square');
    await button(page, 'Previous').click();
    await expect(dialog(page).getByRole('status')).toHaveText('3 of 3');
  });

  test('the arrow keys move through the images', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    await page.keyboard.press('ArrowRight');
    await expect(shown(page)).toHaveAccessibleName('Nested');
    await page.keyboard.press('ArrowLeft');
    await expect(shown(page)).toHaveAccessibleName('Teal square');
  });

  test('the arrow keys still work after a click on a button', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    await button(page, 'Next').click();
    await page.keyboard.press('ArrowRight');
    await expect(dialog(page).getByRole('status')).toHaveText('3 of 3');
  });

  test('arrow keys with a modifier are left to the browser', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    await page.keyboard.press('Shift+ArrowRight');
    await expect(dialog(page).getByRole('status')).toHaveText('A teal photo 1 of 3');
  });

  test('closing returns focus to the image shown last', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    await expect(page.locator('#nested')).toBeFocused();
  });

  test('a slow image that fails does not replace the next one', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    let fail;
    await page.route('**/missing.png', async (route) => {
      await new Promise((resolve) => {
        fail = resolve;
      });
      await route.abort();
    });
    await page.locator('#missing').click();
    await expect.poll(() => typeof fail).toBe('function');
    await button(page, 'Next').click();
    fail();
    await page.waitForTimeout(200);
    await expect(shown(page)).toHaveAccessibleName('Teal square');
  });

  test('the buttons stay in place between images', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    const before = await button(page, 'Next').boundingBox();
    await button(page, 'Next').click();
    expect(await button(page, 'Next').boundingBox()).toEqual(before);
  });

  test('page links in the same block open alone', async ({ page }) => {
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#page').click();
    await expect(dialog(page).getByRole('button')).toHaveCount(1);
  });

  test('fits a 320px wide screen and passes axe', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, { options: '{ gallery: true }' });
    await page.locator('#titled').click();
    for (const name of ['Previous', 'Next', 'Close']) {
      const box = await button(page, name).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
    const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe('fade', () => {
  const opacity = (page) => page.locator('dialog').evaluate((el) => Number(getComputedStyle(el).opacity));

  test('is off by default', async ({ page }) => {
    await open(page);
    await page.locator('#titled').click();
    expect(await page.locator('dialog').evaluate((el) => el.getAnimations().length)).toBe(0);
  });

  test('fades in and out', async ({ page }) => {
    await open(page, { options: '{ fadeDuration: 1000 }' });
    await page.locator('#titled').click();
    expect(await opacity(page)).toBeLessThan(1);
    await expect.poll(() => opacity(page)).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => opacity(page)).toBeLessThan(1);
    await expect(page.locator('dialog')).toHaveCount(0);
  });

  test('is skipped for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, { options: '{ fadeDuration: 1000 }' });
    await page.locator('#titled').click();
    expect(await opacity(page)).toBe(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog')).toHaveCount(0, { timeout: 500 });
  });
});

for (const colorScheme of ['light', 'dark']) {
  test(`axe finds nothing in an open preview, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    for (const id of ['titled', 'page', 'missing']) {
      await page.locator(`#${id}`).click();
      await expect(dialog(page).locator('img, h2, [role=alert]').first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      await page.keyboard.press('Escape');
    }
  });
}

test('a preview fits a 320px wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  await page.locator('#titled').click();
  await expect(dialog(page).getByRole('img')).toBeVisible();
  const box = await dialog(page).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
});
