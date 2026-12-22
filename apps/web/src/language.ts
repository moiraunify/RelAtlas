import { useSyncExternalStore } from 'react';
import type { NodeKind } from '@relatlas/contracts';
import { isLanguage, readLanguage, resolveLocale, translate, type Language, type Message } from '../../language';

export type { Language };

declare global {
  interface Window {
    relAtlasLanguage?: {
      preference: Language;
      system: string;
      save: (language: Language) => void;
    };
  }
}

const key = 'relatlas.ui.language';
const native = window.relAtlasLanguage;
function read(): Language {
  try {
    const value = native?.preference ?? localStorage.getItem(key);
    return readLanguage(value);
  } catch { /* Storage may be disabled. */ }
  return 'system';
}

let preference = read();
let systemLanguage = native?.system || navigator.language;
let locale = resolveLocale(preference, systemLanguage);
document.documentElement.lang = locale;
const listeners = new Set<() => void>();
function apply(value: Language) {
  preference = value;
  locale = resolveLocale(value, systemLanguage);
  document.documentElement.lang = locale;
  listeners.forEach(notify => notify());
}
window.addEventListener('languagechange', () => {
  systemLanguage = navigator.language;
  if (preference === 'system') apply(preference);
});
window.addEventListener('storage', event => {
  if (!native && (event.key === key || event.key === null)) apply(read());
});

export function setLanguage(value: string) {
  if (!isLanguage(value)) return;
  apply(value);
  if (native) native.save(value);
  else {
    try { localStorage.setItem(key, value); } catch { /* Keep in-memory selection. */ }
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}
export function useLanguage() {
  useSyncExternalStore(subscribe, () => preference + '/' + locale);
  return preference;
}
export function tr(key: Message) {
  return translate(locale, key);
}

const kinds: Record<NodeKind, Message> = {
  project: '项目类型', concept: '概念类型', note: '笔记类型', source: '来源',
  person: '人物', organization: '组织', event: '事件', place: '地点',
};
export const nodeLabel = (kind: NodeKind) => tr(kinds[kind]);
export const labelFor = (label: string) => translate(locale, label as Message) ?? label;
