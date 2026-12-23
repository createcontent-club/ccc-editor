// "One loud teammate" (42.6 s). A finished video, for how it is put together: never reuse its story, scenes or rope and ball. Works in light and dark.
// THE IDEA: the accent disc is the reward (your attention). Whoever gets it, grows.
// CAST: solid ink = the one who complains. White = the team. Accent = YOU, the leader.
// THE LINE: a rope the team stands on → floor → the machine → floor → a tangle → a bulb → the rope again,
// this time it lifts everyone → the Follow button → frame one.
import { BRAND, SECONDS, T } from './voice';
import { Bubble, Disc, E, FLOOR_Y as FL, Icon, Key, LineKey, POSE as P, Person, Pt, STROKE, Scribble, Shape, Stage, Thread, Txt, VKey, block, bulb, circle, clamp01, flat, flip, floor, hit, lerp, lineAt, pillTop, prog, sag, sagY, tangle, toD, track, vtrack } from 'ccc-explainer-simple';

const th = BRAND, END = SECONDS;

// ---------- key times: always words, never typed seconds -----------------------------------------
const K = {
  neg: T('w4'),
  pull: T('w6'),
  you: T('w12') - 0.1,
  not: T('w17'),
  prob: T('w19'),
  box: T('w21') - 0.2,
  press: T('w30'),
  pay: T('w32'),
  again: T('w34'),
  ask: T('w36') - 0.1,
  comp: T('w38'),
  give: [T('w44'), T('w45'), T('w46')],
  kid: T('w48'),
  back: T('w51'),
  blind: T('w54'),
  fix: T('w58'),
  next: T('w62'),
  ack: T('w67'),
  say: T('w70'),
  sol: T('w83'),
  mess: T('w86') - 0.1,
  shut: T('w92'),
  build: T('w98'),
  light: T('w102'),
  focus: T('w104') - 0.05,
  change: T('w111'),
  reinf: T('w115'),
  cta: T('w118') - 0.35,
};

// ---------- the line ---------------------------------------------------------------------------------
const ROPE = 930;
const DEPTH: Key[] = [
  [K.neg - 0.1, 34, 0.6, E.settle],
  [K.pull, 176, 0.95, E.io],
];
const depth1 = (t: number) => track(t, 0, DEPTH) + (t > K.pull ? 7 * Math.sin((t - K.pull) * 3.4) : 0);
const depth2 = (t: number) => track(t, 120, [[K.change + 0.05, -190, 1.35, E.io]]) + 5 * Math.sin(t * 2.4);
const BASE2 = 1000;
const MACHINE = block(600, 960, 520, FL, 26);
const PILL = { w: 620, h: 168, y: 880 };
const L = (at: number, dur: number, to: (t: number) => Pt[], spread = 0): LineKey => ({ at, dur, to, spread });
const LINE: LineKey[] = [
  L(K.you, 0.6, () => floor(FL)),
  L(K.box - 0.35, 0.3, () => flat(MACHINE, FL)),
  L(K.box, 0.85, () => MACHINE),
  L(K.ask - 0.2, 0.55, () => flat(MACHINE, FL)),
  L(K.ask + 0.35, 0.2, () => floor(FL)),
  L(K.mess, 0.9, (t) => tangle(t)),
  L(K.build - 0.15, 1.05, () => bulb(), 0.2),
  L(K.focus - 0.1, 0.8, (t) => sag(BASE2, depth2(t))),
  L(K.cta - 0.05, 0.45, () => floor(PILL.y)),
  L(K.cta + 0.35, 0.6, () => pillTop(PILL.w, PILL.h, PILL.y)),
  L(END - 0.86, 0.24, () => pillTop(PILL.w, 1, PILL.y)),
  L(END - 0.64, 0.28, () => floor(ROPE)),
];

