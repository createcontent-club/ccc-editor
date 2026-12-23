// The cast. One rigged pictogram person with IK arms and legs, drawn from soft joints (no elbows with corners).
// level 1 = solid, 0 = outline; anything between = the fill rises or drains inside the body.
import { clamp01, E, lerp, prog } from "./core";
import { useTheme } from "./theme";

const UA = 78;
const LA = 76;
const UL = 95.4;
const LL = 95.4;
const FIG_H = 455; // head top → feet at scale 1

// pose = [handL x,y, handR x,y, lean°, head x, bendL, bendR]  (hands relative to the hip)
const ik = (sx: number, sy: number, hx: number, hy: number, l1: number, l2: number, bend: number) => {
  const dx = hx - sx;
  const dy = hy - sy;
  const d = Math.min(l1 + l2 - 0.5, Math.max(12, Math.hypot(dx, dy)));
  const a = Math.atan2(dy, dx);
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const b = a + bend * Math.acos(c);
  // joints are curves, not corners
  const k: [number, number] = [sx + l1 * Math.cos(b), sy + l1 * Math.sin(b)];
  const e: [number, number] = [sx + d * Math.cos(a), sy + d * Math.sin(a)];
  const at = (p: [number, number], q: number) => `${(k[0] + (p[0] - k[0]) * q).toFixed(1)},${(k[1] + (p[1] - k[1]) * q).toFixed(1)}`;
  return `M${sx},${sy}L${at([sx, sy], 0.5)}Q${k[0].toFixed(1)},${k[1].toFixed(1)} ${at(e, 0.5)}L${e[0].toFixed(1)},${e[1].toFixed(1)}`;
};

const CROWN = "M-42,0H42L50,-48L24,-24L0,-62L-24,-24L-50,-48Z";
export type CrownKey = [at: number, on: boolean, fall?: -1 | 0 | 1]; // off: 0 = fades, -1/1 = tumbles off to that side
export type Tone = "ink" | "accent" | "mute";

// pose = [handL x,y, handR x,y, lean°, head x, bendL, bendR], hands relative to the hip
export const POSE = {
  stand: [-76, 18, 76, 18, 0, 0, 1, -1],
  proud: [-52, -8, 52, -8, 0, 0, 1, -1], // hands on hips
  talkR: [-72, 14, 128, -176, 3, 5, 1, 1],
  talkBoth: [-122, -150, 122, -150, 0, 0, -1, 1],
  thumbR: [-72, 14, 168, -150, 4, 5, 1, 1],
  giveR: [-66, 10, 196, -118, 6, 6, 1, 1],
  shrug: [-142, -118, 142, -118, 0, 7, -1, 1],
  pushR: [120, -128, 196, -132, 9, 8, -1, 1],
  braceL: [-196, -128, -92, -112, -13, -8, -1, -1],
  reachL: [-190, -86, 70, 12, -7, -7, -1, -1],
  earL: [-50, -208, 72, 14, -8, -9, -1, -1],
  shock: [-44, -232, 44, -232, 2, 0, -1, 1],
  cover: [-19, -201, 19, -201, 4, 3, -1, 1],
  peek: [-19, -201, 74, -30, -6, -5, -1, -1],
  cheer: [-120, -262, 120, -262, 0, 0, -1, 1],
} satisfies Record<string, number[]>;

// mirror a pose left <-> right
export const flip = (p: number[]) => [-p[2], p[3], -p[0], p[1], -p[4], -p[5], -p[7], -p[6]];

