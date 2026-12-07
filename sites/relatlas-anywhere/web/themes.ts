// Palette values copied from local novelcat/plotwaver_web/src/styles/app.css.
// UI implementation and graph color derivation belong to RelAtlas.
const themePresets = [
  {
    "id": "forest",
    "name": "Forest",
    "description": "林间墨绿",
    "appearance": "light",
    "background": "#F5F3ED",
    "sidebar": "#F5F3ED",
    "surface": "#E7E3DB",
    "raised": "#F8F6F1",
    "accent": "#3D755D",
    "accentHover": "#315F4C",
    "accentSoft": "#D8E4DD",
    "onAccent": "#F8F6F1",
    "text": "#2F312D",
    "muted": "#747870",
    "faint": "#999B94",
    "border": "#CBC7BD",
    "borderSoft": "#D9D5CC",
    "activeText": "#274C3C",
    "danger": "#A34F4F",
    "dangerSoft": "#F0DADA",
    "overlay": "rgba(43, 44, 40, .26)"
  },
  {
    "id": "matrix",
    "name": "Matrix",
    "description": "荧光终端",
    "appearance": "dark",
    "background": "#040805",
    "sidebar": "#040805",
    "surface": "#09140C",
    "raised": "#0B160E",
    "accent": "#1EFF5A",
    "accentHover": "#52FF7D",
    "accentSoft": "#12351D",
    "onAccent": "#041007",
    "text": "#B8FFCA",
    "muted": "#7FBE8F",
    "faint": "#4E7B59",
    "border": "#1A3E23",
    "borderSoft": "#102A18",
    "activeText": "#B8FFCA",
    "danger": "#FF6B7A",
    "dangerSoft": "#3A1118",
    "overlay": "rgba(1, 10, 3, .68)"
  },
  {
    "id": "avocado",
    "name": "Avocado",
    "description": "清新青绿",
    "appearance": "light",
    "background": "#F9FFF2",
    "sidebar": "#F9FFF2",
    "surface": "#EAF4E5",
    "raised": "#FCFFF8",
    "accent": "#71E18D",
    "accentHover": "#55C875",
    "accentSoft": "#DDF5E2",
    "onAccent": "#20372B",
    "text": "#5C6A72",
    "muted": "#7C8985",
    "faint": "#9EAAA5",
    "border": "#D6E1D1",
    "borderSoft": "#E4ECE0",
    "activeText": "#3E5E4A",
    "danger": "#A95757",
    "dangerSoft": "#F6E2E2",
    "overlay": "rgba(54, 68, 58, .24)"
  },
  {
    "id": "rose",
    "name": "Rose",
    "description": "柔雾粉灰",
    "appearance": "light",
    "background": "#FAF4ED",
    "sidebar": "#FAF4ED",
    "surface": "#F0E6E2",
    "raised": "#FFF9F5",
    "accent": "#EEABA7",
    "accentHover": "#DB918E",
    "accentSoft": "#F5DCD8",
    "onAccent": "#513C47",
    "text": "#575279",
    "muted": "#7B728B",
    "faint": "#A099AA",
    "border": "#DCCFCB",
    "borderSoft": "#E9DDD7",
    "activeText": "#67536E",
    "danger": "#B04F5F",
    "dangerSoft": "#F5DDE1",
    "overlay": "rgba(87, 82, 121, .24)"
  },
  {
    "id": "apricot",
    "name": "Apricot",
    "description": "杏桃奶油",
    "appearance": "light",
    "background": "#FFF8F0",
    "sidebar": "#FFF8F0",
    "surface": "#F6E9DC",
    "raised": "#FFFCF8",
    "accent": "#E8945A",
    "accentHover": "#D77B3E",
    "accentSoft": "#F8E1CF",
    "onAccent": "#3C2417",
    "text": "#594A43",
    "muted": "#82736B",
    "faint": "#A99A91",
    "border": "#E2D2C4",
    "borderSoft": "#EFE3D8",
    "activeText": "#8B4E2F",
    "danger": "#B95757",
    "dangerSoft": "#F6DEDC",
    "overlay": "rgba(72, 52, 42, .24)"
  },
  {
    "id": "beijing",
    "name": "Beijing",
    "description": "纸白朱红",
    "appearance": "light",
    "background": "#F7F1E8",
    "sidebar": "#F7F1E8",
    "surface": "#EDE4D8",
    "raised": "#FCF8F1",
    "accent": "#B4493F",
    "accentHover": "#963C34",
    "accentSoft": "#EEDBD4",
    "onAccent": "#FFF9F2",
    "text": "#403B36",
    "muted": "#756C63",
    "faint": "#9C9287",
    "border": "#D5CABC",
    "borderSoft": "#E5DCD1",
    "activeText": "#79342F",
    "danger": "#A13D38",
    "dangerSoft": "#F1D8D3",
    "overlay": "rgba(64, 48, 39, .25)"
  },
  {
    "id": "porto",
    "name": "Porto",
    "description": "瓷砖海蓝",
    "appearance": "light",
    "background": "#F5F4EE",
    "sidebar": "#F5F4EE",
    "surface": "#E5E8E6",
    "raised": "#FAFAF6",
    "accent": "#3E6F8E",
    "accentHover": "#315B76",
    "accentSoft": "#DCE8ED",
    "onAccent": "#F8FBFC",
    "text": "#3D4650",
    "muted": "#707B82",
    "faint": "#98A2A6",
    "border": "#CCD3D2",
    "borderSoft": "#DDE2DF",
    "activeText": "#2F5871",
    "danger": "#A65353",
    "dangerSoft": "#F1DCDC",
    "overlay": "rgba(41, 58, 68, .25)"
  },
  {
    "id": "pistachio",
    "name": "Pistachio",
    "description": "开心果绿",
    "appearance": "light",
    "background": "#FBFDF5",
    "sidebar": "#FBFDF5",
    "surface": "#EDF2E3",
    "raised": "#FEFFF9",
    "accent": "#A6C76C",
    "accentHover": "#8FB252",
    "accentSoft": "#E7F0D5",
    "onAccent": "#314026",
    "text": "#4F5B4E",
    "muted": "#778174",
    "faint": "#9DA698",
    "border": "#D8DECE",
    "borderSoft": "#E6EBDD",
    "activeText": "#596B3D",
    "danger": "#A95A55",
    "dangerSoft": "#F4E0DC",
    "overlay": "rgba(54, 67, 49, .23)"
  },
  {
    "id": "lavender",
    "name": "Lavender",
    "description": "薄暮薰衣草",
    "appearance": "light",
    "background": "#F8F5FC",
    "sidebar": "#F8F5FC",
    "surface": "#EBE5F3",
    "raised": "#FCFAFF",
    "accent": "#A78BD4",
    "accentHover": "#8F72BF",
    "accentSoft": "#EAE0F5",
    "onAccent": "#352C46",
    "text": "#59526A",
    "muted": "#7D758C",
    "faint": "#A39CAC",
    "border": "#D8CFE2",
    "borderSoft": "#E7E0EE",
    "activeText": "#665480",
    "danger": "#AD566F",
    "dangerSoft": "#F3DCE4",
    "overlay": "rgba(68, 57, 83, .24)"
  },
  {
    "id": "london",
    "name": "London",
    "description": "雾夜黄铜",
    "appearance": "dark",
    "background": "#111417",
    "sidebar": "#111417",
    "surface": "#1A1F22",
    "raised": "#1B2023",
    "accent": "#C7A76A",
    "accentHover": "#D9BA79",
    "accentSoft": "#383121",
    "onAccent": "#17130C",
    "text": "#D7D8D5",
    "muted": "#9B9F9D",
    "faint": "#69706D",
    "border": "#373D3D",
    "borderSoft": "#292F30",
    "activeText": "#E3C98E",
    "danger": "#E17C76",
    "dangerSoft": "#3C2424",
    "overlay": "rgba(2, 4, 5, .66)"
  },
  {
    "id": "dracula",
    "name": "Dracula",
    "description": "暗夜玫红",
    "appearance": "dark",
    "background": "#101018",
    "sidebar": "#101018",
    "surface": "#1A1926",
    "raised": "#1B1A28",
    "accent": "#F05A7E",
    "accentHover": "#FF7595",
    "accentSoft": "#402033",
    "onAccent": "#18080E",
    "text": "#E8E5F2",
    "muted": "#A49EB4",
    "faint": "#706A80",
    "border": "#383448",
    "borderSoft": "#292638",
    "activeText": "#FF9CB3",
    "danger": "#FF7180",
    "dangerSoft": "#401B26",
    "overlay": "rgba(5, 4, 12, .70)"
  },
  {
    "id": "tokyo",
    "name": "Tokyo",
    "description": "东京夜紫",
    "appearance": "dark",
    "background": "#1A1B26",
    "sidebar": "#1A1B26",
    "surface": "#202232",
    "raised": "#242636",
    "accent": "#513ECC",
    "accentHover": "#6653E0",
    "accentSoft": "#2D294B",
    "onAccent": "#F4F2FF",
    "text": "#A9B1D6",
    "muted": "#7F89AB",
    "faint": "#59617E",
    "border": "#36394F",
    "borderSoft": "#292C3E",
    "activeText": "#C8C3FF",
    "danger": "#F7768E",
    "dangerSoft": "#3A2432",
    "overlay": "rgba(5, 6, 15, .72)"
  },
  {
    "id": "cyberpunk",
    "name": "Cyberpunk",
    "description": "酸性霓虹",
    "appearance": "dark",
    "background": "#020C12",
    "sidebar": "#020C12",
    "surface": "#071720",
    "raised": "#0B1D25",
    "accent": "#E4F222",
    "accentHover": "#F0FA4C",
    "accentSoft": "#2D320D",
    "onAccent": "#0C0E02",
    "text": "#C7E6DA",
    "muted": "#8FAFA7",
    "faint": "#58766F",
    "border": "#38411C",
    "borderSoft": "#1E2514",
    "activeText": "#EFFA6A",
    "danger": "#FF4F9A",
    "dangerSoft": "#351329",
    "overlay": "rgba(0, 5, 9, .76)"
  },
  {
    "id": "luna",
    "name": "Luna",
    "description": "月光靛蓝",
    "appearance": "dark",
    "background": "#10131F",
    "sidebar": "#10131F",
    "surface": "#1A1F31",
    "raised": "#1B2030",
    "accent": "#8EA4FF",
    "accentHover": "#A7B8FF",
    "accentSoft": "#293357",
    "onAccent": "#101526",
    "text": "#DADFF2",
    "muted": "#9BA5C2",
    "faint": "#68728E",
    "border": "#343C55",
    "borderSoft": "#272E43",
    "activeText": "#B8C5FF",
    "danger": "#F07B8C",
    "dangerSoft": "#3C202E",
    "overlay": "rgba(3, 6, 17, .70)"
  },
  {
    "id": "santal",
    "name": "Santal",
    "description": "檀木暖棕",
    "appearance": "dark",
    "background": "#17110F",
    "sidebar": "#17110F",
    "surface": "#251A17",
    "raised": "#281C18",
    "accent": "#C9785C",
    "accentHover": "#DC8D70",
    "accentSoft": "#45281F",
    "onAccent": "#1B0D09",
    "text": "#E8D4C8",
    "muted": "#B1988A",
    "faint": "#796359",
    "border": "#49352D",
    "borderSoft": "#362620",
    "activeText": "#EBA487",
    "danger": "#E67272",
    "dangerSoft": "#47201E",
    "overlay": "rgba(12, 5, 3, .70)"
  },
  {
    "id": "opus",
    "name": "Opus",
    "description": "剧场暮紫",
    "appearance": "dark",
    "background": "#111015",
    "sidebar": "#111015",
    "surface": "#1C1922",
    "raised": "#201C26",
    "accent": "#B8A1D9",
    "accentHover": "#CAB5E7",
    "accentSoft": "#342A43",
    "onAccent": "#191321",
    "text": "#E4DEE9",
    "muted": "#A69CAD",
    "faint": "#716879",
    "border": "#3C3543",
    "borderSoft": "#2B2631",
    "activeText": "#D3C0ED",
    "danger": "#E2768F",
    "dangerSoft": "#40202E",
    "overlay": "rgba(6, 4, 9, .70)"
  }
] as const;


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
export const themes: Theme[] = [original, ...themePresets].map(theme => ({ ...theme, palette: theme.id === 'relatlas' ? originalPalette : derivePalette(theme) }));
export function getTheme(id: string | null) { return themes.find(theme => theme.id === id) ?? themes[0]; }
export function readTheme() {
  try { return getTheme(localStorage.getItem(themeStorageKey)); } catch { return themes[0]; }
}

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



export const appearanceControls = [
  { key: 'nodeSize', label: '节点大小', min: 50, max: 250 },
  { key: 'nodeBrightness', label: '节点亮度', min: 30, max: 200 },
  { key: 'edgeWidth', label: '边宽', min: 50, max: 300 },
  { key: 'edgeBrightness', label: '边亮度', min: 30, max: 250 },
] as const;