// ---------- the team: five people on the rope, first and last scene ----------------------------------
const SPOT = [172, 356, 540, 724, 908];
const slope = (x: number, y: number, d: number) => (Math.atan((sagY(x + 4, y, d) - sagY(x - 4, y, d)) / 8) * 180) / Math.PI;
const WOBBLE = [-138, -150, 138, -150, 0, 0, -1, 1];
const Crew: React.FC<{ t: number; part: "open" | "close" | "loop" }> = ({ t, part }) => {
  const open = part === "open";
  const loop = part === "loop";
  const y0 = open || loop ? ROPE : BASE2;
  const d = open ? depth1(t) : loop ? 0 : depth2(t);
  const s = 0.68;
  return (
    <>
      {[0, 1, 3, 4, 2].map((i) => {
        const x0 = SPOT[i];
        const k = i - 2;
        const mid = k === 0;
        if (mid && open && t > K.you) return null; // he goes on as S
        const x = x0 - k * 7 * clamp01(d / 176) - k * 26 * clamp01(-d / 60);
        const y = sagY(x, y0, d);
        const rise = open ? 1 - prog(t, K.you - 0.1, 0.4, E.in) : loop ? prog(t, END - 0.58 + Math.abs(k) * 0.02, 0.48, E.settle) : prog(t, K.focus + 0.35 + Math.abs(k) * 0.07, 0.55, E.settle) * (1 - prog(t, K.cta - 0.2, 0.4, E.in));
        const slip = open ? prog(t, K.pull + 0.1 + Math.abs(k) * 0.05, 0.6, E.settle) : 0;
        const joy = open || loop ? 0 : prog(t, T('w116') - 0.1 + Math.abs(k) * 0.12, 0.6, E.settle);
        const pose = vtrack(t, P.stand, []).map((v, j) => lerp(lerp(v, WOBBLE[j], slip), P.cheer[j], joy));
        if (slip > 0) {
          pose[1] += 26 * Math.sin(t * 3.1 + i) * slip;
          pose[3] += 26 * Math.sin(t * 3.1 + i + 2) * slip;
          pose[5] += 6 * Math.sign(-k) * slip;
          // the arm next to him stays down, only the outer one swings
          const inner = k < 0 ? 2 : 0;
          if (Math.abs(k) === 1) {
            pose[inner] = lerp(pose[inner], P.stand[inner], slip);
            pose[inner + 1] = lerp(pose[inner + 1], P.stand[inner + 1], slip);
            pose[k < 0 ? 7 : 6] = lerp(pose[k < 0 ? 7 : 6], P.stand[k < 0 ? 7 : 6], slip);
          }
        }
        const lvl = mid ? (open ? prog(t, K.neg - 0.25, 0.5, E.settle) : loop ? 0 : 1 - prog(t, T('w113'), 0.7)) : 0;
        const dim = part === "close" ? track(t, 0.34, [[T('w109'), 1, 0.8]]) : 1;
        const lean = slope(x, y0, d) * 0.9;
        return <Person key={i} id={`${part}${i}`} t={t} x={x} y={y} s={mid && open ? track(t, s, [[K.neg - 0.25, 0.78, 0.6, E.settle]]) : s} pose={mid && open ? P.proud : pose} level={lvl} rot={lean} rise={rise} opacity={mid ? 1 : dim} halo={0} badge={part === "close" ? prog(t, K.reinf + 0.42 + Math.abs(k) * 0.12, 0.35, E.settle) : 0} />;
      })}
    </>
  );
};

// ---------- S: the one who complains, and YOU ----------------------------------------------------------
const sX = (t: number) =>
  track(t, 540, [
    [K.prob - 0.35, 380, 0.7],
    [K.box - 0.1, 320, 0.7],
    [K.ask, 290, 0.6],
    [K.kid, 330, 0.6],
    [K.back + 0.1, 290, 0.6],
    [K.say - 0.2, 190, 0.8],
  ]);
