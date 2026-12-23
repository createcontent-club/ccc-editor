import React, {createContext, useContext, useEffect, useState} from 'react';
import {Easing, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useVideoConfig} from 'remotion';
import {CAPTION_FONT, SERIF_FONT, UI_FONT} from '../style';
export {ClaudeMark} from '../components/appIcons';
export {Img} from 'remotion';
export {HOOK_FONT} from '../style';
import {Vid} from '../components/Vid';

/**
 * Osnova za scene PISANE za jedan video (kind "custom"). Šablon daje gotovu karticu; ovde Claude dizajnira scenu iz onoga
 * što se govori, a osnova daje isti kvalitet svuda: krive pokreta, kamera, papir, marker, olovka, brojač, kursor.
 * Vreme je u sekundama od početka momenta; `cue('ime')` je trenutak izgovorene reči.
 */
export type SceneProps = {t: number; dur: number; cue: (name: string, fallback?: number) => number; W: number; H: number; acc: string; dir: string; data: any};
export const DirCtx = createContext('');
/** Početak scene u sekundama videa (Clip kreće od njega, ne od početka videa). */
export const StartCtx = createContext(0);
export type Zone = {l: number; r: number; t: number; b: number};
/** Sloj za spor zum sa tekstom. Običan `scale` crta slova iznova u svakom kadru i lepi ih za cele piksele, pa tekst poskakuje; sloj sa
 *  perspektivom se samo pomera i širi, bez skoka. Zato je nacrtan ODMAH u dvostrukoj veličini (zoom), da ostane oštar. */
export const HI2 = 2;
export const Still: React.FC<{w: number; h: number; place: string; s: number; ox: number; oy: number; children: React.ReactNode}> = ({w, h, place, s, ox, oy, children}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: w * HI2, height: h * HI2, transformOrigin: '0 0', transform: `${place} perspective(2600px) rotateX(0.01deg) scale(${s / HI2}) translate(${-ox * HI2}px, ${-oy * HI2}px)`}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: w, height: h, zoom: HI2} as React.CSSProperties}>{children}</div></div>
);
export const SafeCtx = createContext<Zone>({l: 120, r: 960, t: 250, b: 864});
/**
 * SAV sadržaj scene ide u <Fit>: `box` = [x, y, širina, visina] u kome je scena nacrtana; Fit ga smanji i smesti u sigurnu zonu
 * (engine: dynamic.safe_zone). Van Fit-a ostaje samo podloga i ono što namerno ide do ivice (`data-ccc-bleed`).
 * `push` = spor prilaz kamere koji se ZAVRŠAVA na punoj meri, pa nikad ne izađe iz zone. `top` = fiksan vrh (isti između scena).
 */
export const Fit: React.FC<{box: [number, number, number, number]; t: number; dur: number; push?: number; top?: number; low?: number; children: React.ReactNode}> = ({box: [x, y, bw, bh], t, dur, push = 0.018, top, low = 0.5, children}) => {
  const z = useContext(SafeCtx), Y = top ?? z.t, s = Math.min(1, (z.r - z.l) / bw, (z.b - Y) / bh), free = z.b - Y - bh * s;
  const cx = (z.l + z.r) / 2, cy = (top !== undefined ? Y : Y + free * low) + (bh * s) / 2, g = s * (1 - push * (1 - Math.min(1, t / Math.max(0.1, dur))));
  return <Still w={1080} h={1920} place={`translate(${cx}px, ${cy}px)`} s={g} ox={x + bw / 2} oy={y + bh / 2}>{children}</Still>;
};
export const useAsset = () => { const d = useContext(DirCtx); return (f: string) => staticFile(`${d}/${f}`); };

