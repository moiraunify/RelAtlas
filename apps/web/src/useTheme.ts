import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { applyTheme, getTheme, themeStorageKey, themes } from './themes';

export const fonts = {
  inter: { name:'Inter', family:'"Inter Variable", var(--cjk), sans-serif' },
  system: { name:'系统默认', family:'system-ui, "Segoe UI", var(--cjk), sans-serif' },
  yahei: { name:'微软雅黑', family:'"Microsoft YaHei", "PingFang SC", var(--cjk), sans-serif' },
  song: { name:'宋体', family:'"SimSun", "Songti SC", "Noto Serif CJK SC", var(--cjk), serif' },
  kai: { name:'楷体', family:'"KaiTi", "Kaiti SC", "STKaiti", var(--cjk), serif' },
} as const;
type Font = keyof typeof fonts;
export type Mode = 'system' | 'light' | 'dark';
export type Preferences = {
  mode: Mode; light: string; dark: string;
  font: Font; contentFont: Font | 'inherit'; uiSize: number; contentSize: number;
};
export const defaults: Preferences = {
  mode:'dark', light:'academy', dark:'relatlas', font:'inter', contentFont:'inherit', uiSize:14, contentSize:17,
};
const key = 'relatlas.ui.appearance.v2';
const system = window.matchMedia('(prefers-color-scheme: dark)');
function subscribe(notify: () => void) {
  system.addEventListener('change', notify);
  return () => system.removeEventListener('change', notify);
}
function read(): Preferences {
  const result = {...defaults};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const legacy = getTheme(localStorage.getItem(themeStorageKey));
      const mode = legacy.appearance === 'light' ? 'light' : 'dark';
      result.mode = mode;
      result[mode] = legacy.id;
      return result;
    }
    const saved = JSON.parse(raw);
    if (['system','light','dark'].includes(saved.mode)) result.mode = saved.mode;
    for (const shade of ['light','dark'] as const) {
      if (themes.some(t => t.appearance === shade && t.id === saved[shade])) result[shade] = saved[shade];
    }
    for (const field of ['font','contentFont'] as const) {
      if (typeof saved[field] === 'string' && Object.hasOwn(fonts, saved[field])) result[field] = saved[field] as Font;
    }
    if (Number.isInteger(saved.uiSize) && saved.uiSize >= 12 && saved.uiSize <= 18) result.uiSize = saved.uiSize;
    if (Number.isInteger(saved.contentSize) && saved.contentSize >= 14 && saved.contentSize <= 25) result.contentSize = saved.contentSize;
  } catch { /* Invalid or unavailable local preferences leave defaults in place. */ }
  return result;
}
function shadeFor(mode: Mode, dark: boolean) {
  return mode === 'system' ? dark ? 'dark' : 'light' : mode;
}
function applyFonts(p: Preferences) {
  const style = document.documentElement.style;
  style.setProperty('--ui-font',fonts[p.font].family);
  style.setProperty('--content-font',fonts[p.contentFont === 'inherit' ? p.font : p.contentFont].family);
  style.setProperty('--ui-size',p.uiSize+'px');
  style.setProperty('--content-size',p.contentSize+'px');
}
export function initializeAppearance() {
  const p = read();
  applyTheme(getTheme(p[shadeFor(p.mode, system.matches)]));
  applyFonts(p);
}
export function useTheme() {
  const [preferences, setPreferences] = useState(read);
  const dark = useSyncExternalStore(subscribe, () => system.matches);
  const shade = shadeFor(preferences.mode, dark);
  const theme = getTheme(preferences[shade]);
  useLayoutEffect(() => applyTheme(theme), [theme]);
  useLayoutEffect(() => applyFonts(preferences), [preferences]);
  function update(patch: Partial<Preferences>) {
    const next = {...preferences, ...patch};
    setPreferences(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Changes still apply for this session. */ }
  }
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === themeStorageKey || event.key === null) setPreferences(read());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return { theme, shade, preferences, update };
}