const sS = (t: number) =>
  track(t, 0.78, [
    [K.you, 1.14, 0.75],
    [T('w15') - 0.1, 1.22, 1.1],
    [K.prob - 0.35, 1.0, 0.7],
    [K.ask, 0.8, 0.6],
    [K.give[0] + 0.45, 0.9, 0.5, E.settle],
    [K.give[1] + 0.45, 1.0, 0.5, E.settle],
    [K.give[2] + 0.45, 1.12, 0.5, E.settle],
    [K.kid, 0.74, 0.65],
    [K.back + 0.15, 0.9, 0.7],
    [T('w53') - 0.05, 1.0, 0.9],
    [K.blind + 0.55, 1.07, 0.4, E.settle],
    [K.blind + 0.95, 1.18, 0.4, E.settle],
    [K.fix + 0.45, 0.8, 0.8],
    [K.say - 0.2, 0.74, 0.8],
  ]);
const LEVER = (t: number) => Math.max(...[K.press, K.again + 0.02, T('w35') + 0.12].map((a) => prog(t, a - 0.12, 0.2, E.out) * (1 - prog(t, a + 0.12, 0.28))));
const leverKnob = (t: number): Pt => [506, 752 + 62 * LEVER(t)];
const S_POSE: VKey[] = [
  [K.not - 0.15, P.shrug, 0.6, E.settle],
  [K.prob, P.stand, 0.5, E.settle],
  [K.ask, P.stand, 0.4, E.settle],
  [K.comp, P.talkBoth, 0.5, E.settle],
  [T('w42'), P.stand, 0.5, E.settle],
  [K.kid, P.cheer, 0.5, E.settle],
  [K.back, P.talkBoth, 0.5, E.settle],
  [K.blind + 0.3, P.proud, 0.5, E.settle],
  [K.fix + 0.5, P.stand, 0.6, E.settle],
  [T('w65'), P.talkBoth, 0.5, E.settle],
  [T('w69'), P.stand, 0.6, E.settle],
];
const S_LEVEL: Key[] = [
  [K.not - 0.05, 0, 0.7],
  [K.comp, 1, 0.55, E.settle],
];
const yX = (t: number) => track(t, 770, [[K.say - 0.2, 470, 0.9]]);
const Y_POSE: VKey[] = [
  [T('w41'), P.shrug, 0.5, E.settle],
  [K.give[0] - 0.2, flip(P.giveR), 0.35, E.settle],
  [K.kid, P.stand, 0.5, E.settle],
  [K.back + 0.1, flip(P.giveR), 0.5, E.settle],
  [K.blind - 0.1, P.cover, 0.5, E.settle],
  [K.fix + 0.35, P.proud, 0.55, E.settle],
  [K.ack - 0.1, P.earL, 0.5, E.settle],
  [K.say, P.stand, 0.6, E.settle],
  [T('w74'), P.talkR, 0.5, E.settle],
];
const S_AND_YOU: React.FC<{ t: number }> = ({ t }) => {
  const s = sS(t);
  const pose = vtrack(t, P.proud, S_POSE);
  // on the lever: the hand really holds it
  const hold = prog(t, K.press - 0.75, 0.55, E.settle) * (1 - prog(t, K.ask - 0.1, 0.35));
  if (hold > 0) {
    const [kx, ky] = leverKnob(t);
    pose[2] = lerp(pose[2], (kx - sX(t)) / s, hold);
    pose[3] = lerp(pose[3], (ky - (FL - 209 * s)) / s, hold);
    pose[7] = lerp(pose[7], 1, hold);
    pose[4] += 4 * hold;
    pose[5] += 6 * hold;
  }
  const kid = track(t, 0, [[K.kid, 1, 0.65], [K.back + 0.1, 0, 0.6]]);
  const fuss = kid * Math.sin(t * 7);
  pose[1] += 34 * fuss;
  pose[3] -= 34 * fuss;
  pose[4] += 2.5 * fuss;
  const talkS = prog(t, K.comp, 0.3) * (1 - prog(t, T('w43'), 0.3)) + prog(t, K.back + 0.5, 0.3) * (1 - prog(t, K.blind + 0.2, 0.3)) + prog(t, T('w65'), 0.3) * (1 - prog(t, T('w69'), 0.3));
  pose[1] += 14 * Math.sin(t * 4.4) * talkS;
  pose[3] += 14 * Math.sin(t * 4.4 + 1.6) * talkS;
  const yp = vtrack(t, P.stand, Y_POSE);
  const talkY = prog(t, T('w74'), 0.3) * (1 - prog(t, K.mess - 0.1, 0.3));
  yp[3] += 12 * Math.sin(t * 4.2) * talkY;
  yp[5] += 5 * Math.sin(t * 5) * prog(t, K.ack + 0.2, 0.2) * (1 - prog(t, K.say, 0.2)); // a small nod
  const gone = prog(t, K.mess - 0.15, 0.4, E.in);
  const team = (i: number) => prog(t, T('w73') + i * 0.1, 0.5, E.settle) * (1 - gone);
  return (
    <>
      {[694, 818, 942].map((x, i) => {
        const up = i === 1 ? prog(t, T('w84') - 0.1, 0.5, E.settle) : 0;
        const p = P.stand.map((v, j) => lerp(v, [-72, 14, 96, -262, 0, 0, 1, 1][j], up));
        p[5] = lerp(-6, 0, up);
        return <Person key={i} id={`t${i}`} t={t} x={x} s={0.56} pose={p} level={0} rise={team(i)} halo={0} />;
      })}
      <Person id="you" t={t} x={yX(t)} s={0.86} tone="accent" pose={yp} rise={prog(t, K.ask + 0.25, 0.55, E.settle) * (1 - gone)} front={track(t, 0, [[K.blind, 1, 0.2], [K.fix + 0.35, 0, 0.2]])} halo={0.8} />
      {t > K.you ? <Person id="s" t={t} x={sX(t)} s={s} y={lineTop(t)} pose={pose} level={track(t, 1, S_LEVEL)} rise={1 - gone} kid={kid} halo={0} /> : null}
    </>
  );
};
// in the first half second of his solo the rope is still springing back
const lineTop = (t: number) => (t < K.you + 0.7 ? lerp(sagY(540, ROPE, depth1(t)), FL, prog(t, K.you, 0.6)) : FL);

