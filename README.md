# BoxerJS

Opens links to images and pages as previews, on top of the page.

- Under 3 KB compressed, including the CSS.
- No dependencies.
- Uses the browser's own `<dialog>`.
- If the script fails, your links still work.

[See the demo](https://chrisbautista.github.io/boxerjs/)

## Install

Download the files from the [latest release](https://github.com/chrisbautista/boxerjs/releases/latest) and copy them into your project.

| File | Use it for |
|---|---|
| `boxer.css` | Every site |
| `boxer.js` | Sites that use JavaScript modules |
| `boxer.global.js` | Sites that use a plain script tag |

With a module:

```html
<link rel="stylesheet" href="boxer.css">

<script type="module">
  import { boxer } from "./boxer.js";
  boxer(".gallery", { gallery: true });
</script>
```

With a script tag:

```html
<link rel="stylesheet" href="boxer.css">

<script src="boxer.global.js"></script>
<script>
  boxer(".gallery", { gallery: true });
</script>
```

## Use

Put ordinary links in a block, then pass that block to `boxer()`.

```html
<div class="gallery">
  <a href="dog.jpg" title="On the stairs">
    <img src="dog-small.jpg" alt="A boxer on white steps">
  </a>
</div>
```

- The link points to the full image.
- The link's `title` becomes the caption.
- The thumbnail's `alt` text is used for the full image too.

`boxer()` accepts a selector, an element or a list of elements.

### Preview a page

Add `data-type="ajax"` to the link:

```html
<a href="help.html" data-type="ajax">Help</a>
```

- This works for pages on your own site. Links to other sites open as normal links.
- Scripts in the loaded page do not run, but its HTML is added to your page as it is. Only preview pages you trust.
- The loaded page's own styles are not used. It takes the styles of the page that shows it.

### Options

| Option | Default | What it does |
|---|---|---|
| `gallery` | `false` | Adds Previous and Next buttons, and the left and right arrow keys, for the images in a block |
| `fadeDuration` | `0` | Length of the fade in milliseconds. It is skipped for people who prefer reduced motion |
| `beforeShow` | `null` | A function that runs just before a preview opens. It receives the link |

### Styling

Set these CSS variables on `.boxer-dialog`:

| Variable | Default |
|---|---|
| `--boxer-background` | `Canvas` |
| `--boxer-color` | `CanvasText` |
| `--boxer-backdrop` | `rgb(0 0 0 / 0.8)` |
| `--boxer-padding` | `1rem` |
| `--boxer-radius` | `0.5rem` |
| `--boxer-page-width` | `40rem` |

The default colours follow your page's `color-scheme`.

## Moving from version 1

Version 2 does not need jQuery. Your HTML can stay the same.

| Version 1 | Version 2 |
|---|---|
| `$(".boxer").boxer()` | `boxer(".boxer")` |
| `overlayName` | Style `.boxer-dialog` |
| `width`, `height` | Set `--boxer-page-width`. The height fits the content |
| `close.png` | Not needed |
| Any click closes the preview | Only Close, Escape or a click outside closes it |

To stay on version 1, use [release 1.0.2](https://github.com/chrisbautista/boxerjs/releases/tag/1.0.2).

## Accessibility

Focus moves into the preview and returns to your place when it closes. The page behind it cannot be reached until then.

Automated tests cover the keyboard, focus, small screens, dark mode and reduced motion in Chromium, Firefox and WebKit. BoxerJS has not been tested with a real screen reader yet.

## Development

You need Node 24 or later and [pnpm](https://pnpm.io/installation).

```sh
pnpm install
pnpm exec playwright install
```

| Command | What it does |
|---|---|
| `pnpm dev` | Opens the demo and reloads on each save |
| `pnpm build` | Builds the plugin into `dist/` and the demo into `dist-demo/` |
| `pnpm lint` | Checks the code style |
| `pnpm test` | Tests the built files in three browsers. Run `pnpm build` first |
| `pnpm check` | Runs lint, build and tests |
| `pnpm preview` | Serves the built demo |

## Credits

- [ShiminLee](https://github.com/ShiminLee) added the fade option.
- The demo photos are public domain. Their sources are in [demo/PHOTOS.md](demo/PHOTOS.md).

BoxerJS began in 2015 as a way to learn how to write a jQuery plugin.

## Licence

[MIT](LICENSE)
