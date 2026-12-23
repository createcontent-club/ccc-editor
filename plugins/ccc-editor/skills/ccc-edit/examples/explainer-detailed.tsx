// Any reel into your script (25 s)
// THE EXAMPLE THAT IS FOLLOWED: one reel with 3 million views. It arrives as a link, grows, gives its transcript,
// stands in the chart as the outlier, and ends up as the left column that "your version" is matched against.
// CHAPTERS: hook and proof / what you need / what it does / what you get
import { AlignLeft, Check, Clapperboard, Compass, Eye, FileText, Film, GalleryHorizontalEnd, Images, PenLine, Plus, Scissors, Search, Sparkles, TrendingUp, X } from 'lucide-react';
import { SECONDS, T } from './voice';
import { Bars, Card, Column, Count, Disc, DrawnReel, E, Field, Grid, Hearts, Line, LogoTile, Pill, Rect, Said, Same, Scan, Scene, Slot, Stage, Struck, Tag, Txt, Wave, bump, clamp01, lerp, on, prog, track, useSec, useT } from 'ccc-explainer-detailed';

const TITLE = ["How I’d start", "from zero"];

// 1. HOOK. Reels roll by, one stops, Claude's line turns it into a script. The page stays and shows how it sounds
const Hook: React.FC<{ t: number }> = ({ t }) => {
  const u = track(t, 1, [[0.05, 6, T('w6') + 0.05, (x) => 1 - Math.pow(1 - x, 2.2)]]);
  const side = 1 - prog(t, T('w7') - 0.27, 0.35);
  const p = prog(t, T('w7') - 0.02, T('w10') + 0.14 - T('w7'), E.io);
  const g = prog(t, T('w11') - 0.2, 0.55); // the page grows
  const [W, H] = [lerp(440, 900, g), lerp(782, 800, g)];
  const reel = (i: number, x: number, s: number, o: number) => <DrawnReel key={i} x={x} y={1035} w={440} s={s} o={o} t={t + i} look={(i % 3) as 0 | 1 | 2} title={[["3 mistakes", "you make"], ["Do this", "every day"], ["My first", "client"], ["Stop posting", "like this"], ["One hour", "a week"], ["What I’d", "never do"], ["Watch", "this first"]][i]} />;
  return (
    <>
      {p === 0 ? [0, 1, 2, 3, 4, 5, 6].filter((i) => Math.abs(i - u) < 2.2).sort((a, b) => Math.abs(b - u) - Math.abs(a - u)).map((i) => {
        const d = i - u;
        const a = Math.abs(d);
        return reel(i, 540 + Math.sign(d) * (Math.min(a, 1) * 372 + Math.max(0, a - 1) * 260), 1 - 0.2 * Math.min(1, a) - 0.1 * Math.max(0, a - 1), (i === 6 ? 1 : side) * clamp01(2.2 - a));
      }) : null}
      {p > 0 ? (
        <Scan
          x={540} y={1035} w={440} h={782} p={p}
          before={reel(6, 540, 1, 1)}
          mark={<LogoTile name="claude" x={0} y={0} size={156} round s={0.6 + 0.4 * on(t, T('w7'), 0.3)} rot={p * 180} />}
          after={
            <Card x={540 - W / 2} y={1035 - H / 2} w={W} h={H} title="Your script" icon={FileText} glow={0.8 * (1 - p) + 0.5 * bump(t, T('w17'), 0.2, 0.6)}>
              <div style={{ opacity: 1 - g }}>
                {["Hook", "Value", "CTA"].map((l, k) => (
                  <div key={l}>
                    <Tag x={36} y={136 + [0, 208, 482][k]} text={l} />
                    {[340, 366, 300, 350].slice(0, [2, 4, 2][k]).map((w, j) => <Line key={j} x={36} y={212 + [0, 208, 482][k] + j * 40} w={w} h={18} tone="faint" />)}
                  </div>
                ))}
              </div>
            </Card>
          }
        />
      ) : null}
      <Disc x={172} y={810} r={36} icon={X} o={on(t, T('w13') - 0.1)} />
      <Struck x={232} y={772} lines={["In today’s fast-paced", "digital landscape…"]} p={on(t, T('w13') - 0.1)} cut={prog(t, T('w13') + 0.2, 0.4)} />
      <InnerField o={on(t, T('w14') + 0.1)} />
      <Said x={174} y={1004} w={740} words={["Honestly?", "I", "almost", "quit", "posting", "last", "month."]} at={(i) => on(t, T('w14') + 0.22 + i * 0.13, 0.22)} />
      <Wave x={174} y={1304} w={640} t={t} p={on(t, T('w18') - 0.05, 0.6)} played={prog(t, T('w18'), 1.1, E.lin)} />
      <Disc x={886} y={1304} r={36} icon={Check} accent glow o={on(t, T('w18') + 0.4)} s={0.5 + 0.5 * on(t, T('w18') + 0.4)} />
    </>
  );
};
const InnerField: React.FC<{ o: number }> = ({ o }) => {
  const Th = useT();
  return <Rect x={134} y={968} w={812} h={420} style={{ borderRadius: 30, background: Th.slot, opacity: o, transform: `translateY(${(1 - o) * 30}px)` }} />;
};