// ---------- the machine: press → reward → press again ---------------------------------------------------
const Machine: React.FC<{ t: number }> = ({ t }) => {
  const o = prog(t, K.box + 0.55, 0.4) * (1 - prog(t, K.ask - 0.35, 0.25));
  if (o <= 0.01) return null;
  const [kx, ky] = leverKnob(t);
  const loop = prog(t, T('w26') - 0.1, 0.9);
  const turn = 360 * (prog(t, K.press, 0.6) + prog(t, K.again, 0.5) + prog(t, T('w35'), 0.5));
  return (
    <g opacity={o}>
      <path d={`M600,786L${kx},${ky}`} stroke={th.ink} strokeWidth={9} strokeLinecap="round" />
      <circle cx={kx} cy={ky} r={17} fill={th.ink} />
      {/* the chute */}
      <path d="M600,1060V984H630A38,38 0 0 1 668,1022V1060Z" fill="url(#ol-solid)" />
      <Shape pts={circle(112).map(([x, y]) => [x + 780, y + 716] as Pt)} />
      {/* behaviour → reward → behaviour: the loop around the window */}
      <g transform={`rotate(${turn} 780 716)`} fill="none" stroke={th.accent} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M780,570A146,146 0 1 1 640,674" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - loop} opacity={loop > 0.01 ? 1 : 0} />
        <path d="M618,694L640,672L664,692" opacity={prog(t, T('w27') + 0.1, 0.25)} />
      </g>
    </g>
  );
};

