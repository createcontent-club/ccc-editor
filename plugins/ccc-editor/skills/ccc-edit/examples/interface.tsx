/** LEVEL OF FINISH for the Interface style: three scenes of one video (a reel, its comments and the clients behind them).
 *  Read for craft: app points, real rows and people, one cause per change, whole rows, timing on words. Do not copy the pictures. */
import React from 'react';
import {Area, CURVE, Clip, Comment, DK, Face, IG, Ico, Img, LT, Num, Panel, Pt, Screen, Switch, Tag, Tap, abs, k, keys, mix, press, rise, tx, useAsset} from 'ccc-kit';
import type {SceneProps} from 'ccc-kit';

// ./common of that video: curves, the people (same number = same person everywhere), thumbnails
const IOS = CURVE.ios, MOVE = CURVE.move, brand = (a: string) => a;
const WHO: Record<number, [string, string]> = {2: ['Maya Lin', 'mayalin.co'], 8: ['Nia Okoro', 'nia.okoro'], 9: ['Luca Moretti', 'lucamoretti'], 11: ['Theo Grant', 'theo_grant'], 19: ['Kenji Mori', 'kenjimori']};
const Thumb: React.FC<{f: string; w: number; h: number; r?: number; pos?: string}> = ({f, w, h, r = 10, pos = '50% 30%'}) => { const a = useAsset(); return <div style={{width: w, height: h, borderRadius: r, overflow: 'hidden'}}><Img src={a(f)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos}} /></div>; };

/** The comments of the reel. The AI pass goes down the list and sorts every person: dream client or not. */
const LIST: [number, boolean, string][] = [[2, true, 'GUIDE'], [11, false, 'first 🔥'], [9, true, 'GUIDE please'], [19, false, 'what camera?'], [8, true, 'Guide!']];
export const Check: React.FC<SceneProps> = ({t, dur, cue, acc: raw}) => {
  const acc = brand(raw), ai = k(t, cue('w237') - 0.12, 0.45, IOS), go = cue('w240') - 0.1, step = [go, cue('w242'), cue('w244') - 0.05, cue('w246') - 0.05, cue('w247') + 0.02], H = 54;
  const cur = keys(t, [[0, 0], ...step.slice(1).map((s, i) => [s - 0.08, i + 1, 0.36] as [number, number, number])], MOVE), scan = k(t, go - 0.15, 0.3) * (1 - k(t, cue('w249') - 0.1, 0.3));
  const sort = k(t, cue('w249') - 0.08, 0.35), no = k(t, cue('w252') - 0.1, 0.35), scroll = keys(t, [[0, 0], [step[3] - 0.1, 2, 0.55]], MOVE) * H;
  return (
    <Screen t={t} tone="dark" at={[80, 70]}><Pt t={t} dur={dur} ry={-4} rx={2}>
      <Panel x={0} y={0} w={300} h={219} r={26} tone="dark">
        <div style={{...abs(0, 55, 300, 164), overflow: 'hidden'}}>
          <div style={{position: 'absolute', top: -scroll, width: 300}}>
            <div style={{...abs(8, cur * H + 2, 284, H - 5), borderRadius: 15, background: `color-mix(in srgb, ${acc} 26%, transparent)`, boxShadow: `inset 0 0 0 1.200px ${acc}`, opacity: scan}} />
            {LIST.map(([p, ok, s], i) => { const r = k(t, step[i] + 0.16, 0.35, IOS); return (
              <div key={p} style={{...abs(17, i * H + 7, 266), opacity: ok ? 1 : 1 - 0.55 * no}}><Comment w={266} face={<Face i={p} s={36} off={ok ? 0 : no} style={{marginTop: 2}} />} name={WHO[p][1]} time={`${i + 2}m`} text={s} sub={null}
                right={<div style={{alignSelf: 'center', ...rise(r, 0, 5)}}><Tag c={ok ? '#4BE07A' : '#A3A8B4'} fs={12.500 + (ok ? 0.8 * Math.sin(Math.PI * sort) : 0)}>{ok ? 'Dream client' : 'Not a fit'}</Tag></div>} /></div>); })}
          </div>
        </div>
        <div style={{...abs(0, 0, 300, 55), background: '#171A21', borderBottom: `0.6px solid ${DK.line}`}}><i style={{...abs(132, 7, 36, 4), borderRadius: 4, background: '#4A4F5B'}} /><div style={{...abs(17, 21), display: 'flex', alignItems: 'center', gap: 8, ...tx(18, 600, DK.ink, 1.2)}}><IG n="comment" s={19} />Comments</div>
          <div style={{position: 'absolute', right: 15, top: 17, ...rise(ai, 0)}}><div style={{height: 28, padding: '0 11px', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 6, background: acc, ...tx(13.500, 600, '#fff', 1)}}><Ico n="Sparkle" s={15} w="fill" c="#fff" style={{transform: `rotate(${mix(0, 90, k(t, go, 1.6, MOVE))}deg)`}} />AI check</div></div></div>
      </Panel>
    </Pt></Screen>
  );
};

