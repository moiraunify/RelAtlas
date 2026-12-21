import { ipcRenderer } from 'electron';

// Read only the two tokens applied by the theme manager. No privileged API is exposed to the page.
window.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  root.dataset.nativeToolbar = 'true';
  const sync = () => ipcRenderer.send('toolbar-colors',
    root.style.getPropertyValue('--theme-background').trim(),
    root.style.getPropertyValue('--theme-text').trim());
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  sync();
});
