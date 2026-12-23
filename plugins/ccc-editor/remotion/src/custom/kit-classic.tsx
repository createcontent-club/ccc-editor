import React, {createContext, useContext} from 'react';
import {Freeze, Img, useCurrentFrame, useVideoConfig} from 'remotion';
import {CURVE, Caret, Clip, SafeCtx, StartCtx, abs, bars, glide, k, mix, press, typed, useAsset} from './kit';
import {Face, Ico, Panel, tx} from './kit-ui';
import {useFont} from './kit';

/**
 * Stil CLASSIC: samo slike o kojima se govori. Slika nosi scenu, a miran pokret samo vodi pogled: spor prilaz, pretapanje,
 * zatamnjen ostatak, marker preko reda. Sve što stoji NA slici crta se u njenim pikselima (dete `Pic`-a), pa putuje sa njom.
 */
type Size = [number, number];
/** Kadar slike: [vreme, cx, cy, z, trajanje]. cx, cy = tačka slike (0..1) u sredini okvira, z = 1 slika tačno popuni okvir. */
export type View = [number, number, number, number, number?];
const SizeCtx = createContext<Size>([1080, 960]);

export const CALM = CURVE.soft;
/** Pojava pretapanjem; `out` = kad nestaje. */
export const fade = (t: number, at: number, len = 0.5, out?: number) => k(t, at, len, CALM) * (out === undefined ? 1 : 1 - k(t, out, len, CALM));
/** Koliko je slika „upaljena": ostale čekaju prigušene (`low`), nikad potpuno nestale. */
export const lit = (p: number, low = 0.3): React.CSSProperties => ({opacity: mix(low, 1, p)});

/** Ravna mirna podloga: light = topla bela, dark = skoro crna. */
export const Plain: React.FC<{tone?: 'light' | 'dark'; color?: string}> = ({tone = 'light', color}) => (
  <div data-ccc-bleed="" style={{position: 'absolute', inset: 0, background: color ?? (tone === 'dark' ? '#0F1013' : '#F3F2EF')}} />
);
/** Podloga od same slike, van fokusa (za sliku koja ne popunjava kadar). */
export const Haze: React.FC<{f: string; dim?: number; tone?: 'light' | 'dark'}> = ({f, dim = 0.42, tone = 'dark'}) => {
  const a = useAsset();
  return <div data-ccc-bleed="" style={{position: 'absolute', inset: 0, overflow: 'hidden', background: tone === 'dark' ? '#0F1013' : '#F3F2EF'}}>
    <Img src={a(f)} style={{position: 'absolute', left: '-15%', top: '-15%', width: '130%', height: '130%', maxWidth: 'none', objectFit: 'cover', filter: 'blur(58px) saturate(1.1)'}} />
    <div style={{position: 'absolute', inset: 0, background: tone === 'dark' ? `rgba(10,11,14,${dim})` : `rgba(246,245,242,${dim})`}} /></div>;
};

/**
 * Slika ili klip u okviru. `view` je put kamere preko slike (jedan ili više kadrova); okvir je uvek popunjen, ivica slike se ne vidi.
 * `drift` = spor prilaz kroz celu scenu. `from` = sekunda klipa, `until` = sekunda klipa na kojoj slika stane (posle nje je rez ili natpis u izvoru). `play` = sekunda SCENE kad klip krene (do tada stoji prvi kadar). Deca se crtaju u pikselima slike (Focus, Lines).
 */
export const Pic: React.FC<{f: string; size: Size; t: number; dur: number; w?: number; h?: number; x?: number; y?: number; r?: number; view?: View[]; drift?: number; from?: number; until?: number; play?: number; o?: number; bw?: boolean; shadow?: boolean; children?: React.ReactNode}> =
  ({f, size, t, dur, w = 1080, h = 960, x = 0, y = 0, r = 0, view = [[0, 0.5, 0.5, 1]], drift = 0.045, from, until, play = 0, o = 1, bw, shadow, children}) => {
    const a = useAsset(), {fps} = useVideoConfig(), q0 = useCurrentFrame(), start = useContext(StartCtx) + play, go = Math.round(start * fps), stop = until === undefined ? Infinity : Math.round((start + until - (from ?? 0)) * fps), [iw, ih] = size, s0 = Math.max(w / iw, h / ih);
    let [, cx, cy, z] = view[0];
    for (const [at, nx, ny, nz, len = 1.2] of view.slice(1)) { const p = k(t, at, len, CURVE.move); cx = mix(cx, nx, p); cy = mix(cy, ny, p); z = mix(z, nz, p); }
    const s = s0 * Math.max(1, z) * (1 + drift * Math.min(1.2, t / Math.max(0.1, dur)));
    const hold = (c: number, box: number, img: number) => { const m = box / (2 * s); return Math.min(img - m, Math.max(m, c * img)); };
    const px = hold(cx, w, iw), py = hold(cy, h, ih);
    if (o <= 0.001) return null;
    return (
      <div {...(w >= 1080 || h >= 960 ? {'data-ccc-bleed': ''} : {})} style={{...glide(x, y, w, h), borderRadius: r, overflow: 'hidden', opacity: o, isolation: 'isolate', boxShadow: shadow ? '0 2px 6px rgba(12,14,20,0.10), 0 22px 50px rgba(12,14,20,0.20)' : undefined}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: iw, height: ih, transformOrigin: '0 0', transform: `translate(${w / 2}px, ${h / 2}px) scale(${s}) translate(${-px}px, ${-py}px)`}}>
          {/\.(mp4|mov|webm)$/i.test(f) ? <StartCtx.Provider value={start}><Freeze frame={play && q0 < go ? go : Number.isFinite(stop) ? stop : 0} active={(q) => q >= stop || (play > 0 && q < go)}><Clip f={f} w={iw} h={ih} from={from} /></Freeze></StartCtx.Provider> : <Img src={a(f)} style={{position: 'absolute', left: 0, top: 0, width: iw, height: ih, maxWidth: 'none', filter: bw ? 'grayscale(1) contrast(1.08)' : undefined}} />}
          <SizeCtx.Provider value={size}>{children}</SizeCtx.Provider>
        </div>
      </div>
    );
  };