// ---------- the reward ----------------------------------------------------------------------------------
const roll = (t: number, at: number, from: number, to: number, d: number) => lerp(from, to, prog(t, at, d, E.io));
const ICONS = ["Eye", "Zap", "ThumbsUp"];
const Rewards: React.FC<{ t: number }> = ({ t }) => {
  const out: React.ReactNode[] = [];
  // 1. "the real trouble": the reward rolls in, then climbs into the machine
  if (t > K.prob - 0.6 && t < K.ask + 0.2) {
    const inn = prog(t, K.prob - 0.55, 0.85, E.settle);
    const up = prog(t, K.box + 0.05, 0.8);
    const r = lerp(76, 58, up) * (1 + 0.09 * hit(t, T('w20'), 0.1, 0.4));
    const leave = prog(t, K.ask - 0.4, 0.3);
    const next = [K.pay - 0.2, T('w35') - 0.33, T('w35') + 0.05].reduce((v, a) => v + prog(t, a, 0.14, E.in) * (1 - prog(t, a + 0.16, 0.3, E.settle)), 0); // one drops out, the next one loads
    out.push(<Disc key="big" x={lerp(lerp(1200, 730, inn), 780, up)} y={lerp(FL - r, 716, up) + 40 * next} r={r * (1 - leave) * (1 - next)} glow={0.9 * hit(t, T('w20'), 0.15, 0.9)} ground={up < 0.02 ? FL : undefined} />);
  }
  // 2. three rewards roll out, then become what a complaint gets: eyes, energy, approval
  const shots = [K.pay - 0.05, T('w35') - 0.18, T('w35') + 0.2];
  shots.forEach((at, i) => {
    if (t < at || t > K.back + 1.2) return;
    const rest = 430 + i * 68;
    const wait = 500 + i * 74;
    const g = K.give[i];
    const fly = prog(t, g - 0.32, 0.62);
    const s = sS(t);
    const home: Pt = [sX(t) + (i - 1) * 118, FL - 470 * s - (i === 1 ? 104 : 66)];
    let x = roll(t, at, 628, rest, 0.5);
    x = lerp(x, wait, prog(t, K.ask + 0.1, 0.6));
    const r0 = 31;
    let y = FL - r0;
    x = lerp(x, home[0], fly);
    y = lerp(y, home[1], fly) - 120 * Math.sin(Math.PI * fly) * (1 - fly * 0.4);
    let r = lerp(r0, 48, fly);
    // kid: the rewards drop and become toys
    const toy = prog(t, K.kid + i * 0.06, 0.55);
    const toyX = [150, 500, 596][i];
    r = lerp(r, 42, toy);
    x = lerp(x, toyX, toy);
    y = lerp(y, FL - r, toy) - 26 * Math.sin(Math.PI * clamp01((t - K.kid - 0.6 - i * 0.06) / 0.4));
    // and he takes them all
    const eat = prog(t, K.back + 0.25 + i * 0.12, 0.6, E.io);
    x = lerp(x, sX(t), eat);
    y = lerp(y, FL - 300 * s, eat);
    out.push(<Disc key={`r${i}`} x={x} y={y} r={r * (1 - prog(t, K.back + 0.6 + i * 0.12, 0.25))} icon={ICONS[i]} iconO={prog(t, g - 0.15, 0.3)} ground={FL} glow={0.7 * hit(t, g + 0.2, 0.15, 0.6)} />);
  });
  return <>{out}</>;
};
// 3. without noticing: more of it keeps rolling to him. The last one stops, and comes back
const Rolling: React.FC<{ t: number }> = ({ t }) => {
  const out: React.ReactNode[] = [];
  [0, 1, 2].forEach((i) => {
    const at = K.blind - 0.1 + i * 0.4;
    if (t < at || t > K.mess + 0.6) return;
    let x = roll(t, at, 716, i === 2 ? 520 : 384, i === 2 ? 0.65 : 0.8);
    let r = 34 * prog(t, at, 0.2, E.out);
    if (i < 2) r *= 1 - prog(t, at + 0.62, 0.2);
    else {
      x = lerp(x, 662, prog(t, T('w60'), 0.7));
      x = lerp(x, 590, prog(t, K.say - 0.2, 0.9));
      r = lerp(r, 40, prog(t, T('w60'), 0.5)) * (1 - prog(t, K.mess - 0.1, 0.35));
    }
    out.push(<Disc key={`k${i}`} x={x} y={FL - r} r={r} ground={FL} glow={i === 2 ? hit(t, T('w61'), 0.2, 1) : 0} />);
  });
  return <>{out}</>;
};

