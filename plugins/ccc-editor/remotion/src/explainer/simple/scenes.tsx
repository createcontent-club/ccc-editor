// Ready-made pictures that go with the sets in sets.ts. Each one is plain: positions and 0..1 values in, drawing out.
// All timing stays in the video file, on words.
import { ReactNode } from "react";
import { clamp01, E, lerp, NT, Pt, rrect, toD } from "./core";
import { Disc, Icon, Shape, Txt } from "./parts";
import { beamEnd, bulb, curveAt } from "./sets";
import { STROKE } from "./Stage";
import { rgba, useTheme } from "./theme";

// draws a path on, p 0..1
export const Draw: React.FC<{ d: string; p: number; color?: string; w?: number; o?: number }> = ({ d, p, color, w = STROKE, o = 1 }) => {
  const th = useTheme();
  return p <= 0.005 ? null : <path d={d} fill="none" stroke={color ?? th.ink} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={o} />;
};

// SCALE (set: beam). "worth more than", "outweighs". left/right are drawn around (0,0), about 190px tall.
// Start p about 0.35 s after the line became the beam, end it before the beam leaves
export const Scale: React.FC<{ angle: number; p: number; left: ReactNode; right: ReactNode; cy?: number; floorY?: number; drop?: number }> = ({ angle, p, left, right, cy = 590, floorY = 1060, drop = 205 }) => {
  const th = useTheme();
  const a = beamEnd(-1, angle, 540, cy);
  const b = beamEnd(1, angle, 540, cy);
  const len = drop - 92;
  return (
    <g opacity={clamp01(p * 1.5)}>
      <g stroke={th.ink} strokeWidth={STROKE} strokeLinecap="round">
        <line x1={540} y1={cy} x2={540} y2={lerp(cy, floorY, p)} />
        <line x1={540 - 90 * p} x2={540 + 90 * p} y1={floorY} y2={floorY} />
        <line x1={a[0]} y1={a[1]} x2={a[0]} y2={a[1] + len * p} />
        <line x1={b[0]} y1={b[1]} x2={b[0]} y2={b[1] + len * p} />
      </g>
      <circle cx={540} cy={cy} r={13 * p} fill={th.accent} />
      <g transform={`translate(${a[0]} ${a[1] + drop})`}>{left}</g>
      <g transform={`translate(${b[0]} ${b[1] + drop})`}>{right}</g>
    </g>
  );
};

// CHART (set: curve). reveal 0..1 draws the filled area and a head dot; dots = positions of milestones (0..1)
export const Growth: React.FC<{ reveal: number; g?: number; o?: number; dots?: { u: number; p: number }[] }> = ({ reveal, g = 1, o = 1, dots = [] }) => {
  const th = useTheme();
  const pts = Array.from({ length: NT }).map((_, i) => curveAt(i / (NT - 1), g)).filter((_, i) => i / (NT - 1) <= reveal);
  if (pts.length < 3 || o <= 0.01) return null;
  const head = curveAt(reveal, g);
  return (
    <g opacity={o}>
      <path d={`${toD(pts, false)}L${head[0]},1062L130,1062Z`} fill="url(#ol-area)" />
      {dots.map(({ u, p }) => {
        const [x, y] = curveAt(u, g);
        return p > 0.02 ? <circle key={u} cx={x} cy={y} r={20 * p} fill={th.body} stroke={th.ink} strokeWidth={STROKE} /> : null;
      })}
      <Disc x={head[0]} y={head[1]} r={20} />
    </g>
  );
};
// a number that counts. v = the current value, already eased
export const Counter: React.FC<{ v: number; prefix?: string; suffix?: string; x?: number; y?: number; size?: number; o?: number }> = ({ v, prefix = "", suffix = "", x = 540, y = 560, size = 190, o = 1 }) => (
  <Txt x={x} y={y} size={size} o={o} ls="-0.055em">
    {`${prefix}${Math.round(v).toLocaleString("en-US")}${suffix}`}
  </Txt>
);

// PADLOCK body (set: shackle at the same y). locked 0..1 fills it
export const PadlockBody: React.FC<{ y: number; p: number; locked: number }> = ({ y, p, locked }) => {
  const th = useTheme();
  const c = locked > 0.5 ? th.onInk : th.ink;
  return p <= 0.02 ? null : (
    <g transform={`translate(540 ${y + 113 * p}) scale(${p})`}>
      <Shape pts={rrect(300, 226, 40)} level={locked} />
      <path d="M0,-26A22,22 0 0 1 12,14L18,48H-18L-12,14A22,22 0 0 1 0,-26Z" fill={locked > 0.5 ? c : "none"} stroke={c} strokeWidth={STROKE} strokeLinejoin="round" />
    </g>
  );
};

