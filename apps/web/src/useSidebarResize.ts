import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const storageKey = 'relatlas.ui.sidebar-width.v1';
const minimum = 180;
const hardMaximum = 420;
const maximumFor = (viewport: number) => Math.min(hardMaximum, Math.max(minimum, Math.floor(viewport * 0.36)));
const clamp = (value: number, viewport: number) => Math.round(Math.min(maximumFor(viewport), Math.max(minimum, value)));

function readWidth() {
  try {
    const raw = localStorage.getItem(storageKey);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value >= minimum && value <= hardMaximum ? value : null;
  } catch { return null; }
}
function persistWidth(value: number | null) {
  try {
    if (value === null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, String(value));
  } catch { /* Width remains usable when browser storage is unavailable. */ }
}

export function useSidebarResize() {
  const [preferred, setPreferred] = useState(readWidth);
  const [viewport, setViewport] = useState(() => window.innerWidth);
  const [resizing, setResizing] = useState(false);
  const drag = useRef<{ pointerId: number; startX: number; startWidth: number; width: number } | null>(null);
  const width = viewport <= 600 ? 60 : clamp(preferred ?? (viewport <= 1150 ? 196 : 232), viewport);
  useEffect(() => {
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  function finish(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    setResizing(false);
    persistWidth(current.width);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function reset() { setPreferred(null); persistWidth(null); }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') { reset(); return; }
    const next = event.key === 'End' ? maximumFor(viewport) : clamp(width + (event.key === 'ArrowRight' ? 12 : -12), viewport);
    setPreferred(next); persistWidth(next);
  }

  return {
    width, resizing, minimum, maximum: maximumFor(viewport),
    handleProps: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || viewport <= 600 || drag.current) return;
        event.preventDefault();
        event.currentTarget.focus();
        drag.current = { pointerId: event.pointerId, startX: event.clientX, startWidth: width, width };
        event.currentTarget.setPointerCapture(event.pointerId);
        setResizing(true);
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const current = drag.current;
        if (!current || current.pointerId !== event.pointerId) return;
        current.width = clamp(current.startWidth + event.clientX - current.startX, window.innerWidth);
        setPreferred(current.width);
      },
      onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish,
      onDoubleClick: reset, onKeyDown,
    },
  };
}