/**
 * Snimak stranice kao list: širina se sama računa tako da kolona teksta (`text` = [levo, desno] u pikselima snimka) stoji tačno u
 * sigurnoj zoni. `view` = [vreme, red snimka u px koji stoji na visini `at`, trajanje]. Ispod kraja snimka nastavlja se boja strane.
 */
export const Page: React.FC<{f: string; size: Size; t: number; dur: number; view: [number, number, number?][]; text?: [number, number]; at?: number; page?: string; drift?: number; y?: number; h?: number; children?: React.ReactNode}> =
  ({f, size, t, dur, view, text, at, page = '#FFFFFF', drift = 0.018, y: top = 0, h = 1920, children}) => {
    const a = useAsset(), z = useContext(SafeCtx), [iw, ih] = size, [l, rr] = text ?? [iw * 0.041, iw * 0.959];
    const s0 = (z.r - z.l) / (rr - l) / (1 + drift), s = s0 * (1 + drift * Math.min(1, t / Math.max(0.1, dur))), mid = (l + rr) / 2, cx = (z.l + z.r) / 2, ay = (at ?? (top ? top + h / 2 : (z.t + z.b) / 2)) - top;
    let row = view[0][1];
    for (const [q, y, len = 1.3] of view.slice(1)) row = mix(row, y, k(t, q, len, CURVE.move));
    return (
      <div data-ccc-bleed="" style={{position: 'absolute', left: 0, top, width: 1080, height: h, overflow: 'hidden'}}>
        <div style={{position: 'absolute', left: 0, top: 0, width: iw, height: ih * 2, transformOrigin: '0 0', transform: `translate(${cx}px, ${ay}px) scale(${s}) translate(${-mid}px, ${-row}px)`, background: page, boxShadow: '0 0 60px rgba(12,14,20,0.16)'}}>
          <Img src={a(f)} style={{position: 'absolute', left: 0, top: 0, width: iw, height: ih, maxWidth: 'none'}} />
          <SizeCtx.Provider value={size}>{children}</SizeCtx.Provider>
        </div>
      </div>
    );
  };

