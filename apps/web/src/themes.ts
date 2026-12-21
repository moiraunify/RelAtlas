import type { NodeKind } from '@relatlas/contracts';
import { themePresets } from './theme-presets';

export type ScenePalette = {
  background: string; nodes: Record<NodeKind, string>; selected: string; highlight: string;
  label: string; edge: string; suggested: string; edgeOpacity: number;
  globe: string; atmosphere: string; land: string; coast: string;
  marker: string; path: string; geoLabel: string;
};
type Preset = { [K in keyof typeof themePresets[number]]: string };
export type Theme = Preset & { palette: ScenePalette };
export const themeStorageKey = 'relatlas.ui.theme.v1';

export function mix(a: string, b: string, amount: number) {
  const rgb = (color: string) => [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
  return '#' + rgb(a).map((v, index) => Math.round(v + (rgb(b)[index] - v) * amount).toString(16).padStart(2, '0')).join('');
}
function luminance(color: string) {
  return [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, index) => sum + v * [.2126, .7152, .0722][index], 0);
}
export function contrast(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
export function readable(color: string, background: string, ratio = 4.5) {
  const end = luminance(background) > .4 ? '#000000' : '#ffffff';
  for (let step = 0; step <= 100; step++) {
    const result = mix(color, end, step / 100);
    if (contrast(result, background) >= ratio) return result;
  }
  return end;
}
const originalNodes: Record<NodeKind, string> = { project: '#b7caff', note: '#90a7c7', concept: '#7bc9c1', source: '#c7ad84', person: '#c9b1e8', organization: '#97b6df', place: '#8fbaac', event: '#d2a38c' };
const originalPalette: ScenePalette = {
  background: '#0a0e16', nodes: originalNodes, selected: '#f1f5ff', highlight: '#ffffff', label: '#c4d2ea', edge: '#607596', suggested: '#8e79b6', edgeOpacity: .23,
  globe: '#172331', atmosphere: '#607d9b', land: '#7597b6', coast: '#536c83', marker: '#b7d8e9', path: '#7a9db8', geoLabel: '#b6cbdc',
};
const original: Preset = {
  id: 'relatlas', name: 'RelAtlas', description: '原始冷蓝', appearance: 'dark', background: '#090d14', sidebar: '#0d1119', surface: '#141b27', raised: '#101824',
  accent: '#b4c8f5', accentHover: '#ccdafa', accentSoft: '#202b40', onAccent: '#13213a', text: '#d7dfed', muted: '#91a1b9', faint: '#788498',
  border: '#35445b', borderSoft: '#263041', activeText: '#d5e1ff', danger: '#d0a0b1', dangerSoft: '#2b1c25', overlay: '#03070dc9',
};
const academy: Preset = {
  id: 'academy', name: '学院蓝白', description: '学院蓝白', appearance: 'light',
  background: '#FFFFFF', sidebar: '#F3F6FB', surface: '#F6F8FC', raised: '#FFFFFF',
  accent: '#2458A6', accentHover: '#174686', accentSoft: '#E1ECFC', onAccent: '#FFFFFF',
  text: '#182E4E', muted: '#536887', faint: '#697E9B', border: '#C8D5E6', borderSoft: '#DFE7F1',
  activeText: '#173F78', danger: '#A72E46', dangerSoft: '#FCE7EB', overlay: 'rgba(18,40,74,.25)',
};
function derivePalette(theme: Preset): ScenePalette {
  const light = theme.appearance === 'light', background = theme.background;
  const base = readable(theme.accent, background, 4);
  const tones = Object.keys(originalNodes) as NodeKind[];
  const pole = light ? '#000000' : '#ffffff';
  return {
    background, nodes: Object.fromEntries(tones.map((kind, index) => [kind, mix(base, pole, [.05, .12, .2, .28, .36, .16, .24, .32][index])])) as Record<NodeKind, string>,
    selected: light ? '#161a20' : '#ffffff', highlight: light ? '#161a20' : '#ffffff', label: readable(theme.text, background),
    edge: base, suggested: mix(base, pole, .35), edgeOpacity: light ? .6 : .42,
    globe: mix(background, base, light ? .22 : .15), atmosphere: base,
    land: base, coast: mix(base, pole, .12), marker: mix(base, pole, .25), path: base, geoLabel: readable(theme.text, background),
  };
}
export const themes: Theme[] = [original, academy, ...themePresets].map(theme => ({ ...theme, palette: theme.id === 'relatlas' ? originalPalette : derivePalette(theme) }));
export function getTheme(id: string | null) { return themes.find(theme => theme.id === id) ?? themes[0]; }


// Default node colors are a theme concern. Future per-node overrides belong above
// this resolver and must not change kind, knowledge identity or Vault metadata.
export function resolveNodeColor(kind: NodeKind, palette: ScenePalette) { return palette.nodes[kind] ?? palette.nodes.note; }

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.style.colorScheme = theme.appearance;
  const values = {
    background: theme.background, sidebar: theme.sidebar, surface: theme.surface, raised: theme.raised,
    text: readable(theme.text, theme.raised), muted: readable(theme.muted, theme.raised), faint: readable(theme.faint, theme.raised),
    border: theme.border, 'border-soft': theme.borderSoft, accent: theme.accent, 'accent-hover': theme.accentHover,
    'accent-soft': theme.accentSoft, 'on-accent': theme.onAccent, active: readable(theme.activeText, theme.accentSoft),
    link: readable(theme.accent, theme.raised), danger: readable(theme.danger, theme.dangerSoft), 'danger-soft': theme.dangerSoft,
    overlay: theme.overlay,
    shadow: theme.appearance === 'light' ? '#0002' : '#0009',
    success: readable('#4b9673', theme.raised, 3),
    'project-dot': theme.palette.nodes.project, 'project-dot-alt': theme.palette.nodes.concept, 'project-dot-third': theme.palette.nodes.source,
  };
  for (const [key, value] of Object.entries(values)) {
    root.style.setProperty(`--theme-${key}`, value);
    // Fallbacks preserve every original RelAtlas UI shade exactly.
    if (theme.id === 'relatlas') root.style.removeProperty(`--ui-${key}`);
    else root.style.setProperty(`--ui-${key}`, value);
  }
  root.style.setProperty('--scene-background', theme.palette.background);
  for (const [kind, color] of Object.entries(theme.palette.nodes)) root.style.setProperty(`--node-${kind}`, color);
  root.style.setProperty('--scene-marker', theme.palette.marker);
  root.style.setProperty('--scene-edge', theme.palette.edge);
  root.style.setProperty('--scene-suggested', theme.palette.suggested);
  root.style.setProperty('--scene-path', theme.palette.path);
}
