import { boxer } from '../src/boxer.js';

boxer('.boxer', { fadeDuration: 200 });
boxer('.gallery', { gallery: true, fadeDuration: 200 });

// Browsers only offer the clipboard on secure pages, so add the Copy buttons only where they work.
if (navigator.clipboard) document.querySelectorAll('pre[data-copy]').forEach(addCopyButton);

function addCopyButton(pre) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Copy';
  button.setAttribute('aria-label', `Copy ${pre.dataset.copy}`);

  const status = document.createElement('span');
  status.setAttribute('role', 'status');

  let timer;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(pre.innerText.trim());
      status.textContent = 'Copied';
    } catch {
      status.textContent = 'Copy failed';
    }
    timer = setTimeout(() => {
      status.textContent = '';
    }, 2000);
  });

  const tools = document.createElement('div');
  tools.className = 'copy';
  tools.append(status, button);

  const wrapper = document.createElement('div');
  wrapper.className = 'code';
  pre.replaceWith(wrapper);
  wrapper.append(tools, pre);
}
