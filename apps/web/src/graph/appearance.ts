import { useState } from 'react';

export const appearanceControls = [
  { key: 'nodeSize', label: '节点大小', min: 50, max: 250 },
  { key: 'nodeBrightness', label: '节点亮度', min: 30, max: 200 },
  { key: 'edgeWidth', label: '边宽', min: 50, max: 300 },
  { key: 'edgeBrightness', label: '边亮度', min: 30, max: 250 },
] as const;

export type GraphAppearance = Record<typeof appearanceControls[number]['key'], number>;
export const defaultGraphAppearance: GraphAppearance = { nodeSize: 100, nodeBrightness: 100, edgeWidth: 100, edgeBrightness: 100 };
const storageKey = 'relatlas.ui.graph-appearance.v1';

function readAppearance(): GraphAppearance {
  const appearance = { ...defaultGraphAppearance };
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    for (const { key, min, max } of appearanceControls) {
      const value = stored?.[key];
      if (typeof value === 'number' && value >= min && value <= max) appearance[key] = value;
    }
  } catch { /* Invalid or unavailable storage leaves the defaults in place. */ }
  return appearance;
}

export function useGraphAppearance() {
  const [appearance, setCurrent] = useState(readAppearance);
  function setAppearance(next: GraphAppearance) {
    setCurrent(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Current-page adjustments still work. */ }
  }
  return { appearance, setAppearance };
}
