// Large parts: pictures that carry a whole sentence. They have no timing of their own, feed them on()/prog()/track().
// They are starting points: change sizes, combine them, draw your own beside them. See references/vocabulary.jpg
import { Check, Equal, Heart, Link2, Lock, MessageCircle, Search, Send } from "lucide-react";
import { Img, staticFile } from "remotion";
import { C, Rect, ST, useCard, useType } from "./base";
import { clamp01, E, fmt, lerp, prog } from "./core";
import { Avatar, Card, Disc, IconType, Line, Row, Shot, Slot } from "./parts";
import { useT } from "./theme";

// DECK: real covers roll by. u = which one is in the middle (a track from 0 to the last), side = opacity of the neighbours
export const Deck: React.FC<{ items: { src: string; views?: string }[]; u: number; side?: number; w?: number; y?: number; hide?: number }> = ({ items, u, side = 1, w = 440, y = 1035, hide = -1 }) => (
  <>
    {items.map((r, i) => {
      const d = i - u;
      const a = Math.abs(d);
      if (a > 2.2 || i === hide) return null;
      return <Shot key={i} src={r.src} views={r.views} x={540 + Math.sign(d) * (Math.min(a, 1) * 0.845 + Math.max(0, a - 1) * 0.59) * w} y={y} w={w} h={w * 1.777} s={1 - 0.2 * Math.min(1, a) - 0.1 * Math.max(0, a - 1)} o={(a < 0.5 ? 1 : side) * clamp01(2.2 - a)} z={10 - Math.round(a * 3)} />;
    })}
  </>
);

// SCAN: a line travels down and turns `before` into `after` (both drawn in the same box). mark rides on the line
export const Scan: React.FC<{ x: number; y: number; w: number; h: number; p: number; before: React.ReactNode; after: React.ReactNode; mark?: React.ReactNode }> = ({ x, y, w, h, p, before, after, mark }) => {
  const T = useT();
  const cut = y - h / 2 + p * h;
  return (
    <>
      {p < 1 ? <div style={{ position: "absolute", inset: 0, clipPath: `inset(${cut}px 0 0 0)` }}>{before}</div> : null}
      {p > 0 ? <div style={{ position: "absolute", inset: 0, clipPath: p < 1 ? `inset(0 0 ${1920 - cut}px 0)` : undefined }}>{after}</div> : null}
      {p > 0 && p < 1 ? (
        <>
          <Rect x={x - w / 2 - 50} y={cut - 4} w={w + 100} h={8} style={{ borderRadius: 4, background: T.accent, boxShadow: `0 0 34px rgba(${T.glow},0.9)` }} />
          <div style={{ position: "absolute", left: x, top: cut }}>{mark}</div>
        </>
      ) : null}
    </>
  );
};

// COUNT: one number that matters. v = value now
export const Count: React.FC<{ y: number; v: number; x?: number; icon?: IconType; pre?: string; post?: string; size?: number; o?: number; s?: number }> = ({ x = 540, y, v, icon: Icon, pre = "", post = "", size = 150, o = 1, s = 1 }) => {
  const T = useT();
  const ty = useType();
  return (
    <C x={x} y={y} o={o} s={s} style={{ display: "flex", alignItems: "center", gap: size * 0.18 }}>
      {Icon ? <Icon size={size * 0.74} strokeWidth={2.3} color={T.accent} /> : null}
      <span style={{ ...ty(size, 700), letterSpacing: "-0.055em", fontVariantNumeric: "tabular-nums" }}>
        {pre}
        {fmt(v)}
        {post}
      </span>
    </C>
  );
};

