// Captions that break where a person would breathe. Pages are written as phrases ("line one|line two")
// and matched to the timed words, so a page never ends on "a", "is" or half a thought.
import { useCurrentFrame, useVideoConfig } from "remotion";
import { clamp01, E, prog } from "./core";

export type Word = { id: string; text: string; start: number; end: number; emphasis?: boolean };

export type Phrase = { lines: Word[][]; start: number; end: number };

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
  // a page stays until the next one begins (max 0.6 s after its last word)
  return out.map((p, k) => ({ ...p, end: Math.min(out[k + 1]?.start ?? Infinity, p.end + 0.6) }));
};

export const PhraseCaption: React.FC<{ pages: Phrase[]; ink: string; dim: string; accent: string; font: string; y: number; size?: number; underline?: string }> = ({ pages, ink, dim, accent, font, y, size = 58, underline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const page = pages.find((p) => t >= p.start - 0.06 && t < p.end - 0.06);
  if (!page) return null;
  const inP = page.start < 0.1 ? 1 : prog(t, page.start - 0.06, 0.16, E.out);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: font, fontWeight: 700, fontSize: size, lineHeight: 1.28, letterSpacing: "-0.015em", whiteSpace: "nowrap", opacity: 0.25 + 0.75 * inP }}>
      {page.lines.map((l, k) => (
        <div key={k} style={{ display: "flex", justifyContent: "center", gap: size * 0.25 }}>
          {l.map((w) => {
            const on = prog(t, w.start - 0.03, 0.12, E.out);
            const u = clamp01((t - w.start) / 0.2);
            return (
              <span key={w.id} style={{ position: "relative", color: on > 0.5 ? ink : dim, transform: `translateY(${(1 - on) * 5}px)`, display: "inline-block" }}>
                {w.text}
                {w.emphasis ? <span style={{ position: "absolute", left: 0, bottom: -1, height: 5, width: `${E.out(u) * 100}%`, borderRadius: 3, background: underline ?? accent }} /> : null}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};