// 2. WHAT YOU NEED. Two empty places; the skill and the link land in them exactly when they are said
const Need: React.FC<{ t: number }> = ({ t }) => {
  const sk = on(t, T('w25') - 0.12, 0.5);
  const ln = on(t, T('w31') - 0.1, 0.5);
  return (
    <>
      <Slot x={90} y={632} w={900} h={330} label={1} o={on(t, T('w21') - 0.1, 0.3) * (1 - sk)} />
      <Slot x={90} y={1080} w={900} h={370} label={2} o={on(t, T('w21'), 0.3) * (1 - ln)} />
      <Card x={90} y={632} w={900} h={330} p={sk} glow={bump(t, T('w28'), 0.2, 0.6)}>
        <LogoTile name="claude" x={144} y={162} size={204} rot={90 * (1 - on(t, T('w26'), 0.8))} />
        <Tag x={292} y={54} text="Skill" solid size={36} />
        <Txt x={290} y={176} size={82}>Reel to Script</Txt>
        <Txt x={292} y={256} size={42} w={500}>Your version of any reel</Txt>
      </Card>
      <Disc x={540} y={1021} r={42} icon={Plus} accent o={on(t, T('w29'), 0.35)} s={0.4 + 0.6 * on(t, T('w29'), 0.35)} />
      <Card x={90} y={1080} w={900} h={370} p={ln} glow={0.9 * bump(t, T('w36'), 0.2, 0.7)} />
      <div style={{ opacity: ln }}>
        <Field x={130} y={1122} w={590} h={112} kind="link" hint="" text="instagram.com/reel/…" typed={(t - T('w31') - 0.1) / 0.45} />
      </div>
      <Pill x={258} y={1340} p={on(t, T('w36'), 0.4)} text="It worked" icon={TrendingUp} size={37} />
      <Pill x={558} y={1340} p={on(t, T('w38'), 0.4)} text="Your niche" icon={Check} tone="accent" size={37} />
    </>
  );
};