const CL = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const CURVE = {
  out: Easing.bezier(0.16, 1, 0.3, 1),      // ulaz: brzo krene, dugo se smiruje
  move: Easing.bezier(0.7, 0, 0.15, 1),     // kamera i premeštanje: mek početak i kraj
  soft: Easing.bezier(0.4, 0, 0.2, 1),
  over: Easing.bezier(0.3, 1.45, 0.5, 1),   // blag prebačaj za sitne predmete (tab, pečat)
  ios: Easing.bezier(0.32, 0.72, 0, 1),     // iOS listovi i prozori: brzo, bez odskoka
  lin: (x: number) => x,
};
/** 0 → 1 od `at` tokom `len` s. */
export const k = (t: number, at: number, len = 0.6, curve: (x: number) => number = CURVE.out) => interpolate(t, [at, at + len], [0, 1], {...CL, easing: curve});
export const mix = (a: number, b: number, x: number) => a + (b - a) * x;
/** Vrednost kroz ključeve: prvi je [početna vrednost, 0], ostali [vreme, vrednost, trajanje]; svaki KREĆE u svom trenutku. */
export const keys = (t: number, ks: [number, number, number?][], curve = CURVE.move) =>
  ks.slice(1).reduce((v, [at, to, len = 0.7]) => mix(v, to, k(t, at, len, curve)), ks[0][0]);
export const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const INK = '#15140F', PAPER = '#FBF9F4', DESK = '#E7E2D8', RED = '#E0312B';
export const serif = (size: number, lh = 1): React.CSSProperties => ({fontFamily: `'${SERIF_FONT}'`, fontWeight: 400, fontSize: size, lineHeight: lh, letterSpacing: '-0.02em'});
export const sans = (size: number, w = 700, lh = 1.1): React.CSSProperties => ({fontFamily: `'${CAPTION_FONT}'`, fontWeight: w, fontSize: size, lineHeight: lh, letterSpacing: '-0.03em'});
export const ui = (size: number, w = 600, lh = 1.3): React.CSSProperties => ({fontFamily: `'${UI_FONT}'`, fontWeight: w, fontSize: size, lineHeight: lh, letterSpacing: '-0.01em'});
export const abs = (x: number, y: number, w?: number, h?: number): React.CSSProperties => ({position: 'absolute', left: x, top: y, width: w, height: h});
/** Kao abs, ali za ono što se KREĆE. Chrome left/top/width/height zaokružuje na cele tačke (u uvećanoj sceni to su skokovi od 3 px, slika se
 *  trese), a transform ne. Zato: abs za mesto koje se ne menja, glide i scale za pokret. `translate` se slaže sa `transform` u istom stilu. */
export const glide = (x: number, y: number, w?: number, h?: number): React.CSSProperties => ({position: 'absolute', left: 0, top: 0, width: w, height: h, translate: `${x}px ${y}px`});

/** Podloga: boja + svetlo iz jednog ugla koje sporo putuje + zrno. */
export const Ground: React.FC<{color: string; glow?: string; t: number; grain?: number}> = ({color, glow = 'rgba(255,255,255,0.75)', t, grain = 0.7}) => {
  const a = useAsset();
  return (
    <div style={{position: 'absolute', inset: 0, background: color, overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: `radial-gradient(1100px 900px at ${28 + t * 1.5}% ${22 + t}%, ${glow} 0%, rgba(255,255,255,0) 70%)`}} />
      <div style={{position: 'absolute', inset: 0, backgroundImage: `url(${a('paper.png')})`, opacity: grain}} />
    </div>
  );
};