// BARS: compare. v = heights 0..1, p(i) = growth of bar i, hot = index of the one that matters, avg = 0..1 draws the average line
export const Bars: React.FC<{ x: number; base: number; w: number; h: number; v: number[]; p: (i: number) => number; hot?: number; labels?: string[]; avg?: number; avgLabel?: string }> = ({ x, base, w, h, v, p, hot = -1, labels, avg = 0, avgLabel = "Average" }) => {
  const T = useT();
  const ty = useType();
  const step = w / v.length;
  const rest = v.filter((_, i) => i !== hot);
  const ya = base - h * (rest.reduce((a, b) => a + b, 0) / Math.max(1, rest.length));
  return (
    <>
      {v.map((k, i) => (
        <div key={i}>
          <Rect x={x + i * step + step * 0.12} y={base - h * k * p(i)} w={step * 0.76} h={h * k * p(i)} style={{ borderRadius: Math.min(20, step * 0.18), background: i === hot ? T.accent : T.mode === "light" ? T.worlds[1].edge : "rgba(255,255,255,0.32)", boxShadow: i === hot ? `0 0 44px rgba(${T.glow},0.45)` : undefined }} />
          {labels ? (
            <C x={x + (i + 0.5) * step} y={base + 34} o={p(i)} style={ty(32, 600, T.soft)}>
              {labels[i]}
            </C>
          ) : null}
        </div>
      ))}
      {avg > 0 ? (
        <>
          <div style={{ position: "absolute", left: x - 6, top: ya, width: (w + 12) * avg, borderTop: `4px dashed ${T.ink}` }} />
          <div style={{ position: "absolute", left: x, top: base - h * Math.max(...rest) - 62, opacity: avg, ...ty(38, 600) }}>{avgLabel}</div>
        </>
      ) : null}
    </>
  );
};

// COLUMN: a thing in labelled blocks (script, plan, offer). Two of them side by side (x 90 and 560, w 430) make a comparison
export type Block = { label: string; h: number; text?: string[]; lines?: number; p?: number; lit?: number; o?: number; hot?: number; hotText?: string[]; hotP?: (i: number) => number };
export const Column: React.FC<{ x: number; y?: number; w: number; h?: number; title: string; icon?: IconType; avatar?: string; blocks: Block[]; p?: number; glow?: number; slots?: number }> = ({ x, y = 632, w, h, title, icon, avatar, blocks, p = 1, glow = 0, slots = 1 }) => {
  const T = useT();
  const ty = useType();
  const H = h ?? 140 + blocks.reduce((a, b) => a + b.h + 20, 0) + 4;
  let top = 140;
  return (
    <Card x={x} y={y} w={w} h={H} p={p} glow={glow}>
      {avatar ? <Avatar src={avatar} x={62} y={70} r={36} /> : icon ? <Disc x={62} y={70} r={36} icon={icon} /> : null}
      <div style={{ position: "absolute", left: avatar || icon ? 116 : 30, top: 70, transform: "translateY(-50%)", ...ty(46, 700) }}>{title}</div>
      {blocks.map((b, k) => {
        const yy = top;
        top += b.h + 20;
        const q = b.p ?? 1;
        const hot = b.hot ?? 0;
        return (
          <div key={k}>
            <Slot x={24} y={yy} w={w - 54} h={b.h} r={24} o={(1 - q) * slots} />
            <Rect x={24} y={yy} w={w - 54} h={b.h} style={{ borderRadius: 24, background: T.slot, border: `${ST}px solid ${(b.lit ?? 0) > 0.2 ? T.accent : "transparent"}`, opacity: q * (b.o ?? 1) }}>
              <span style={{ position: "absolute", left: 24, top: b.h < 120 ? b.h / 2 - 22 : 18, ...ty(34, 700, T.accentText) }}>{b.label}</span>
              {b.text ? <div style={{ position: "absolute", left: 24, top: 66, ...ty(40, 700), lineHeight: 1.08 }}>{b.text.map((s) => <div key={s}>{s}</div>)}</div> : null}
              {b.h < 120 && !b.text ? <Line x={(w - 54) * 0.36} y={b.h / 2 - 13} w={(w - 54) * 0.55} p={q} /> : null}
              {Array.from({ length: b.lines ?? 0 }).map((_, j) => <Line key={j} x={24} y={74 + j * 44} w={(w - 102) * [0.97, 0.88, 1, 0.76, 0.92][j % 5]} p={clamp01(q * 2 - j * 0.2)} />)}
            </Rect>
            {hot > 0 ? (
              <Rect x={24} y={yy} w={w - 54} h={b.h} style={{ borderRadius: 24, background: T.accent, clipPath: `inset(0 ${100 * (1 - hot)}% 0 0 round 24px)`, boxShadow: `0 0 50px rgba(${T.glow},0.6)` }}>
                {(b.hotText ?? []).map((s, j) => {
                  const z = b.hotP ? b.hotP(j) : 1;
                  return (
                    <div key={s} style={{ position: "absolute", left: 24, top: (b.h / (b.hotText?.length ?? 1)) * (j + 0.5), transform: `translateY(calc(-50% + ${(1 - z) * 14}px))`, opacity: z, display: "flex", alignItems: "center", gap: 14, ...ty(46, 700, T.onAccent) }}>
                      <Check size={42} strokeWidth={3} color={T.onAccent} />
                      {s}
                    </div>
                  );
                })}
              </Rect>
            ) : null}
          </div>
        );
      })}
    </Card>
  );
};
// the mark between two columns: "the same"
export const Same: React.FC<{ y: number; p: number; x?: number; icon?: IconType }> = ({ x = 540, y, p, icon = Equal }) => <Disc x={x} y={y} r={38} icon={icon} accent o={p} s={0.4 + 0.6 * p} glow />;

