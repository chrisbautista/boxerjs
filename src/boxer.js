/*! BoxerJS 2.0.0 | MIT License | https://github.com/chrisbautista/boxerjs */

const defaults = {
  fadeDuration: 0, // milliseconds for each fade; 0 turns it off
  beforeShow: null, // called with the link, just before its preview opens
};

const loaders = { image: loadImage, ajax: loadPage };

/**
 * Makes the links inside each matching block open as previews.
 *
 * @param {string | Element | Iterable<Element>} target A selector, an element or a list of elements.
 * @param {{ fadeDuration?: number, beforeShow?: (link: HTMLAnchorElement) => void }} [options]
 */
export function boxer(target, options) {
  const settings = { ...defaults, ...options };
  for (const block of findBlocks(target)) {
    block.addEventListener('click', (event) => handleClick(event, settings));
  }
}

function findBlocks(target) {
  if (typeof target === 'string') return document.querySelectorAll(target);
  return target instanceof Element ? [target] : target;
}

function handleClick(event, settings) {
  // Leave clicks alone that another script handled, or that open a new tab or window.
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  const link = event.target.closest('a[href]');
  if (!link || !event.currentTarget.contains(link)) return;

  const type = link.dataset.type || 'image';
  if (!Object.hasOwn(loaders, type)) return;
  if (type === 'ajax' && link.origin !== location.origin) return;

  event.preventDefault();
  showPreview(link, loaders[type], settings);
}

function showPreview(link, load, { fadeDuration, beforeShow }) {
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : fadeDuration;
  const { dialog, content, closeButton } = createDialog(link);
  let closing = false;

  function close() {
    if (closing) return;
    closing = true;
    fade(dialog, { opacity: 0 }, duration).then(() => dialog.close());
  }

  closeButton.addEventListener('click', close);
  closeOnOutsideClick(dialog, close);
  dialog.addEventListener('cancel', (event) => {
    if (!duration) return;
    event.preventDefault(); // keep the dialog open until it has faded out
    close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    link.focus(); // Safari does not focus a clicked link, so it cannot return focus by itself
  });

  beforeShow?.(link);
  document.body.append(dialog);
  dialog.showModal();
  fade(dialog, { opacity: [0, 1] }, duration);
  load(link, content);
}

function createDialog(link) {
  const dialog = document.createElement('dialog');
  dialog.className = 'boxer-dialog';
  dialog.setAttribute('aria-label', link.title || describe(link) || 'Preview');

  const bar = document.createElement('div');
  bar.className = 'boxer-bar';

  const title = document.createElement('p');
  title.className = 'boxer-title';
  title.textContent = link.title;

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'boxer-close';
  closeButton.textContent = 'Close';

  const content = document.createElement('div');
  content.className = 'boxer-content';

  bar.append(title, closeButton);
  dialog.append(bar, content);
  return { dialog, content, closeButton };
}

function describe(link) {
  return link.querySelector('img')?.alt || link.textContent.trim();
}

function loadImage(link, content) {
  const image = document.createElement('img');
  image.alt = describe(link) || link.title;
  image.addEventListener('error', () => showError(content, 'This image could not be loaded.'));
  image.src = link.href;
  content.append(image);
}

async function loadPage(link, content) {
  try {
    const response = await fetch(link.href, { mode: 'same-origin' });
    if (!response.ok) throw new Error(`${response.status} ${link.href}`);
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    content.replaceChildren(...page.body.childNodes); // scripts parsed this way never run
  } catch {
    showError(content, 'This page could not be loaded.');
  }
}

function showError(content, message) {
  const text = document.createElement('p');
  text.className = 'boxer-error';
  text.setAttribute('role', 'alert');
  text.textContent = message;
  content.replaceChildren(text);
}

// Resolves when the dialog and its backdrop have faded, or at once when there is no fade.
function fade(dialog, keyframes, duration) {
  if (!duration) return Promise.resolve();
  const timing = { duration, fill: 'forwards' };
  dialog.animate(keyframes, { ...timing, pseudoElement: '::backdrop' });
  return dialog.animate(keyframes, timing).finished;
}

// `closedby="any"` does this without a script, but Safari does not support it yet.
function closeOnOutsideClick(dialog, close) {
  let pressedOutside = false;

  const isOutside = ({ clientX, clientY }) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return clientX < left || clientX > right || clientY < top || clientY > bottom;
  };

  dialog.addEventListener('pointerdown', (event) => {
    pressedOutside = isOutside(event);
  });
  // Both ends must be outside, so that dragging to select text does not close the preview.
  dialog.addEventListener('click', (event) => {
    if (pressedOutside && isOutside(event)) close();
  });
}
