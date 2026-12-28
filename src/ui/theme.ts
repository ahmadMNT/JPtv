/**
 * How the app looks: a theme (shapes, letters, layout; see themes.css), a color that tints it,
 * and dark or light. This file works out the stylesheet's color variables for the three together.
 * Colors ending in "rgb", and --glow and --corner, are "r,g,b" so the stylesheet can make them see-through.
 */
export const APPEARANCES = ['dark', 'light'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export const COLORS = ['gold', 'red', 'blue', 'green', 'violet'] as const;
export type ColorId = (typeof COLORS)[number];

export type ThemeId = 'classic' | 'onyx' | 'cinema' | 'violet' | 'gallery';

export interface Theme {
  id: ThemeId;
  /** The color it was designed in. Picking the theme picks this too. */
  color: ColorId;
  /** The tallest a card on Home can be: some themes give the picture on top more of the screen. */
  homeRoom: number;
  /** The tabs are icons down the side instead of words across the top. */
  sideTabs?: boolean;
  /** The tabs across the top have icons beside their names. */
  tabIcons?: boolean;
  /** Home is rows of large posters from the top of the page, without a highlighted title above them. */
  rowsOnly?: boolean;
  /** The card shape it was designed for. Picking the theme picks this too. */
  shape?: 'tall';
  /**
   * How it arranges a series page and the player, when not the usual way:
   * `sheet` has seasons in a column, and opens episodes and languages above the progress bar;
   * `cards` stacks the buttons, and opens them as cards under the icons at the top.
   */
  look?: 'sheet' | 'cards';
}

export const THEMES: Theme[] = [
  { id: 'classic', color: 'gold', homeRoom: 490 },
  { id: 'onyx', color: 'green', homeRoom: 470, sideTabs: true, look: 'sheet' },
  { id: 'cinema', color: 'red', homeRoom: 440 },
  { id: 'violet', color: 'violet', homeRoom: 470, sideTabs: true, look: 'cards' },
  { id: 'gallery', color: 'blue', homeRoom: 760, tabIcons: true, rowsOnly: true, shape: 'tall' },
];

export const themeOf = (id: string): Theme => THEMES.find((theme) => theme.id === id) ?? THEMES[0];

/** The small circle beside each color's name in Settings. */
export const SWATCHES: Record<ColorId, string> = {
  gold: 'linear-gradient(135deg, #f7de92, #8d6626)',
  red: 'linear-gradient(135deg, #ff8d85, #a01525)',
  blue: 'linear-gradient(135deg, #9cc3ff, #1f4fae)',
  green: 'linear-gradient(135deg, #8debb8, #0f6a4a)',
  violet: 'linear-gradient(135deg, #d0aaff, #5a1fc0)',
};

interface Look {
  /** The highlight, from bright to deep. */
  g: [string, string, string];
  glow: string;
  bg: string;
  surface: string;
  raised: string;
  tint: string;
  panel: string;
  panelHi: string;
  text: string;
  textSoft: string;
  muted: string;
  /** Text on the highlight. */
  ink: string;
  /** For words, icons and lines in the theme's color, and text on top of it. */
  accent?: string;
  onAccent?: string;
  /** For the main button, and text on top of it. */
  fill?: string;
  onFill?: string;
  /** The light in the corners of the page. */
  corner?: string;
  corner2?: string;
}

/* ---------- Classic: the whole page takes on the color ---------- */

/** In light, every color has the same white pages; only the highlight differs. */
const WHITE = {
  bg: '255,255,255', surface: '255,255,255', raised: '255,255,255', tint: '25,25,40',
  panel: '#ffffff', panelHi: '#f0f0f3', text: '#15151b', textSoft: '#3c3c46', muted: '#6b6b76',
};

const CLASSIC: Record<ColorId, Record<Appearance, Look>> = {
  gold: {
    dark: {
      g: ['#f7de92', '#cfa64a', '#8d6626'], glow: '207,166,74',
      bg: '11,9,6', surface: '24,19,10', raised: '60,50,30', tint: '255,236,190',
      panel: '#1a150c', panelHi: '#2a2212', text: '#fbf6ea', textSoft: '#e6dcc6', muted: '#b5ab97', ink: '#1b1204',
    },
    light: { ...WHITE, g: ['#f4cf63', '#d19f22', '#8a6508'], glow: '209,159,34', ink: '#1b1204' },
  },
  red: {
    dark: {
      g: ['#ffb3ad', '#e0524f', '#8a1f2a'], glow: '224,82,79',
      bg: '19,5,8', surface: '40,11,17', raised: '94,28,38', tint: '255,196,192',
      panel: '#2a0c12', panelHi: '#45131c', text: '#fdf0ef', textSoft: '#f0d2d0', muted: '#c79a99', ink: '#2a0507',
    },
    light: { ...WHITE, g: ['#ee5a62', '#cf2b39', '#9d1422'], glow: '207,43,57', ink: '#ffffff' },
  },
  blue: {
    dark: {
      g: ['#b8d4ff', '#4f8ae6', '#1f428f'], glow: '79,138,230',
      bg: '5,9,23', surface: '10,19,46', raised: '26,48,104', tint: '192,216,255',
      panel: '#0c1736', panelHi: '#14275a', text: '#eff4fd', textSoft: '#d1def4', muted: '#97a9cc', ink: '#050d22',
    },
    light: { ...WHITE, g: ['#5f90f2', '#2f64d6', '#1d46a8'], glow: '47,100,214', ink: '#ffffff' },
  },
  green: {
    dark: {
      g: ['#a8f0cf', '#34b37e', '#0f6a4a'], glow: '52,179,126',
      bg: '3,16,12', surface: '6,34,24', raised: '16,80,56', tint: '186,255,222',
      panel: '#082319', panelHi: '#0e3a29', text: '#eefaf4', textSoft: '#cdeade', muted: '#8fb8a6', ink: '#04170f',
    },
    light: { ...WHITE, g: ['#2db07f', '#148a5e', '#0b5e40'], glow: '20,138,94', ink: '#ffffff' },
  },
  violet: {
    dark: {
      g: ['#dcc4ff', '#9a63ee', '#4f1f9c'], glow: '154,99,238',
      bg: '13,6,24', surface: '26,13,48', raised: '62,34,108', tint: '224,204,255',
      panel: '#1f1038', panelHi: '#321a5a', text: '#f6f0fd', textSoft: '#e0d2f4', muted: '#ae9bcc', ink: '#140628',
    },
    light: { ...WHITE, g: ['#9a5cf0', '#7430d4', '#531ca6'], glow: '116,48,212', ink: '#ffffff' },
  },
};

/* ---------- Cinema: near black with a colored light ---------- */

const CINEMA: Record<ColorId, {
  g: [string, string, string]; deep: string; fill: string; onFill: string; glow: string; lightGlow: string;
  surface: string; raised: string; panel: string; panelHi: string; corner: string; corner2: string;
  lightBg: string; lightRaised: string; lightCorner: string;
}> = {
  gold: {
    g: ['#f0c35a', '#dcaa3e', '#a87918'], deep: '#80600f', fill: 'linear-gradient(180deg, #efc665, #b98426)', onFill: '#1b1204',
    glow: '233,189,85', lightGlow: '176,136,40', surface: '27,22,14', raised: '58,52,42', panel: '#1b160e', panelHi: '#332b1d',
    corner: '84,58,12', corner2: '44,31,10', lightBg: '252,249,243', lightRaised: '240,233,218', lightCorner: '250,236,202',
  },
  red: {
    g: ['#ff5965', '#f72135', '#c90515'], deep: '#c90515', fill: 'linear-gradient(180deg, #ee2a3c, #c90515)', onFill: '#ffffff',
    glow: '247,33,53', lightGlow: '201,5,21', surface: '28,16,24', raised: '58,46,54', panel: '#1c1018', panelHi: '#33222b',
    corner: '87,16,24', corner2: '44,13,22', lightBg: '251,247,248', lightRaised: '238,229,232', lightCorner: '255,223,226',
  },
  blue: {
    g: ['#6ea8ff', '#3f86f5', '#1a52c4'], deep: '#1459c9', fill: 'linear-gradient(180deg, #3478ea, #184fbe)', onFill: '#ffffff',
    glow: '63,134,245', lightGlow: '20,89,201', surface: '15,20,34', raised: '44,51,66', panel: '#0f1422', panelHi: '#202a40',
    corner: '16,42,94', corner2: '10,22,50', lightBg: '247,249,252', lightRaised: '228,233,242', lightCorner: '218,231,255',
  },
  green: {
    g: ['#4fd98d', '#27b068', '#0d7040'], deep: '#0d7a41', fill: 'linear-gradient(180deg, #1c9457, #0b6538)', onFill: '#ffffff',
    glow: '36,168,101', lightGlow: '13,122,65', surface: '13,25,19', raised: '42,55,48', panel: '#0d1913', panelHi: '#1d3127',
    corner: '10,70,42', corner2: '8,38,24', lightBg: '246,251,248', lightRaised: '227,238,231', lightCorner: '212,242,224',
  },
  violet: {
    g: ['#b98aff', '#9152f5', '#5a1fc0'], deep: '#6a22d0', fill: 'linear-gradient(180deg, #7f35e8, #5a1fc0)', onFill: '#ffffff',
    glow: '145,82,245', lightGlow: '106,34,208', surface: '22,16,34', raised: '52,44,68', panel: '#161022', panelHi: '#2a2040',
    corner: '52,20,100', corner2: '28,12,54', lightBg: '250,247,253', lightRaised: '235,228,243', lightCorner: '234,219,255',
  },
};

function cinema(color: ColorId, appearance: Appearance): Look {
  const c = CINEMA[color];
  const { fill, onFill } = c;
  return appearance === 'light'
    ? {
        g: [c.deep, c.deep, c.deep], glow: c.lightGlow, ink: '#ffffff', accent: c.deep, fill, onFill, corner: c.lightCorner, corner2: c.lightBg,
        bg: c.lightBg, surface: '255,255,255', raised: c.lightRaised, tint: '36,20,30',
        panel: '#ffffff', panelHi: `rgb(${c.lightRaised})`, text: '#18121a', textSoft: '#40363f', muted: '#6f646d',
      }
    : {
        g: c.g, glow: c.glow, ink: '#0d0a0c', accent: c.g[0], fill, onFill, corner: c.corner, corner2: c.corner2,
        bg: '9,9,13', surface: c.surface, raised: c.raised, tint: '251,235,240',
        panel: c.panel, panelHi: c.panelHi, text: '#fbf9fa', textSoft: '#dcd6dc', muted: '#b3acb5',
      };
}

/* ---------- Onyx: warm black, white frames and a little color ---------- */

const ONYX: Record<ColorId, { accent: string; deep: string; glow: string; corner: string; lightCorner: string }> = {
  gold: { accent: '#f0c35a', deep: '#80600f', glow: '240,195,90', corner: '110,82,26', lightCorner: '250,226,165' },
  red: { accent: '#ff7d74', deep: '#b3261e', glow: '255,125,116', corner: '118,32,34', lightCorner: '255,205,200' },
  blue: { accent: '#78b2ff', deep: '#1459c9', glow: '120,178,255', corner: '28,64,126', lightCorner: '196,219,255' },
  green: { accent: '#62e59a', deep: '#14713f', glow: '98,229,154', corner: '35,104,60', lightCorner: '196,240,213' },
  violet: { accent: '#b98cff', deep: '#6a22d0', glow: '185,140,255', corner: '72,34,126', lightCorner: '226,208,255' },
};

function onyx(color: ColorId, appearance: Appearance): Look {
  const c = ONYX[color];
  return appearance === 'light'
    ? {
        g: ['#0b0a08', c.deep, c.deep], glow: c.glow, ink: '#ffffff', accent: c.deep, corner: c.lightCorner,
        bg: '244,246,244', surface: '255,255,255', raised: '216,220,216', tint: '16,24,18',
        panel: '#ffffff', panelHi: '#e1e6e1', text: '#0b0a08', textSoft: '#30352f', muted: '#5d625d',
      }
    : {
        g: ['#ffffff', c.accent, c.deep], glow: c.glow, ink: '#0b0a08', accent: c.accent, corner: c.corner,
        bg: '5,4,3', surface: '14,12,11', raised: '70,70,70', tint: '255,255,255',
        panel: '#191816', panelHi: '#2c2b2a', text: '#ffffff', textSoft: '#dededb', muted: '#a9a8a4',
      };
}

/* ---------- Gallery: near black or white, filled shapes, and a ring in the color around what is selected ---------- */

const GALLERY: Record<ColorId, { accent: string; deep: string; glow: string }> = {
  gold: { accent: '#f0c35a', deep: '#80600f', glow: '240,195,90' },
  red: { accent: '#ff5f69', deep: '#c01427', glow: '255,95,105' },
  blue: { accent: '#5b9bff', deep: '#1459c9', glow: '91,155,255' },
  green: { accent: '#4fd98d', deep: '#0d7a41', glow: '79,217,141' },
  violet: { accent: '#a96bff', deep: '#6a22d0', glow: '169,107,255' },
};

function gallery(color: ColorId, appearance: Appearance): Look {
  const c = GALLERY[color];
  return appearance === 'light'
    ? {
        g: [c.deep, c.deep, c.deep], glow: c.glow, ink: '#ffffff', accent: c.deep, fill: '#0b0d11', onFill: '#ffffff',
        bg: '255,255,255', surface: '241,242,244', raised: '224,226,230', tint: '15,18,24',
        panel: '#eff0f3', panelHi: '#dfe2e7', text: '#0b0d11', textSoft: '#31363e', muted: '#5c636e',
      }
    : {
        g: [c.accent, c.accent, c.accent], glow: c.glow, ink: '#05070a', accent: c.accent, fill: '#ffffff', onFill: '#05070a',
        bg: '5,7,10', surface: '19,22,27', raised: '42,46,54', tint: '235,240,250',
        panel: '#14171c', panelHi: '#282d35', text: '#ffffff', textSoft: '#d9dce2', muted: '#a0a6b1',
      };
}

/* ---------- Violet: black with violet-gray panels, and a glowing ring around what is selected ---------- */

const VIOLET: Record<ColorId, {
  accent: string; deep: string; glow: string; fill: [string, string]; onFill: string; soft: string; corner: string; lightCorner: string;
}> = {
  gold: { accent: '#f0c35a', deep: '#80600f', glow: '240,195,90', fill: ['#b98426', '#e0b04c'], onFill: '#1b1204', soft: '#f5e2b4', corner: '96,70,20', lightCorner: '250,232,190' },
  red: { accent: '#ff6a72', deep: '#b3152a', glow: '255,106,114', fill: ['#c21425', '#e33646'], onFill: '#ffffff', soft: '#ffd0d2', corner: '100,22,30', lightCorner: '255,214,216' },
  blue: { accent: '#6ea8ff', deep: '#1a58cf', glow: '110,168,255', fill: ['#1a58cf', '#3b7cf0'], onFill: '#ffffff', soft: '#cfe0ff', corner: '18,48,108', lightCorner: '208,224,255' },
  green: { accent: '#5fe39a', deep: '#0b6b3c', glow: '95,227,154', fill: ['#0f7a45', '#1f9659'], onFill: '#ffffff', soft: '#c9f4da', corner: '24,88,52', lightCorner: '204,240,218' },
  violet: { accent: '#a96bff', deep: '#6f1ad0', glow: '169,107,255', fill: ['#6f1ad0', '#8b35e6'], onFill: '#ffffff', soft: '#dac7f4', corner: '58,15,107', lightCorner: '226,210,255' },
};

function violet(color: ColorId, appearance: Appearance): Look {
  const c = VIOLET[color];
  const fill = `linear-gradient(90deg, ${c.fill[0]}, ${c.fill[1]})`;
  return appearance === 'light'
    ? {
        g: [c.deep, c.deep, c.deep], glow: c.glow, ink: '#ffffff', accent: c.deep, fill, onFill: c.onFill, corner: c.lightCorner,
        bg: '244,242,253', surface: '255,255,255', raised: '226,221,240', tint: '34,22,60',
        panel: '#ffffff', panelHi: '#e4dff2', text: '#14101c', textSoft: '#3a3347', muted: '#625a72',
      }
    : {
        g: [c.accent, c.accent, c.fill[0]], glow: c.glow, ink: '#0a0710', accent: c.accent, fill, onFill: c.onFill, corner: c.corner,
        bg: '5,5,5', surface: '19,17,24', raised: '45,41,56', tint: '236,230,248',
        panel: '#1e1b26', panelHi: '#2d2938', text: '#f8f8f9', textSoft: c.soft, muted: '#a39fae',
      };
}

const LOOKS: Record<ThemeId, (color: ColorId, appearance: Appearance) => Look> = {
  classic: (color, appearance) => CLASSIC[color][appearance],
  onyx, cinema, violet, gallery,
};

/** The stylesheet's color variables for a theme in one color, dark or light. */
export function themeVariables(theme: ThemeId, color: ColorId, appearance: Appearance): Record<string, string> {
  const look = LOOKS[theme](color, appearance);
  return {
    '--g1': look.g[0],
    '--g2': look.g[1],
    '--g3': look.g[2],
    '--glow': look.glow,
    '--bg-rgb': look.bg,
    '--surface-rgb': look.surface,
    '--raised-rgb': look.raised,
    '--tint-rgb': look.tint,
    '--panel': look.panel,
    '--panel-hi': look.panelHi,
    '--text': look.text,
    '--text-soft': look.textSoft,
    '--muted': look.muted,
    '--ink': look.ink,
    '--accent': look.accent ?? look.g[0],
    '--on-accent': look.onAccent ?? look.ink,
    '--fill': look.fill ?? look.g[1],
    '--on-fill': look.onFill ?? look.ink,
    '--corner': look.corner ?? look.bg,
    '--corner2': look.corner2 ?? look.bg,
  };
}

/** What picking a theme in Settings changes: its color and, when it was designed for one, its card shape. */
export const themeChoice = (id: ThemeId) => {
  const { color, shape } = themeOf(id);
  return { theme: id, color, ...(shape && { cardShape: shape }) };
};

/** Themes that were replaced. Their colors were part of them, so the new ones start in their own. */
const REPLACED: Record<string, ThemeId> = { press: 'onyx', royal: 'violet', aurora: 'gallery' };

/** The theme and color as saved. Older versions had only colors, kept as the theme, and called three of them something else. */
export function savedLook(saved: { theme?: unknown; color?: unknown }): ReturnType<typeof themeChoice> {
  const replaced = REPLACED[String(saved.theme)];
  if (replaced) return themeChoice(replaced);
  const old: Record<string, ColorId> = { gold: 'gold', ruby: 'red', sapphire: 'blue', emerald: 'green' };
  const theme = themeOf(String(saved.theme));
  const color = COLORS.find((c) => c === saved.color) ?? old[String(saved.theme)] ?? theme.color;
  return { theme: theme.id, color };
}

export function applyTheme(theme: ThemeId, color: ColorId, appearance: Appearance) {
  const root = document.documentElement;
  const variables = themeVariables(theme, color, appearance);
  Object.keys(variables).forEach((name) => root.style.setProperty(name, variables[name]));
  root.setAttribute('data-theme', theme);
  document.getElementById('stage')?.classList.toggle('themed', theme !== 'classic');
  root.classList.toggle('light', appearance === 'light');
}