// DOOR (set: doorRoom, same x0 and doorY). open 0..1 swings it into the room
export const Door: React.FC<{ x: number; top: number; open: number; o?: number; floorY?: number }> = ({ x, top, open, o = 1, floorY = 1060 }) => {
  const th = useTheme();
  const dx = x + 64 * open;
  const sk = 26 * open;
  const c = open > 0.5 ? th.accent : th.ink;
  return o <= 0.01 ? null : (
    <g opacity={o}>
      <path d={`M${x},${top}L${x - 250},${floorY}L${x},${floorY}Z`} fill={th.accent} opacity={0.14 * open} />
      <path d={`M${x},${top}L${dx},${top + sk}L${dx},${floorY + sk * 0.55}L${x},${floorY}`} fill={th.body} fillOpacity={0.6 * open} stroke={c} strokeWidth={STROKE} strokeLinejoin="round" />
      <circle cx={lerp(x + 20, dx - 20, open)} cy={(top + floorY) / 2 + 10 + sk} r={8} fill={c} />
    </g>
  );
};

// CLOCK. pie = how much of the hour is taken 0..1, done = turns into a check mark
export const Clock: React.FC<{ x: number; y: number; r?: number; pie: number; done?: number; p?: number }> = ({ x, y, r = 62, pie, done = 0, p = 1 }) => {
  const th = useTheme();
  const a = -Math.PI / 2 + pie * 2 * Math.PI;
  const q = r * 0.76;
  return p <= 0.02 ? null : (
    <g transform={`translate(${x} ${y}) scale(${p * (r / 62)})`}>
      <circle r={62} fill={th.body} stroke={done > 0.5 ? th.accent : th.ink} strokeWidth={STROKE} />
      {pie > 0.01 && done < 1 ? <path d={`M0,0L0,${-q * (62 / r)}A${q * (62 / r)},${q * (62 / r)} 0 ${pie > 0.5 ? 1 : 0} 1 ${Math.cos(a) * q * (62 / r)},${Math.sin(a) * q * (62 / r)}Z`} fill={th.accent} /> : null}
      <circle r={62} fill={th.accent} opacity={done} />
      <Draw d="M-24,2L-7,20L27,-16" p={done} color={th.onAccent} w={10} />
    </g>
  );
};

