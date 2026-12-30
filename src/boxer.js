/*! BoxerJS 2.0.0-rc.1 | MIT License | https://github.com/chrisbautista/boxerjs */

const defaults = {
  gallery: false, // adds Previous and Next buttons to move through the images in a block
  fadeDuration: 0, // milliseconds for each fade; 0 turns it off
  beforeShow: null, // called with the link, just before its preview opens
};

const loaders = { image: loadImage, ajax: loadPage };

/**
 * Makes the links inside each matching block open as previews.
 *
 * @param {string | Element | Iterable<Element>} target A selector, an element or a list of elements.
 * @param {object} [options]
 * @param {boolean} [options.gallery]
 * @param {number} [options.fadeDuration]
 * @param {(link: HTMLAnchorElement) => void} [options.beforeShow]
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

  const type = typeOf(link);
  if (!Object.hasOwn(loaders, type)) return;
  if (type === 'ajax' && link.origin !== location.origin) return;

  event.preventDefault();
  const links = settings.gallery && type === 'image' ? findImageLinks(event.currentTarget) : [link];
  showPreview(links, links.indexOf(link), settings);
}

function typeOf(link) {
  return link.dataset.type || 'image';
}

function findImageLinks(block) {
  return [...block.querySelectorAll('a[href]')].filter((link) => typeOf(link) === 'image');
}

function showPreview(links, index, { fadeDuration, beforeShow }) {
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : fadeDuration;
  const { dialog, title, buttons, closeButton, content } = createDialog();
  let link = links[index];
  let closing = false;

  function show() {
    link = links[index];
    dialog.setAttribute('aria-label', link.title || describe(link) || 'Preview');
    title.textContent = link.title;
    if (links.length > 1) title.append(createCount(index + 1, links.length));
    content.replaceChildren();
    loaders[typeOf(link)](link, content);
  }

  function move(step) {
    index = (index + step + links.length) % links.length;
    show();
  }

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

  if (links.length > 1) {
    dialog.classList.add('boxer-gallery');
    title.setAttribute('role', 'status'); // announces each image as it changes
    buttons.prepend(createButton('Previous', () => move(-1)), createButton('Next', () => move(1)));
    dialog.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    });
  }

  beforeShow?.(link);
  show();
  document.body.append(dialog);
  dialog.showModal();
  closeButton.focus();
  fade(dialog, { opacity: [0, 1] }, duration);
}

function createDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'boxer-dialog';

  const bar = document.createElement('div');
  bar.className = 'boxer-bar';

  const title = document.createElement('p');
  title.className = 'boxer-title';

  const buttons = document.createElement('div');
  buttons.className = 'boxer-buttons';
  const closeButton = createButton('Close');
  buttons.append(closeButton);

  const content = document.createElement('div');
  content.className = 'boxer-content';

  bar.append(title, buttons);
  dialog.append(bar, content);
  return { dialog, title, buttons, closeButton, content };
}

function createButton(label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'boxer-button';
  button.textContent = label;
  if (onClick) {
    button.addEventListener('click', () => {
      button.focus(); // Safari does not focus a clicked button
      onClick();
    });
  }
  return button;
}

function createCount(number, total) {
  const count = document.createElement('span');
  count.className = 'boxer-count';
  count.textContent = ` ${number} of ${total}`;
  return count;
}

function describe(link) {
  return link.querySelector('img')?.alt || link.textContent.trim();
}

function loadImage(link, content) {
  const image = document.createElement('img');
  image.alt = describe(link) || link.title;
  image.addEventListener('error', () => {
    // In a gallery, another image may have taken this one's place by now.
    if (image.isConnected) showError(content, 'This image could not be loaded.');
  });
  image.src = link.href;
  content.append(image);
}

async function loadPage(link, content) {
  try {
    const response = await fetch(link.href, { mode: 'same-origin' });
    if (!response.ok) throw new Error(`${response.status} ${link.href}`);
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    resolveAddresses(page, response.url);
    content.replaceChildren(...page.body.childNodes); // scripts parsed this way never run
    if (content.scrollHeight > content.clientHeight) allowKeyboardScrolling(content, describe(link));
  } catch {
    showError(content, 'This page could not be loaded.');
  }
}

// Safari only scrolls an area by keyboard if the area can take focus.
function allowKeyboardScrolling(content, label) {
  content.tabIndex = 0;
  content.setAttribute('role', 'group');
  content.setAttribute('aria-label', label);
}

// Relative addresses would otherwise be read from the page that shows the preview.
function resolveAddresses(page, base) {
  for (const name of ['href', 'src']) {
    for (const element of page.querySelectorAll(`[${name}]:not([${name}^="#"])`)) {
      const address = element.getAttribute(name);
      if (URL.canParse(address, base)) element.setAttribute(name, new URL(address, base).href);
    }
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