/** (0.02 stepena se ne vidi, a slova se zbog njega ne lepe za cele piksele dok se kamera kreće.) */
/** Kamera nad svetom: tačka (x, y) sveta dolazi u (cx, cy) ekrana, uvećana s puta. */
export const Cam: React.FC<{x: number; y: number; s: number; r?: number; cx?: number; cy?: number; children: React.ReactNode}> = ({x, y, s, r = 0, cx = 540, cy = 555, children}) => (
  <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${cx}px, ${cy}px) rotate(${r || 0.02}deg) scale(${s}) translate(${-x}px, ${-y}px)`}}>{children}</div>
);

/** List papira: zrno + dve senke (bliska i daleka), bez obruba. `lift` 0..1 = koliko je podignut. */
export const Sheet: React.FC<{w: number; h: number; lift?: number; color?: string; r?: number; style?: React.CSSProperties; children?: React.ReactNode}> = ({w, h, lift = 0.4, color = PAPER, r = 4, style, children}) => {
  const a = useAsset();
  return (
    <div style={{position: 'absolute', width: w, height: h, borderRadius: r, background: color, backgroundImage: `url(${a('paper.png')})`,
      boxShadow: `0 1px 2px rgba(40,30,10,0.16), 0 ${6 + 34 * lift}px ${14 + 60 * lift}px rgba(40,30,10,${0.12 + 0.1 * lift})`, ...style}}>{children}</div>
  );
};

/** Marker ispod reči: povlači se sleva udesno, malo neravan kao pravi. */
export const Mark: React.FC<{p: number; color: string; children: React.ReactNode; pad?: number; low?: number}> = ({p, color, children, pad = 0.1, low = 0.02}) => (
  <span style={{position: 'relative', whiteSpace: 'nowrap', display: 'inline-block'}}>
    <span style={{position: 'absolute', left: `-${pad}em`, right: `-${pad}em`, top: '0.1em', bottom: `-${low}em`, background: color, transformOrigin: '0 50%',
      transform: `scaleX(${p}) rotate(-0.6deg)`, borderRadius: '0.06em 0.16em 0.1em 0.14em'}} />
    <span style={{position: 'relative'}}>{children}</span>
  </span>
);

/** Linija koja se crta (olovka, veza): `p` 0..1. */
export const Draw: React.FC<{d: string; p: number; color?: string; w?: number; dash?: boolean; o?: number}> = ({d, p, color = INK, w = 5, o = 1}) =>
  p <= 0.001 ? null : <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={o} />;
export const Svg: React.FC<{w?: number; h?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({w = 1080, h = 1920, style, children}) => (
  <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', ...style}}>{children}</svg>
);

/** Portret iz snimka: crno-beli isečak na boji brenda (magazinski potpis). */
export const Portrait: React.FC<{w: number; h: number; color: string; zoom?: number; r?: number; y?: number}> = ({w, h, color, zoom = 1, r = 0, y = 0}) => {
  const a = useAsset(); const s = Math.max(w, h * 0.98) * zoom;
  return (
    <div style={{width: w, height: h, background: color, borderRadius: r, overflow: 'hidden', position: 'relative'}}>
      <Img src={a('me-bw.png')} style={{position: 'absolute', left: 0, bottom: 0, width: w, height: w, maxWidth: 'none', transformOrigin: '0 100%', transform: `translate(${(w - s * 0.96) / 2}px, ${y + s * 0.02}px) scale(${s / w})`}} />
    </div>
  );
};

/** Broj koji se kotrlja po ciframa (kao na štampanom brojaču). */
export const Odometer: React.FC<{value: string; p: number; size: number; color?: string; font?: 'serif' | 'ui'}> = ({value, p, size, color = INK, font = 'serif'}) => {
  const n = value.replace(/\D/g, '').length; let di = -1;
  return (
    <div style={{display: 'flex', ...(font === 'ui' ? ui(size, 800) : serif(size, 1)), lineHeight: 1, color, fontVariantNumeric: 'tabular-nums lining-nums'}}>
      {value.split('').map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={i}>{ch}</span>;
        di++;
        const spins = 1 + (di / Math.max(1, n - 1)) * 2, pos = (Number(ch) + 10 * Math.floor(spins)) * Math.min(1, p);
        return (
          <span key={i} style={{display: 'inline-block', height: size, overflow: 'hidden', width: font === 'ui' ? '0.62em' : '0.52em', textAlign: 'center',
            maskImage: 'linear-gradient(180deg, transparent 0%, #000 14%, #000 88%, transparent 100%)'}}>
            <span style={{display: 'block', transform: `translateY(${-pos * size}px)`}}>
              {Array.from({length: 41}, (_, q) => <span key={q} style={{display: 'block', height: size, lineHeight: `${size}px`}}>{q % 10}</span>)}
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** macOS kursor; `down` 0..1 = pritisak. */
export const Cursor: React.FC<{x: number; y: number; down?: number; s?: number}> = ({x, y, down = 0, s = 1}) => (
  <svg width={64} height={64} viewBox="0 0 32 32" style={{...glide(x, y), transform: `scale(${s * (1 - 0.14 * down)})`, transformOrigin: '6px 4px', filter: 'drop-shadow(0 5px 8px rgba(0,0,0,0.3))'}}>
    <path d="M5 3 L5 24 L10.2 19.4 L13.6 27 L17.4 25.3 L14 17.9 L21 17.4 Z" fill="#111" stroke="#fff" strokeWidth={1.8} strokeLinejoin="round" />
  </svg>
);
/** Pritisak u trenutku `at`: 0 → 1 → 0. */
export const press = (t: number, at: number) => (t < at - 0.08 || t > at + 0.18 ? 0 : t < at ? (t - at + 0.08) / 0.08 : 1 - (t - at) / 0.18);
/** Kucanje: koliko slova je na ekranu. */
export const typed = (s: string, t: number, at: number, cps = 26) => s.slice(0, Math.max(0, Math.floor((t - at) * cps)));
export const Caret: React.FC<{t: number; h: number; color?: string; on?: boolean}> = ({t, h, color = INK, on}) => (
  <span style={{display: 'inline-block', width: Math.max(3, h * 0.05), height: h, background: color, marginLeft: h * 0.05, verticalAlign: '-0.12em', opacity: on || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0}} />
);
export const Logo: React.FC<{f: string; w: number; h: number; white?: boolean; black?: boolean; style?: React.CSSProperties}> = ({f, w, h, white, black, style}) => {
  const a = useAsset();
  return <Img src={a(f)} style={{...style, width: w, height: h, objectFit: 'contain', filter: white ? 'brightness(0) invert(1)' : black ? 'brightness(0)' : undefined}} />;
};

/** Font koji treba samo jednom stilu (npr. rukopis): učita se tek kad ga scena traži; render čeka. */
const FONTS: Record<string, Promise<void>> = {};
export const useFont = (family: string, file: string, weight = '300 800') => {
  const [h] = useState(() => delayRender(`font ${family}`)); const [ok, set] = useState(false);
  useEffect(() => {
    (FONTS[family] ??= new FontFace(family, `url('${staticFile(`fonts/${file}`)}')`, {weight}).load().then((f) => { document.fonts.add(f); })).then(() => { set(true); continueRender(h); });
  }, [h, family, file, weight]);
  return ok;
};

/** Govornik isečen iz snimka koji IZGOVARA deo teksta (`ccc scene-assets <ime> --talk w12-w20`): `at` = cue prve reči. */
export const Talker: React.FC<{id: string; n: number; at: number; t: number; w: number; style?: React.CSSProperties}> = ({id, n, at, t, w, style}) => {
  const a = useAsset(), i = Math.max(0, Math.min(n - 1, Math.floor((t - at) * 12)));
  return <Img src={a(`talk-${id}-${String(i).padStart(2, '0')}.webp`)} style={{width: w, height: w, ...style}} />;
};
/** Klip iz materijala (bez zvuka), popunjava okvir; `from` = sekunda klipa na početku scene. */
export const Clip: React.FC<{f: string; w: number; h: number; from?: number; pos?: string; r?: number; style?: React.CSSProperties}> = ({f, w, h, from = 0, pos = '50% 50%', r = 0, style}) => {
  const a = useAsset(), {fps} = useVideoConfig(), s0 = useContext(StartCtx);
  return <div style={{width: w, height: h, borderRadius: r, overflow: 'hidden', ...style}}><Sequence from={Math.round(s0 * fps)} layout="none"><Vid clip src={a(f)} muted startFrom={Math.round(from * fps)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos}} /></Sequence></div>;
};
/** `at` sme da se menja iz kadra u kadar (spor zum): slika se pomera kroz transform, nikad kroz širinu i položaj, pa se ne trese.
 *  Isečak slike u njenim pikselima: `at` = [x, y, širina isečka], `iw` = prava širina slike (piše u spisku materijala). */
export const Crop: React.FC<{f: string; iw: number; at: [number, number, number]; w: number; h: number; r?: number | string; bw?: boolean; style?: React.CSSProperties; img?: React.CSSProperties; children?: React.ReactNode}> = ({f, iw, at: [x, y, cw], w, h, r = 0, bw, style, img, children}) => {
  const a = useAsset(), s = w / cw;
  return <div style={{position: 'relative', width: w, height: h, borderRadius: r, overflow: 'hidden', flex: 'none', ...style}}><Img src={a(f)} style={{position: 'absolute', left: 0, top: 0, width: iw, maxWidth: 'none', transformOrigin: '0 0', transform: `translate(${-x * s}px, ${-y * s}px) scale(${s})`, filter: bw ? 'grayscale(1) contrast(1.12)' : undefined, ...img}} />{children}</div>;
};
/**
 * Trake markera za redove teksta (okviri [x, y, širina, visina] sa stranice). Okviri susednih redova se na stranici preklapaju
 * (visina slova je veća od proreda), a marker nikad ne sme preko drugog markera: visina se skrati na prored uz tanak razmak,
 * a sa strane se deli prostor do susedne reči (principles.md 120).
 */
export type Bar = [number, number, number, number];
export const bars = (boxes: Bar[], high = 0.84): Bar[] => boxes.map(([x, y, w, h], i) => {
  const cy = y + h / 2; let hh = h * high, pl = h * 0.1, pr = h * 0.1;
  boxes.forEach(([x2, y2, w2, h2], j) => {
    if (i === j) return;
    const dy = Math.abs(y2 + h2 / 2 - cy);
    if (dy >= 0.35 * Math.min(h, h2)) { if (x2 < x + w + h * 0.2 && x2 + w2 > x - h * 0.2) hh = Math.min(hh, dy * 0.9); }
    else if (x2 >= x + w - 1) pr = Math.min(pr, Math.max(0, (x2 - x - w - h * 0.08) / 2));
    else if (x2 + w2 <= x + 1) pl = Math.min(pl, Math.max(0, (x - x2 - w2 - h * 0.08) / 2));
  });
  return [x - pl, cy + h * 0.045 - hh / 2, w + pl + pr, hh];  // slova stoje malo ispod sredine svog okvira
});
/** Marker preko reda na pravoj stranici, dete `Crop`-a: `box` = [x, y, širina, visina] u pikselima stranice, `at` i `w` isti kao u Crop-u, `p` 0..1. */
export const Hi: React.FC<{box: [number, number, number, number]; at: [number, number, number]; w: number; p: number; c: string}> = ({box, at, w, p, c}) => {
  const s = w / at[2], [x, y, bw, bh] = bars([box])[0];
  return <i style={{position: 'absolute', left: 0, top: 0, width: bw, height: bh, background: c, mixBlendMode: 'darken', borderRadius: bh * 0.12, transformOrigin: '0 0', transform: `translate(${(x - at[0]) * s}px, ${(y - at[1]) * s}px) scale(${s * p}, ${s})`}} />;
};
/** Osoba isečena sa fotografije (cut-<ime>.png), `rim` = bela ivica od makaza; senka prati obris. */
export const Cut: React.FC<{f: string; w: number; rim?: boolean; bw?: boolean; shade?: number; flip?: boolean; style?: React.CSSProperties}> = ({f, w, rim = true, bw, shade = 0.3, flip, style}) => {
  const a = useAsset();
  return <Img src={a(rim ? f.replace(/\.png$/, '-rim.png') : f)} style={{display: 'block', width: w, transform: flip ? 'scaleX(-1)' : undefined, filter: `${bw ? 'grayscale(1) contrast(1.12) ' : ''}drop-shadow(0 ${w * 0.006}px ${w * 0.008}px rgba(0,0,0,${shade})) drop-shadow(0 ${w * 0.03}px ${w * 0.045}px rgba(0,0,0,${shade * 0.7}))`, ...style}} />;
};
/** Fotografija u okviru, sa sporim kretanjem (`push`) i izrezom (`pos`). */
export const Photo: React.FC<{f: string; w: number; h: number; t?: number; push?: number; pos?: string; bw?: boolean; r?: number; style?: React.CSSProperties}> = ({f, w, h, t = 0, push = 0.012, pos = '50% 50%', bw, r = 0, style}) => {
  const a = useAsset();
  return <div style={{width: w, height: h, borderRadius: r, overflow: 'hidden', ...style}}><Img src={a(f)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${1 + t * push})`, filter: bw ? 'grayscale(1) contrast(1.12)' : undefined}} /></div>;
};
