// Dev only: ccc explainer <name> --gallery. The vocabulary, one picture per second, in the current brand. For looking, not for publishing:
//   python3 scripts/sheet.py Gallery out.png $(python3 -c "print(','.join(f'{i}.5' for i in range(20)))") 7
import { ReactNode } from "react";
import { flat, Pt } from "./core";
import { Bubble, Disc, Icon, Scribble, Tracker, Txt } from "./parts";
import { flip, Person, POSE as P } from "./Person";
import { Box, BulbLight, Check, Checklist, Clock, Counter, Door, EyeBall, Growth, Loop, PadlockBody, Pill, Scale, Spot, Voice } from "./scenes";
import * as S from "./sets";
import { Stage, Thread } from "./Stage";
import { useTheme } from "./theme";

const TIcon: React.FC<{ n: string; x?: number; y?: number; size: number; tone: "ink" | "accent" }> = ({ tone, ...p }) => <Icon {...p} stroke={useTheme()[tone]} />;

type Cell = { name: string; line?: (t: number) => Pt[]; accent?: number; mirrorY?: number; draw?: (t: number, line: Pt[]) => ReactNode };
const FL = 1060;
const CELLS: Cell[] = [
  { name: "people: ink / accent / outline / mute", draw: (t) => (<><Person id="a" t={t} x={190} s={0.9} pose={P.proud} /><Person id="b" t={t} x={420} s={0.9} pose={P.talkR} tone="accent" /><Person id="c" t={t} x={660} s={0.9} pose={P.shrug} level={0} /><Person id="d" t={t} x={890} s={0.9} pose={P.stand} tone="mute" /></>) },
  { name: "gestures", draw: (t) => (<><Person id="a" t={t} x={150} s={0.72} pose={P.cheer} /><Person id="b" t={t} x={345} s={0.72} pose={P.giveR} /><Person id="c" t={t} x={560} s={0.72} pose={P.cover} front={1} /><Person id="d" t={t} x={740} s={0.72} pose={P.earL} /><Person id="e" t={t} x={930} s={0.72} pose={flip(P.pushR)} /></>) },
  { name: "states: level, crown, coin, badge, kid", draw: (t) => (<><Person id="a" t={t} x={150} s={0.72} pose={P.stand} level={0.55} /><Person id="b" t={t} x={345} s={0.72} pose={P.proud} crown={[[0, true]]} /><Person id="c" t={t} x={545} s={0.72} pose={P.stand} coin={1} coinLit={1} /><Person id="d" t={t} x={740} s={0.72} pose={P.stand} level={0} badge={1} /><Person id="e" t={t} x={930} s={0.62} pose={P.cheer} kid={1} /></>) },
  { name: "sag: one person pulls the team down", line: () => S.sag(930, 170), draw: (t) => <Person id="a" t={t} x={540} y={1100} s={0.8} pose={P.proud} /> },
  { name: "hill: everyone is lifted", line: () => S.sag(1000, -190), accent: 1, draw: (t) => <Person id="a" t={t} x={540} y={810} s={0.8} pose={P.cheer} tone="accent" /> },
  { name: "room: in or out", line: () => S.room(372, 950, 480), draw: (t) => (<><Person id="a" t={t} x={200} s={0.8} pose={P.stand} tone="accent" opacity={0.6} /><Person id="b" t={t} x={540} s={0.85} pose={P.talkR} /><Voice t={t} x={690} y={690} on={1} /><Person id="c" t={t} x={840} s={0.75} pose={P.stand} tone="mute" /></>) },
  { name: "doorRoom + Door + Clock", line: () => S.doorRoom(566, 978, 468, 742), draw: (t) => (<><Door x={566} top={742} open={1} /><Clock x={770} y={560} pie={0.5} /><Person id="a" t={t} x={400} s={0.86} pose={P.pushR} /><Person id="b" t={t} x={850} s={0.92} pose={P.stand} coin={1} /></>) },
  { name: "block: machine, stage, building", line: () => S.block(600, 960, 520, FL, 26), draw: (t) => (<><Person id="a" t={t} x={330} s={1} pose={P.giveR} level={0} /><Loop x={780} y={740} r={120} p={1} /><Disc x={780} y={740} r={50} /></>) },
  { name: "step: someone above you", line: () => S.step(628, 940), draw: (t) => (<><Person id="a" t={t} x={330} s={0.86} pose={P.giveR} /><Person id="b" t={t} x={820} y={940} s={0.92} pose={P.proud} tone="mute" /></>) },
  { name: "stairs", line: () => S.stairs(4), draw: (t) => <Person id="a" t={t} x={630} y={685} s={0.6} pose={P.reachL} tone="accent" /> },
  { name: "Scale + beam", line: () => S.beam(-13), draw: () => <Scale angle={-13} p={1} left={<Disc x={0} y={0} r={92} icon="Play" />} right={<Box x={0} y={0} w={190} h={180} level={0} label="TIME" size={56} />} /> },
  { name: "Growth + Counter", line: () => S.curve(), accent: 1, draw: () => (<><Growth reveal={1} dots={[{ u: 0.3, p: 1 }, { u: 0.6, p: 1 }]} /><Counter v={100} prefix="$" suffix="M+" x={470} /></>) },
  { name: "decline", line: () => S.decline(), draw: () => <TIcon n="TrendingDown" x={700} y={620} size={150} tone="ink" /> },
  { name: "shackle + PadlockBody", line: () => S.shackle(752), draw: () => <PadlockBody y={752} p={1} locked={1} /> },
  { name: "tangle: mess, criticism", line: (t) => S.tangle(t) },
  { name: "bulb + BulbLight", line: () => S.bulb(), accent: 1, draw: () => <BulbLight lit={1} /> },
  { name: "lid + EyeBall", line: () => S.lid(1), draw: (_, l) => <EyeBall line={l} y={800} look={-0.6} /> },
  { name: "Spot: who is in focus", draw: (t) => (<><Spot w={150} o={1} /><Person id="a" t={t} x={300} s={0.7} pose={P.stand} level={0} opacity={0.4} /><Person id="b" t={t} x={540} s={0.8} pose={P.stand} /><Person id="c" t={t} x={780} s={0.7} pose={P.stand} level={0} opacity={0.4} /></>) },
  { name: "Bubble, Scribble, Check, Box, Tracker", draw: (t) => (<><Tracker on={[0, 1, 0]} done={[1, 0, 0]} o={1} /><Bubble x={250} y={690} p={1}><Scribble t={t} /></Bubble><Check x={360} y={510} p={1} /><Bubble x={560} y={690} p={1}><TIcon n="Lightbulb" size={92} tone="accent" /></Bubble><Box x={300} y={900} level={1} icon="Scale" label="RULES" size={58} /><Box x={740} y={900} level={0} label="IDEA" /></>) },
  { name: "pulse: alive, then a flatline", line: (t) => S.pulse(t, 860, 1) },
  { name: "Pill button + Checklist", line: () => S.pillTop(760, 170, 560), mirrorY: 560, draw: () => (<><Pill kind="button" word="Follow" y={560} w={760} h={170} show={1} lit={1} /><Checklist items={["Free template", "Three examples", "Full checklist"]} show={[1, 1, 1]} done={[1, 1, 0]} x={270} /></>) },
  { name: "Pill field: comment keyword", line: () => S.pillTop(800, 190, 760), mirrorY: 760, accent: 1, draw: () => <Pill kind="field" word="GUIDE" y={760} w={800} h={190} show={1} lit={0} typed={1} /> },
];
export const GALLERY_SECONDS = CELLS.length;
export const GallerySimple: React.FC = () => (
  <Stage pages={[]}>
    {(t) => {
      const c = CELLS[Math.min(CELLS.length - 1, Math.floor(t))];
      const line = c.line ? c.line(t) : flat(S.floor(), FL);
      return (
        <>
          {c.mirrorY ? null : <Thread pts={line} accent={c.accent ?? 0} />}
          {c.draw?.(t, line)}
          {c.mirrorY ? <Thread pts={line} accent={c.accent ?? 0} mirrorY={c.mirrorY} /> : null}
          <Txt x={540} y={1250} size={44} w={700} o={0.7} ls="-0.01em">
            {c.name}
          </Txt>
        </>
      );
    }}
  </Stage>
);
