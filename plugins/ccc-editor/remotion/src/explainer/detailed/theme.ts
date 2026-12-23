// The look, in roles. A brand gives ONE colour, a font and light or dark; everything else is worked out from the colour,
// so the two backgrounds, the cards and the lines always belong together. Videos use roles only, never a hex value.
import { createContext, useContext } from "react";

export type World = { base: string; edge: string; light: string; grid: string };
export type Theme = {
  mode: "light" | "dark";
  worlds: [World, World]; // chapters alternate between the two
  ink: string; // text and icons
  soft: string; // secondary text
  dim: string; // inactive strokes, quiet bars
  faint: string; // empty tracks
  line: string; // outline of cards
  card: string; // surface of a card
  slot: string; // a field inside a card
  ghost: string; // surface of something that is not there yet
  shadow: string;
  active: string; // a thing that is switched on
  onActive: string;
  accent: string; // the brand
  accentSoft: string;
  onAccent: string;
  accentText: string; // small accent text on a card
  glow: string; // "r,g,b"
  deep: [string, string]; // gradient of drawn pictures
  font: string;
};

// --- OKLCH, so that every hue is equally light -------------------------------------------------------------
type LCH = [number, number, number];
const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toS = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const lch = (hex: string): LCH => {
  const [r, g, b] = rgb(hex).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI];
};
export const hex = ([L, C0, H]: LCH): string => {
  for (let C = C0; ; C -= 0.004) {
    const a = Math.max(0, C) * Math.cos((H * Math.PI) / 180);
    const b = Math.max(0, C) * Math.sin((H * Math.PI) / 180);
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
    const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (C <= 0 || v.every((x) => x > -0.0005 && x < 1.0005)) return "#" + v.map((x) => Math.round(255 * Math.max(0, Math.min(1, toS(Math.max(0, Math.min(1, x)))))).toString(16).padStart(2, "0")).join("");
  }
};
const lum = (h: string) => rgb(h).map(toLin).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
export const rgba = (h: string, a: number) => `rgba(${rgb(h).map((v) => Math.round(v * 255)).join(",")},${a})`;

// dark yellows and greens turn muddy, blues and purples do not
const calm = (h: number) => {
  const H = ((h % 360) + 360) % 360;
  const at: [number, number][] = [[0, 0.8], [30, 0.72], [60, 0.45], [95, 0.25], [130, 0.4], [160, 0.6], [200, 0.75], [245, 1], [300, 0.95], [360, 0.8]];
  const i = Math.max(1, at.findIndex(([d]) => d >= H));
  const [a, b] = [at[i - 1], at[i]];
  return a[1] + ((b[1] - a[1]) * (H - a[0])) / (b[0] - a[0]);
};
// the brand colour, moved only in lightness and only if it would not be seen
export const fitAccent = (accent: string, mode: "light" | "dark") => {
  const [L, C, H] = lch(accent);
  if (C < 0.03 && mode === "dark" && L < 0.75) return "#EDEDED"; // black brand on a dark video: white takes its place
  const bg = mode === "light" ? "#FFFFFF" : "#0E1626";
  let c = accent;
  for (let i = 1; i < 70 && contrast(c, bg) < (mode === "light" ? 2 : 3.2); i++) c = hex([L + (mode === "light" ? -0.01 : 0.01) * i, C, H]);
  return c;
};

export const brandTheme = (b: { mode: "light" | "dark"; accent: string; font?: string }): Theme => {
  const accent = fitAccent(b.accent, b.mode);
  const [, C, H] = lch(accent);
  const k = Math.min(1, C / 0.17); // a grey brand stays grey
  const d = k * calm(H);
  const deepH = H < -90 && H > -140 ? H + 8 : H; // dark blues keep looking blue, not teal
  const c = (l: number, ch: number, m = k) => hex([l, ch * m, l < 0.45 ? deepH : H]);
  const onAccent = contrast(accent, "#FFFFFF") >= 2.7 ? "#FFFFFF" : c(0.2, 0.05, d);
  const font = b.font ?? "Space Grotesk";
  const g = (h: string) => rgb(h).map((v) => Math.round(v * 255)).join(",");
  if (b.mode === "light") {
    const line = c(0.32, 0.145, d);
    const ink = c(0.21, 0.07, d);
    return {
      mode: "light",
      worlds: [
        { base: c(0.978, 0.01), edge: c(0.922, 0.034), light: "rgba(255,255,255,0.95)", grid: rgba(line, 0.08) },
        { base: c(0.905, 0.047), edge: c(0.825, 0.083), light: "rgba(255,255,255,0.78)", grid: rgba(line, 0.09) },
      ],
      ink, line, font, accent, onAccent,
      soft: rgba(ink, 0.62), dim: rgba(ink, 0.28), faint: rgba(line, 0.14),
      card: "#FFFFFF", slot: c(0.966, 0.016), ghost: "rgba(255,255,255,0.45)",
      shadow: `0 26px 60px ${rgba(line, 0.17)}`,
      active: line, onActive: "#FFFFFF",
      accentSoft: c(0.93, 0.045), accentText: contrast(accent, "#FFFFFF") >= 3 ? accent : c(0.5, 0.17, k),
      glow: g(accent),
      deep: [c(0.55, 0.2, d), c(0.3, 0.14, d)],
    };
  }
  return {
    mode: "dark",
    worlds: [
      { base: c(0.195, 0.06, d), edge: c(0.135, 0.035, d), light: `rgba(${g(accent)},0.20)`, grid: "rgba(255,255,255,0.08)" },
      { base: c(0.3 + 0.1 * calm(H), 0.19, d), edge: c(0.22 + 0.08 * calm(H), 0.15, d), light: `rgba(${g(c(0.72, 0.15))},0.32)`, grid: "rgba(255,255,255,0.11)" },
    ],
    ink: "#FFFFFF", line: "rgba(255,255,255,0.92)", font, accent, onAccent,
    soft: "rgba(255,255,255,0.66)", dim: "rgba(255,255,255,0.34)", faint: "rgba(255,255,255,0.16)",
    card: c(0.255, 0.1, d), slot: "rgba(255,255,255,0.07)", ghost: "rgba(255,255,255,0.05)",
    shadow: "0 26px 60px rgba(0,0,0,0.32)",
    active: "#FFFFFF", onActive: c(0.195, 0.06, d),
    accentSoft: rgba(accent, 0.28), accentText: "rgba(255,255,255,0.66)",
    glow: g(c(0.74, 0.14)),
    deep: [c(0.55, 0.2, d), c(0.3, 0.14, d)],
  };
};
export const ThemeContext = createContext<Theme>(brandTheme({ mode: "light", accent: "#0A7CFF" }));
export const useT = () => useContext(ThemeContext);