// GRID: named things in two columns (or one). p(i) = the cell is there, open(i) = unlocked, hot = the one it is about
export const Grid: React.FC<{ items: { text: string; icon: IconType }[]; y?: number; rowH?: number; cols?: 1 | 2; p: (i: number) => number; open?: (i: number) => number; hot?: number; pulse?: (i: number) => number }> = ({ items, y = 645, rowH = 186, cols = 2, p, open = () => 1, hot = -1, pulse = () => 0 }) => {
  const T = useT();
  const ty = useType();
  const card = useCard();
  const W = cols === 2 ? 441 : 900;
  const z = Math.min(cols === 2 ? 52 : 80, rowH * 0.42);
  const long = Math.max(...items.map((i) => i.text.length));
  const f = Math.min(cols === 2 ? 48 : 64, rowH * 0.34, (W - z * 2.3) / (long * 0.56));
  return (
    <>
      {items.map((it, i) => {
        const x = 90 + (i % cols) * 459;
        const yy = y + Math.floor(i / cols) * (rowH + 18);
        const a = p(i);
        const b = open(i);
        const k = pulse(i);
        const acc = i === hot;
        const I = it.icon;
        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity: clamp01(a * 1.4), transform: `translateY(${(1 - a) * 50 - 8 * k}px)` }}>
            <Slot x={x} y={yy} w={W} h={rowH} r={30} icon={Lock} size={76} o={1 - b} />
            <Rect x={x} y={yy} w={W} h={rowH} style={{ ...card(0.6 * k, 30), ...(acc ? { background: T.accent, borderColor: T.accent } : {}), opacity: clamp01(b * 1.4), transform: `scale(${0.88 + 0.12 * b + 0.04 * k})`, display: "flex", alignItems: "center", gap: z * 0.36, paddingLeft: z * 0.52 }}>
              <I size={z} strokeWidth={2.1} color={acc ? T.onAccent : T.accent} style={{ flex: "none" }} />
              <span style={ty(f, 700, acc ? T.onAccent : T.ink)}>{it.text}</span>
            </Rect>
          </div>
        );
      })}
    </>
  );
};

