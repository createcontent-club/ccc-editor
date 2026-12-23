import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {TopHalf} from './components/TopHalf';
import {CustomPair, CustomStage} from './custom';
import {Captions} from './components/Captions';
import {fitReport} from './components/appCore';
import {appBg} from './components/AppUI';
import {reflowK} from './motion';
import LAYOUT from './layout.json';
import type {TopItem, TopSpec} from './components/TopHalf';

/**
 * Dynamic Edit (PLAN §26.5–26.8, engine/ccc/dynamic.py): talking head kroz tri scene, uvek hard cut između njih.
 *  1 = govornik preko celog ekrana (zum), kartica ispod titla + blaga crna senka od dna ekrana (0.7)
 *  2 = Split Screen: pozornica 1080×960 gore, govornik dole (isečak od cropY), bez zuma
 *  3 = pozadina šablona preko celog ekrana, ista pozornica od y `stage3`; govornika nema (glas teče)
 * Šabloni su isti kao u Split Screen-u (TopHalf); svaka scena samo pomera/skalira pozornicu.
 */
export type DynScene = {scene: 1 | 2 | 3 | 4; start: number; end: number};
export type DynSpec = TopSpec & {
  scenes: DynScene[];
  card: {top: number; bottom: number; shade: number; above?: boolean; hook?: {top: number; bottom: number; until: number}};
  line: number;
  stage3: number;
  /** vrh hooka na liniji podele (engine), kraj hooka */
  hookTop?: number;
  hookEnd?: number;
};

const STAGE = LAYOUT.stage;
/** Scena 4: centar titla ispod dna elementa (pola visine titla ~42 + vidljiv razmak ~38). Isto koristi AppUI za grupu. */
export const CAP4_GAP = 80;
const PAGE4 = 1170;  // scena 4: visina pozornice za stranicu/screenshot (prozor ili telefon, krupno)
const CARD_W = LAYOUT.cardW; // x 110–970: desna dugmad IG/TikTok
/** Stvarna veličina sadržaja šablona u zoni 900×600 (izmereno u fazi 3, kadar posle svih taktova) → skala kartice. */
// mere sadržaja šablona u zoni 900×600 → skala kartice; zajedničke sa engine-om (src/layout.json)
const CARD_FIT = LAYOUT.cardFit as unknown as Record<string, [number, number]>;

export const sceneAt = (spec: DynSpec | null | undefined, t: number, fps: number): 1 | 2 | 3 | 4 => {
  const sc = spec?.scenes ?? [];
  let s: 1 | 2 | 3 | 4 = 1;
  for (const x of sc) {
    if (t >= x.start - 0.5 / fps) s = x.scene; // isto pravilo kao titl (pola frejma ranije) → rez i titl u istom frejmu
  }
  return s;
};


/** Stranica u sceni 4 ide u veliki prozor/telefon; news sa layout "center" je rečenica u sredini (pozornica scene 3). */
const isPage4 = (it: TopItem | null) => ['screenshot', 'post', 'news'].includes(it?.kind ?? '') && (it?.data as any)?.layout !== 'center';

const current = (items: TopItem[], t: number) => items.find((x) => t >= x.start && t < x.end) ?? null;

/** Boja okoline za scenu 4: pozadina same animacije, da element i okolina budu jedna celina (CCC 22.11., s07).
 *  null = naša pozadina (šabloni). */
const envColor = (it: TopItem | null): string | null => {
  if (!it) return null;
  const d: any = it.data ?? {};
  if (it.kind === 'app') {
    // iPhone obaveštenja: bez plave podloge zaključanog ekrana (CCC 27.11., forbes 1:09) — kartice na našoj pozadini
    if (d.app === 'iphone') return null;
    if (d.app === 'instagram' && ['story', 'reel'].includes(d.screen)) return '#000000';
    return appBg(d);  // tačna pozadina aplikacije (bež Claude, beo Instagram…), ne uvek bela
  }
  // stil čitanja (principles.md 96): stranica sa oznakama ide preko celog ekrana u boji same stranice, bez okvira
  if (it.kind === 'screenshot' && (d.marks?.length || d.highlight) && d.edge) return d.edge;
  if (['screenshot', 'image', 'post', 'news'].includes(it.kind)) return d.dimBg ?? d.edge ?? null;
  return null;
};

