// Two locked looks, light (dawn) and dark (noir). A brand changes the ONE accent colour and the font, nothing else:
// backgrounds, ink, people and line stay the same, which is what keeps every video at the same quality.
import { createContext, useContext } from "react";

type Stops = [string, number][]; // colour, position 0..100, top to bottom
export type Theme = {
  name: string;
  mode: "light" | "dark";
  sky: Stops; // the background, a vertical gradient
  mood?: Stops; // optional second background for the problem part of a story; Stage crossfades with `mood`
  glow: [string, number]; // light behind the action: colour, strength 0..1
  bg: string; // flat colour closest to the background (for cut-outs)
  body: string; // fill of outlined people
  ink: string; // line + text
  inkFill: [string, string]; // solid people and objects, light from above
  mute: [string, string]; // people in the background
  accent: string;
  accentFill: [string, string];
  onAccent: string; // text/icons on accent
  onInk: string; // text/icons on a solid ink shape
  glass: [string, string]; // inside of outlined objects
  dim: string; // words not spoken yet
  shadow: number; // 0 on dark themes
  font: string;
  grain: number;
};

export const THEMES = {
  // light: pale sky that warms up above the line
  dawn: {
    name: "dawn",
    mode: "light",
    sky: [["#D3E3F3", 0], ["#E6EEF6", 26], ["#FBF7F2", 48], ["#FFEBDC", 60], ["#FDF5EE", 78], ["#F6F3F0", 100]],
    mood: [["#BCCFEA", 0], ["#D9E4F4", 28], ["#F2F6FC", 50], ["#DFE8F6", 66], ["#EDF2FA", 100]],
    glow: ["#FFFFFF", 0.85],
    bg: "#F8F6F4",
    body: "#FFFFFF",
    ink: "#171C26",
    inkFill: ["#343C4C", "#141821"],
    mute: ["#B4BDCA", "#98A3B3"],
    accent: "#FB5421",
    accentFill: ["#FF7A45", "#F2430F"],
    onAccent: "#FFFFFF",
    onInk: "#FFFFFF",
    glass: ["#FFFFFF", "#F7F8FA"],
    dim: "rgba(23,28,38,0.26)",
    shadow: 1,
    font: "Manrope",
    grain: 0.05,
  },
  // dark: near-black + lime
  noir: {
    name: "noir",
    mode: "dark",
    sky: [["#000000", 0], ["#060606", 30], ["#080906", 50], ["#050505", 100]],
    glow: ["#D4F05A", 0.1],
    bg: "#060606",
    body: "#0B0C0A",
    ink: "#F4F4EE",
    inkFill: ["#FFFFFF", "#CFD0C8"],
    mute: ["#8E8F8A", "#6C6D68"],
    accent: "#D4F05A",
    accentFill: ["#E0FB72", "#B9D63F"],
    onAccent: "#060606",
    onInk: "#060606",
    glass: ["#1D1E1A", "#090A08"],
    dim: "rgba(244,244,238,0.26)",
    shadow: 0,
    font: "Manrope",
    grain: 0.08,
  },
} satisfies Record<string, Theme>;

export const ThemeContext = createContext<Theme>(THEMES.dawn);
export const useTheme = () => useContext(ThemeContext);
export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// ---------- a theme from brand colours -------------------------------------------------------------
const toRgb = (h: string) => {
  const s = h.replace("#", "");
  const f = s.length === 3 ? s.split("").map((c) => c + c).join("") : s;
  if (!/^[0-9a-fA-F]{6}$/.test(f)) throw new Error(`"${h}" is not a hex colour`);
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mix = (a: string, b: string, p: number) => {
  const [x, y] = [toRgb(a), toRgb(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * p).toString(16).padStart(2, "0")).join("");
};
const lum = (h: string) => {
  const [r, g, b] = toRgb(h).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// the accent, moved just enough to be seen on the background (yellow on light, navy on dark...).
// Only lightness changes, hue and saturation stay, so it still feels like the brand colour.
const relight = (hex: string, d: number) => {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const [mx, mn] = [Math.max(r, g, b), Math.min(r, g, b)];
  const c = mx - mn;
  const l = Math.max(0, Math.min(1, (mx + mn) / 2 + d));
  const s = c === 0 ? 0 : c / (1 - Math.abs(mx + mn - 1));
  const h = c === 0 ? 0 : mx === r ? ((g - b) / c + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  const f = (n: number) => {
    const k = (n + h * 2) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
};
export const fitAccent = (accent: string, mode: "light" | "dark") => {
  const bg = mode === "light" ? THEMES.dawn.bg : THEMES.noir.bg;
  let c = relight(accent, 0);
  for (let i = 1; i < 60 && contrast(c, bg) < (mode === "light" ? 1.9 : 4.2); i++) c = relight(accent, (mode === "light" ? -0.01 : 0.01) * i);
  return c;
};

export const brandTheme = (b: { mode: "light" | "dark"; accent: string; font?: string }): Theme => {
  const base: Theme = b.mode === "light" ? THEMES.dawn : THEMES.noir;
  const accent = fitAccent(b.accent, b.mode);
  const light = b.mode === "light";
  return {
    ...base,
    name: `${b.mode} ${accent}`,
    accent,
    accentFill: [mix(accent, "#ffffff", 0.2), mix(accent, "#000000", 0.07)],
    onAccent: contrast(accent, "#ffffff") >= 2.9 ? "#FFFFFF" : "#0B0D10",
    // light: the warm band under the line takes a breath of the brand colour. dark: the glow does
    sky: light ? base.sky.map(([c, p]) => [p === 60 ? mix(toRgb(accent)[0] > toRgb(accent)[2] ? "#FFF8F0" : "#FFFFFF", accent, 0.1) : p === 78 ? mix("#FBF9F7", accent, 0.05) : c, p] as [string, number]) : base.sky,
    glow: light ? base.glow : [accent, 0.1],
    font: b.font ?? base.font,
  };
};
