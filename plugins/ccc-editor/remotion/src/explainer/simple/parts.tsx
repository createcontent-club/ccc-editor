// Small drawn parts. All of them take their paint from the theme.
import { icons } from "lucide-react";
import { bubble, circle, Pt, toD } from "./core";
import { loopAt } from "./sets";
import { STROKE } from "./Stage";
import { useTheme } from "./theme";

const lift = "drop-shadow(0 12px 18px rgba(28,38,58,0.13))";

// an outlined object; level 0..1 fills it (ink or accent)
export const Shape: React.FC<{ pts: Pt[]; level?: number; tone?: "ink" | "accent"; lifted?: boolean; o?: number }> = ({ pts, level = 0, tone = "ink", lifted = true, o = 1 }) => {
  const th = useTheme();
  const d = toD(pts);
  const p = `url(#${tone === "ink" ? "ol-solid" : "ol-solid-accent"})`;
  return (
    <g opacity={o} style={lifted && th.shadow > 0 ? { filter: lift } : undefined}>
      <path d={d} fill="url(#ol-glass)" stroke={th.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      {level > 0.01 ? <path d={d} fill={p} stroke={p} strokeWidth={STROKE} strokeLinejoin="round" opacity={level} /> : null}
    </g>
  );
};

// any icon from lucide.dev by its PascalCase name
export const Icon: React.FC<{ n: string; x?: number; y?: number; size: number; stroke: string; fill?: string; w?: number; o?: number; rot?: number }> = ({ n, x = 0, y = 0, size, stroke, fill = "none", w = STROKE, o = 1, rot = 0 }) => {
  const Glyph = (icons as unknown as Record<string, React.ElementType>)[n];
  if (!Glyph) throw new Error(`no lucide icon called "${n}"`);
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} opacity={o}>
      <Glyph x={-size / 2} y={-size / 2} size={size} color={stroke} fill={fill} strokeWidth={(w * 24) / size} />
    </g>
  );
};

export const Txt: React.FC<{ x?: number; y?: number; size: number; fill?: string; o?: number; anchor?: "start" | "middle" | "end"; w?: number; ls?: string; children: React.ReactNode }> = ({ x = 0, y = 0, size, fill, o = 1, anchor = "middle", w = 800, ls = "-0.03em", children }) => {
  const th = useTheme();
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontFamily={th.font} fontWeight={w} fontSize={size} fill={fill ?? th.ink} opacity={o} letterSpacing={ls} style={{ fontVariantNumeric: "tabular-nums" }}>
      {children}
    </text>
  );
};

// speech bubble with the tail pointing down at (x, y): put (x, y) just above a head
const BUB = bubble(250, 150, 36, 0, 0, 112);
export const Bubble: React.FC<{ x: number; y: number; p: number; s?: number; o?: number; children?: React.ReactNode }> = ({ x, y, p, s = 1, o = 1, children }) =>
  p <= 0.02 ? null : (
    <g transform={`translate(${x} ${y}) scale(${s * (0.6 + 0.4 * p)}) translate(0 -112)`} opacity={Math.min(1, p * 1.6) * o}>
      <Shape pts={BUB} />
      {children}
    </g>
  );

// the accent disc: a reward, a coin, an idea, a notification. Optional icon inside
const DISC = circle(1);
export const Disc: React.FC<{ x: number; y: number; r: number; icon?: string; iconO?: number; o?: number; glow?: number; ground?: number }> = ({ x, y, r, icon, iconO = 1, o = 1, glow = 0, ground }) => {
  const th = useTheme();
  if (r <= 0.5 || o <= 0.01) return null;
  return (
    <g opacity={o}>
      {ground !== undefined && th.shadow > 0 ? <ellipse cx={x} cy={ground + 3} rx={r * 1.15} ry={Math.max(4, r * 0.2)} fill="url(#ol-shadow)" opacity={Math.max(0, 1 - (ground - y - r) / 160)} /> : null}
      {glow > 0.01 ? <circle cx={x} cy={y} r={r * 3.4} fill="url(#ol-glow)" opacity={glow} /> : null}
      <path d={toD(DISC.map(([a, b]) => [x + a * r, y + b * r] as Pt))} fill="url(#ol-solid-accent)" />
      {icon && iconO > 0.01 ? <Icon n={icon} x={x} y={y} size={r * 1.12} stroke={th.onAccent} o={iconO} /> : null}
    </g>
  );
};

// a scribble: something said badly, a complaint, a mess. `draw` 0..1
export const Scribble: React.FC<{ t: number; w?: number; h?: number; draw?: number; color?: string; o?: number }> = ({ t, w = 160, h = 62, draw = 1, color, o = 1 }) => {
  const th = useTheme();
  const pts = Array.from({ length: 150 }).map((_, i) => {
    const u = i / 149;
    const [a, b] = loopAt(u, t * 1.6, 5);
    return [(u - 0.5) * w * 0.84 + a * w * 0.42, b * h * 0.55] as Pt;
  });
  return <path d={toD(pts, false)} fill="none" stroke={color ?? th.ink} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} opacity={draw > 0.01 ? o : 0} />;
};

// numbered progress for lists ("number one...")
export const Tracker: React.FC<{ on: number[]; done: number[]; o: number; y?: number }> = ({ on, done, o, y = 350 }) => {
  const th = useTheme();
  if (o <= 0.01) return null;
  const W = on.map((v) => 60 + 52 * v);
  let x = 540 - (W.reduce((a, b) => a + b, 0) + 22 * (W.length - 1)) / 2;
  return (
    <g opacity={o}>
      {W.map((w, i) => {
        const x0 = x;
        x += w + 22;
        const lit = on[i] > 0.5;
        const past = done[i] > 0.5;
        return (
          <g key={i}>
            <rect x={x0} y={y - 30} width={w} height={60} rx={30} fill={th.accent} fillOpacity={on[i]} stroke={lit || past ? th.accent : th.ink} strokeOpacity={lit || past ? 1 : 0.4} strokeWidth={4} />
            <Txt x={x0 + w / 2} y={y + 2} size={31} fill={lit ? th.onAccent : past ? th.accent : th.ink} o={lit || past ? 1 : 0.6}>
              {i + 1}
            </Txt>
          </g>
        );
      })}
    </g>
  );
};
