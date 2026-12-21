import { ipcRenderer } from 'electron';

window.addEventListener('DOMContentLoaded', () => {
  const button = document.querySelector('button')!;
  button.addEventListener('click', () => ipcRenderer.send('choose'));
  ipcRenderer.on('state', (_, text, busy) => {
    document.querySelector('p')!.textContent = text;
    button.disabled = busy;
    button.textContent = busy ? '正在启动…' : '选择知识库文件夹';
  });
});