// 3. THE ONE REEL. A single DrawnReel with one position track, so it is always the same object
const One: React.FC<{ t: number }> = ({ t }) => {
  const big = prog(t, T('w40') - 0.12, 0.6);
  const mv = prog(t, T('w57') - 0.35, 0.6);
  const ch = prog(t, T('w60') - 0.1, 0.6);
  const [base, tall] = [1366, 330 * on(t, T('w64') - 0.05, 0.5)];
  const w = lerp(lerp(lerp(188, 372, big), 348, mv), 148, ch);
  const x = lerp(lerp(lerp(840, 540, big), 264, mv), 870, ch);
  const y = lerp(lerp(lerp(1265, 944, big), 1035, mv), base - 146 - tall, ch);
  const tr = on(t, T('w57') - 0.2, 0.5) * (1 - prog(t, T('w60') - 0.15, 0.25));
  const chart = on(t, T('w60') - 0.02);
  const cnt = on(t, T('w46') - 0.1, 0.4) * (1 - prog(t, T('w57') - 0.45, 0.25));
  const born = on(t, T('w34'), 0.4);
  return (
    <>
      <div style={{ opacity: clamp01(tr * 1.4), transform: `translateX(${(1 - tr) * -110}px)` }}>
        <Card x={476} y={644} w={514} h={782} title="Transcript" icon={AlignLeft}>
          {[330, 270, 350, 300, 240, 320].map((lw, i) => {
            const p = on(t, T('w57') + i * 0.115, 0.4);
            return (
              <div key={i} style={{ opacity: p, transform: `translateX(${(1 - p) * -190}px)` }}>
                <Txt x={34} y={166 + i * 104} size={34} w={500}>{`0:${String(i * 6).padStart(2, "0")}`}</Txt>
                <Line x={126} y={148 + i * 104} w={lw} p={p} tone="strong" />
                <Line x={126} y={184 + i * 104} w={lw * 0.68} p={p} />
              </div>
            );
          })}
        </Card>
      </div>
      <div style={{ opacity: chart }}>
        <Card x={90} y={640} w={900} h={790} title="Last 8 reels" glow={0.6 * bump(t, T('w65'), 0.2, 0.8)} />
        <Bars x={128} base={base} w={650} h={560} v={[0.2, 0.34, 0.16, 0.27, 0.22, 0.38, 0.18]} p={(i) => on(t, T('w60') + 0.08 + i * 0.06)} avg={on(t, T('w62'))} />
        <Bars x={773} base={base} w={194} h={330} v={[1]} hot={0} p={() => tall / 330} />
      </div>
      <Pill x={560} y={830} p={on(t, T('w65'), 0.4)} text="Real outlier" icon={Check} tone="accent" size={50} />
      <DrawnReel t={t} title={TITLE} x={x} y={y} w={w} o={clamp01(born * 1.4)} s={(0.7 + 0.3 * born) * (1 + 0.03 * bump(t, T('w50')))} glow={bump(t, T('w50'), 0.2, 0.8) + 0.7 * bump(t, T('w65'), 0.2, 0.8)} />
      <Pill x={540} y={1226} p={on(t, T('w45'), 0.4) * (1 - prog(t, T('w57') - 0.45, 0.25))} text="My niche" icon={Check} tone="accent" size={40} />
      <Count y={1380} v={3_000_000 * prog(t, T('w46'), T('w50') - T('w46'))} icon={Eye} size={142} o={cnt} s={1 + 0.05 * bump(t, T('w50') - 0.06)} />
      <Hearts x={780} y={1130} p={clamp01((t - T('w51') + 0.35) / 1.2)} />
    </>
  );
};