type Box = [number, number, number, number];
/** Veo sa otvorima, u pikselima slike: sve van `boxes` se prigusi. */
const Veil: React.FC<{boxes: Box[]; open?: number[]; p: number; color: string; soft: number; r: number; round?: boolean}> = ({boxes, open, p, color, soft, r, round}) => {
  const [w, h] = useContext(SizeCtx), id = `v${boxes.map((b) => b.map(Math.round).join('_')).join('-')}`;
  if (p <= 0.001) return null;
  return (
    <svg data-ccc-bleed="" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', left: 0, top: 0, opacity: p}}>
      <defs><filter id={`${id}f`} filterUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}><feGaussianBlur stdDeviation={soft} /></filter>
        <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}><rect width={w} height={h} fill="#fff" />
          <g filter={`url(#${id}f)`}>{boxes.map(([x, y, bw, bh], i) => round ? <ellipse key={i} cx={x + bw / 2} cy={y + bh / 2} rx={bw / 2} ry={bh / 2} fill="#000" opacity={open?.[i] ?? 1} /> : <rect key={i} x={x} y={y} width={bw} height={bh} rx={r} fill="#000" opacity={open?.[i] ?? 1} />)}</g></mask></defs>
      <rect width={w} height={h} fill={color} mask={`url(#${id})`} />
    </svg>
  );
};
/** Svetlo na delu fotografije: ostatak potamni. `box` u pikselima slike, meka ivica. */
export const Focus: React.FC<{box: Box | Box[]; p: number; dark?: number; round?: boolean}> = ({box, p, dark = 0.6, round = true}) => {
  const all = (Array.isArray(box[0]) ? box : [box]) as Box[], m = Math.min(...all.map((b) => Math.min(b[2], b[3])));
  return <Veil boxes={all} p={p} color={`rgba(6,7,10,${dark})`} soft={Math.max(10, m * 0.12)} r={m * 0.12} round={round} />;
};
/** Redovi na pravoj stranici: ostatak strane izbledi na ~20%, a red se vrati i marker pređe preko njega tek kad se izgovori (`at` po redu). */
export const Lines: React.FC<{lines: {box: Box; at: number; len?: number}[]; t: number; c: string; page?: string; rest?: number; dimAt?: number; o?: number}> = ({lines, t, c, page = '#FFFFFF', rest = 0.78, dimAt, o = 1}) => {
  const strip = bars(lines.map((l) => l.box));
  // otvor u velu je malo viši od trake (repovi slova), ali nikad do reda koji nije obeležen
  const hole = lines.map(({box: [, y, , h]}, i): Box => { const [x, , w] = strip[i]; return [x, y + h * 0.12, w, h * 0.82]; });
  const rgb = page.replace('#', '').match(/../g)!.map((q) => parseInt(q, 16)).join(',');
  return (
    <>
      <Veil boxes={hole} open={lines.map((l) => k(t, l.at - 0.15, 0.4, CALM))} p={k(t, (dimAt ?? Math.min(...lines.map((l) => l.at))) - 0.25, 0.6, CALM) * o} color={`rgba(${rgb},${rest})`} soft={3} r={6} />
      {lines.map((l, i) => { const [x, y, w, h] = strip[i]; return (
        <i key={i} style={{position: 'absolute', left: x, top: y, width: w, height: h, background: c, opacity: o, mixBlendMode: 'darken', borderRadius: h * 0.12, transformOrigin: '0 50%', transform: `scaleX(${k(t, l.at - 0.05, l.len ?? 0.5, CALM)})`}} />); })}
    </>
  );
};

/** Ime onoga što je na slici: mala oznaka na tamnom staklu, dole levo u sigurnoj zoni (ili gde kažeš). Samo ime, mesto ili izvor. */
export const Name: React.FC<{children: React.ReactNode; p?: number; x?: number; y?: number; size?: number}> = ({children, p = 1, x, y, size = 38}) => {
  const z = useContext(SafeCtx); useFont('InterUI', 'InterUI-Variable.ttf', '100 900');
  const h = size * 1.85;
  return p <= 0.001 ? null : (
    <div style={{...glide(x ?? z.l, y ?? z.b - h), height: h, padding: `0 ${size * 0.62}px`, borderRadius: h * 0.28, display: 'flex', alignItems: 'center', background: 'rgba(18,19,23,0.66)', backdropFilter: 'blur(18px)', opacity: p, whiteSpace: 'nowrap', ...tx(size, 550, '#fff', 1)}}>{children}</div>
  );
};
/**
 * Polje za komentar na kraju: reč se otkuca na `at`, pošalje na `send`. Komentar piše NEKO DRUGI (`face` 1 do 30), nikad govornik
 * (principles.md 121).
 */
export const Reply: React.FC<{t: number; word: string; at: number; send: number; acc: string; face?: number; y?: number; o?: number; hint?: string}> = ({t, word, at, send, acc, face, y = 520, o = 1, hint = 'Add a comment…'}) => {
  useFont('InterUI', 'InterUI-Variable.ttf', '100 900');
  const txt = typed(word.toUpperCase(), t, at, Math.max(12, word.length / 0.55)), done = k(t, send, 0.3), who = face ?? 1 + [...word].reduce((a, q) => a + q.charCodeAt(0), 0) % 30;
  return (
    <div style={{...abs(120, y), transformOrigin: '0 0', transform: 'scale(2.8)', opacity: o}}>
      <Panel x={0} y={0} w={300} h={64} r={32}>
        <div style={abs(12, 12)}><Face i={who} s={40} /></div>
        <div style={{...abs(64, 0, 180, 64), display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', ...tx(18, txt ? 600 : 400, txt ? '#0B0D12' : '#8A909C')}}>{txt || hint}{t >= at && done < 0.5 ? <Caret t={t} h={20} color={acc} /> : null}</div>
        <div style={{...abs(250, 13), width: 38, height: 38, borderRadius: 38, background: txt ? acc : '#D6D9DF', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${1 - 0.08 * press(t, send)})`}}><Ico n={done > 0.5 ? 'Check' : 'ArrowUp'} s={20} c="#fff" w="bold" /></div>
      </Panel>
    </div>
  );
};
/** Boja markera iz boje brenda: dovoljno svetla da se tekst ispod čita. */
export const marker = (acc: string, soft = 0.62) => `color-mix(in srgb, ${acc} ${Math.round((1 - soft) * 100)}%, white)`;
