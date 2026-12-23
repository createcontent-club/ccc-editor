import React from 'react';
import {ClaudeMark} from 'ccc-kit';
import {CURVE, Cam, Cursor, DESK, Draw, Fit, Ground, INK, Img, Mark, PAPER, Sheet, Svg, abs, k, keys, mix, press, rnd, sans, serif, typed, useAsset} from 'ccc-kit';
import type {SceneProps} from 'ccc-kit';

/** EDITORIAL: štampa. Ideja: Claude te gleda kao urednik kontakt-tabak, pa od snimka složi štampan priručnik.
 *  Koraci = ogroman serifni broj na margini. Kretanje = kamera nad stolom, listovi, olovka. */
const w = (c: SceneProps['cue'], n: number, fb = 0) => c(`w${n}`, fb);
const FR = (i: number) => `f${String(((i % 12) + 12) % 12).padStart(2, '0')}.jpg`;

const Strip: React.FC<{y: number; x: number; from: number}> = ({y, x, from}) => {
  const a = useAsset();
  return (
    <div style={{...abs(x, y - 186, 12 * 322, 372), background: '#121212', boxShadow: '0 18px 34px rgba(40,30,10,0.30)'}}>
      {Array.from({length: 12}, (_, i) => (
        <React.Fragment key={i}>
          <Img src={a(FR(i * 5 + from))} style={{...abs(i * 322 + 11, 46, 300, 280), objectFit: 'cover'}} />
          <span style={{...abs(i * 322 + 14, 331), ...sans(26, 600), color: '#E9DDB8', letterSpacing: 0}}>{from + i + 1}</span>
          <span style={{...abs(i * 322 + 170, 331), ...sans(26, 600), color: '#E9DDB8', letterSpacing: 0}}>{from + i + 1}A</span>
          {Array.from({length: 8}, (_, q) => <i key={q} style={{...abs(i * 322 + 10 + q * 40, 12, 22, 22), borderRadius: 5, background: DESK}} />)}
        </React.Fragment>
      ))}
    </div>
  );
};
const Strips: React.FC<{t: number}> = ({t}) => (
  <div data-ccc-bleed="" style={{position: 'absolute', left: 540, top: 530, transform: 'rotate(-5deg)'}}>
    <Strip y={-404} x={-1500 + t * 34} from={3} /><Strip y={0} x={-1337 - keys(t, [[0, 0], [0.45, 434, 0.95]])} from={0} /><Strip y={404} x={-1420 + t * 34} from={7} />
  </div>
);

