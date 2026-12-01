import { useEffect, useRef, type PointerEvent } from 'react';

export function useReleaseSelection(onSelect: (id: string) => void, active: boolean) {
  const gesture = useRef<{ pointerId: number; id: string } | null>(null);
  const frame = useRef(0);
  useEffect(() => {
    const release = (event: globalThis.PointerEvent) => {
      const current = gesture.current;
      if (!current || current.pointerId !== event.pointerId) return;
      gesture.current = null;
      if (event.type === 'pointercancel') return;
      // Native dragend must release fixed positions before selection updates meshes.
      frame.current = requestAnimationFrame(() => onSelect(current.id));
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    const abandon = () => { gesture.current = null; cancelAnimationFrame(frame.current); };
    window.addEventListener('blur', abandon);
    return () => { abandon(); window.removeEventListener('pointerup', release, true); window.removeEventListener('pointercancel', release, true); window.removeEventListener('blur', abandon); };
  }, [onSelect, active]);
  return {
    begin(event: PointerEvent<HTMLElement>, id: string | null) {
      if (active && event.button === 0 && event.isPrimary && !gesture.current && id) gesture.current = { pointerId: event.pointerId, id };
    },
    dragged(id: string) { if (gesture.current) gesture.current.id = id; },
  };
}
