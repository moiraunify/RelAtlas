import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('relAtlasLanguage', {
  ...ipcRenderer.sendSync('read-language'),
  save: (language: string) => ipcRenderer.send('save-language', language),
});

window.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  root.dataset.nativeToolbar = 'true';
  const sync = () => ipcRenderer.send('toolbar-colors',
    root.style.getPropertyValue('--theme-background').trim(),
    root.style.getPropertyValue('--theme-text').trim());
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  sync();
});