const Hook: React.FC<SceneProps> = ({t, cue, acc}) => {
  const go = w(cue, 5) - 0.1, R = 184, Z = 1.4;
  const p = k(t, go, 0.95, CURVE.move), lx = mix(330, 540, p), ly = mix(552, 522, p) + Math.sin(p * Math.PI) * -60;
  const you = k(t, w(cue, 8) + 0.02, 0.5, CURVE.soft);
  return (
    <><Ground color={DESK} t={t} />
      <Cam x={540} y={530} s={1.0 + t * 0.02} cx={540} cy={522}>
        <Strips t={t} />
        <div style={{...abs(lx - R, ly - R, R * 2, R * 2), borderRadius: R * 2, overflow: 'hidden', background: DESK}}>
          <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${R}px, ${R}px) scale(${Z}) translate(${-lx}px, ${-ly}px)`}}><Strips t={t} /></div>
          <div style={{position: 'absolute', inset: 0, borderRadius: R * 2, background: 'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.34), rgba(255,255,255,0) 42%)', boxShadow: 'inset 0 0 40px rgba(0,0,0,0.42)'}} />
        </div>
        <div style={{...abs(lx - R - 15, ly - R - 15, R * 2 + 30, R * 2 + 30), borderRadius: R * 2, border: '20px solid #1B1A16', boxSizing: 'border-box', boxShadow: '0 30px 50px rgba(30,20,0,0.42), inset 0 0 0 3px rgba(255,255,255,0.18)'}} />
        <Svg style={{transform: 'scale(0.86)', transformOrigin: '540px 522px'}}><Draw d="M520 254 C 760 236, 858 400, 832 552 C 806 742, 560 820, 398 754 C 232 684, 214 474, 296 354 C 360 264, 500 232, 640 262" p={you} color={acc} w={17} /></Svg>
        <div style={{...abs(lx + R * 0.5, ly - R - 40, 206, 68), background: PAPER, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, ...serif(47), color: INK, transform: 'rotate(5deg)', boxShadow: '0 10px 20px rgba(30,20,0,0.28)'}}><ClaudeMark size={38} />Claude</div>
      </Cam></>
  );
};

/** Naslovnica: ime funkcije je ime časopisa. */
// Full screen scene (Dynamic 4): only here may the speaker's own cutout appear, because the real speaker is not under it.
const Cover: React.FC<SceneProps> = ({t, cue, acc}) => {
  const a = useAsset(), r = k(t, w(cue, 12) - 0.06, 0.6), s = k(t, w(cue, 14) - 0.1, 0.6), n = k(t, w(cue, 19) - 0.05, 0.4, CURVE.over);
  const up = (p: number, size: number, top: number, txt: string) => (
    <div style={{...abs(0, top, 1080, size * 0.98), overflow: 'hidden', textAlign: 'center', ...serif(size, 0.98), color: '#fff', whiteSpace: 'nowrap'}}><div style={{transform: `translateY(${(1 - p) * 104}%)`}}>{txt}</div></div>
  );
  return (
    <><Ground color={acc} glow="rgba(255,255,255,0.22)" t={t} grain={0.35} />
      <div style={{position: 'absolute', inset: 0}}>
        <div style={{...abs(120, 270, 840), display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '3px solid #fff', paddingBottom: 14, ...serif(44), color: '#fff', letterSpacing: 0}}>
          <span style={{display: 'flex', alignItems: 'center', gap: 14}}><ClaudeMark size={40} color="#fff" />Claude</span><span>New feature</span></div>
        {up(r, 262, 366, 'Record a')}{up(s, 456, 574, 'Skill')}
        <Img src={a('me-4.3.png')} style={{...abs(-30, 846, 1140), transformOrigin: '50% 100%', transform: `scale(${t * 0.008 + mix(1.46 + t * 0.05, 1, k(t, w(cue, 12) - 0.34, 0.62, CURVE.move))})`, filter: 'drop-shadow(0 0 40px rgba(0,20,80,0.25))'}} />
        <div style={{...abs(136, 1226, 236, 236), borderRadius: 300, background: PAPER, color: INK, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', ...serif(50, 0.94), transform: `rotate(-9deg) scale(${n})`, opacity: Math.min(1, n * 3), boxShadow: '0 22px 40px rgba(0,10,50,0.35)'}}>A couple<br />weeks<br />old</div>
      </div></>
  );
};

const LOREM = ['The council met on Tuesday and agreed to meet again. Members said the talks were useful and that more talks would follow in the spring.',
  'Rain is expected in the north, with some sun later in the week. Drivers should allow more time on the coastal road.', 'A bakery on the corner has changed its hours. It now opens at six and closes when the bread is gone.',
  'Readers write about the bus timetable, the new benches, and a cat that waits at the station each morning.'];
const Txt: React.FC<{x: number; y: number; w: number; h: number; n: number; head?: string}> = ({x, y, w: W, h, n, head}) => (
  <div style={{...abs(x, y, W, (head ? 34 : 0) + 15.84 * Math.floor((h - (head ? 34 : 0)) / 15.84)), overflow: 'hidden', ...serif(12, 1.32), letterSpacing: 0, color: 'rgba(21,20,15,0.72)', textAlign: 'justify'}}>
    {head ? <div style={{...serif(27, 1), color: INK, marginBottom: 7, height: 27, textAlign: 'left', whiteSpace: 'nowrap'}}>{head}</div> : null}
    {Array.from({length: 18}, (_, i) => <p key={i} style={{margin: 0, textIndent: i ? 12 : 0}}>{LOREM[(i + n) % 4]}</p>)}
  </div>
);
/** Gravira većnice: šrafura kao u starim novinama. */
const Hall: React.FC<{x: number; y: number}> = ({x, y}) => (
  <svg width={400} height={210} viewBox="0 0 400 210" style={{position: 'absolute', left: x, top: y, border: `2px solid ${INK}`, boxSizing: 'border-box', overflow: 'hidden'}} fill="none" stroke={INK}>
    {Array.from({length: 24}, (_, i) => <path key={i} d={`M0 ${5 + i * 6} H400`} strokeWidth={0.5 + 1.3 * (1 - i / 24)} />)}
    <path d="M96 78 L200 26 L304 78 Z" fill={PAPER} strokeWidth={3} /><path d="M126 71 L200 35 L274 71 Z" strokeWidth={1.5} />
    <rect x={92} y={78} width={216} height={14} fill={PAPER} strokeWidth={3} /><rect x={102} y={92} width={196} height={76} fill={INK} />
    {[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x={106 + i * 34.4} y={92} width={16} height={76} fill={PAPER} strokeWidth={2} />{[4, 8, 12].map((q) => <path key={q} d={`M${106 + i * 34.4 + q} 94 V166`} strokeWidth={1} />)}</g>)}
    {[0, 1, 2].map((i) => <rect key={i} x={88 - i * 14} y={168 + i * 10} width={224 + i * 28} height={10} fill={PAPER} strokeWidth={2.4} />)}
    <rect x={0} y={198} width={400} height={12} fill={PAPER} stroke="none" /><path d="M0 198 H400" strokeWidth={3} />
    {[30, 350].map((c) => <g key={c}><path d={`M${c + 8} 198 V150`} strokeWidth={5} /><circle cx={c + 8} cy={132} r={27} fill={PAPER} strokeWidth={2.6} />{Array.from({length: 7}, (_, q) => <path key={q} d={`M${c - 10 + q * 6} ${148 - q} l12 -24`} strokeWidth={1.6} />)}</g>)}
  </svg>
);
/** Vest zakopana u novinama: skoro niko je nije video. */
const Buried: React.FC<SceneProps> = ({t, cue, acc}) => {
  const z = k(t, w(cue, 25) - 0.1, 0.8, CURVE.move), c = k(t, w(cue, 27) - 0.05, 0.5, CURVE.soft);
  return (
    <><Ground color={DESK} t={t} />
      <Cam x={mix(500, 706, z)} y={mix(335, 655, z)} s={mix(0.82, 2.75, z) + t * 0.012} r={mix(-2, -1, z)} cx={540} cy={530}>
        <Sheet w={1000} h={1000} lift={0.7}><div data-ccc-bleed="">
          <div style={{...abs(40, 26, 920), textAlign: 'center', ...serif(104, 1), color: INK, borderBottom: `4px double ${INK}`, paddingBottom: 12}}>The Morning News</div>
          <div style={{...abs(40, 168, 610), ...serif(66, 0.96), color: INK}}>Council agrees to meet again next month</div>
          <Hall x={40} y={312} /><Txt x={40} y={540} w={190} h={420} n={0} /><Txt x={250} y={540} w={190} h={420} n={2} /><Txt x={460} y={310} w={190} h={230} n={1} />
          <Txt x={680} y={172} w={280} h={370} n={3} head="Rain in the north" />
          <Txt x={460} y={556} w={130} h={404} n={2} head="Letters" /></div>
          <div style={{...abs(610, 598, 196, 112), border: `2px solid ${INK}`, boxSizing: 'border-box', padding: '0 12px 5px', color: INK, background: PAPER, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 5, ...serif(16), letterSpacing: 0}}><ClaudeMark size={14} />New in Claude</div><div style={{...serif(37, 1), marginTop: 5, whiteSpace: 'nowrap'}}>Record a Skill</div></div>
          <div data-ccc-bleed=""><Txt x={610} y={728} w={350} h={232} n={0} head="Bakery changes its hours" /><Txt x={826} y={556} w={134} h={156} n={1} /></div>
          <Svg w={1000} h={1000}><Draw d="M700 582 C 790 572, 838 612, 828 658 C 816 716, 700 734, 634 718 C 576 702, 578 624, 624 600 C 654 584, 700 578, 742 586" p={c} color={acc} w={6.5} /></Svg>
        </Sheet>
      </Cam></>
  );
};

const Numeral: React.FC<{n: number; t: number; acc: string; size?: number; x?: number; y?: number}> = ({n, t, acc, size = 430, x = 62, y = 236}) => (
  <div style={{...abs(x, y, size * 0.6, size * 0.86), overflow: 'hidden', ...serif(size, 0.86), color: acc, letterSpacing: 0}}><div style={{transform: `translateY(${(1 - k(t, 0, 0.55)) * 60}%)`}}>{n}</div></div>
);

/** 1: gravira ekrana koji se snima; pravi brojevi, a plavi se upisuju dok radi. */
const Fig1: React.FC<SceneProps> = ({t, dur, cue, acc}) => {
  const d = (a: number, l = 0.6) => k(t, a - 0.5, l, CURVE.soft), at = (i: number) => w(cue, [34, 35, 36, 37][i]) - 0.02, tal = w(cue, 38) - 0.1;
  const T = 372, RH = 82, R = [['Leads', '48', '52'], ['Calls', '21', '26'], ['Clients', '6', '8'], ['Emails', '130', '142']];
  const cy = keys(t, [[T + RH * 3.4, 0], ...[0, 1, 2, 3].map((i) => [at(i) - 0.2, T + RH * (i + 0.52), 0.19] as [number, number, number])], CURVE.move);
  return (
    <><Ground color={PAPER} t={t} />
      <Fit box={[40, 236, 996, 546]} t={t} dur={dur} low={0.62}><Numeral n={1} t={t + 0.12} acc={acc} />
      <div style={{position: 'absolute', inset: 0, transform: 'translateX(-24px)'}}>
      <Svg h={960}>
        <Draw d={`M346 262 H 1000 Q 1022 262 1022 284 V ${T + RH * 4 + 14} H 324 V 284 Q 324 262 346 262 Z`} p={d(0, 0.7)} w={7} />
        <Draw d={`M286 ${T + RH * 4 + 40} H 1060 L 1038 ${T + RH * 4 + 74} Q 1034 ${T + RH * 4 + 80} 1024 ${T + RH * 4 + 80} H 322 Q 312 ${T + RH * 4 + 80} 308 ${T + RH * 4 + 74} Z`} p={d(0.05, 0.6)} w={7} />
        <Draw d={`M352 ${T} H 994`} p={d(0.15)} w={4.5} />
        {[1, 2, 3].map((r) => <Draw key={r} d={`M352 ${T + r * RH} H 994`} p={d(0.2 + r * 0.04)} w={2.5} />)}
        {[590, 790].map((x) => <Draw key={x} d={`M${x} ${T} V ${T + RH * 4 - 6}`} p={d(0.2)} w={2.5} />)}
        <circle cx={370} cy={317} r={16 + 2 * Math.sin(t * 7)} fill="#E0312B" />
        {[0, 1, 2, 3].map((i) => <Draw key={i} d={`M${88 + i * 42} ${664 + (i % 2) * 5} l ${-6 + i * 3} 112`} p={k(t, tal + i * 0.085, 0.12)} w={11} />)}
        <Draw d="M58 752 C 120 726, 184 700, 246 684" p={k(t, tal + 0.36, 0.16)} w={11} />
      </Svg>
      <div style={{...abs(402, 288), ...serif(54), color: INK}}>Recording</div>
      {R.map((r, i) => r.map((c, q) => { const p = q < 2 ? k(t, 0.02 + i * 0.05, 0.3) : k(t, at(i) + 0.02, 0.24, CURVE.soft);
        return <div key={`${i}${q}`} style={{...abs([356, 614, 814][q], T + i * RH, 190, RH), display: 'flex', alignItems: 'center', ...serif(q === 2 ? 74 : 62), color: q === 2 ? acc : INK, letterSpacing: 0, clipPath: `inset(-10% ${(1 - p) * 100}% -10% -5%)`}}>{c}</div>; }))}
      <Cursor x={934} y={cy} down={Math.max(...[0, 1, 2, 3].map((i) => press(t, at(i))))} s={1.3} /></div></Fit></>
  );
};

/** 2: strana sa citatom; isečen portret iz snimka stvarno izgovara rečenicu (12 kadrova u sekundi), glas se širi iza glave. */
const Quote: React.FC<SceneProps> = ({t, dur, cue, acc}) => {
  const a = useAsset(), turn = k(t, w(cue, 47) - 0.12, 0.5, CURVE.move), q = Math.max(0, Math.min(40, Math.floor(t * 12))), talk = 0.25 + 0.75 * k(t, w(cue, 45) - 0.08, 0.3);
  const W = ({n, s, mark, x, now}: {n: number; s: string; mark?: boolean; x?: boolean; now?: boolean}) => {
    const at = now ? -0.12 : w(cue, n) - 0.05, p = k(t, at, 0.42), dn = press(t, at + 0.2), mk = k(t, at + 0.02, 0.3, CURVE.soft);
    return (
      <span style={{display: 'inline-block', position: 'relative', marginRight: '0.2em', opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 0.24}em)`}}>
        {mark ? <Mark p={mk} color={acc} low={0.1}><span style={{display: 'block', position: 'relative'}}>{s}<span style={{position: 'absolute', left: 0, top: 0, color: '#fff', clipPath: `inset(-20% ${(1 - mk) * 106}% -20% -10%)`}}>{s}</span></span></Mark> : s}
        {x ? <span style={{position: 'absolute', left: 'calc(100% - 4px)', top: '52%'}}><Cursor x={0} y={0} s={1.9} down={dn} /></span> : null}
      </span>
    );
  };
  const wave = Array.from({length: 54}, (_, i) => { const e = Math.abs(i - 26.5) / 26.5, h = 6 + talk * 150 * Math.abs(Math.sin(i * 0.7 + t * 7) * Math.sin(i * 0.31 + t * 3.1)) * (1 - e * 0.75); return `M${10 + i * 20} ${1430 - h} V ${1430 + h}`; }).join(' ');
  const j = (m: number) => (rnd(Math.floor(q / 2) + m) - 0.5);
  return (
    <><Ground color={PAPER} t={t} />
      <div style={{...abs(0, 1190, 1080, 730), background: acc}} /><div style={{...abs(0, 1190, 1080, 730), backgroundImage: `url(${a('paper.png')})`, opacity: 0.35}} />
      <Svg><path d={wave} stroke="#fff" strokeWidth={9} strokeLinecap="round" /></Svg>
      <Img src={a(`t${String(q).padStart(2, '0')}.webp`)} style={{...abs(-20, 925, 1120), transformOrigin: '50% 100%', transform: `translate(${j(3) * 5}px, ${j(9) * 4}px) rotate(${j(1) * 0.9}deg) scale(${1 + t * 0.008})`, filter: 'drop-shadow(0 14px 22px rgba(0,15,60,0.32))'}} />
      <Fit box={[62, 226, 956, 740]} t={t} dur={dur} top={270}><Numeral n={2} t={t + 0.18} acc={acc} size={430} />
      <div style={{...abs(300, 226, 780), ...serif(216, 0.94), color: INK, transform: `translateY(${-turn * 160}px)`, opacity: Math.max(0, 1 - turn * 2.4)}}><W n={41} s="While" now /><br /><W n={43} s="you work," /><br /><W n={45} s="you talk." /></div>
      <div style={{...abs(304, 230 + (1 - turn) * 130, 776), ...serif(154, 0.95), color: INK, opacity: Math.max(0, Math.min(1, turn * 2 - 0.9))}}>
        <W n={47} s="Explain" /><br /><W n={49} s="why" mark /><W n={50} s="you're" /><br /><W n={51} s="clicking," x /><br /><W n={52} s="what" mark /><W n={53} s="you're" /><br /><W n={54} s="clicking." x />
      </div></Fit></>
  );
};

