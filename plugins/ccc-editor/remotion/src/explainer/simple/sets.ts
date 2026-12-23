// What the line can become. Every set is a polyline of NT points, so any set morphs into any other.
// Use them in a LineKey: { at, dur, to: (t) => room(...), spread: 0 }.
import { clamp01, lerp, NT, poly, Pt, rrectPts, soft } from "./core";

const U = Array.from({ length: NT }).map((_, i) => i / (NT - 1));
type V = ([number, number] | [number, number, number])[];

export const floor = (y = 1060) => poly([[-40, y], [1120, y]]);

// a rope that hangs (d > 0) or a hill that lifts (d < 0) around cx
export const sagY = (x: number, y: number, d: number, cx = 540, w = 330) => y + d * Math.exp(-Math.pow(Math.abs(x - cx) / w, 1.7));
export const sag = (y: number, d: number, cx = 540, w = 330) => U.map((u) => [-40 + u * 1160, sagY(-40 + u * 1160, y, d, cx, w)] as Pt);

// heartbeat running to the left; amp 0 = flatline
export const pulse = (t: number, y: number, amp: number) =>
  floor(y).map(([x]) => {
    const ph = (((x + t * 420) % 360) + 360) % 360;
    const b = (c: number, w: number, a: number) => a * Math.exp(-(((ph - c) / w) ** 2));
    return [x, y - (b(110, 18, 0.13) - b(168, 6, 0.2) + b(184, 9, 1) - b(204, 8, 0.36) + b(270, 26, 0.2)) * 150 * amp] as Pt;
  });