export const Person: React.FC<{
  id: string;
  t: number;
  x: number;
  y?: number; // floor
  s?: number;
  pose: number[];
  level?: number;
  splitX?: number; // solid only left of this local x (for the "which one?" scan)
  tone?: Tone;
  rise?: number; // 0 = inside the floor line, 1 = standing
  walk?: number; // 0..1
  crown?: CrownKey[];
  coin?: number; // 0..1 badge on the chest
  coinLit?: number;
  opacity?: number;
  halo?: number;
  kid?: number; // 0..1 toddler proportions
  badge?: number; // 0..1 accent disc on the chest
  front?: number; // arms cross the body: separate them with a thin gap
  squash?: number;
  rot?: number;
}> = ({ id, t, x, y = 1060, s = 1, pose, level = 1, splitX, tone = "ink", rise = 1, walk = 0, crown = [], coin = 0, coinLit = 0, opacity = 1, halo = 1, kid = 0, badge = 0, front = 0, squash = 0, rot = 0 }) => {
  const th = useTheme();
  if (rise <= 0.002 || opacity <= 0.01) return null;
  const { bg, accent } = th;
  const ink = `url(#ol-${tone})`;
  const line = tone === "accent" ? accent : th.ink;
  const HR = 41 * (1 + 0.62 * kid); // head
  const HY = -206 - 22 * kid;
  const [hlx, hly, hrx, hry, lean, hdx, bl, br] = pose;
  const br8 = Math.sin(t * 1.9 + x * 0.004);
  const ph = x * 0.045;
  const sw = Math.sin(ph) * walk;
  const footL = [-31 + 46 * sw, 190 - Math.max(0, Math.cos(ph)) * 26 * walk];
  const footR = [31 - 46 * sw, 190 - Math.max(0, -Math.cos(ph)) * 26 * walk];
  const legs = [ik(-25, 0, footL[0], footL[1], UL, LL, -0.6), ik(25, 0, footR[0], footR[1], UL, LL, 0.6)];
  const arms = [ik(-54, -130, hlx - 26 * sw, hly + br8 * 3, UA, LA, bl), ik(54, -130, hrx + 26 * sw, hry - br8 * 3, UA, LA, br)];
  const torso = "M-48,-130L48,-130L29,-4L-29,-4Z";
  const o = 5 / s; // outline width, constant on screen
  const L = clamp01(level);
  const cutTop = L > 0.995 ? -400 : lerp(212, -300, L);
  const headX = hdx;
  const upper = `rotate(${lean + br8 * 0.5})`;

  // solid: plain shapes; arms get a thin gap when they cross the body
  const solid = (
    <g fill={ink} stroke={ink} strokeLinecap="round" strokeLinejoin="round">
      {legs.map((d, i) => (
        <path key={i} d={d} fill="none" strokeWidth={36} />
      ))}
      <g transform={upper}>
        <path d={torso} strokeWidth={28} />
        <circle cx={headX} cy={HY} r={HR} stroke="none" />
        {front > 0.01 ? arms.map((d, i) => <path key={`c${i}`} d={d} fill="none" stroke={bg} strokeWidth={27 + 14 * front} />) : null}
        {arms.map((d, i) => (
          <path key={i} d={d} fill="none" strokeWidth={28} />
        ))}
      </g>
    </g>
  );
  // hollow: the outline of the same silhouette (outer minus inner, through a mask)
  const layer = (c: string, k: number) => (
    <g fill={c} stroke={c} strokeLinecap="round" strokeLinejoin="round">
      {legs.map((d, i) => (
        <path key={i} d={d} fill="none" strokeWidth={36 - k} />
      ))}
      <g transform={upper}>
        <path d={torso} strokeWidth={28 - k} />
        <circle cx={headX} cy={HY} r={HR - k / 2} stroke="none" />
        {arms.map((d, i) => (
          <path key={i} d={d} fill="none" strokeWidth={28 - k} />
        ))}
      </g>
    </g>
  );
  const hollowOn = L < 0.995 || splitX !== undefined;
  const sink = (1 - rise) * (FIG_H + 40);

  // crown: last event wins; it drops on, or tumbles off
  let cr = null;
  const ev = crown.filter(([at]) => t >= at);
  if (ev.length) {
    const [at, on, dir = 1] = ev[ev.length - 1];
    if (on) {
      const p = 1;
      const fall = (1 - prog(t, at, 0.5, E.out)) * -70;
      cr = (
        <g transform={`${upper} translate(${headX} ${HY - HR - 3 + fall}) scale(${lerp(1.35, 1, clamp01(p))} ${lerp(0.7, 1, p)})`} opacity={clamp01((t - at) / 0.25)}>
          <path d={CROWN} fill={accent} stroke={accent} strokeWidth={8} strokeLinejoin="round" />
        </g>
      );
    } else if (dir === 0) {
      const q = clamp01((t - at) / 0.4);
      if (q < 1)
        cr = (
          <g transform={`${upper} translate(${headX} ${-250 - 40 * q})`} opacity={1 - q}>
            <path d={CROWN} fill={accent} stroke={accent} strokeWidth={8} strokeLinejoin="round" />
          </g>
        );
    } else {
      const u = t - at;
      const yy = Math.min(140, -250 - 160 * u + 900 * u * u); // lands upside down on its tips, on the floor line
      const landed = yy >= 139;
      const op = 1 - clamp01((u - 0.9) / 0.4);
      if (op > 0)
        cr = (
          <g transform={`translate(${headX + dir * Math.min(1, u / 0.75) * 165} ${yy}) rotate(${landed ? dir * 180 : dir * Math.min(180, u * 250)})`} opacity={op}>
            <path d={CROWN} fill="none" stroke={accent} strokeWidth={6} strokeLinejoin="round" />
          </g>
        );
    }
  }

  return (
    <g opacity={opacity}>
      {th.shadow > 0 ? <ellipse cx={x} cy={y + 3} rx={120 * s * rise} ry={15 * s} fill="url(#ol-shadow)" opacity={th.shadow} /> : null}
      {halo > 0 && L > 0.05 && rise > 0.5 ? <ellipse cx={x} cy={y - 240 * s} rx={330 * s} ry={380 * s} fill="url(#ol-halo)" opacity={0.75 * L * halo * rise} /> : null}
      <defs>
        <clipPath id={`${id}-floor`}>
          <rect x={-400} y={-900} width={800} height={900 + 209} />
        </clipPath>
        <clipPath id={`${id}-lvl`}>
          {splitX === undefined ? <rect x={-400} y={cutTop} width={800} height={700} /> : <rect x={-400} y={-400} width={400 + splitX} height={900} />}
        </clipPath>
        {hollowOn ? (
          <mask id={`${id}-ring`} maskUnits="userSpaceOnUse" x={-400} y={-400} width={800} height={900}>
            {layer("#fff", 0)}
            {layer("#000", 2 * o)}
          </mask>
        ) : null}
      </defs>
      <g transform={`translate(${x} ${y - 209 * s}) scale(${s})`}>
        <g clipPath={rise > 0.995 ? undefined : `url(#${id}-floor)`}>
          <g transform={`translate(0 ${sink}) rotate(${rot} 0 200) translate(0 ${200 * squash}) scale(${1 + 0.25 * squash} ${1 - squash})`}>
            {hollowOn && opacity > 0.98 ? layer(th.body, 2) : null}
            {hollowOn ? <rect x={-400} y={-400} width={800} height={900} fill={line} mask={`url(#${id}-ring)`} /> : null}
            <g clipPath={`url(#${id}-lvl)`}>{solid}</g>
            {badge > 0.01 ? <circle cy={-84} r={30 * badge} fill={accent} transform={upper} /> : null}
            {coin > 0.01 ? (
              <g transform={`${upper} translate(0 -84) scale(${coin})`}>
                <circle r={33} fill={coinLit > 0.5 ? accent : bg} stroke={coinLit > 0.5 ? bg : line} strokeWidth={5} />
                <text textAnchor="middle" y={15} fontFamily={th.font} fontWeight={800} fontSize={42} fill={coinLit > 0.5 ? bg : line}>
                  $
                </text>
              </g>
            ) : null}
          </g>
        </g>
        <g transform={`translate(0 ${sink})`}>{cr}</g>
      </g>
    </g>
  );
};