/** 3: listovi se slože i ukoriče. */
const Bind: React.FC<SceneProps> = ({t, dur, cue, acc}) => {
  const close = k(t, w(cue, 60) - 0.05, 0.75, CURVE.move), X = 372, Y = 246, BW = 480, BH = 606;
  const a = useAsset(), st = [55, 56, 57, 58].map((n) => w(cue, n) - 0.08);
  return (
    <><Ground color={DESK} t={t} />
      <Fit box={[62, 232, 812, 632]} t={t} dur={dur} low={0.62}><Numeral n={3} t={t} acc={acc} />
      <div style={{position: 'absolute', inset: 0, transform: `translateX(${mix(20, 0, close)}px)`, transformOrigin: '655px 530px'}}>
        <div style={{...abs(X - 5, Y - 5, BW + 14, BH + 14), borderRadius: 8, background: '#0047B8', boxShadow: '0 30px 60px rgba(40,30,10,0.34)'}} />
        {st.map((s, i) => { const p = k(t, s, 0.5); return (
          <Sheet key={i} w={BW} h={BH} lift={0.15 + 0.7 * (1 - p)} style={{left: X + (1 - p) * 700, top: Y + (1 - p) * -120 - i * 2, transform: `rotate(${(1 - p) * 24 + (rnd(i) - 0.5) * 1.6 * (1 - close)}deg)`, opacity: Math.min(1, p * 5)}}>
            <div style={{...abs(34, 34, BW - 68, 262), background: '#121212', overflow: 'hidden'}}><Img src={a(FR(i * 3))} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 20%'}} /></div>
            <div style={{...abs(34, 318), ...serif(66, 1), color: INK}}>{['Open it', 'Copy totals', 'Write it up', 'Send it'][i]}</div>
            {[0, 1, 2, 3].map((q) => <i key={q} style={{...abs(34, 412 + q * 38, q === 3 ? 200 : BW - 68, 9), background: 'rgba(21,20,15,0.16)'}} />)}
          </Sheet>); })}
        <div style={{...abs(X, Y - 8, BW + 4, BH + 6), perspective: 1900, perspectiveOrigin: '50% 50%'}}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '0 50%', transform: `rotateY(${mix(-90, 0, close)}deg)`, opacity: close > 0.01 ? 1 : 0, borderRadius: 6, background: acc, backgroundImage: close > 0 ? `url(${a('paper.png')})` : undefined, boxShadow: 'inset 16px 0 22px rgba(0,20,90,0.35)'}}>
            {close > 0 ? <><div style={{...abs(48, 54), ...serif(122, 0.92), color: '#fff'}}>Weekly<br />report</div><div style={{...abs(48, 312, BW - 96, 4), background: '#fff'}} />
              <div style={{...abs(48, 490), display: 'flex', alignItems: 'center', gap: 14, ...serif(64), color: '#fff', opacity: k(t, w(cue, 64) - 0.05, 0.25)}}><ClaudeMark size={50} color="#fff" />A skill</div></> : null}
          </div></div>
      </div></Fit></>
  );
};

