// ONE-LINE engine (maths only): value tracks, point contours and the thread (the single line that runs through a whole video).
// Nothing here appears or disappears by itself: everything is a value or a shape that turns into the next one.
import { getLength, getPointAtLength } from "@remotion/paths";

export type Pt = [number, number];
type Ease = (x: number) => number;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export const E = {
  lin: ((x) => x) as Ease,
  io: ((x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)) as Ease, // moving from A to B
  out: ((x) => 1 - Math.pow(1 - x, 4)) as Ease, // arriving fast
  in: ((x) => x * x * x) as Ease, // leaving, falling
  settle: ((x) => 1 - Math.pow(1 - x, 3) * (1 + 0.6 * x)) as Ease, // arriving and staying, no bounce: the default for gestures
};

export const prog = (t: number, at: number, dur = 0.5, ease: Ease = E.io) => ease(clamp01((t - at) / Math.max(0.001, dur)));
// a soft accent on a word: up fast, down slow (multiply by 0.05–0.12 for scale)
export const hit = (t: number, at: number, up = 0.06, down = 0.3) => (t < at ? 0 : E.out(clamp01((t - at) / up)) * (1 - E.io(clamp01((t - at - up) / down))));

// --- number tracks: start value + a list of [time, target, duration, ease] --------------------
export type Key = [at: number, to: number, dur?: number, ease?: Ease];
export const track = (t: number, v0: number, keys: Key[]) => {
  let v = v0;
  for (const [at, to, d = 0.5, e = E.io] of keys) if (t > at) v = lerp(v, to, e(clamp01((t - at) / d)));
  return v;
};
export type VKey = [at: number, to: number[], dur?: number, ease?: Ease];
export const vtrack = (t: number, v0: number[], keys: VKey[]) => {
  let v = v0;
  for (const [at, to, d = 0.4, e = E.io] of keys)
    if (t > at) {
      const p = e(clamp01((t - at) / d));
      v = v.map((x, i) => lerp(x, to[i], p));
    }
  return v;
};

// --- contours ---------------------------------------------------------------------------------
export const NC = 160; // points per closed contour
export const resample = (pts: Pt[], n: number, closed = true): Pt[] => {
  const src = closed ? [...pts, pts[0]] : pts;
  const acc = [0];
  for (let i = 1; i < src.length; i++) acc.push(acc[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]));
  const L = acc[acc.length - 1];
  const out: Pt[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const d = (k / (closed ? n : n - 1)) * L;
    while (j < src.length - 1 && acc[j] < d) j++;
    const s = (d - acc[j - 1]) / Math.max(1e-6, acc[j] - acc[j - 1]);
    out.push([lerp(src[j - 1][0], src[j][0], s), lerp(src[j - 1][1], src[j][1], s)]);
  }
  return out;
};
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 14, ry = r): Pt[] =>
  Array.from({ length: n + 1 }).map((_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry] as Pt;
  });
export const circle = (r: number): Pt[] => resample(arc(0, 0, r, 180, 540, 72).slice(0, -1), NC);
export const rrectPts = (w: number, h: number, r: number): Pt[] => {
  const x = w / 2;
  const y = h / 2;
  return [...arc(-x + r, -y + r, r, 180, 270), ...arc(x - r, -y + r, r, 270, 360), ...arc(x - r, y - r, r, 0, 90), ...arc(-x + r, y - r, r, 90, 180)];
};
export const rrect = (w: number, h: number, r: number) => resample(rrectPts(w, h, r), NC);
export const cylinder = (w: number, h: number, ry = 26): Pt[] => resample([...arc(0, -h / 2 + ry, w / 2, 180, 360, 24, ry), ...arc(0, h / 2 - ry, w / 2, 0, 180, 24, ry)], NC);
// speech bubble: tail foot at x = tx on the bottom edge, tip at (tipX, tipY) in local coords
export const bubble = (w: number, h: number, r: number, tx: number, tipX: number, tipY: number): Pt[] => {
  const x = w / 2;
  const y = h / 2;
  return resample([...arc(-x + r, -y + r, r, 180, 270), ...arc(x - r, -y + r, r, 270, 360), ...arc(x - r, y - r, r, 0, 90), [tx + 20, y], [tipX, tipY], [tx - 20, y], ...arc(-x + r, y - r, r, 90, 180)], NC);
};
export const fromPath = (d: string, scale: number, cx = 12, cy = 12): Pt[] => {
  const L = getLength(d);
  const raw = Array.from({ length: 240 }).map((_, i) => {
    const p = getPointAtLength(d, (i / 240) * L);
    return [((p?.x ?? 0) - cx) * scale, ((p?.y ?? 0) - cy) * scale] as Pt;
  });
  return resample(raw, NC);
};
const area = (p: Pt[]) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0);
// rotate b's start point (and direction) so that a → b travels the shortest way: this is what makes morphs clean
export const align = (a: Pt[], b0: Pt[]): Pt[] => {
  const b = Math.sign(area(a)) === Math.sign(area(b0)) ? b0 : [...b0].reverse();
  let best = 0;
  let bd = Infinity;
  for (let o = 0; o < b.length; o++) {
    let s = 0;
    for (let i = 0; i < a.length; i += 4) {
      const q = b[(i + o) % b.length];
      s += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2;
    }
    if (s < bd) {
      bd = s;
      best = o;
    }
  }
  return b.map((_, i) => b[(i + best) % b.length]);
};
export type Shape = [at: number, pts: Pt[], dur?: number, ease?: Ease];
// build once at module level (alignment is cached), then sample every frame
export const morphTrack = (first: Pt[], keys: Shape[]) => {
  let prev = first;
  const ks = keys.map(([at, pts, d = 0.5, e = E.io]) => {
    const p = align(prev, pts);
    prev = p;
    return { at, pts: p, d, e };
  });
  return (t: number): Pt[] => {
    let v = first;
    for (const k of ks)
      if (t > k.at) {
        const p = k.e(clamp01((t - k.at) / k.d));
        v = p >= 1 ? k.pts : v.map(([x, y], i) => [lerp(x, k.pts[i][0], p), lerp(y, k.pts[i][1], p)] as Pt);
      }
    return v;
  };
};
export const toD = (pts: Pt[], closed = true) => "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L") + (closed ? "Z" : "");

