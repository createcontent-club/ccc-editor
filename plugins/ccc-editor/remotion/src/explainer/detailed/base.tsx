// The stage: background worlds, scenes, captions, progress bar. Frame coordinates, 1080×1920.
// Captions end at y 556. Pictures live in x 90..990, y 620..1455, centre (540, 1035).
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useVoice } from "../voice";
import { clamp01, E, on, prog } from "./core";
import { Theme, ThemeContext, useT } from "./theme";

export type Word = { id: string; text: string; start: number; end: number; emphasis?: boolean };
export type Phrase = { lines: Word[][]; start: number; end: number };
export const ST = 3; // the one line weight
export const useSec = () => useCurrentFrame() / useVideoConfig().fps;

// text style: ty(size, weight, colour)
export const useType = () => {
  const T = useT();
  return (size: number, weight = 600, color = T.ink): React.CSSProperties => ({ fontFamily: `"${T.font}", sans-serif`, fontWeight: weight, fontSize: size, color, letterSpacing: "-0.03em", lineHeight: 1.05, whiteSpace: "nowrap" });
};
// card surface: card(glow 0..1, radius)
export const useCard = () => {
  const T = useT();
  return (glow = 0, r = 34): React.CSSProperties => ({ boxSizing: "border-box", borderRadius: r, border: `${ST}px solid ${T.line}`, background: T.card, boxShadow: glow > 0.03 ? `${T.shadow}, 0 0 ${60 * glow}px rgba(${T.glow},${0.55 * glow})` : T.shadow });
};
// rectangle by its top-left corner
export const Rect: React.FC<{ x: number; y: number; w: number; h: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, h, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, boxSizing: "border-box", ...style }}>{children}</div>
);
// anything centred on a point
export const C: React.FC<{ x: number; y: number; o?: number; s?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, o = 1, s = 1, style, children }) =>
  o <= 0.004 ? null : <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${s})`, opacity: o, ...style }}>{children}</div>;
// text from a left edge, vertically centred on y
export const Txt: React.FC<{ x: number; y: number; size: number; w?: number; color?: string; o?: number; children: React.ReactNode }> = ({ x, y, size, w = 700, color, o = 1, children }) => {
  const ty = useType();
  return <div style={{ position: "absolute", left: x, top: y, transform: "translateY(-50%)", opacity: o, ...ty(size, w, color) }}>{children}</div>;
};

const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;
const Bg: React.FC<{ w: 0 | 1 }> = ({ w }) => {
  const T = useT();
  const s = useSec();
  const W = T.worlds[w];
  const feather = "radial-gradient(70% 52% at 50% 54%, black 20%, transparent 100%)";
  return (
    <AbsoluteFill style={{ background: W.base }}>
      <AbsoluteFill style={{ background: `radial-gradient(110% 78% at 50% 52%, transparent 45%, ${W.edge} 100%)` }} />
      <AbsoluteFill style={{ opacity: 0.88 + 0.12 * Math.sin(s * 0.8), background: `radial-gradient(60% 38% at 50% 54%, ${W.light} 0%, rgba(255,255,255,0) 74%)` }} />
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${W.grid} 1.5px, transparent 1.5px), linear-gradient(90deg, ${W.grid} 1.5px, transparent 1.5px)`, backgroundSize: "90px 90px", backgroundPosition: `${45 + s * 3}px ${s * 5}px`, maskImage: feather, WebkitMaskImage: feather }} />
      {T.mode === "dark" ? <AbsoluteFill style={{ backgroundImage: GRAIN, backgroundSize: "300px 300px", opacity: 0.09, mixBlendMode: "overlay" }} /> : null}
    </AbsoluteFill>
  );
};
// a new chapter: the other world opens from the centre with a soft edge (0.55 s)
const Worlds: React.FC<{ switches: number[] }> = ({ switches }) => {
  const t = useSec();
  return (
    <AbsoluteFill>
      <Bg w={0} />
      {switches.map((at, i) => {
        const p = prog(t, at, 0.55, E.io);
        if (p <= 0) return null;
        const r = p * 2020;
        const m = `radial-gradient(circle at 540px 1035px, #000 ${Math.max(0, r - 320)}px, transparent ${r}px)`;
        return (
          <AbsoluteFill key={at} style={p < 1 ? { maskImage: m, WebkitMaskImage: m } : undefined}>
            <Bg w={i % 2 ? 0 : 1} />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
const Progress: React.FC<{ marks: number[]; end: number }> = ({ marks, end }) => {
  const T = useT();
  const t = useSec();
  return (
    <div style={{ position: "absolute", left: 111, width: 858, top: 1554, display: "flex", gap: 10 }}>
      {marks.map((m, i) => (
        <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: T.faint, overflow: "hidden" }}>
          <div style={{ width: `${100 * clamp01((t - m) / ((marks[i + 1] ?? end) - m))}%`, height: "100%", background: T.accent }} />
        </div>
      ))}
    </div>
  );
};

// one idea on screen. Rises in (0.36 s), leaves upwards (0.2 s), one slow push. `instant` for things that continue from the scene before
export const Scene: React.FC<{ from: number; to: number; instant?: boolean; push?: number; children: (t: number) => React.ReactNode }> = ({ from, to, instant, push = 0.02, children }) => {
  const t = useSec();
  if (t < from || t > to + 0.2) return null;
  const a = instant ? 1 : on(t, from + 0.05, 0.36);
  const b = prog(t, to, 0.2);
  const s = (0.97 + 0.03 * a) * (1 + push * clamp01((t - from) / Math.max(0.5, to - from))) * (1 - 0.03 * b);
  return <div style={{ position: "absolute", inset: 0, opacity: a * (1 - b), transform: `translateY(${(1 - a) * 46 - b * 40}px) scale(${s})`, transformOrigin: "540px 1035px" }}>{children(t)}</div>;
};

// captions: "line one|line two" pages matched to the timed words, word by word, key words on the brand pill
export const phrases = (words: Word[], pages: string[]): Phrase[] => {
  let i = 0;
  const out = pages.map((p) => {
    const lines = p.split("|").map((l) =>
      l.trim().split(/\s+/).map((tok) => {
        const w = words[i++];
        if (!w || w.text.toLowerCase() !== tok.toLowerCase()) throw new Error(`caption mismatch at word ${i - 1}: "${tok}" vs "${w?.text}"`);
        return w;
      }),
    );
    const flat = lines.flat();
    return { lines, start: flat[0].start, end: flat[flat.length - 1].end };
  });
  if (i !== words.length) throw new Error(`captions cover ${i} of ${words.length} words`);
  return out.map((p, k) => ({ ...p, end: Math.min(out[k + 1]?.start ?? Infinity, p.end + 0.6) }));
};
const Captions: React.FC<{ pages: Phrase[]; size?: number }> = ({ pages, size = 68 }) => {
  const T = useT();
  const ty = useType();
  const t = useSec();
  const page = pages.find((p) => t >= p.start - 0.05 && t < p.end - 0.05);
  if (!page) return null;
  const groups = (ws: Word[]) => ws.reduce<Word[][]>((g, w) => (g.length && g[g.length - 1][0].emphasis && w.emphasis ? g[g.length - 1].push(w) : g.push([w]), g), []);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 1920 - 556, textAlign: "center", ...ty(size, 600), letterSpacing: "-0.035em", lineHeight: 1.18 }}>
      {page.lines.map((l, k) => (
        <div key={k} style={{ display: "flex", justifyContent: "center", gap: size * 0.26 }}>
          {groups(l).map((g) => {
            const p0 = on(t, g[0].start - 0.03, 0.16);
            // the first word is already there when the page changes: no empty frames between two pages
            const p = k === 0 && g[0].id === l[0].id ? Math.max(0.4, p0) : p0;
            const em = !!g[0].emphasis;
            const wipe = em ? on(t, g[0].start - 0.02, Math.min(0.5, Math.max(0.24, g[g.length - 1].start - g[0].start + 0.2))) : 0;
            return (
              <span key={g[0].id} style={{ position: "relative", display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * 12}px)`, padding: em ? "0 0.17em" : undefined, color: em ? T.onAccent : T.ink }}>
                {em ? <span style={{ position: "absolute", inset: "0.02em 0 0 0", borderRadius: "0.18em", background: T.accent, transform: `scaleX(${wipe})`, transformOrigin: "0 50%" }} /> : null}
                <span style={{ position: "relative" }}>
                  {g.map((w, i) => (
                    <span key={w.id} style={{ opacity: k === 0 && w.id === l[0].id ? 1 : on(t, w.start + (em ? 0.05 : -0.03), 0.16) }}>
                      {i ? " " : ""}
                      {w.text}
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// chapters: [0, start of chapter 2, ...]. Each new chapter switches the world just before its first word.
// Theme, caption pages and length come from the project (voice.ts): leave them out
export const Stage: React.FC<{ theme?: Theme; pages?: Phrase[]; chapters: number[]; seconds?: number; children: React.ReactNode }> = ({ theme, pages, chapters, seconds, children }) => {
  const v = useVoice();
  return (
    <AbsoluteFill>
      <ThemeContext.Provider value={(theme ?? v.theme) as Theme}>
        <Worlds switches={chapters.slice(1).map((c) => c - 0.28)} />
        {children}
        <Progress marks={chapters} end={(seconds ?? v.seconds) - 0.02} />
        <Captions pages={(pages ?? v.pages) as Phrase[]} />
      </ThemeContext.Provider>
    </AbsoluteFill>
  );
};
