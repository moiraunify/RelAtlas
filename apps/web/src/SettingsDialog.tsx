import { useEffect, useRef, type CSSProperties } from 'react';
import { Check, Palette, X } from 'lucide-react';
import { themes, type Theme } from './themes';

export function SettingsDialog({ theme, onTheme, onClose }: { theme: Theme; onTheme: (theme: Theme) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null, element = dialog.current!;
    element.showModal();
    return () => { element.close(); previous?.focus(); };
  }, []);
  return <dialog className="settings-dialog" ref={dialog} aria-labelledby="settings-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="settings-head"><h2 id="settings-title">设置</h2><button className="icon-button" aria-label="关闭设置" onClick={onClose}><X size={18} /></button></header>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="设置分类"><button aria-current="page"><Palette size={16} />主题</button></nav>
      <div className="settings-content"><h3>主题</h3><p>选择页面与图形配色，切换立即生效。</p>
        {[
          { title: '默认主题', items: themes.filter(item => item.id === 'relatlas') },
          { title: '浅色主题', items: themes.filter(item => item.appearance === 'light') },
          { title: '深色主题', items: themes.filter(item => item.appearance === 'dark' && item.id !== 'relatlas') },
        ].map(group => <fieldset className="theme-group" key={group.title}><legend>{group.title}</legend><div className="theme-grid">
          {group.items.map(item => <label className={`theme-option${theme.id === item.id ? ' selected' : ''}`} key={item.id}>
            <input type="radio" name="workspace-theme" value={item.id} aria-label={item.name} checked={theme.id === item.id} onChange={() => onTheme(item)} />
            <span className="theme-preview" aria-hidden="true" style={{ '--preview-bg': item.background, '--preview-accent': item.accent, '--preview-text': item.text } as CSSProperties}><i /><i /></span>
            <span className="theme-copy"><strong>{item.name}</strong><small>{item.description}</small></span>
            {theme.id === item.id && <Check size={14} className="theme-check" aria-hidden="true" />}
          </label>)}
        </div></fieldset>)}
      </div>
    </div>
    <footer className="settings-foot"><button onClick={onClose}>完成</button></footer>
  </dialog>;
}