// FIELD: a comment, a link or a search that is typed. typed 0..1, sent 0..1. Key words go on the brand colour (word)
export const Field: React.FC<{ y: number; x?: number; w?: number; h?: number; kind: "comment" | "link" | "search"; hint?: string; text: string; typed: number; sent?: number; p?: number; word?: boolean }> = ({ x = 90, y, w = 900, h = 156, kind, hint = "Add a comment", text, typed, sent, p = 1, word }) => {
  const T = useT();
  const ty = useType();
  const card = useCard();
  const n = Math.round(clamp01(typed) * text.length);
  const I = { comment: MessageCircle, link: Link2, search: Search }[kind];
  const z = h * 0.42;
  return (
    <>
      <Rect x={x} y={y + (1 - p) * 60} w={w} h={h} style={{ ...card(0.8 * (sent ?? 0), 40), opacity: clamp01(p * 1.4) }}>
        <div style={{ position: "absolute", left: h * 0.25, top: h / 2 - ST, transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: h * 0.16 }}>
          <I size={z} strokeWidth={2.1} color={kind === "comment" ? T.ink : T.accent} />
          {n === 0 ? <span style={ty(z * 0.8, 500, T.soft)}>{hint}</span> : word ? <span style={{ ...ty(z * 1.2, 700, T.onAccent), padding: `${z * 0.08}px ${z * 0.42}px ${z * 0.18}px`, borderRadius: 20, background: T.accent, letterSpacing: 0 }}>{text.slice(0, n)}</span> : <span style={ty(z * 0.8, 600)}>{text.slice(0, n)}</span>}
        </div>
      </Rect>
      {sent !== undefined ? <Disc x={x + w - h * 0.53} y={y + h / 2 + (1 - p) * 60} r={h * 0.3} icon={Send} fill={sent} o={p} s={1 + 0.14 * Math.sin(Math.PI * clamp01(sent))} glow={sent > 0.5} /> : null}
    </>
  );
};

// CALENDAR: a month. day(i) 0..1 = day i+1 is taken; cover(i) = a picture for that day, otherwise icon or plain number
export const Calendar: React.FC<{ title: string; icon?: IconType; days?: number; p?: number; day: (i: number) => number; cover?: (i: number) => string | undefined; mark?: IconType; right?: React.ReactNode }> = ({ title, icon, days = 30, p = 1, day, cover, mark, right }) => {
  const T = useT();
  const ty = useType();
  const X = (i: number) => 76 + (i % 7) * 124.6;
  const Y = (i: number) => 236 + Math.floor(i / 7) * 122;
  return (
    <Card x={90} y={626} w={900} h={824} p={p} title={title} icon={icon}>
      <div style={{ position: "absolute", right: 36, top: 38 }}>{right}</div>
      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
        <C key={i} x={X(i)} y={144} style={ty(30, 600, T.soft)}>
          {d}
        </C>
      ))}
      {Array.from({ length: days }).map((_, i) => {
        const d = clamp01(day(i));
        const src = cover?.(i);
        return (
          <div key={i}>
            <C x={X(i)} y={Y(i)} o={1 - (src || mark ? d : 0)} style={ty(38, 500, d > 0.5 ? T.ink : T.soft)}>
              {i + 1}
            </C>
            {src ? <Shot src={src} x={X(i)} y={Y(i) - (1 - d) * 60} w={110} h={112} r={16} o={d} s={1.2 - 0.2 * d} pos="center 30%" /> : mark && d > 0 ? <Disc x={X(i)} y={Y(i)} r={46} icon={mark} accent o={d} s={0.5 + 0.5 * d} /> : null}
          </div>
        );
      })}
    </Card>
  );
};