// EYE (set: lid at the same y; pass the current line). look -1..1, pupil 1 = normal
export const EyeBall: React.FC<{ line: Pt[]; y: number; look?: number; pupil?: number; id?: string }> = ({ line, y, look = 0, pupil = 1, id = "eye" }) => {
  const th = useTheme();
  if (Math.max(...line.map((q) => y - q[1])) < 6) return null;
  const low = [...line].reverse().map(([x, v]) => [x, y + (y - v) * 0.84] as Pt);
  const d = toD([...line, ...low]);
  const cx = 540 + 120 * look;
  return (
    <>
      <clipPath id={`${id}-clip`}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={th.mode === "light" ? th.body : th.ink} stroke={th.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      <g clipPath={`url(#${id}-clip)`}>
        <circle cx={cx} cy={y - 6} r={134} fill="url(#ol-solid-accent)" />
        <circle cx={cx} cy={y - 6} r={62 * pupil} fill={th.mode === "light" ? th.ink : th.bg} />
        <circle cx={cx + 24} cy={y - 32} r={13} fill="#FFFFFF" />
      </g>
    </>
  );
};

// LIGHT BULB (set: bulb). lit 0..1 fills it from inside, with short rays
export const BulbLight: React.FC<{ lit: number; o?: number; cx?: number; y?: number; r?: number }> = ({ lit, o = 1, cx = 540, y = 900, r = 165 }) => {
  const th = useTheme();
  const cy = y - r - 92;
  return o <= 0.01 ? null : (
    <g opacity={o}>
      <circle cx={cx} cy={cy} r={460} fill="url(#ol-glow)" opacity={0.85 * lit} />
      <clipPath id="ol-bulb">
        <path d={toD(bulb(cx, y, r))} />
      </clipPath>
      <g clipPath="url(#ol-bulb)">
        <circle cx={cx} cy={cy} r={270 * lit} fill="url(#ol-solid-accent)" />
      </g>
      <path d={`M${cx - 48},${y + 30}H${cx + 48}M${cx - 32},${y + 60}H${cx + 32}`} stroke={th.ink} strokeWidth={STROKE + 3} strokeLinecap="round" />
      {Array.from({ length: 9 }).map((_, i) => {
        const a = Math.PI + (i / 8) * Math.PI;
        const g = clamp01(lit * 1.6 - 0.6 - Math.abs(i - 4) * 0.03);
        return <line key={i} x1={cx + Math.cos(a) * (r + 41)} y1={cy + Math.sin(a) * (r + 41)} x2={cx + Math.cos(a) * (r + 41 + 44 * g)} y2={cy + Math.sin(a) * (r + 41 + 44 * g)} stroke={th.accent} strokeWidth={8} strokeLinecap="round" opacity={g} />;
      })}
    </g>
  );
};

// LAMP: a light above that decides who is in focus. w = half width on the floor
export const Spot: React.FC<{ x?: number; y?: number; w: number; floorY?: number; o: number; id?: string }> = ({ x = 540, y = 372, w, floorY = 1060, o, id = "spot" }) => {
  const th = useTheme();
  return o <= 0.01 ? null : (
    <g opacity={o}>
      <linearGradient id={`${id}-g`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={th.accent} stopOpacity={0.34} />
        <stop offset="1" stopColor={th.accent} stopOpacity={0.05} />
      </linearGradient>
      <path d={`M${x - 26},${y}L${x - w},${floorY}L${x + w},${floorY}L${x + 26},${y}Z`} fill={`url(#${id}-g)`} />
      <Disc x={x} y={y} r={40} glow={0.8} />
    </g>
  );
};

// BOX with a word or an icon: a deal, a department, a rule, a product. level 1 = solid, 0 = hollow
export const Box: React.FC<{ x: number; y: number; w?: number; h?: number; level: number; label?: string; icon?: string; size?: number; o?: number; children?: ReactNode }> = ({ x, y, w = 330, h = 290, level, label, icon, size = 84, o = 1, children }) => {
  const th = useTheme();
  const c = level > 0.5 ? th.onInk : th.ink;
  return o <= 0.01 ? null : (
    <g transform={`translate(${x} ${y})`} opacity={o}>
      <Shape pts={rrect(w, h, 32)} level={level} />
      {icon ? <Icon n={icon} y={label ? -h * 0.14 : 0} size={h * 0.38} stroke={c} w={7} /> : null}
      {label ? (
        <Txt y={icon ? h * 0.27 : 4} size={size} fill={c}>
          {label}
        </Txt>
      ) : null}
      {children}
    </g>
  );
};

// LOOP: cause → effect → cause. p draws it, turn in degrees
export const Loop: React.FC<{ x?: number; y?: number; r?: number; p: number; turn?: number }> = ({ x = 540, y = 760, r = 180, p, turn = 0 }) => {
  const th = useTheme();
  const e = -Math.PI / 2 - 0.5;
  const [ax, ay] = [Math.cos(e) * r, Math.sin(e) * r];
  const h = r * 0.16;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <Draw d={`M0,${-r}A${r},${r} 0 1 1 ${ax},${ay}`} p={p} color={th.accent} w={7} />
      <Draw d={`M${ax - h * 1.15},${ay - h * 0.25}L${ax},${ay}L${ax - h * 0.45},${ay + h * 1.1}`} p={clamp01(p * 6 - 5)} color={th.accent} w={7} />
    </g>
  );
};

// a check mark badge; put it on the corner of something
export const Check: React.FC<{ x: number; y: number; p: number; r?: number }> = ({ x, y, p, r = 31 }) => {
  const th = useTheme();
  return p <= 0.02 ? null : (
    <g transform={`translate(${x} ${y}) scale(${(p * r) / 31})`}>
      <circle r={31} fill="url(#ol-solid-accent)" stroke={th.body} strokeWidth={5} />
      <path d="M-12,1L-3,10L13,-8" fill="none" stroke={th.onAccent} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};

// speech that travels: three small arcs. dir 0 = right, Math.PI = left
export const Voice: React.FC<{ t: number; x: number; y: number; dir?: number; on: number }> = ({ t, x, y, dir = 0, on }) => {
  const th = useTheme();
  return on <= 0.01 ? null : (
    <g fill="none" stroke={th.accent} strokeWidth={STROKE} strokeLinecap="round">
      {[0, 1, 2].map((k) => {
        const ph = (t * 0.8 + k / 3) % 1;
        const r = 16 + ph * 62;
        const a = (s: number) => dir + s * 0.55;
        return <path key={k} d={`M${x + Math.cos(a(-1)) * r} ${y + Math.sin(a(-1)) * r}A${r} ${r} 0 0 1 ${x + Math.cos(a(1)) * r} ${y + Math.sin(a(1)) * r}`} opacity={Math.sin(Math.PI * ph) * on} />;
      })}
    </g>
  );
};

// CHECKLIST: up to 4 short items, the only place where text besides captions is welcome (usually the CTA)
export const Checklist: React.FC<{ items: string[]; show: number[]; done: number[]; y?: number; x?: number }> = ({ items, show, done, y = 740, x = 240 }) => {
  const th = useTheme();
  return (
    <>
      {items.map((s, i) => (
        <g key={s} opacity={show[i]} transform={`translate(${x} ${y + i * 92 + 16 * (1 - show[i])})`}>
          <circle r={31} fill={th.body} stroke={th.ink} strokeOpacity={0.5} strokeWidth={4} />
          <Check x={0} y={0} p={done[i]} />
          <Txt x={58} y={2} size={46} anchor="start" w={700} o={0.5 + 0.5 * done[i]}>
            {s}
          </Txt>
        </g>
      ))}
    </>
  );
};

// CALL TO ACTION inside a pill (set: pillTop with Thread mirrorY = y).
// kind "button": the word, filled when tapped. kind "field": placeholder, then the keyword typed letter by letter
export const Pill: React.FC<{ kind: "button" | "field"; word: string; y: number; w: number; h: number; show: number; lit: number; typed?: number; placeholder?: string; o?: number; r?: number }> = ({ kind, word, y, w, h, show, lit, typed = 0, placeholder = "Comment", o = 1, r = Math.min(h / 2, 60) }) => {
  const th = useTheme();
  const n = Math.round(typed * word.length);
  return o <= 0.01 ? null : (
    <g opacity={o}>
      <circle cx={540} cy={y} r={w * 0.62} fill="url(#ol-glow)" opacity={0.5 * lit} />
      <rect x={540 - w / 2} y={y - h / 2} width={w} height={h} rx={r} fill="url(#ol-solid-accent)" opacity={lit} />
      {kind === "field" && n === 0 ? (
        <Txt x={540 - w / 2 + 58} y={y + 3} size={h * 0.36} anchor="start" w={600} o={0.4 * show}>
          {placeholder}
        </Txt>
      ) : (
        <Txt x={540} y={y + 5} size={h * 0.5} fill={lit > 0.5 ? th.onAccent : kind === "field" ? th.accent : th.ink} o={show} ls={kind === "field" ? "0.04em" : "-0.03em"}>
          {kind === "field" ? word.slice(0, n) : word}
        </Txt>
      )}
    </g>
  );
};
// rings that leave a point: reach, influence, a notification
export const Rings: React.FC<{ t: number; at: number[]; x?: number; y: number; r?: number; o?: number }> = ({ t, at, x = 540, y, r = 120, o = 1 }) => {
  const th = useTheme();
  return (
    <>
      {at.map((a) => {
        const p = clamp01(t - a);
        return p > 0 && p < 1 ? <circle key={a} cx={x} cy={y} r={r + 190 * E.out(p)} fill="none" stroke={th.accent} strokeWidth={STROKE} opacity={0.6 * (1 - p) * o} /> : null;
      })}
    </>
  );
};
// full-frame accent flood for a loop back into an accent opening; use in Stage's `over`
export const Flood: React.FC<{ p: number; from: { y: number; w: number; h: number } }> = ({ p, from }) => {
  const th = useTheme();
  return p <= 0 ? null : <div style={{ position: "absolute", left: lerp(540 - from.w / 2, -40, p), top: lerp(from.y - from.h / 2, -40, p), width: lerp(from.w, 1160, p), height: lerp(from.h, 2000, p), borderRadius: lerp(60, 0, p), background: th.accent, boxShadow: `0 0 0 1px ${rgba(th.accent, 1)}` }} />;
};