// 4. YOUR VERSION. Matched block by block; only the value changes
const Match: React.FC<{ t: number }> = ({ t }) => {
  const st = (k: number) => on(t, T('w76') - 0.05 + k * 0.12, 0.4);
  const val = on(t, T('w84') - 0.08, 0.5);
  const len = prog(t, T('w80') - 0.05, 0.5);
  const R = on(t, T('w68') - 0.05, 0.5);
  const L = (k: number) => on(t, T('w66') + k * 0.1, 0.4);
  const lit = (k: number) => (k === 0 ? bump(t, T('w73'), 0.2, 0.6) : bump(t, T('w76') + k * 0.12, 0.2, 0.5));
  const time = `0:${String(Math.round(36 * len)).padStart(2, "0")}`;
  return (
    <>
      <Column x={90} w={430} h={810} title="The reel" icon={Clapperboard} p={on(t, T('w66') - 0.1)} blocks={[{ label: "Hook", h: 162, text: TITLE, p: L(0), lit: lit(0) }, { label: "Value", h: 262, lines: 4, p: L(1), lit: lit(1), o: 1 - 0.6 * val }, { label: "CTA", h: 100, p: L(2), lit: lit(2) }]} slots={0} />
      <Column x={560} w={430} h={810} title="Your version" icon={PenLine} p={R} glow={0.7 * bump(t, T('w68'), 0.2, 0.6) + 0.6 * val} blocks={[{ label: "Hook", h: 162, text: TITLE, p: Math.max(on(t, T('w73') - 0.05, 0.4), st(0)), lit: lit(0) }, { label: "Value", h: 262, lines: 4, p: st(1), lit: lit(1), hot: val, hotText: ["Your story", "Your proof", "Your words"], hotP: (i) => on(t, [T('w86'), T('w86') + 0.24, T('w89')][i], 0.3) }, { label: "CTA", h: 100, p: st(2), lit: lit(2) }]} />
      {[114, 584].map((x, i) => (
        <div key={x} style={{ opacity: i ? R : on(t, T('w66')) }}>
          <Line x={x} y={1384} w={264} h={14} tone="faint" />
          <Line x={x} y={1384} w={264} h={14} p={len} tone="accent" />
          <Txt x={x + 284} y={1391} size={42}>{time}</Txt>
        </div>
      ))}
      <Same y={853} p={on(t, T('w73'), 0.4)} />
      <Same y={1085} p={st(1) * (1 - prog(t, T('w82') - 0.05, 0.3))} />
      <Same y={1286} p={st(2)} />
      <Same y={1391} p={on(t, T('w80') + 0.05, 0.35)} />
      <Disc x={540} y={1085} r={44} icon={Sparkles} fill={1} glow o={on(t, T('w82') + 0.05, 0.4)} s={0.4 + 0.6 * on(t, T('w82') + 0.05, 0.4)} />
    </>
  );
};

// 5. WHAT YOU GET. One skill and seven locked places, then the one word to comment
const SKILLS = [
  { text: "Reel to Script", icon: FileText }, { text: "Content Coach", icon: Compass }, { text: "Content Research", icon: Search }, { text: "Scriptwriter", icon: PenLine },
  { text: "Clipper", icon: Scissors }, { text: "Editor", icon: Film }, { text: "Story Creator", icon: GalleryHorizontalEnd }, { text: "Carousel Creator", icon: Images },
];
const Get: React.FC<{ t: number }> = ({ t }) => {
  const lift = prog(t, T('w103') - 0.3, 0.5);
  return (
    <>
      <Grid items={SKILLS} hot={0} y={lerp(645, 632, lift)} rowH={lerp(186, 144, lift)} p={(i) => on(t, T('w91') + i * 0.05, 0.4)} open={(i) => (i === 0 ? 1 : on(t, T('w98') + ((i - 1) * (T('w101') - T('w98'))) / 6 - 0.05, 0.4))} pulse={(i) => (i === 0 ? bump(t, T('w96') - 0.05, 0.2, 0.5) : 0) + bump(t, T('w102') - 0.12 + i * 0.035, 0.14, 0.3)} />
      <Field y={1292} kind="comment" text="SKILL" word typed={(t - T('w104') + 0.06) / 0.26} sent={on(t, T('w104') + 0.4, 0.3)} p={on(t, T('w103') - 0.12)} />
    </>
  );
};

const Film_: React.FC = () => {
  const t = useSec();
  return (
    <>
      <Scene from={0} to={T('w21') - 0.22} instant push={0.01}>{(t) => <Hook t={t} />}</Scene>
      <Scene from={T('w21') - 0.12} to={T('w40') - 0.12}>{(t) => <Need t={t} />}</Scene>
      {t > T('w34') - 0.05 ? <Scene from={T('w34') - 0.05} to={T('w66') - 0.06} instant push={0}>{(t) => <One t={t} />}</Scene> : null}
      <Scene from={T('w66') - 0.12} to={T('w91') - 0.15}>{(t) => <Match t={t} />}</Scene>
      <Scene from={T('w91') - 0.05} to={SECONDS} instant push={0}>{(t) => <Get t={t} />}</Scene>
    </>
  );
};
export const Video: React.FC = () => (
  <Stage chapters={[0, T('w21'), T('w53'), T('w91')]}>
    <Film_ />
  </Stage>
);