/** Sledeći put: ceduljica sa molbom, pa se spisak sam štiklira. */
const Ask: React.FC<SceneProps> = ({t, dur, cue, acc}) => {
  const ask = 0.22, run = w(cue, 74) - 0.12, L = ['Open the file', 'Copy the totals', 'Write it up', 'Send it'], done = k(t, w(cue, 77) + 0.02, 0.4, CURVE.over);
  return (
    <><Ground color={DESK} t={t} />
      <Fit box={[62, 246, 940, 1330]} t={t} dur={dur}>
        <Sheet w={900} h={1010} lift={0.6} style={{left: 90, top: 560, transform: `translateY(${(1 - k(t, 0, 0.7)) * 90}px)`}}>
          <div style={{...abs(64, 150, 772, 4), background: INK}} /><div style={{...abs(64, 50), ...serif(88), color: INK}}>Weekly report</div>
          {L.map((s, i) => { const p = k(t, run + i * 0.2, 0.26, CURVE.soft); return (
            <div key={s} style={{...abs(64, 196 + i * 190, 772, 168), borderBottom: '2px solid rgba(21,20,15,0.18)', display: 'flex', alignItems: 'center', gap: 40}}>
              <svg width={104} height={104} viewBox="0 0 104 104" style={{overflow: 'visible'}}><rect x={8} y={12} width={80} height={80} fill="none" stroke={INK} strokeWidth={5} /><Draw d="M20 50 L 46 78 L 112 -4" p={p} color={acc} w={17} /></svg>
              <span style={{...serif(98), color: INK}}>{s}</span></div>); })}
        </Sheet>
        <Sheet w={780} h={270} lift={0.9} color="#FFFFFF" style={{left: 74, top: 270, transform: `rotate(-3deg) translateY(${(1 - k(t, 0.05, 0.6)) * -60}px)`}}>
          <div style={{...abs(48, 40), display: 'flex', alignItems: 'center', gap: 14, ...serif(50), color: 'rgba(21,20,15,0.66)'}}><ClaudeMark size={46} />Dear Claude,</div>
          <div style={{...abs(48, 128), ...serif(94), color: INK, whiteSpace: 'nowrap'}}>{typed('weekly report, please.', t, ask, 21)}</div></Sheet>
        <div style={{...abs(640, 1330, 330, 200), transform: `rotate(-10deg) scale(${mix(1.5, 1, done)})`, opacity: Math.min(1, done * 3), border: `12px solid ${acc}`, borderRadius: 18, color: acc, background: 'rgba(251,249,244,0.94)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...serif(150), boxSizing: 'border-box', paddingBottom: 14}}>Done</div>
      </Fit></>
  );
};
export const scenes: Record<string, React.FC<SceneProps>> = {Hook, Name: Cover, Unheard: Buried, One: Fig1, Two: Quote, Three: Bind, Run: Ask};