// ACCORDION: a plan in 2–4 cards that opens one card at a time and comes back in every chapter.
// open = track per card (at most one near 1), named, done 0..1. inside(i) gets a box of 836×(room) px under the header
export const accordionTops = (open: number[]) => {
  const any = clamp01(open.reduce((a, b) => a + b, 0));
  const n = open.length;
  const slim = 104;
  const full = 790 - (n - 1) * (slim + 20);
  const h = open.map((o) => lerp((790 - (n - 1) * 20) / n, slim + (full - slim) * o, any));
  let y = 640;
  return h.map((v) => {
    const r = { y, h: v };
    y += v + 20;
    return r;
  });
};
export const Accordion: React.FC<{ items: { name: string; sub?: string; icon: IconType }[]; open: number[]; p: (i: number) => number; named?: (i: number) => number; done?: (i: number) => number; right?: (i: number) => string | undefined; inside?: (i: number) => React.ReactNode }> = ({ items, open, p, named = () => 1, done = () => 0, right, inside }) => {
  const T = useT();
  const ty = useType();
  const card = useCard();
  const any = clamp01(open.reduce((a, b) => a + b, 0));
  return (
    <>
      {accordionTops(open).map(({ y, h }, i) => {
        const it = items[i];
        const o = open[i];
        const quiet = any * (1 - o) * (1 - done(i));
        const head = lerp(h, 128, o);
        const r = lerp(Math.min(60, h * 0.28), lerp(34, 44, o), any);
        const nm = named(i);
        const I = it.icon;
        return (
          <Rect key={i} x={90} y={y + (1 - p(i)) * 40} w={900} h={h} style={{ ...card(0.6 * o, lerp(34, 28, any)), opacity: p(i) * (1 - 0.45 * quiet), overflow: "hidden" }}>
            <C x={r + 34} y={head / 2 - ST} o={1 - nm} style={ty(r * 1.2, 700, T.soft)}>
              {i + 1}
            </C>
            <Disc x={r + 34} y={head / 2 - ST} r={r} icon={I} accent={nm > 0.02} o={nm} s={0.6 + 0.4 * nm} />
            <div style={{ position: "absolute", left: 2 * r + 66, top: head / 2 - ST, transform: "translateY(-50%)", clipPath: `inset(-30px ${(1 - nm) * 100}% -30px -20px)` }}>
              <div style={ty(lerp(66, lerp(44, 58, o), any), 700)}>{it.name}</div>
              {it.sub && any < 0.98 ? <div style={{ ...ty(34, 500, T.soft), marginTop: 12 * (1 - any), height: 38 * (1 - any), opacity: 1 - any * 2 }}>{it.sub}</div> : null}
            </div>
            <div style={{ position: "absolute", right: 32, top: head / 2 - ST, transform: "translateY(-50%)", display: "flex", alignItems: "center", gap: 16, opacity: nm }}>
              <span style={{ ...ty(lerp(44, 40, any), 600, T.soft), fontVariantNumeric: "tabular-nums" }}>{right?.(i)}</span>
              {done(i) > 0.02 ? (
                <div style={{ width: 54, height: 54, borderRadius: 27, background: T.accent, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${done(i)})` }}>
                  <Check size={34} strokeWidth={3.2} color={T.onAccent} />
                </div>
              ) : null}
            </div>
            {o > 0.5 && inside ? <div style={{ position: "absolute", left: 29, top: 128, width: 836, height: h - 152, opacity: clamp01((o - 0.55) / 0.4) }}>{inside(i)}</div> : null}
          </Rect>
        );
      })}
    </>
  );
};

// RANGE: a filter with two handles. lo, hi = 0..1 on the scale
export const Range: React.FC<{ y: number; lo: number; hi: number; ticks: string[]; loLabel?: string; hiLabel?: string; pLo?: number; pHi?: number; p?: number }> = ({ y, lo, hi, ticks, loLabel, hiLabel, pLo = 0, pHi = 0, p = 1 }) => {
  const T = useT();
  const ty = useType();
  const X = (v: number) => 140 + 800 * v;
  const tag = (x: number, s: string, q: number) => (
    <C x={x} y={y - 84} o={q} s={0.86 + 0.14 * q} style={{ ...ty(46, 700, T.onAccent), background: T.accent, borderRadius: 999, padding: "12px 30px 16px" }}>
      {s}
    </C>
  );
  return (
    <>
      <Rect x={140} y={y - 5} w={800 * p} h={10} style={{ borderRadius: 5, background: T.dim }} />
      <Rect x={X(lo)} y={y - 5} w={Math.max(0, 800 * (Math.min(hi, p) - lo))} h={10} style={{ borderRadius: 5, background: T.active }} />
      {[lo, hi].map((v, i) => (
        <C key={i} x={X(Math.min(v, p))} y={y} o={clamp01(p * 3)}>
          <div style={{ width: 48, height: 48, borderRadius: 24, background: T.active, boxShadow: T.shadow }} />
        </C>
      ))}
      {ticks.map((s, i) => (
        <C key={s} x={X(i / (ticks.length - 1))} y={y + 56} o={p} style={ty(32, 500, T.soft)}>
          {s}
        </C>
      ))}
      {loLabel ? tag(X(lo), loLabel, pLo) : null}
      {hiLabel ? tag(X(hi), hiLabel, pHi) : null}
    </>
  );
};

// FUNNEL: 2–4 stages. p(i) = drawn, fill(i) = something has reached it
export const Funnel: React.FC<{ y: number; stages: { text: string; icon: IconType; value?: string }[]; p: (i: number) => number; fill: (i: number) => number; w?: number }> = ({ y, stages, p, fill, w = 900 }) => {
  const T = useT();
  const ty = useType();
  const H = 128;
  const slope = 100;
  const W = (i: number) => w - i * (slope * 2 + 26);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        {stages.map((_, i) => {
          const a = W(i) / 2;
          const yy = y + i * (H + 16);
          return (
            <g key={i} opacity={p(i)} transform={`translate(0 ${(1 - p(i)) * 30})`}>
              <path d={`M${540 - a},${yy}H${540 + a}L${540 + a - slope},${yy + H}H${540 - a + slope}Z`} fill={T.card} stroke={T.line} strokeWidth={ST} strokeLinejoin="round" />
              <path d={`M${540 - a},${yy}H${540 + a}L${540 + a - slope},${yy + H}H${540 - a + slope}Z`} fill={T.accent} stroke={T.accent} strokeWidth={ST} strokeLinejoin="round" opacity={fill(i)} />
            </g>
          );
        })}
      </svg>
      {stages.map((s, i) => {
        const ink = fill(i) > 0.5 ? T.onAccent : T.ink;
        const I = s.icon;
        return (
          <C key={i} x={540} y={y + i * (H + 16) + H / 2} o={p(i)} style={{ display: "flex", alignItems: "center", gap: 20, ...ty(50, 700, ink) }}>
            <I size={52} strokeWidth={2.1} color={ink} />
            {s.text}
            {s.value ? <span style={{ fontWeight: 600, opacity: 0.75, fontVariantNumeric: "tabular-nums" }}>{s.value}</span> : null}
          </C>
        );
      })}
    </>
  );
};

// LENS: looking for something among blurred covers. (lx, ly) = where the lens is now
export const LensWall: React.FC<{ covers: string[]; lx: number; ly: number }> = ({ covers, lx, ly }) => {
  const T = useT();
  return (
    <>
      {covers.slice(0, 6).map((c, i) => {
        const x = 540 + ((i % 3) - 1) * 268;
        const y = 838 + Math.floor(i / 3) * 384;
        const near = clamp01(1 - Math.hypot(lx - x, ly - y) / 250);
        return (
          <div key={i} style={{ filter: `blur(${(7 * (1 - near)).toFixed(1)}px)`, opacity: 0.35 + 0.65 * near }}>
            <Shot src={c} x={x} y={y} w={242} h={358} />
          </div>
        );
      })}
      <C x={lx} y={ly}>
        <div style={{ width: 210, height: 210, borderRadius: 105, border: `9px solid ${T.accent}`, boxShadow: `0 0 44px rgba(${T.glow},0.6)`, boxSizing: "border-box" }} />
        <div style={{ position: "absolute", left: 176, top: 170, width: 96, height: 22, borderRadius: 11, background: T.accent, transform: "rotate(45deg)", transformOrigin: "10px 50%" }} />
      </C>
    </>
  );
};

// PROFILE: the user's own account. Real numbers only, read from the profile
export const Profile: React.FC<{ y: number; avatar?: string; name: string; bio?: string; stats: [string, string][]; p?: number; ring?: number; ringOn?: number }> = ({ y, avatar, name, bio, stats, p = 1, ring = -1, ringOn = 0 }) => {
  const T = useT();
  const ty = useType();
  return (
    <Card x={90} y={y} w={900} h={bio ? 340 : 280} p={p} glow={0.4}>
      {avatar ? <Avatar src={avatar} x={136} y={132} r={88} /> : null}
      <div style={{ position: "absolute", left: avatar ? 260 : 42, top: 46, ...ty(50, 700) }}>{name}</div>
      {stats.map(([a, b], i) => (
        <div key={b} style={{ position: "absolute", left: (avatar ? 260 : 42) + i * 200, top: 122 }}>
          {i === ring ? <div style={{ position: "absolute", left: -18, top: -16, right: -22, bottom: -16, borderRadius: 20, border: `4px solid ${T.accent}`, opacity: ringOn, transform: `scale(${1.18 - 0.18 * ringOn})` }} /> : null}
          <div style={ty(52, 700)}>{a}</div>
          <div style={{ ...ty(34, 500, T.soft), marginTop: 6 }}>{b}</div>
        </div>
      ))}
      {bio ? <div style={{ position: "absolute", left: 42, top: 258, ...ty(40, 600) }}>{bio}</div> : null}
    </Card>
  );
};

// DRAWN REEL: a video for examples when there is no real one. No real person, no invented name
export const DrawnReel: React.FC<{ x: number; y: number; w: number; t: number; title: string[]; look?: 0 | 1 | 2; o?: number; s?: number; glow?: number }> = ({ x, y, w, t, title, look = 0, o = 1, s = 1, glow = 0 }) => {
  const T = useT();
  const ty = useType();
  const k = w / 360;
  const nod = Math.sin(t * 5) * 4;
  const [skin, neck, hair] = [["#F5C7A9", "#E9B493", "#1B1410"], ["#8D5B3F", "#7B4C33", "#120D0A"], ["#F0D2B6", "#E2BF9F", "#7A3E1D"]][look];
  const HAIR = ["M108,352C98,276 138,248 184,250C240,250 262,288 252,352C240,330 236,318 226,310C196,322 150,322 134,308C124,322 118,334 108,352Z", "M112,336C104,270 140,250 180,250C222,250 256,270 248,336C240,312 226,300 180,300C134,300 120,312 112,336Z", "M104,430C84,290 122,246 182,248C246,246 276,292 256,430C246,452 236,440 238,410C242,350 236,326 222,312C194,326 156,324 138,310C122,330 118,360 122,410C124,440 114,452 104,430Z"][look];
  return (
    <C x={x} y={y} o={o} s={s}>
      <div style={{ width: w, height: 640 * k, boxSizing: "border-box", borderRadius: 30 * Math.sqrt(k), border: `${ST}px solid ${T.line}`, overflow: "hidden", position: "relative", boxShadow: glow > 0.03 ? `0 0 ${70 * glow}px rgba(${T.glow},${0.7 * glow})` : T.shadow, background: `linear-gradient(180deg, ${T.deep[0]} 0%, ${T.deep[1]} 100%)` }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 360, height: 640, transform: `scale(${k})`, transformOrigin: "0 0" }}>
          <svg width={360} height={640} style={{ position: "absolute" }}>
            <circle cx={180} cy={330} r={150} fill="rgba(255,255,255,0.16)" />
            <path d="M52,640V560C52,492 108,462 180,462C252,462 308,492 308,560V640Z" fill="#10131C" />
            <path d="M150,430H210V478C210,500 150,500 150,478Z" fill={neck} />
            <g transform={`rotate(${nod * 0.5} 180 440)`}>
              <rect x={118} y={286} width={124} height={164} rx={60} fill={skin} />
              <path d={HAIR} fill={hair} />
              <circle cx={155} cy={362} r={7} fill="#1B1410" />
              <circle cx={205} cy={362} r={7} fill="#1B1410" />
              <ellipse cx={180} cy={408} rx={17} ry={5 + 6 * Math.abs(Math.sin(t * 9))} fill="#8C3B2E" />
            </g>
            <path d="M250,508L330,600V640" fill="none" stroke="#020817" strokeWidth={13} strokeLinejoin="round" strokeLinecap="round" />
            <g transform="rotate(-38 232 484)">
              <rect x={206} y={438} width={52} height={88} rx={24} fill="#0D1526" stroke="#7F8BA6" strokeWidth={3} />
              <path d="M207,468H257M207,482H257" stroke="#7F8BA6" strokeWidth={3} />
            </g>
          </svg>
          <div style={{ position: "absolute", left: 0, right: 0, top: 84 }}>
            {title.map((l) => (
              <div key={l} style={{ display: "table", margin: "0 auto", background: "#FFFFFF", borderRadius: 10, padding: "3px 16px 8px", ...ty(Math.min(43, 560 / Math.max(8, l.length)), 700, "#10131C"), lineHeight: 1.1 }}>{l}</div>
            ))}
          </div>
        </div>
      </div>
    </C>
  );
};
// hearts that rise once from (x, y). p 0..1
export const Hearts: React.FC<{ x: number; y: number; p: number }> = ({ x, y, p }) => {
  const T = useT();
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const q = prog(p, i * 0.1, 0.7, E.lin);
        return (
          <C key={i} x={x + Math.sin(q * 6 + i) * 26 + i * 18} y={y - 360 * q} o={Math.sin(Math.PI * q)}>
            <Heart size={[64, 48, 56, 44][i]} fill={T.accent} color={T.accent} />
          </C>
        );
      })}
    </>
  );
};

// CAPTION SHEET: "it is in the caption / in the bio". tap 0..1 = a finger on "more", open 0..1 = the caption comes up
export const CaptionSheet: React.FC<{ handle: string; avatar?: string; title: string; first: string; tap: number; open: number; more?: string; children?: React.ReactNode }> = ({ handle, avatar, title, first, tap, open, more = "more", children }) => {
  const T = useT();
  const ty = useType();
  const y = lerp(1236, 1010, open);
  return (
    <>
      <Rect x={170} y={622} w={740} h={833} style={{ borderRadius: 56, border: `${ST + 1}px solid ${T.line}`, overflow: "hidden", background: `linear-gradient(180deg, ${T.deep[0]}, ${T.deep[1]})`, boxShadow: T.shadow }}>
        <C x={370} y={lerp(270, 180, open)} s={lerp(1, 0.8, open)}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
            {children}
            <span style={ty(54, 700, "#FFFFFF")}>{title}</span>
          </div>
        </C>
        <div style={{ position: "absolute", right: 34, top: 360, display: "flex", flexDirection: "column", gap: 44, opacity: 0.85 * (1 - open) }}>
          {[Heart, MessageCircle, Send].map((I, i) => <I key={i} size={56} strokeWidth={2} color="#FFFFFF" />)}
        </div>
        <Rect x={-4} y={y - 622} w={748} h={840} style={{ background: `rgba(8,11,20,${0.35 + 0.6 * open})`, borderTop: `2px solid rgba(255,255,255,${0.35 * open})` }}>
          <div style={{ position: "absolute", left: 40, top: 30, display: "flex", alignItems: "center", gap: 18 }}>
            {avatar ? <Img src={staticFile(avatar)} style={{ width: 64, height: 64, borderRadius: 32, objectFit: "cover" }} /> : null}
            <span style={ty(40, 700, "#FFFFFF")}>{handle}</span>
          </div>
          <div style={{ position: "absolute", left: 40, top: 122, display: "flex", alignItems: "center", gap: 14 }}>
            <span style={ty(40, 500, "#FFFFFF")}>{first}</span>
            <span style={{ ...ty(40, 700, tap > 0.5 ? T.onAccent : "#FFFFFF"), padding: "4px 18px 8px", borderRadius: 14, background: tap > 0.02 ? `rgba(${T.glow},${tap})` : undefined, opacity: 1 - open }}>{more}</span>
          </div>
          {[600, 640, 540, 610].map((w, i) => <div key={i} style={{ position: "absolute", left: 40, top: 206 + i * 50, width: w * clamp01(open * 1.6 - i * 0.18), height: 18, borderRadius: 9, background: "rgba(255,255,255,0.5)" }} />)}
        </Rect>
      </Rect>
    </>
  );
};
// a list that arrives row by row, in a card
export const ListCard: React.FC<{ y?: number; title: string; icon?: IconType; rows: { text: string; icon?: IconType; img?: string }[]; p?: number; row: (i: number) => number; done?: (i: number) => number; glow?: number }> = ({ y = 640, title, icon, rows, p = 1, row, done = () => 0, glow }) => {
  const R = Math.min(112, 640 / rows.length);
  return (
    <Card x={90} y={y} w={900} h={150 + rows.length * R + 14} p={p} title={title} icon={icon} glow={glow}>
      {rows.map((r, i) => <Row key={i} x={40} y={136 + i * R} w={812} size={Math.min(46, R * 0.41)} text={r.text} icon={r.icon} img={r.img} p={row(i)} done={done(i)} />)}
    </Card>
  );
};
