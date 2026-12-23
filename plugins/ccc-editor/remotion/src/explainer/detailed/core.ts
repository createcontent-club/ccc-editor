// Time. Everything is a value between two words; nothing here knows about pictures.
export type Ease = (x: number) => number;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const E = {
  lin: ((x) => x) as Ease,
  io: ((x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)) as Ease, // from A to B
  settle: ((x) => 1 - Math.pow(1 - x, 3) * (1 + 0.6 * x)) as Ease, // arrives and stays, no bounce
  in: ((x) => x * x * x) as Ease, // falls away
};
// 0 → 1, starting at `at`
export const prog = (t: number, at: number, d = 0.5, e: Ease = E.io) => e(clamp01((t - at) / Math.max(0.001, d)));
// something arrives (0 → 1) / leaves (1 → 0)
export const on = (t: number, at: number, d = 0.45) => prog(t, at, d, E.settle);
export const off = (t: number, at: number, d = 0.3) => 1 - prog(t, at, d, E.io);
// a soft accent on a word: 0 → 1 → 0. Multiply by 0.03–0.05 for scale, or feed it to `glow`
export const bump = (t: number, at: number, up = 0.16, down = 0.4) => (t < at ? 0 : prog(t, at, up, E.settle) * (1 - prog(t, at + up, down, E.io)));
// one value through a whole scene: start value, then [time, target, duration, ease]
export type Key = [at: number, to: number, d?: number, e?: Ease];
export const track = (t: number, v0: number, keys: Key[]) => {
  let v = v0;
  for (const [at, to, d = 0.5, e = E.io] of keys) if (t > at) v = lerp(v, to, e(clamp01((t - at) / d)));
  return v;
};
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
// 846700 → "847K", 40500000 → "40.5M"
export const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 || n % 1e6 >= 5e4 ? 1 : 0).replace(/\.0$/, "")}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : fmt(n));