// a closed room standing on the floor (someone can be left outside on the left)
export const room = (x0: number, x1: number, top: number, y = 1060) => soft([[-40, y, 0], [x0, y, 0.2], [x0, top, 0.38], [x1, top, 0.6], [x1, y, 0.8], [x0 + 2, y, 1]], 40);
// a room whose left wall is open below doorY: draw a door there
export const doorRoom = (x0: number, x1: number, top: number, doorY: number, y = 1060) => soft([[-40, y, 0], [x0, y, 0.38], [x1, y, 0.62], [x1, top, 0.8], [x0, top, 0.93], [x0, doorY, 1]], 40);
// a box in the middle of the floor: machine, building, desk, stage
export const block = (x0: number, x1: number, top: number, y = 1060, r = 40) => soft([[-40, y, 0], [x0, y, 0.25], [x0, top, 0.4], [x1, top, 0.6], [x1, y, 0.75], [1120, y, 1]], r);
// one step up (level, authority, next stage)
export const step = (x: number, top: number, y = 1060) => soft([[-40, y, 0], [x, y, 0.55], [x, top, 0.62], [1120, top, 1]], 40);
// n stairs climbing to the right
export const stairs = (n: number, x0 = 180, x1 = 900, top = 560, y = 1060) => {
  const v: V = [[-40, y], [x0, y]];
  for (let i = 0; i < n; i++) {
    const yy = lerp(y, top, (i + 1) / n);
    v.push([lerp(x0, x1, i / n), yy], [lerp(x0, x1, (i + 1) / n), yy]);
  }
  v.push([1120, top]);
  return soft(v, 22);
};
// scale beam; angle in degrees, negative = left side heavier. beamEnd gives the hooks for the pans
export const beamEnd = (side: -1 | 1, angle: number, cx = 540, cy = 590, arm = 320): Pt => [cx + side * Math.cos((angle * Math.PI) / 180) * arm, cy + side * Math.sin((angle * Math.PI) / 180) * arm];
export const beam = (angle: number, cx = 540, cy = 590, arm = 320) => poly([beamEnd(-1, angle, cx, cy, arm), beamEnd(1, angle, cx, cy, arm)]);
// growth curve, g 0..1 = how much it has grown
export const curveAt = (u: number, g = 1): Pt => [130 + u * 820, 1040 - 380 * g * Math.pow(u, 1.9)];
export const curve = (g = 1) => U.map((u) => curveAt(u, g));
// a curve that falls
export const decline = (g = 1) => U.map((u) => [130 + u * 820, 620 + 400 * g * Math.pow(u, 1.6)] as Pt);
// ───Ω─── padlock shackle; put a rounded box under it. lift 0 = locked
export const shackle = (y: number, lift = 0, open = 0, r = 84) => {
  const top = y - 112 - 58 * lift;
  const a: V = Array.from({ length: 25 }).map((_, i) => [540 + Math.cos(Math.PI + (i / 24) * Math.PI) * r, top + Math.sin(Math.PI + (i / 24) * Math.PI) * r]);
  return poly([[-40, y], [540 - r, y], ...a, [540 + r, y - open * 74], [540 + r + open * 40, y], [1120, y]]);
};
// ───💡─── a bulb standing on the line
export const bulb = (cx = 540, y = 900, r = 165) => {
  const cy = y - r - 92;
  const a0 = 0.5 * Math.PI + 0.42;
  const v: V = [[-40, y], [cx - 60, y], [cx - 60, cy + Math.sin(a0) * r + 14]];
  for (let i = 0; i <= 40; i++) {
    const a = a0 + (i / 40) * (2 * Math.PI - 0.84);
    v.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  v.push([cx + 60, cy + Math.sin(a0) * r + 14], [cx + 60, y], [1120, y]);
  return soft(v, 24);
};
// ───🌀─── a tangle in the line: mess, confusion, complaint. loopAt is the same handwriting inside bubbles
export const loopAt = (p: number, t: number, turns = 5): Pt => {
  const th = p * turns * 2 * Math.PI + 0.6;
  const a = 0.62 + 0.38 * Math.sin(p * 17 + t * 0.7);
  return [Math.sin(th) * 0.3 * a, -Math.cos(th) * a * 0.86 + 0.24 * Math.sin(p * 11 - t * 0.9)];
};
export const tangle = (t: number, cx = 540, y = 760, w = 250, h = 190) =>
  U.map((u) => {
    if (u < 0.16) return [lerp(-40, cx - w, u / 0.16), y] as Pt;
    if (u > 0.84) return [lerp(cx + w, 1120, (u - 0.84) / 0.16), y] as Pt;
    const p = (u - 0.16) / 0.68;
    const env = Math.min(1, 1.25 * Math.pow(Math.sin(Math.PI * p), 0.7));
    const [a, b] = loopAt(p, t);
    return [cx - w + p * 2 * w + a * w * 1.5 * env, y + b * h * env] as Pt;
  });
// upper lid of an eye, open 0..1. Mirror it for the lower lid
export const lid = (open: number, y = 800, w = 400) => U.map((u) => [540 - w + u * 2 * w, y - 225 * open * Math.pow(Math.sin(Math.PI * u), 0.8)] as Pt);
// upper half of a pill or field centred at (540, y): give Thread mirrorY={y} for the lower half
export const pillTop = (w: number, h: number, y: number, r = Math.min(h / 2, 60)) => {
  const p = rrectPts(w, h, r); // starts at the left end of the top-left corner
  const n = p.length / 4;
  return poly([[540 - w / 2, y], ...p.slice(0, 2 * n).map(([a, b]) => [540 + a, y + b] as [number, number]), [540 + w / 2, y]]);
};

// waves that travel along the line: influence, impact, a message that arrives
export type Wave = { at: number; x0: number; dir: 1 | -1; a: number; v?: number; dur?: number };
export const waves = (list: Wave[]) => (t: number, x: number) =>
  list.reduce((s, h) => {
    const d = t - h.at;
    const T = h.dur ?? 1.6;
    if (d < 0 || d > T) return s;
    return s + h.a * Math.exp(-(((x - h.x0 - h.dir * (h.v ?? 470) * d) / 74) ** 2)) * clamp01(d / 0.2) * clamp01((T - d) / 0.4);
  }, 0);