// --- the thread -------------------------------------------------------------------------------
export const NT = 320;
// polyline through vertices; optional 3rd value pins that vertex to a position u (0..1) along the thread
export const poly = (v: ([number, number] | [number, number, number])[]): Pt[] => {
  const L = [0];
  for (let i = 1; i < v.length; i++) L.push(L[i - 1] + Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]));
  const tot = L[L.length - 1];
  const us = v.map((p, i) => (p.length === 3 ? (p[2] as number) : L[i] / tot));
  us[0] = 0;
  us[us.length - 1] = 1;
  const out: Pt[] = [];
  let j = 1;
  for (let k = 0; k < NT; k++) {
    const u = k / (NT - 1);
    while (j < v.length - 1 && us[j] < u) j++;
    const s = clamp01((u - us[j - 1]) / Math.max(1e-6, us[j] - us[j - 1]));
    out.push([lerp(v[j - 1][0], v[j][0], s), lerp(v[j - 1][1], v[j][1], s)]);
  }
  return out;
};
export type LineKey = { at: number; dur?: number; to: (t: number) => Pt[]; ease?: Ease; spread?: number };
export const lineAt = (t: number, first: (t: number) => Pt[], keys: LineKey[]): Pt[] => {
  let v = first(t);
  for (const { at, dur = 0.55, to, ease = E.io, spread = 0.25 } of keys) {
    if (t <= at) continue;
    const g = clamp01((t - at) / dur);
    if (g >= 1) {
      v = to(t);
      continue;
    }
    const b = to(t);
    v = v.map(([x, y], i) => {
      const c = Math.abs(i / (NT - 1) - 0.5) * 2; // centre leads, ends follow
      const p = ease(clamp01(g * (1 + spread) - spread * c));
      return [lerp(x, b[i][0], p), lerp(y, b[i][1], p)] as Pt;
    });
  }
  return v;
};

// polyline with soft corners. Pins (3rd value) work as in poly(); r = corner radius.
export const soft = (v: ([number, number] | [number, number, number])[], r = 34): Pt[] => {
  const L = [0];
  for (let i = 1; i < v.length; i++) L.push(L[i - 1] + Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]));
  const us = v.map((p, i) => (p.length === 3 ? (p[2] as number) : L[i] / L[L.length - 1]));
  const out: [number, number, number][] = [[v[0][0], v[0][1], 0]];
  for (let i = 1; i < v.length - 1; i++) {
    const a = L[i] - L[i - 1];
    const b = L[i + 1] - L[i];
    const k = Math.min(r, a / 2, b / 2);
    const p0: Pt = [lerp(v[i][0], v[i - 1][0], k / Math.max(1e-6, a)), lerp(v[i][1], v[i - 1][1], k / Math.max(1e-6, a))];
    const p1: Pt = [lerp(v[i][0], v[i + 1][0], k / Math.max(1e-6, b)), lerp(v[i][1], v[i + 1][1], k / Math.max(1e-6, b))];
    const u0 = lerp(us[i], us[i - 1], k / Math.max(1e-6, a));
    const u1 = lerp(us[i], us[i + 1], k / Math.max(1e-6, b));
    for (let j = 0; j <= 8; j++) {
      const q = j / 8;
      const m = 1 - q;
      out.push([m * m * p0[0] + 2 * m * q * v[i][0] + q * q * p1[0], m * m * p0[1] + 2 * m * q * v[i][1] + q * q * p1[1], lerp(u0, u1, q)]);
    }
  }
  out.push([v[v.length - 1][0], v[v.length - 1][1], 1]);
  return poly(out);
};

// the same set with zero height: morph to flat(set, y) first, then to set, and a room rises straight out of the floor
export const flat = (r: Pt[], y: number) => r.map(([x]) => [x, y] as Pt);
export const spread01 = (n: number) => Array.from({ length: n }).map((_, i) => (n === 1 ? 0.5 : i / (n - 1)));