// ---------- what people say -----------------------------------------------------------------------------
const Talk: React.FC<{ t: number }> = ({ t }) => {
  const s = sS(t);
  const head = FL - 455 * s - 26;
  const say0 = prog(t, T('w14'), 0.45, E.settle) * (1 - prog(t, K.not - 0.1, 0.35));
  const say1 = prog(t, K.comp + 0.05, 0.45, E.settle) * (1 - prog(t, T('w43') - 0.05, 0.35));
  const say2 = prog(t, T('w65'), 0.45, E.settle) * (1 - prog(t, K.mess - 0.1, 0.4));
  const youS = prog(t, T('w76') - 0.1, 0.45, E.settle) * (1 - prog(t, K.mess - 0.1, 0.35));
  const ok = 1 - prog(t, T('w79') - 0.1, 0.25);
  const idea = prog(t, K.sol - 0.05, 0.4, E.settle);
  const ack = prog(t, T('w69') - 0.1, 0.4, E.settle) * (1 - prog(t, K.mess - 0.1, 0.3));
  const small = prog(t, K.say - 0.2, 0.8);
  return (
    <>
      {/* still grumbling */}
      <Bubble x={sX(t)} y={head} p={say0}>
        <Scribble t={t} draw={prog(t, T('w14') + 0.15, 0.7)} />
      </Bubble>
      <Bubble x={sX(t)} y={head} p={say1}>
        <Scribble t={t} draw={prog(t, K.comp + 0.2, 0.7)} />
      </Bubble>
      <Bubble x={sX(t)} y={head} p={say2} s={lerp(1, 0.8, small)}>
        <Scribble t={t} draw={prog(t, T('w65') + 0.15, 0.7)} />
      </Bubble>
      {/* acknowledged */}
      {ack > 0.01 ? (
        <g transform={`translate(${sX(t) + lerp(112, 88, small)} ${head - lerp(48, 40, small)}) scale(${ack})`}>
          <circle r={31} fill="url(#ol-solid-accent)" stroke={th.body} strokeWidth={5} />
          <path d="M-12,1L-3,10L13,-8" fill="none" stroke={th.onAccent} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : null}
      <Bubble x={yX(t)} y={FL - 455 * 0.86 - 26} p={youS}>
        <Icon n="Heart" size={84} stroke={th.accent} fill={th.accent} o={ok} />
        <Txt size={104} y={6} o={(1 - ok) * (1 - idea)}>
          ?
        </Txt>
        <Icon n="Lightbulb" size={96} stroke={th.accent} o={idea} />
      </Bubble>
    </>
  );
};

// ---------- the complaint is not silenced, it is turned into something useful -------------------------------
const Idea: React.FC<{ t: number }> = ({ t }) => {
  if (t < K.mess || t > K.focus + 1) return null;
  const strike = 0.72 * prog(t, K.shut - 0.05, 0.42, E.io) * (1 - prog(t, T('w94') + 0.05, 0.45, E.io));
  const cy = 643;
  const lit = prog(t, K.light + 0.12, 0.65, E.settle);
  const out = prog(t, K.focus - 0.05, 0.45, E.io);
  const drop = prog(t, K.light - 0.45, 0.62, E.in);
  const screw = prog(t, T('w100'), 0.5) * (1 - out);
  const fil = prog(t, T('w100') + 0.3, 0.8) * (1 - lit);
  return (
    <>
      {strike > 0.01 ? <path d={`M322,944L${lerp(322, 758, strike)},${lerp(944, 576, strike)}`} stroke={th.accent} strokeWidth={13} strokeLinecap="round" /> : null}
      <circle cx={540} cy={cy} r={460} fill="url(#ol-glow)" opacity={0.85 * lit * (1 - out)} />
      {t > K.build + 0.6 ? (
        <>
          <clipPath id="bulb-in">
            <path d={toD(bulb())} />
          </clipPath>
          <g clipPath="url(#bulb-in)" opacity={1 - out}>
            <circle cx={540} cy={cy} r={260 * lit} fill="url(#ol-solid-accent)" />
          </g>
          <path d="M492,690L516,640L540,690L564,640L588,690" fill="none" stroke={th.ink} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - prog(t, T('w100') + 0.3, 0.8)} opacity={fil > 0.01 ? 1 - lit : 0} />
          <path d="M492,930H588M508,960H572" stroke={th.ink} strokeWidth={STROKE + 3} strokeLinecap="round" opacity={screw} />
          {Array.from({ length: 9 }).map((_, i) => {
            const a = Math.PI + (i / 8) * Math.PI;
            const g = prog(t, K.light + 0.3 + Math.abs(i - 4) * 0.04, 0.5, E.settle);
            return <line key={i} x1={540 + Math.cos(a) * 206} y1={cy + Math.sin(a) * 206} x2={540 + Math.cos(a) * (206 + 44 * g)} y2={cy + Math.sin(a) * (206 + 44 * g)} stroke={th.accent} strokeWidth={8} strokeLinecap="round" opacity={g * (1 - out)} />;
          })}
        </>
      ) : null}
      {/* the reward goes to the idea */}
      {t > K.light - 0.9 && lit < 0.98 ? <Disc x={540} y={lerp(400, cy, drop)} r={34 * prog(t, K.light - 0.85, 0.35, E.settle)} o={1 - clamp01(lit * 2.5)} /> : null}
    </>
  );
};