/** Slike preko cele gornje polovine: titl na liniji leži na samoj slici, pa ispod njega ide duga senka. Svi ostali šabloni
 *  stoje IZNAD titla (dno na ~46 px od njega), pa im treba samo kratka senka oko titla: duga je posivela imena i tekst na dnu
 *  vizuala u svetloj temi (test 0:02, 0:27, 0:58; 22.12.2026). */
const FULL_BLEED = new Set(['video', 'image', 'photo', 'screenshot', 'post', 'montage', 'spotlight', 'lowerthird', 'breaking', 'map', 'scene', 'compare', 'news']);

/** Gornja polovina splita (Dynamic scena 2 i Split Screen, PLAN §29.3): UI kao cela kartica (fit 'component'); kad je
 *  na ekranu aplikacija, okolina je u boji UI-ja i UI nema okvir (seamless); blaga senka iznad linije da se titl izdvaja.
 *  shade 'env': senka samo preko okoline aplikacije (Split Screen već ima svoju senku u pozadini šablona). */
export const SplitTop: React.FC<{spec: DynSpec | TopSpec; line: number; t: number; shade: 'always' | 'env'; dyn?: boolean}> = ({spec: spec0, line, t, shade, dyn}) => {
  // stranica (screenshot): cela u prozoru, istaknuti deo izlazi krupno (CCC 22.11.: "kao Dynamic (lift)", ništa isečeno)
  // Dynamic: prvi moment je na frejmu 0 već stigao (principles.md 82), kao kartica Scene 1
  const spec = {...spec0, items: spec0.items.map((x) => (x.kind === 'screenshot' ? {...x, data: {...x.data, frameOnly: true, liftBig: true}} : x))
    .map((x) => (dyn ? arrived(x) : x))};
  // Dynamic Scena 2 (CCC 27.11., test 00:03): vrh ekrana je zona Instagram trake, pa vizual ide što niže,
  // `splitGap` iznad titla na liniji (dok traje hook: iznad hooka), ne nabijen uz njih; zona počinje na safeTop.
  const GAP = (LAYOUT as any).splitGap ?? 46, SAFE = LAYOUT.safeTop;
  const capTop = line - 50;  // titl je centriran na liniji (kutija ~94 px)
  const hookTop = (spec0 as DynSpec).hookTop;
  const zone = dyn ? {y: SAFE, h: capTop - GAP - SAFE} : undefined;
  const pads = dyn ? {rest: 0, open: Math.max(0, hookTop ? (capTop - GAP) - (hookTop - GAP) : 90), below: 0.35} : undefined;
  const cur = current(spec.items, t);
  const env = envColor(cur);
  const envOn = Boolean(env) && cur?.kind === 'app';
  const full = Boolean(cur) && FULL_BLEED.has(cur!.kind);
  return (
    <>
      {/* okolina u boji UI-ja (beo Instagram ekran → belo okruženje, ništa ne izgleda isečeno) */}
      {envOn ? (
        <>
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: line, background: env as string}} />
          <TopHalf height={line} spec={spec} bare fit="component" seamless={env as string} />
        </>
      ) : <TopHalf height={line} spec={spec} fit="component" zoneBox={zone} pads={pads} noShade={!full} />}
      {/* Blaga crna senka odozdo naviše iznad linije, preko svakog vizuala (i belog app ekrana): titl na liniji se
          izdvaja (CCC 22.11., test s10). */}
      {!full ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: line - 150, height: 150,
          background: 'linear-gradient(180deg, rgba(8,8,10,0) 0%, rgba(8,8,10,0.05) 25%, rgba(8,8,10,0.2) 52%, ' +
            'rgba(8,8,10,0.42) 80%, rgba(8,8,10,0.52) 100%)'}} />
      ) : shade === 'always' ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: line - 300, height: 300,
          background: 'linear-gradient(180deg, rgba(8,8,10,0) 0%, rgba(8,8,10,0.05) 35%, rgba(8,8,10,0.17) 62%, ' +
            'rgba(8,8,10,0.32) 84%, rgba(8,8,10,0.42) 100%)'}} />
      ) : null}
    </>
  );
};

/** Prva kartica videa (hook + kartica, principles.md 82): na frejmu 0 je već stigla (prvi frejm pun, bez ulaza);
 *  moment "počinje" ranije za PRE s, a svi takti (`atT`, s od početka momenta) se pomeraju isto, pa padaju na iste reči. */
const PRE = 1.5;
const shiftAt = (n: any): any => Array.isArray(n) ? n.map(shiftAt)
  : n && typeof n === 'object' ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, k === 'atT' && typeof v === 'number' ? v + PRE : shiftAt(v)]))
  : n;
