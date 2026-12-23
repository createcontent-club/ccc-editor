// The frame of every video: background, slow camera, the line, captions, audio.
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { PhraseCaption, Phrase } from "./Caption";
import { Pt, toD } from "./core";
import { rgba, Theme, ThemeContext, useTheme } from "./theme";
import { useVoice } from "../voice";

export const FLOOR_Y = 1060; // where people stand
export const CAPTION_Y = 1190;
export const STROKE = 5;

const css = (s: [string, number][]) => `linear-gradient(180deg, ${s.map(([c, p]) => `${c} ${p}%`).join(", ")})`;
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.6 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

const World: React.FC<{ mood: number; t: number }> = ({ mood, t }) => {
  const th = useTheme();
  const b = 0.9 + 0.1 * Math.sin(t * 0.9);
  return (
    <AbsoluteFill style={{ background: css(th.sky) }}>
      {th.mood && mood > 0.002 ? <AbsoluteFill style={{ background: css(th.mood), opacity: mood }} /> : null}
      <AbsoluteFill style={{ opacity: b, background: `radial-gradient(62% 34% at 50% 40%, ${rgba(th.glow[0], th.glow[1])} 0%, ${rgba(th.glow[0], 0)} 100%)` }} />
      <AbsoluteFill style={{ backgroundImage: GRAIN, backgroundSize: "300px 300px", opacity: th.grain }} />
    </AbsoluteFill>
  );
};

// gradients used by every part; ids start with ol-
const Paint: React.FC = () => {
  const th = useTheme();
  const body = (id: string, [a, b]: [string, string]) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={-250} y2={210}>
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  );
  const box = (id: string, [a, b]: [string, string]) => (
    <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  );
  const edge = (id: string, c: string) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} x2={1080} y1={0} y2={0}>
      <stop offset="0" stopColor={c} stopOpacity={0} />
      <stop offset="0.09" stopColor={c} />
      <stop offset="0.91" stopColor={c} />
      <stop offset="1" stopColor={c} stopOpacity={0} />
    </linearGradient>
  );
  const pool = (id: string, c: string, a: number) => (
    <radialGradient id={id}>
      <stop offset="0" stopColor={c} stopOpacity={a} />
      <stop offset="0.45" stopColor={c} stopOpacity={a * 0.38} />
      <stop offset="1" stopColor={c} stopOpacity={0} />
    </radialGradient>
  );
  return (
    <defs>
      {body("ol-ink", th.inkFill)}
      {body("ol-accent", th.accentFill)}
      {body("ol-mute", th.mute)}
      {box("ol-solid", th.inkFill)}
      {box("ol-solid-accent", th.accentFill)}
      {box("ol-glass", th.glass)}
      {edge("ol-line", th.ink)}
      {edge("ol-line-accent", th.accent)}
      {pool("ol-halo", th.accent, th.mode === "light" ? 0.1 : 0.09)}
      {pool("ol-glow", th.accent, th.mode === "light" ? 0.34 : 0.26)}
      {pool("ol-shadow", th.ink, 0.26)}
      <linearGradient id="ol-area" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={th.accent} stopOpacity={0.3} />
        <stop offset="1" stopColor={th.accent} stopOpacity={0} />
      </linearGradient>
    </defs>
  );
};

// the one line. accent 0..1 = how much of it is coloured
export const Thread: React.FC<{ pts: Pt[]; accent?: number; mirrorY?: number }> = ({ pts, accent = 0, mirrorY }) => {
  const d = toD(pts, false) + (mirrorY === undefined ? "" : toD(pts.map(([x, y]) => [x, 2 * mirrorY - y] as Pt), false));
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="url(#ol-line)" strokeWidth={STROKE} />
      {accent > 0.01 ? (
        <g opacity={accent}>
          <path d={d} stroke="url(#ol-line-accent)" strokeWidth={24} opacity={0.08} />
          <path d={d} stroke="url(#ol-line-accent)" strokeWidth={STROKE + 0.5} />
        </g>
      ) : null}
    </g>
  );
};

export const Stage: React.FC<{
  theme?: Theme; // theme and caption pages come from the project (voice.ts): leave them out
  pages?: Phrase[];
  mood?: (t: number) => number;
  camera?: (t: number) => number; // scale, keep it between 1 and 1.05
  children: (t: number) => React.ReactNode;
  over?: (t: number) => React.ReactNode; // on top of the captions (full-frame changes)
}> = ({ theme: th0, pages: pg0, mood, camera, children, over }) => {
  const v = useVoice();
  const theme = (th0 ?? v.theme) as Theme, pages = (pg0 ?? v.pages) as Phrase[];
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <ThemeContext.Provider value={theme}>
      <AbsoluteFill style={{ background: theme.bg }}>
        <World mood={mood?.(t) ?? 0} t={t} />
        <AbsoluteFill style={{ transform: `scale(${camera?.(t) ?? 1})`, transformOrigin: "540px 780px" }}>
          <svg width={1080} height={1920} style={{ position: "absolute", overflow: "visible" }}>
            <Paint />
            {children(t)}
          </svg>
        </AbsoluteFill>
        <PhraseCaption pages={pages} ink={theme.ink} dim={theme.dim} accent={theme.accent} font={theme.font} y={CAPTION_Y} />
        {over?.(t)}
      </AbsoluteFill>
    </ThemeContext.Provider>
  );
};