/** The automation canvas: almost every video is wired into one keyword trigger. */
export const Wires: React.FC<SceneProps> = ({t, dur, cue, acc: raw}) => {
  const acc = brand(raw), at = [cue('w191') - 0.1, cue('w192') - 0.02, cue('w193') + 0.02], plug = at.map((a) => k(t, a, 0.5, MOVE)), on = k(t, cue('w197') - 0.1, 0.4), ys = [-6, 70, 146], NX = 154, NY = 108;
  const z = keys(t, [[1.01, 0], [cue('w195') - 0.1, 1, 0.8]]), flow = (t * 0.9) % 1;
  return (
    <Screen t={t} tone="light" at={[30, 60]}><Pt t={t} dur={dur} push={0} z={z} fx={mix(150, 150, on)} rx={3} ry={-5}>
      <svg data-ccc-bleed="" style={{...abs(-120, -120), overflow: 'visible'}} width={540} height={460}>{Array.from({length: 27 * 23}, (_, i) => <circle key={i} cx={(i % 27) * 20} cy={Math.floor(i / 27) * 20} r={0.9} fill="#8C97AE" opacity={0.42} />)}</svg>
      <svg style={{...abs(0, 0), overflow: 'visible'}} width={300} height={219}>{ys.map((y, i) => { const cy = y + 35, d = `M104 ${cy} C136 ${cy} 122 ${NY} ${NX} ${NY}`; return <g key={i} fill="none" strokeLinecap="round"><path d={d} stroke="#B9C1D0" strokeWidth={2} strokeDasharray="1 5" /><path d={d} pathLength={1} stroke={acc} strokeWidth={2.6} strokeDasharray={`${plug[i]} 2`} opacity={plug[i] > 0 ? 1 : 0} />
        {plug[i] >= 1 ? <path d={d} pathLength={1} stroke={acc} strokeWidth={7} strokeDasharray="0.001 2" strokeDashoffset={-((flow + i * 0.33) % 1)} /> : null}</g>; })}</svg>
      {ys.map((y, i) => (
        <Panel key={i} x={0} y={y} w={104} h={70} r={15}>
          <div style={abs(6, 6)}>{i === 1 ? <Clip f="funnel-content.mp4" w={92} h={58} r={10} pos="50% 20%" /> : <Thumb f={i ? 'img-4021.jpg' : 'shot-4.jpg'} w={92} h={58} r={10} pos={i ? '50% 26%' : '50% 34%'} />}</div>
          <div style={{...abs(12, 12, 24, 24), borderRadius: 7, background: 'rgba(0,0,0,0.42)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}><IG n="reel" s={16} w={2.1} /></div>
        </Panel>))}
      {ys.map((y, i) => <i key={i} style={{...abs(99.500, y + 30.500, 9, 9), borderRadius: 9, background: '#fff', boxShadow: `inset 0 0 0 2.200px ${plug[i] > 0 ? acc : '#B9C1D0'}`}} />)}
      <Panel x={NX} y={42} w={146} h={132} r={20} style={{transform: `scale(${1 + 0.02 * Math.sin(Math.PI * on)})`}}>
        <div style={{...abs(13, 13), display: 'flex', alignItems: 'center', gap: 9}}><div style={{width: 32, height: 32, borderRadius: 9, background: 'linear-gradient(135deg, #FF9A3D, #E1306C 55%, #8A3DF0)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}><IG n="comment" s={19} w={2.2} /></div>
          <div><div style={tx(11.500, 500, LT.mut, 1.25)}>When someone</div><div style={tx(14.500, 600, LT.ink, 1.25)}>comments</div></div></div>
        <div style={{...abs(12, 60, 122, 58), borderRadius: 13, background: `color-mix(in srgb, ${acc} ${on * 100}%, ${LT.fill})`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7}}><Ico n="Key" s={20} w="fill" c={on > 0.5 ? '#fff' : LT.dim} /><span style={{...tx(27, 600, on > 0.5 ? '#fff' : LT.mut, 1), letterSpacing: '0.01em'}}>GUIDE</span></div>
      </Panel>
      <i style={{...abs(NX - 4.500, NY - 4.500, 9, 9), borderRadius: 9, background: '#fff', boxShadow: `inset 0 0 0 2.200px ${plug[0] >= 1 ? acc : '#B9C1D0'}`}} />
    </Pt></Screen>
  );
};

/** Insights: the viral spike settles into a steady line. Below it the ad campaign is switched off. */
export const Spike: React.FC<SceneProps> = ({t, dur, cue, acc: raw}) => {
  const acc = brand(raw), drop = k(t, cue('w23') - 0.05, 0.65, MOVE), hit = cue('w27') - 0.05, off = k(t, hit + 0.06, 0.32, IOS), go = k(t, hit - 0.55, 0.45, MOVE);
  const calm = [0.2, 0.26, 0.25, 0.32, 0.36, 0.38, 0.45, 0.47, 0.54], wild = [0.12, 0.14, 0.12, 0.2, 0.98, 0.3, 0.14, 0.12, 0.1], ys = calm.map((c, i) => mix(wild[i], c, drop));
  const pts = ys.map((y, i) => [i / 8, y] as [number, number]);
  return (
    <Screen t={t} tone="light" at={[60, 30]}><Pt t={t} dur={dur} rx={3} ry={4}>
      <Panel x={0} y={0} w={300} h={146} r={22}>
        <div style={{...abs(17, 14), ...tx(17, 600, LT.ink, 1.2)}}>Views</div>
        <div style={{position: 'absolute', right: 16, top: 13, display: 'flex', alignItems: 'center', gap: 5, ...tx(13.500, 500, LT.mut, 1.5)}}>Last 30 days<Ico n="CaretDown" s={12} c={LT.mut} w="bold" /></div>
        {[0, 1, 2].map((i) => <div key={i} style={{...abs(17, 54 + i * 34, 266), borderTop: `0.6px solid ${LT.line}`}} />)}
        <div style={abs(17, 50)}><Area w={266} h={80} pts={pts} p={mix(0.6, 1, k(t, -0.1, 0.5))} c={acc} id="sp" sw={2.8} /></div>
        <div style={{...abs(150 - 47, 40), opacity: 1 - k(t, cue('w24') + 0.05, 0.2), transform: `translate(${-36}px, ${drop * 34}px)`, padding: '5px 10px', borderRadius: 9, background: LT.ink, ...tx(13.500, 600, '#fff', 1.2)}}>Went viral</div>
        <div style={{...abs(192, 34), opacity: k(t, cue('w24') + 0.1, 0.3), transform: `translateY(${(1 - drop) * 10}px)`, display: 'flex'}}>{[2, 9, 8, 4].map((q, i) => <Face key={q} i={q} s={27} style={{marginLeft: i ? -7 : 0, boxShadow: '0 0 0 2px #fff', borderRadius: 30}} />)}</div>
      </Panel>
      <Panel x={0} y={157} w={300} h={62} r={20}><div style={{position: 'absolute', inset: '0 16px 0 14px', display: 'flex', alignItems: 'center', gap: 11}}>
        <div style={{width: 36, height: 36, borderRadius: 10, background: off > 0.5 ? '#C5CAD5' : acc, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Ico n="Megaphone" s={21} w="fill" c="#fff" /></div>
        <div style={{flex: 1}}><div style={tx(16, 600, LT.ink, 1.25)}>Ad spend</div><div style={{...tx(13, 400, LT.mut, 1.3), whiteSpace: 'nowrap'}}>{off > 0.5 ? 'Campaign off' : 'Campaign on'}</div></div>
        <span style={tx(22, 600, off > 0.9 ? LT.ink : LT.mut, 1)}><Num v={Math.round(1200 * (1 - k(t, hit + 0.06, 0.4, MOVE)))} pre="$" /></span><Switch p={1 - off} /></div></Panel>
      <Tap x={mix(330, 259, go)} y={mix(230, 188, go)} p={press(t, hit)} o={go * (1 - k(t, hit + 0.35, 0.2))} />
    </Pt></Screen>
  );
};