// ---------- the lamp: one person in focus, then everyone --------------------------------------------------
const Lamp: React.FC<{ t: number }> = ({ t }) => {
  if (t < K.focus - 0.05 || t > K.cta + 0.4) return null;
  const go = prog(t, K.focus - 0.05, 0.7);
  const y = lerp(643, 372, go);
  const r = lerp(150, 40, go) * (1 - prog(t, K.reinf - 0.05, 0.3));
  const w = track(t, 118, [[T('w108'), 490, 1.1]]);
  const o = prog(t, K.focus + 0.45, 0.5) * (1 - prog(t, K.reinf + 0.1, 0.7));
  const d = depth2(t);
  return (
    <>
      <defs>
        <linearGradient id="cone" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={th.accent} stopOpacity={0.34} />
          <stop offset="1" stopColor={th.accent} stopOpacity={0.05} />
        </linearGradient>
      </defs>
      <path d={`M${540 - 26},${y}L${540 - w},${sagY(540 - w, BASE2, d)}L540,${BASE2 + d}L${540 + w},${sagY(540 + w, BASE2, d)}L${540 + 26},${y}Z`} fill="url(#cone)" opacity={o} />
      <Disc x={540} y={y} r={r} glow={0.8 * go} />
    </>
  );
};
// the same reward, now for everyone
const Share: React.FC<{ t: number }> = ({ t }) => {
  const at = K.reinf - 0.1;
  if (t < at || t > K.reinf + 1.4) return null;
  const d = depth2(t);
  return (
    <>
      {SPOT.map((x0, i) => {
        const k = Math.abs(i - 2);
        const p = prog(t, at + k * 0.12, 0.62);
        const xe = x0 - (i - 2) * 26 * clamp01(-d / 60);
        const y1 = sagY(xe, BASE2, d) - (209 + 84) * 0.68;
        return <Disc key={i} x={lerp(540, xe, p)} y={lerp(372, y1, p) - 70 * Math.sin(Math.PI * p)} r={lerp(30, 21, p)} o={p < 0.97 ? prog(t, at, 0.15) : 0} />;
      })}
    </>
  );
};

