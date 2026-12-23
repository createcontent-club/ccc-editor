// Small parts. x, y is the centre unless it says "left/top". o = opacity, s = scale, p = progress 0..1. None has its own timing.
import { Check, Eye, X } from "lucide-react";
import { Img, staticFile } from "remotion";
import { C, Rect, ST, useCard, useType } from "./base";
import { clamp01 } from "./core";
import { LOGOS } from "./logos";
import { useT } from "./theme";

export type IconType = React.ComponentType<{ size?: number; strokeWidth?: number; color?: string; fill?: string; style?: React.CSSProperties }>;

// round mark: outline → fill 1 = switched on, accent = brand colour
export const Disc: React.FC<{ x: number; y: number; r: number; icon: IconType; fill?: number; accent?: boolean; glow?: boolean; o?: number; s?: number }> = ({ x, y, r, icon: Icon, fill = 0, accent, glow, o = 1, s = 1 }) => {
  const T = useT();
  const act = fill > 0.5;
  return (
    <C x={x} y={y} o={o} s={s}>
      <div style={{ width: 2 * r, height: 2 * r, boxSizing: "border-box", borderRadius: r, border: `${ST}px solid ${accent ? T.accent : act ? T.active : T.line}`, background: accent ? T.accent : act ? T.active : T.card, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: glow ? `0 0 ${r * 0.7}px rgba(${T.glow},0.5)` : undefined }}>
        <Icon size={r * 0.98} strokeWidth={2.1} color={accent ? T.onAccent : act ? T.onActive : T.ink} />
      </div>
    </C>
  );
};
// label that states the result of a scene. Usually centred at y 1410–1420
export const Pill: React.FC<{ x: number; y: number; p: number; text: string; icon?: IconType; tone?: "active" | "accent" | "line"; size?: number; s?: number }> = ({ x, y, p, text, icon: Icon, tone = "active", size = 42, s = 1 }) => {
  const T = useT();
  const ty = useType();
  const bg = tone === "accent" ? T.accent : tone === "active" ? T.active : T.card;
  const ink = tone === "accent" ? T.onAccent : tone === "active" ? T.onActive : T.ink;
  return (
    <C x={x} y={y} o={clamp01(p * 1.4)} s={(0.86 + 0.14 * p) * s}>
      <div style={{ display: "flex", alignItems: "center", gap: size * 0.34, padding: `${size * 0.36}px ${size * 0.72}px ${size * 0.42}px`, borderRadius: 999, border: `${ST}px solid ${tone === "line" ? T.line : bg}`, background: bg, boxShadow: tone === "accent" ? `0 0 40px rgba(${T.glow},0.45)` : T.shadow, ...ty(size, 600, ink) }}>
        {Icon ? <Icon size={size * 1.08} strokeWidth={2.2} color={ink} /> : null}
        {text}
      </div>
    </C>
  );
};
// a real picture (cover, screenshot, photo). src is a path under public/. views = real number only
export const Shot: React.FC<{ src: string; x: number; y: number; w: number; h: number; o?: number; s?: number; rot?: number; z?: number; r?: number; glow?: number; views?: string; pos?: string }> = ({ src, x, y, w, h, o = 1, s = 1, rot = 0, z, r, glow = 0, views, pos = "center" }) => {
  const T = useT();
  const ty = useType();
  const v = w * 0.118;
  return o <= 0.004 ? null : (
    <div style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, boxSizing: "border-box", borderRadius: r ?? Math.min(30, w * 0.12), overflow: "hidden", border: `${ST}px solid ${T.line}`, opacity: o, transform: `rotate(${rot}deg) scale(${s})`, zIndex: z, boxShadow: glow > 0.03 ? `0 0 ${56 * glow}px rgba(${T.glow},${0.75 * glow})` : T.shadow }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, display: "block" }} />
      {views ? (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: `${v * 1.6}px ${v * 0.6}px ${v * 0.5}px`, background: "linear-gradient(180deg, rgba(3,9,24,0) 0%, rgba(3,9,24,0.82) 75%)", display: "flex", alignItems: "center", gap: v * 0.3, ...ty(v, 700, "#FFFFFF") }}>
          <Eye size={v} strokeWidth={2.3} color="#FFFFFF" />
          {views}
        </div>
      ) : null}
    </div>
  );
};
export const Avatar: React.FC<{ src: string; x: number; y: number; r: number; o?: number; s?: number }> = ({ src, x, y, r, o = 1, s = 1 }) => {
  const T = useT();
  return (
    <C x={x} y={y} o={o} s={s}>
      <Img src={staticFile(src)} style={{ width: 2 * r, height: 2 * r, borderRadius: r, border: `${ST + 1}px solid ${T.accent}`, boxSizing: "border-box", objectFit: "cover", display: "block" }} />
    </C>
  );
};
const HAIR = [
  "M31,41C28,20 40,14 51,14C63,14 73,21 69,42C66,32 60,29 50,29C40,29 34,32 31,41Z",
  "M29,60C22,24 36,13 50,13C65,13 78,24 71,60C67,64 64,58 65,48C66,36 60,30 50,30C40,30 34,36 35,48C36,58 33,64 29,60Z",
  "M32,40C30,24 39,19 50,19C61,19 70,24 68,40C64,32 59,29 50,29C41,29 36,32 32,40ZM50,4A9,9 0 1 1 49.9,4Z",
];
// a drawn person without a photo: viewer, lead, client, setter. lead = the one that is followed (brand colour), look 0..2 = hair,
// tick / no 0..1 = a mark for fits / does not fit
export const Person: React.FC<{ x: number; y: number; r: number; look?: number; lead?: boolean; o?: number; s?: number; glow?: number; tick?: number; no?: number }> = ({ x, y, r, look = 0, lead, o = 1, s = 1, glow = 0, tick = 0, no = 0 }) => {
  const c = useT();
  const id = `p${Math.round(x)}-${Math.round(y)}-${look}-${lead ? 1 : 0}`;
  const badge = Math.max(tick, no);
  return (
    <C x={x} y={y} o={o} s={s}>
      <div style={{ position: "relative", width: 2 * r, height: 2 * r }}>
        <svg width={2 * r} height={2 * r} viewBox="0 0 100 100" style={{ display: "block", borderRadius: r, boxShadow: glow > 0.03 ? `0 0 ${r * 0.9 * glow}px rgba(${c.glow},${0.8 * glow})` : undefined }}>
          <defs><clipPath id={id}><circle cx={50} cy={50} r={48} /></clipPath></defs>
          <circle cx={50} cy={50} r={48} fill={c.card} />
          <circle cx={50} cy={50} r={48} fill={lead ? c.accent : c.dim} />
          <g clipPath={`url(#${id})`}>
            <path d="M14,104C14,78 30,70 50,70C70,70 86,78 86,104Z" fill={c.onAccent} />
            <path d="M39,71Q50,84 61,71" fill="none" stroke={c.deep[1]} strokeWidth={4} strokeLinecap="round" />
            <rect x={43} y={56} width={14} height={17} rx={6} fill={c.onAccent} />
            <ellipse cx={50} cy={43} rx={18} ry={21} fill={c.onAccent} />
            <path d={HAIR[look % 3]} fill={c.deep[1]} />
          </g>
          <circle cx={50} cy={50} r={48} fill="none" stroke={c.line} strokeWidth={(ST * 100) / (2 * r) + (lead ? 1.5 : 0)} />
        </svg>
        {badge > 0.01 ? (
          <div style={{ position: "absolute", right: -r * 0.16, bottom: -r * 0.12, width: r * 0.78, height: r * 0.78, borderRadius: r, background: tick > no ? c.active : c.card, border: `${ST}px solid ${c.line}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${badge})` }}>
            {tick > no ? <Check size={r * 0.48} strokeWidth={3.4} color={c.onActive} /> : <X size={r * 0.48} strokeWidth={3.4} color={c.ink} />}
          </div>
        ) : null}
      </div>
    </C>
  );
};
// a brand mark: in the kit or added with `ccc explainer <name> --logo <brand>`. color "brand" (default) or any theme colour
export const Logo: React.FC<{ name: string; size: number; color?: string; rot?: number }> = ({ name, size, color, rot = 0 }) => {
  const l = LOGOS[name];
  if (!l) throw new Error(`no logo "${name}". Add it: ccc explainer <project> --logo ${name}`);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block", transform: `rotate(${rot}deg)` }}>
      <defs>
        <linearGradient id="lg-instagram" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#FEC053" />
          <stop offset="0.45" stopColor="#F2203E" />
          <stop offset="1" stopColor="#8A3AC8" />
        </linearGradient>
      </defs>
      <path d={l.d} fill={color ?? (name === "instagram" ? "url(#lg-instagram)" : l.hex)} />
    </svg>
  );
};
// the logo on its white tile (square or round), readable on every background
export const LogoTile: React.FC<{ name: string; x: number; y: number; size: number; round?: boolean; o?: number; s?: number; rot?: number }> = ({ name, x, y, size, round, o = 1, s = 1, rot = 0 }) => {
  const T = useT();
  return (
    <C x={x} y={y} o={o} s={s}>
      <div style={{ width: size, height: size, boxSizing: "border-box", borderRadius: round ? size / 2 : size * 0.23, background: "#FFFFFF", border: `${ST}px solid ${T.mode === "light" ? T.line : "#FFFFFF"}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: round ? `0 0 ${size * 0.4}px rgba(${T.glow},0.5)` : undefined }}>
        <Logo name={name} size={size * 0.58} rot={rot} />
      </div>
    </C>
  );
};
// a line of text that does not need to be read (left/top). tone: quiet | strong | accent
export const Line: React.FC<{ x: number; y: number; w: number; h?: number; p?: number; tone?: "quiet" | "strong" | "accent" | "faint" }> = ({ x, y, w, h = 20, p = 1, tone = "quiet" }) => {
  const T = useT();
  return w * p < h * 0.6 ? null : <div style={{ position: "absolute", left: x, top: y, width: w * p, height: h, borderRadius: h / 2, background: { quiet: T.dim, strong: T.active, accent: T.accent, faint: T.faint }[tone] }} />;
};
// the place where something will land (left/top): dashed, with a number, an icon or nothing in it
export const Slot: React.FC<{ x: number; y: number; w: number; h: number; o?: number; r?: number; label?: string | number; icon?: IconType; size?: number }> = ({ x, y, w, h, o = 1, r = 34, label, icon: Icon, size }) => {
  const T = useT();
  const ty = useType();
  const z = size ?? Math.min(150, h * 0.46);
  return o <= 0.004 ? null : (
    <Rect x={x} y={y} w={w} h={h} style={{ borderRadius: r, border: `${ST + 1}px dashed ${T.soft}`, background: T.ghost, opacity: o, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {Icon ? <Icon size={z * 0.8} strokeWidth={2.1} color={T.soft} /> : label !== undefined ? <span style={ty(z, 700, T.soft)}>{label}</span> : null}
    </Rect>
  );
};
// small tag with text on the soft brand colour (left/top)
export const Tag: React.FC<{ x: number; y: number; text: string; size?: number; solid?: boolean; o?: number }> = ({ x, y, text, size = 34, solid, o = 1 }) => {
  const T = useT();
  const ty = useType();
  return <div style={{ position: "absolute", left: x, top: y, opacity: o, padding: `${size * 0.2}px ${size * 0.6}px ${size * 0.3}px`, borderRadius: size * 0.42, background: solid ? T.accent : T.accentSoft, ...ty(size, 700, solid ? T.onAccent : T.mode === "light" ? T.accentText : T.ink) }}>{text}</div>;
};
// a sentence that gets crossed out, line by line (left/top). p = text, cut 0..1 = the strike
export const Struck: React.FC<{ x: number; y: number; lines: string[]; size?: number; p?: number; cut: number }> = ({ x, y, lines, size = 46, p = 1, cut }) => {
  const T = useT();
  const ty = useType();
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: p, ...ty(size, 500, T.soft), lineHeight: 1.36, letterSpacing: "-0.02em" }}>
      {lines.map((l, i) => {
        const k = clamp01(cut * lines.length - i);
        return (
          <div key={i} style={{ position: "relative", width: "fit-content" }}>
            {l}
            <div style={{ position: "absolute", left: -6, top: "54%", height: 5, borderRadius: 3, width: `calc(${100 * k}% + ${12 * k}px)`, background: T.ink }} />
          </div>
        );
      })}
    </div>
  );
};
// words that arrive one by one (left/top, wraps at w). at(i) = progress of word i
export const Said: React.FC<{ x: number; y: number; w: number; words: string[]; size?: number; at: (i: number) => number; color?: string }> = ({ x, y, w, words, size = 68, at, color }) => {
  const ty = useType();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, ...ty(size, 700, color), whiteSpace: "normal", lineHeight: 1.1 }}>
      {words.map((k, i) => (
        <span key={i} style={{ display: "inline-block", marginRight: "0.24em", opacity: at(i), transform: `translateY(${(1 - at(i)) * 14}px)` }}>
          {k}
        </span>
      ))}
    </div>
  );
};
// a voice (left, centred on y). p = how much has arrived, played 0..1 = how much is coloured
export const Wave: React.FC<{ x: number; y: number; w: number; h?: number; t: number; p?: number; played?: number }> = ({ x, y, w, h = 80, t, p = 1, played = 0 }) => {
  const T = useT();
  const n = Math.floor(w / 17);
  return (
    <div style={{ position: "absolute", left: x, top: y - h / 2, height: h, display: "flex", alignItems: "center", gap: 9 }}>
      {Array.from({ length: n }).map((_, i) => {
        const e = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6 + 1));
        return <div key={i} style={{ width: 8, height: h * e * (0.75 + 0.25 * Math.sin(t * 11 + i * 0.9)) * clamp01(p * 1.5 - i / n / 2), borderRadius: 4, background: played * n > i ? T.accent : T.dim }} />;
      })}
    </div>
  );
};
// dots that travel from A to B: something is handed over
export const Flow: React.FC<{ a: [number, number]; b: [number, number]; t: number; o?: number; n?: number }> = ({ a, b, t, o = 1, n = 5 }) => {
  const T = useT();
  return (
    <>
      {Array.from({ length: n }).map((_, k) => {
        const q = (((t * 0.85 + k / n) % 1) + 1) % 1;
        return (
          <C key={k} x={a[0] + (b[0] - a[0]) * q} y={a[1] + (b[1] - a[1]) * q} o={o * Math.sin(Math.PI * q)}>
            <div style={{ width: 18, height: 18, borderRadius: 9, background: T.accent }} />
          </C>
        );
      })}
    </>
  );
};
// a ring that fills: something is being worked on
export const Ring: React.FC<{ x: number; y: number; r: number; p: number; o?: number }> = ({ x, y, r, p, o = 1 }) => {
  const T = useT();
  return (
    <svg width={2 * r + 20} height={2 * r + 20} style={{ position: "absolute", left: x - r - 10, top: y - r - 10, opacity: o }}>
      <circle cx={r + 10} cy={r + 10} r={r} fill="none" stroke={T.faint} strokeWidth={8} />
      <circle cx={r + 10} cy={r + 10} r={r} fill="none" stroke={T.accent} strokeWidth={8} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} transform={`rotate(-90 ${r + 10} ${r + 10})`} />
    </svg>
  );
};
// card with a header (left/top). Children use coordinates inside the card. clip = content never sticks out while it changes size
export const Card: React.FC<{ x: number; y: number; w: number; h: number; p?: number; glow?: number; title?: string; icon?: IconType; size?: number; s?: number; clip?: boolean; children?: React.ReactNode }> = ({ x, y, w, h, p = 1, glow = 0, title, icon: Icon, size = 50, s = 1, clip, children }) => {
  const T = useT();
  const ty = useType();
  const card = useCard();
  return p <= 0.004 ? null : (
    <Rect x={x} y={y} w={w} h={h} style={{ ...card(glow), opacity: clamp01(p * 1.4), transform: `translateY(${(1 - p) * 40}px) scale(${s})`, overflow: clip ? "hidden" : undefined }}>
      {title ? (
        <div style={{ position: "absolute", left: 40, top: 36, display: "flex", alignItems: "center", gap: 18 }}>
          {Icon ? <Icon size={size * 1.04} strokeWidth={2.1} color={T.accent} /> : null}
          <span style={ty(size, 700)}>{title}</span>
        </div>
      ) : null}
      {children}
    </Rect>
  );
};
// one row of a list: text on the left, a tick that arrives (left/top, inside a card or on the stage)
export const Row: React.FC<{ x: number; y: number; w: number; text: string; icon?: IconType; img?: string; size?: number; p?: number; done?: number }> = ({ x, y, w, text, icon: Icon, img, size = 44, p = 1, done = 0 }) => {
  const T = useT();
  const ty = useType();
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: size * 2.1, opacity: p, transform: `translateY(${(1 - p) * 24}px)`, display: "flex", alignItems: "center", gap: size * 0.55 }}>
      {img ? <Img src={staticFile(img)} style={{ width: size * 1.6, height: size * 2.05, borderRadius: 12, objectFit: "cover", border: `2px solid ${T.line}` }} /> : Icon ? <Icon size={size * 1.25} strokeWidth={2.1} color={T.accent} style={{ flex: "none" }} /> : null}
      <span style={ty(size, 600)}>{text}</span>
      <div style={{ marginLeft: "auto", width: size * 1.2, height: size * 1.2, borderRadius: size, background: T.accent, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${done})` }}>
        <Check size={size * 0.75} strokeWidth={3.2} color={T.onAccent} />
      </div>
    </div>
  );
};
