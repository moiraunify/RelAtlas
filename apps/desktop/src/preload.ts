import { resolveLocale, translate, type Message } from '../../language';
import { ipcRenderer } from 'electron';

window.addEventListener('DOMContentLoaded', () => {
  const { preference, system } = ipcRenderer.sendSync('read-language');
  const locale = resolveLocale(preference, system);
  const tr = (key: Message) => translate(locale, key);
  document.documentElement.lang = locale;
  document.querySelector('h1')!.textContent = tr('打开本地知识库');
  document.querySelector('p')!.textContent = tr('选择已有的 Markdown 知识库，或新建一个空文件夹。RelAtlas 会记住此位置，下次直接打开。');
  document.querySelector('footer')!.textContent = tr('关闭工作台后，知识服务会继续运行。右键托盘图标可完全退出。');
  const button = document.querySelector('button')!;
  button.textContent = tr('选择知识库文件夹');
  button.addEventListener('click', () => ipcRenderer.send('choose'));
  ipcRenderer.on('state', (_, text, busy) => {
    document.querySelector('p')!.textContent = text;
    button.disabled = busy;
    button.textContent = busy ? tr('正在启动…') : tr('选择知识库文件夹');
  });
});