// ---------- follow ------------------------------------------------------------------------------------------
const Cta: React.FC<{ t: number }> = ({ t }) => {
  if (t < K.cta) return null;
  const inn = prog(t, K.cta + 0.1, 0.6, E.settle);
  const out = prog(t, END - 0.86, 0.24, E.io);
  const tap = T('w121');
  const lit = prog(t, tap, 0.35, E.settle);
  const press = 1 - 0.05 * hit(t, tap, 0.1, 0.35);
  const ring = (d: number) => clamp01((t - T('w122') - d) / 1.0);
  const R = 118 * inn * (1 - out);
  return (
    <>
      {[0, 0.42, 0.84].map((d) => (ring(d) > 0 && ring(d) < 1 ? <circle key={d} cx={540} cy={590} r={120 + 190 * E.out(ring(d))} fill="none" stroke={th.accent} strokeWidth={STROKE} opacity={0.6 * (1 - ring(d)) * (1 - out)} /> : null))}
      <Disc x={540} y={590} r={R} icon="UserRound" glow={0.7 * inn * (1 - out)} />
      <g transform={`translate(540 ${PILL.y}) scale(${press}) translate(-540 ${-PILL.y})`} opacity={1 - out}>
        <rect x={540 - PILL.w / 2} y={PILL.y - PILL.h / 2} width={PILL.w} height={PILL.h} rx={60} fill="url(#ol-solid-accent)" opacity={lit} />
        <Txt x={540} y={PILL.y + 4} size={82} fill={lit > 0.5 ? th.onAccent : th.ink} o={prog(t, K.cta + 0.7, 0.35)}>
          Follow
        </Txt>
      </g>
    </>
  );
};

// ---------- frame ---------------------------------------------------------------------------------------------
const mood = (t: number) => track(t, 0, [[K.pull, 1, 1.3], [K.box, 0.6, 2], [K.comp, 0.9, 2], [K.fix, 0.4, 1], [K.build, 0.25, 1], [K.light, 0, 0.9], [K.focus, 0.6, 0.8], [K.change, 0, 1.4]]);
const camera = (t: number) => track(t, 1.03, [[0, 1, 1], [K.pull, 1.05, 1.4], [K.you, 1, 0.8], [K.box, 1.03, 3], [K.ask, 1, 0.8], [K.comp, 1.03, 3.5], [K.back, 1, 1], [K.fix, 1.02, 1], [K.say, 1, 1], [K.mess, 1.04, 3], [K.light, 1, 0.9], [K.change, 1.03, 3], [K.cta, 1, 0.7]]);
const accentLine = (t: number) => track(t, 0, [[K.light + 0.2, 1, 0.5], [K.focus - 0.05, 0, 0.5], [K.change + 0.2, 1, 0.9], [K.cta, 0, 0.5], [T('w121'), 1, 0.3], [END - 0.8, 0, 0.3]]);

export const Video: React.FC = () => {
  return (
    <Stage mood={mood} camera={camera}>
      {(t) => {
        const pts = lineAt(t, (x) => sag(ROPE, depth1(x)), LINE);
        const pill = t > K.cta + 0.35 && t < END - 0.62;
        return (
          <>
            <Lamp t={t} />
            <Idea t={t} />
            <Thread pts={pts} accent={accentLine(t)} mirrorY={pill ? PILL.y : undefined} />
            {t < K.you + 0.5 ? <Crew t={t} part="open" /> : null}
            {t < K.you ? (
              <Bubble x={540} y={sagY(540, ROPE, depth1(t)) - 455 * 0.78 - 22} p={prog(t, K.neg - 0.1, 0.45, E.settle)} o={1 - prog(t, K.you - 0.25, 0.25)}>
                <Scribble t={t} draw={prog(t, K.neg, 0.7)} />
              </Bubble>
            ) : null}
            <Machine t={t} />
            <Rolling t={t} />
            {t > K.you - 0.01 && t < K.mess + 0.5 ? <S_AND_YOU t={t} /> : null}
            <Rewards t={t} />
            <Talk t={t} />
            {t > K.focus && t < K.cta + 0.3 ? <Crew t={t} part="close" /> : null}
            <Share t={t} />
            <Cta t={t} />
            {t > END - 0.6 ? <Crew t={t} part="loop" /> : null}
          </>
        );
      }}
    </Stage>
  );
};
