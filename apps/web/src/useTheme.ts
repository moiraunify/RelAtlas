import { useEffect, useState } from 'react';
import { applyTheme, getTheme, readTheme, themeStorageKey, type Theme } from './themes';

export function useTheme() {
  const [theme, setCurrent] = useState(readTheme);
  const setTheme = (next: Theme) => {
    applyTheme(next); setCurrent(next);
    try { localStorage.setItem(themeStorageKey, next.id); } catch { /* Current-page theme still works. */ }
  };
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if ((event.key === themeStorageKey || event.key === null) && event.storageArea === localStorage) {
        const next = getTheme(event.newValue); applyTheme(next); setCurrent(next);
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return { theme, setTheme };
}