const arrived = (it: TopItem): TopItem => (it.start <= 0.01 ? {...it, start: it.start - PRE, data: shiftAt(it.data)} : it);

/** Scena 1: senka od dna ekrana (samo dok je kartica na ekranu) + šablon skaliran u kutiju ispod titla. */
const Card: React.FC<{spec: DynSpec; t: number}> = ({spec, t}) => {
  const it = current(spec.items, t);
  if (!it) return null;
  // otvaranje "hook + kartica" (reference B1.4): dok traje hook kartica stoji ispod njega, pa se podigne ispod titla
  // (reflow, ništa se ne resetuje: principles.md 44); skala je ista u obe zone
  const hz = spec.card.hook;
  const rk = hz ? reflowK(t, hz.until) : 1;
  const top = hz ? hz.top + (spec.card.top - hz.top) * rk : spec.card.top;
  const bottom = hz ? hz.bottom + (spec.card.bottom - hz.bottom) * rk : spec.card.bottom;
  const {shade} = spec.card;
  const room = hz ? Math.min(hz.bottom - hz.top, spec.card.bottom - spec.card.top) : bottom - top;
  const fitOf = (x: TopItem) => CARD_FIT[x.kind === 'key' && (x.data as any)?.layout === 'row' ? 'keyrow'
    : x.kind === 'follow' && !(x.data as any)?.name ? 'followbtn' : x.kind] ?? [860, 420];
  const h = fitOf(it)[1];
  // lanac zamena u istom okviru (mini priča, principles.md 78, 82): ista skala za sve delove lanca, manji deo stoji
  // centriran na mestu najvećeg — okvir se ne skuplja i ne skače naviše (revizija 24.11.: logo 250 px → pilula 100 px)
  const i0 = spec.items.indexOf(it);
  let a0 = i0, b0 = i0;
  while (a0 > 0 && (spec.items[a0].data as any)?.swap && Math.abs(spec.items[a0 - 1].end - spec.items[a0].start) < 0.05) a0--;
  while (b0 + 1 < spec.items.length && (spec.items[b0 + 1].data as any)?.swap && Math.abs(spec.items[b0].end - spec.items[b0 + 1].start) < 0.05) b0++;
  const chain = spec.items.slice(a0, b0 + 1);
  const Wc = Math.max(...chain.map((x) => fitOf(x)[0])), Hc = Math.max(...chain.map((x) => fitOf(x)[1]));
  const s = Math.min(1, room / Hc, CARD_W / Wc);
  // centar lanca najviše 40 px niže: manji deo ostaje blizu titla (principles.md 65 ima prednost)
  const dyC = chain.length > 1 ? Math.min(40, ((Hc - h) / 2) * s) : 0;

  // Poslednja kartica videa i njena senka ostaju do poslednjeg frejma (principles.md 58)
  const last = it.end >= Math.max(...(spec.scenes ?? []).map((x) => x.end), 0) - 0.05;
  // zamena u istom okviru (principles.md 78): bez ulaza i izlaza između dve kartice, bljesak umesto ulaza
  const idx = i0;
  const swapIn = Boolean((it.data as any)?.swap);
  const swapOut = Boolean((spec.items[idx + 1]?.data as any)?.swap) && Math.abs((spec.items[idx + 1]?.start ?? 0) - it.end) < 0.05;
  const fade = Math.min(swapIn || it.start <= 0.01 ? 1 : interpolate(t - it.start, [0, 0.25], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
    last || swapOut ? 1 : interpolate(it.end - t, [0, 0.16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const flash = swapIn && t - it.start < 0.18 ? 1 - (t - it.start) / 0.18 : 0;
  const a = shade * fade;
  return (
    <>
      {/* senka iza kartice: od dna ekrana naviše, ili (kartica iznad glave u širokom kadru, principles.md 74) od vrha naniže */}
      <div style={{position: 'absolute', left: 0, right: 0, ...(spec.card.above ? {top: 0, height: bottom + 200} : {bottom: 0, height: 1920 - (top - 200)}),
        background: `linear-gradient(${spec.card.above ? '180deg' : '0deg'}, rgba(0,0,0,${a}) 0%, rgba(0,0,0,${a * 0.85}) 30%, ` +
          `rgba(0,0,0,${a * 0.5}) 60%, rgba(0,0,0,${a * 0.15}) 85%, rgba(0,0,0,0) 100%)`}} />
      {/* centar zone šablona (540, 540) → centar kartice */}
      {/* zona šablona počinje odmah ispod titla (CCC 22.11. v6, s08: bez velikog razmaka između titla i kartice) */}
      {/* iznad glave (širok kadar): dno zone šablona (840) na dno prostora, kartica stoji uz glavu (reference R04, R05, R06) */}
      <div style={{position: 'absolute', left: 0, top: spec.card.above ? bottom - 840 * s - dyC : top - 240 * s + dyC, width: 1080, height: STAGE,
        transform: `scale(${s})`, transformOrigin: '540px 0px', filter: flash > 0 ? `brightness(${1 + 0.9 * flash})` : undefined}}>
        {/* uvek tamna: kartica stoji preko snimka i crne senke (svetla tema bi dala taman tekst na tamnom) */}
        <TopHalf height={STAGE} spec={{...spec, style: 'dark', items: [arrived(it)]}} bare anchor={spec.card.above ? 'bottom' : 'top'} />
      </div>
    </>
  );
};

/** Slojevi ispod hooka i titla. `footage(camera)` crta snimak (sa zumom ili bez). */
export const DynamicBody: React.FC<{spec: DynSpec; cropY: number; footage: (zoom: boolean, split?: boolean) => React.ReactNode; caps?: React.ComponentProps<typeof Captions>}> = ({
  spec, cropY, footage, caps,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const scene = sceneAt(spec, t, fps);
  // Momenti druge scene se ne crtaju: rez je tvrd, šablon koji izlazi ne prelazi u sledeću scenu.
  const ofScene = spec.items.filter((x) => ((x as any).scene ?? 1) === scene);
  // šabloni nikad ne dobijaju scenu pisanu za ovaj video (nemaju šta da nacrtaju: prazna slika je rušila ceo render)
  const mine = {...spec, items: ofScene.filter((x) => x.kind !== 'custom')};
  // scene pisane za ovaj video (src/custom): isti raspored i titl, sadržaj crta sama scena
  // na samom rezu kadar može da ispadne iz oba prozora (zaokruživanje): tada važi najbliža scena, do dva kadra
  const inWin = (x: {start: number; end: number}, m: number) => t >= x.start - m / fps && t < x.end - 0.5 / fps + (m > 0.5 ? m / fps : 0);
  const cu = ofScene.find((x) => x.kind === 'custom' && inWin(x, 0.5))
    ?? (mine.items.some((x) => inWin(x, 0.5)) ? undefined : ofScene.find((x) => x.kind === 'custom' && inWin(x, 2)));
  if (cu && scene === 4) return <CustomStage it={cu} t={t} W={1080} H={1920} acc={spec.accent} />;
  if (cu && scene === 1) {
    const a = spec.card.shade * 0.8 * interpolate(t - cu.start, [0, 0.3], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    return (
      <>
        {footage(true)}
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 1920 - spec.card.top + 200, background: `linear-gradient(0deg, rgba(0,0,0,${a}) 0%, rgba(0,0,0,${a * 0.6}) 55%, rgba(0,0,0,0) 100%)`}} />
        <div style={{position: 'absolute', left: 0, top: spec.card.top + 14}}><CustomStage it={cu} t={t} W={1080} H={1920 - spec.card.top - 14} acc={spec.accent} /></div>
      </>
    );
  }
  if (scene === 1) {
    return (
      <>
        {footage(true)}
        <Card spec={mine} t={t} />
      </>
    );
  }
  if (scene === 2) {
    const line = spec.line;
    return (
      <>
        {cu ? (
          <>
            <CustomPair it={cu} items={spec.items} blend={(spec as any).blend} t={t} W={1080} H={line} acc={spec.accent} />
          </>
        ) : <SplitTop spec={mine} line={line} t={t} shade="always" dyn />}
        <div style={{position: 'absolute', left: 0, top: line, width: 1080, height: 1920 - line, overflow: 'hidden'}}>
          {/* horizontalan izvor: scena 2 ima svoj kadar donje polovine (video-split.mp4, PLAN §29.11) */}
          <div style={{position: 'absolute', left: 0, top: -cropY, width: 1080, height: 1920}}>{footage(false, true)}</div>
        </div>
      </>
    );
  }
  if (scene === 4) {
    // Scena 4 (PLAN §28, CCC 22.11. v6): NAŠA pozadina; UI samo kao elementi (bez pozadine aplikacije); element i
    // titl su grupa u sredini ekrana (titl odmah ispod elementa, sa crnom providnom podlogom); bez senke.
    const it4 = current(mine.items, t);
    const isApp = it4?.kind === 'app';
    // pravi UI ivica do ivice u svojoj boji (principles.md 77, odluka d10); grafike i stranice na našoj pozadini
    // stil čitanja (principles.md 96): stranica sa oznakama je ivica do ivice u boji same stranice, bez okvira (test)
    const read4 = it4?.kind === 'screenshot' && Boolean((it4.data as any)?.marks?.length || (it4.data as any)?.highlight);
    const env4 = isApp || read4 ? envColor(it4) : null;
    fitReport.bottom = -1;
    fitReport.stageTop = spec.stage3;
    return (
      <>
        {env4 ? <div style={{position: 'absolute', inset: 0, background: env4}} /> : <TopHalf height={1920} spec={{...spec, items: []}} noShade />}
        {it4?.kind === 'montage' ? (
          // brza montaža (principles.md 84): pravi kadrovi preko celog ekrana, ivica do ivice
          <TopHalf height={1920} spec={mine} bare safeTop={0} />
        ) : isApp ? (
          <TopHalf height={1920} spec={mine} bare safeTop={240} fit="component" fitAlign="group" seamless={env4 ?? undefined} />
        ) : read4 ? (
          // stil čitanja preko celog ekrana (principles.md 96): stranica ivica do ivice, rečenica u zoni iznad titla
          <TopHalf height={1920} spec={mine} bare safeTop={240} zoneBox={{y: 240, h: PAGE4}} />
        ) : (
          isPage4(it4) ? (
            // stranica kao prozor/telefon, krupno: visoka pozornica 240–1400, titl odmah ispod
            <div style={{position: 'absolute', left: 0, top: 230, width: 1080, height: PAGE4}}>
              <TopHalf height={PAGE4} spec={{...mine, items: mine.items.map((x) => ({...x, data: {...x.data, window: true, liftBig: x.kind === 'screenshot'}}))}} bare safeTop={0}
                zoneBox={{y: 10, h: PAGE4 - 20}} />
            </div>
          ) : (
            <div style={{position: 'absolute', left: 0, top: spec.stage3, width: 1080, height: STAGE}}>
              {/* zona = cela pozornica: rečenica (news center) se centrira u njoj, pa titl zna gde je dno (fitReport) */}
              <TopHalf height={STAGE} spec={{...mine, items: mine.items.map((x) => ({...x, data: {...x.data, group: true}}))}} bare safeTop={0}
                zoneBox={(it4?.data as any)?.layout === 'center' ? {y: 0, h: STAGE} : undefined} />
            </div>
          )
        )}
        {/* titla nema na punom ekranu sa UI-jem/stranicom/grafikom (principles.md 73) */}
      </>
    );
  }
  return (
    <>
      <TopHalf height={1920} spec={{...spec, items: []}} noShade />
      {spec.style === 'light' ? (
        // Light: beli titl na svetloj podlozi → mek tamni oreol samo iza titla (traka preko cele širine je izgledala kao pruga)
        <div style={{position: 'absolute', left: 0, right: 0, top: spec.stage3 + STAGE - 170, height: 340,
          // CCC 21.11.: oreol ostaje, ali blaži (0.42 → 0.28) i mekši (širi prelaz, bez vidljive ivice)
          background: 'radial-gradient(ellipse 500px 160px at 50% 50%, rgba(12,12,16,0.28) 0%, rgba(12,12,16,0.18) 38%, ' +
            'rgba(12,12,16,0.07) 68%, rgba(12,12,16,0) 100%)'}} />
      ) : null}
      <div style={{position: 'absolute', left: 0, top: spec.stage3, width: 1080, height: STAGE}}>
        {/* scena 3: položen snimak/slika preko cele pozornice (WideFull), ne mala kartica */}
        <TopHalf height={STAGE} spec={{...mine, items: mine.items.map((x) => ({...x, data: {...x.data, wide: true}}))}} bare safeTop={0} />
      </div>
      {/* Ista blaga senka odozdo naviše kao u sceni 2: titl ispod pozornice se čita i preko belog ekrana (CCC 22.11., s10) */}
      <div style={{position: 'absolute', left: 0, right: 0, top: spec.stage3 + STAGE - 300, height: 300,
        background: 'linear-gradient(180deg, rgba(8,8,10,0) 0%, rgba(8,8,10,0.05) 35%, rgba(8,8,10,0.17) 62%, ' +
          'rgba(8,8,10,0.32) 84%, rgba(8,8,10,0.42) 100%)'}} />
    </>
  );
};
