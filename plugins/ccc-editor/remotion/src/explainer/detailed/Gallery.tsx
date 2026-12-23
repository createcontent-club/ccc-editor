// Dev only: ccc explainer <name> --gallery. The vocabulary: one second per part. Look at references/vocabulary.jpg, or render stills of "Gallery" in your brand.
import { AlignLeft, CalendarDays, Clapperboard, Compass, Eye, FileText, Film, Images, Megaphone, PenLine, Phone, Scissors, Search, Sparkles, Target, TrendingUp, UserCheck, Users, X } from "lucide-react";
import { Stage, Txt, useSec } from "./base";
import { on } from "./core";
import { Card, Disc, Flow, Line, LogoTile, Pill, Ring, Said, Slot, Struck, Tag, Wave } from "./parts";
import { Accordion, Bars, Calendar, CaptionSheet, Column, Count, DrawnReel, Field, Funnel, Grid, ListCard, Profile, Range, Same, Scan } from "./scenes";

const PLAN = [
  { name: "Reach", sub: "New people see you", icon: Megaphone },
  { name: "Trust", sub: "They stay and follow", icon: Users },
  { name: "Sales", sub: "They become clients", icon: Target },
];
const CELLS = [
  { text: "Research", icon: Search },
  { text: "Scripts", icon: PenLine },
  { text: "Editing", icon: Scissors },
  { text: "Clips", icon: Film },
  { text: "Carousels", icon: Images },
  { text: "Strategy", icon: Compass },
];
const doc = (
  <Card x={320} y={644} w={440} h={782} title="Script" icon={FileText}>
    {[0, 1, 2, 3, 4, 5, 6].map((i) => <Line key={i} x={40} y={150 + i * 46} w={[320, 280, 350, 240, 330, 300, 200][i]} />)}
  </Card>
);
const PAGES: [string, (t: number) => React.ReactNode][] = [
  ["Scan · DrawnReel · LogoTile", (t) => <Scan x={540} y={1035} w={440} h={782} p={0.45} before={<DrawnReel x={540} y={1035} w={440} t={t} title={["Any idea"]} />} after={doc} mark={<LogoTile name="claude" x={0} y={0} size={156} round />} />],
  ["Count", (t) => (<><DrawnReel x={540} y={944} w={372} t={t} title={["One video"]} look={2} glow={0.8} /><Count y={1380} v={250000} icon={Eye} /></>)],
  ["Card · Struck · Said · Wave", (t) => (<Card x={90} y={640} w={900} h={790} title="Your words" icon={FileText}><Disc x={82} y={170} r={34} icon={X} /><Struck x={140} y={128} lines={["In today’s fast-paced", "digital landscape…"]} cut={1} /><Said x={44} y={330} w={800} words={["Say", "it", "like", "you", "would", "to", "a", "friend."]} size={76} at={() => 1} /><Wave x={44} y={660} w={800} t={t} played={0.6} /></Card>)],
  ["Slot · Card · Tag · Disc", () => (<><Card x={90} y={632} w={900} h={330}><LogoTile name="instagram" x={144} y={162} size={200} /><Tag x={286} y={50} text="Step 1" solid /><Txt x={286} y={164} size={78}>Pick one topic</Txt></Card><Disc x={540} y={1021} r={42} icon={Sparkles} accent /><Slot x={90} y={1080} w={900} h={370} label={2} /></>)],
  ["Bars · Pill", () => (<Card x={90} y={640} w={900} h={790} title="Last 8 posts" icon={TrendingUp}><Bars x={40} base={720} w={814} h={560} v={[0.2, 0.32, 0.16, 0.26, 0.22, 0.36, 0.18, 1]} hot={7} p={() => 1} avg={1} /><Pill x={420} y={220} p={1} text="Outlier" icon={TrendingUp} tone="accent" size={50} /></Card>)],
  ["Column × 2 · Same", () => (<><Column x={90} w={430} title="Theirs" icon={Clapperboard} blocks={[{ label: "Hook", h: 162, text: ["How I’d start", "from zero"] }, { label: "Value", h: 262, lines: 4, o: 0.45 }, { label: "CTA", h: 100 }]} h={740} /><Column x={560} w={430} title="Yours" icon={PenLine} blocks={[{ label: "Hook", h: 162, text: ["How I’d start", "from zero"] }, { label: "Value", h: 262, hot: 1, hotText: ["Your story", "Your proof", "Your words"] }, { label: "CTA", h: 100 }]} h={740} glow={0.7} /><Same y={853} p={1} /><Same y={1286} p={1} /></>)],
  ["Grid", () => <Grid items={CELLS} rowH={240} p={() => 1} open={(i) => (i < 4 ? 1 : 0)} hot={0} />],
  ["Accordion, closed", () => <Accordion items={PLAN} open={[0, 0, 0]} p={() => 1} right={() => "10 ideas"} />],
  ["Accordion, open", () => <Accordion items={PLAN} open={[0, 1, 0]} p={() => 1} done={(i) => (i === 0 ? 1 : 0)} right={(i) => ["10/10", "4/10", "10 ideas"][i]} inside={() => <>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Slot key={i} x={(i % 5) * 169} y={Math.floor(i / 5) * 206} w={160} h={192} r={20} label={i + 1} size={50} />)}</>} />],
  ["Calendar", () => <Calendar title="Last month" icon={CalendarDays} day={(i) => ([1, 7, 11, 16, 22].includes(i) ? 1 : 0)} mark={Phone} right={<Txt x={-160} y={24} size={42}>5 calls</Txt>} />],
  ["Range · Disc", () => (<><Range y={800} lo={0.43} hi={0.77} ticks={["1K", "10K", "100K", "1M"]} loLabel="20K" hiLabel="200K" pLo={1} pHi={1} />{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Disc key={i} x={150 + (i % 5) * 195} y={1030 + Math.floor(i / 5) * 190} r={74} icon={Users} accent={i % 3 === 0} />)}<Pill x={540} y={1400} p={1} text="In your niche" icon={Target} /></>)],
  ["Funnel", () => <Funnel y={800} stages={[{ text: "Views", icon: Eye, value: "12,400" }, { text: "Calls", icon: Phone }, { text: "Clients", icon: UserCheck }]} p={() => 1} fill={(i) => (i < 2 ? 1 : 0)} />],
  ["Flow · Ring", (t) => (<><Card x={90} y={800} w={400} h={470} title="Notes" icon={AlignLeft}>{[0, 1, 2, 3, 4].map((i) => <Line key={i} x={40} y={150 + i * 52} w={[300, 250, 310, 220, 280][i]} tone={i ? "quiet" : "strong"} />)}</Card><Flow a={[510, 1035]} b={[650, 1035]} t={t} /><Ring x={810} y={1035} r={150} p={0.7} /><LogoTile name="claude" x={810} y={1035} size={240} round /></>)],
  ["ListCard", () => <ListCard title="What you get" icon={FileText} rows={CELLS.slice(0, 5)} row={() => 1} done={(i) => (i < 3 ? 1 : 0)} />],
  ["Field: search, comment", () => (<><Field y={760} kind="search" text="viral formats" typed={1} hint="" /><Field y={1000} kind="comment" text="START" typed={1} word sent={1} /><Field y={1240} kind="link" text="yoursite.com" typed={1} /></>)],
  ["CaptionSheet", () => (<><CaptionSheet handle="yourname" title="The full list" first="Here it is…" tap={1} open={0}><Images size={110} color="#FFFFFF" strokeWidth={1.8} /></CaptionSheet></>)],
  ["Profile", () => (<><Profile y={760} name="yourname" stats={[["320", "posts"], ["12.4K", "followers"], ["210", "following"]]} bio="What you do, in one line" ring={1} ringOn={1} /></>)],
];
export const GALLERY_SECONDS = PAGES.length;
export const GalleryDetailed: React.FC = () => {
  const t = useSec();
  const i = Math.min(PAGES.length - 1, Math.floor(t));
  return (
    <Stage pages={[]} chapters={PAGES.map((_, k) => k)} seconds={GALLERY_SECONDS}>
      <Txt x={90} y={470} size={44} o={on(t, i - 1, 0.1)}>{PAGES[i][0]}</Txt>
      {PAGES[i][1](t)}
    </Stage>
  );
};
