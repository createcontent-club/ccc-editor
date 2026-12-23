import React, {createContext, useContext, useLayoutEffect, useRef, useState} from 'react';
import {Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {MeasureCtx, Vid} from './Vid';
import {ENTER_CURVE, MOTION, bloomStyle, counterK, enterK, reflowK, staggerAt} from '../motion';
import {fitReport} from './appCore';
import {Camera, Check, Heart, User, Video} from 'lucide-react';
import * as Ph from '@phosphor-icons/react';
import {CAPTION_FONT, useFontSpec} from '../style';
import {t as tr} from '../i18n';
import {AppMoment} from './AppUI';
import {LAND, BORDERS, MAP_W, MAP_K} from './worldMap';

/**
 * Split Screen — gornja polovina (PLAN.md §11; pravila: skills/ccc-edit/formats/split-screen.md).
 *
 * Montažna psihologija (iz CCC revizija):
 *  - hero otvaranje (prvi moment, dok traje hook) — najveći i najbogatiji vizual;
 *  - nešto novo na 1.5–3 s; delovi ulaze TAČNO na reč (`atT` = s od početka momenta), i sporedni natpisi;
 *  - vizual objašnjava, ne ponavlja; svaki grafički element čitljiv bez zvuka (skala, ose, zaključak);
 *  - ništa ne stoji "mrtvo": tekst dobija highlight koji se iscrtava ispod ključne reči;
 *  - najava = ceo oblik sa skrivenim sadržajem (zamućen), nikad fragment; budući koraci se ne vide;
 *  - liste rastu nadole (redosled čitanja), meko klizanje nagore; grupa se glatko re-centrira kad stigne nov deo;
 *  - glatke krive (ease-out), 50 fps, meki izlaz; vizual popunjava sigurnu zonu x 90–990, y 240–840.
 */
export type TopItem = {kind: string; start: number; end: number; data: Record<string, any>; src?: string; last?: string};
export type TopSpec = {style: 'dark' | 'light'; accent: string; items: TopItem[]};

const ZONE = {x: 90, y: 240, w: 900, h: 600};
/** Ikonice: Phosphor (MIT), težina Bold — čvršće i kvalitetnije od tankih linija (odluka 12. nov 2026). */
const ICONS: Record<string, React.FC<any>> = {
  clock: Ph.Clock, calendar: Ph.CalendarBlank, chart: Ph.ChartBar, trending: Ph.TrendUp, money: Ph.CurrencyDollar,
  users: Ph.Users, user: Ph.User, message: Ph.ChatCircle, mail: Ph.Envelope, target: Ph.Target, zap: Ph.Lightning,
  rocket: Ph.RocketLaunch, check: Ph.Check, x: Ph.X, eye: Ph.Eye, search: Ph.MagnifyingGlass, star: Ph.Star,
  heart: Ph.Heart, bot: Ph.Robot, phone: Ph.DeviceMobile, camera: Ph.Camera, video: Ph.VideoCamera, lock: Ph.Lock,
  gift: Ph.Gift, lightbulb: Ph.Lightbulb, megaphone: Ph.Megaphone, filter: Ph.Funnel, link: Ph.Link,
  sparkles: Ph.Sparkle, trophy: Ph.Trophy, instagram: Ph.InstagramLogo, send: Ph.PaperPlaneTilt, file: Ph.FileText,
  bell: Ph.Bell, handshake: Ph.Handshake, inbox: Ph.Tray, play: Ph.Play, comment: Ph.ChatTeardropText,
  crown: Ph.Crown, flame: Ph.Fire, ban: Ph.Prohibit, hourglass: Ph.Hourglass, shield: Ph.ShieldCheck,
  folder: Ph.Folder, question: Ph.Question,
};

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const onAccent = (hex: string) => (1.05 / (lum(hex) + 0.05) >= 3 ? '#FFFFFF' : '#0A0A0B');
/** Brend boja kao TEKST na pozadini teme (revizija 24.11.: žut kicker/sub na svetloj temi se nije čitao): na svetloj
 *  temi se boja tamni (ista nijansa) dok kontrast prema pozadini (~#EEEFF1) ne bude bar 3:1; površine ostaju u brend boji. */
const inkCache: Record<string, string> = {};
const accInk = (hex: string, dark: boolean): string => {
  if (dark || !/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const key = hex.toUpperCase();
  if (inkCache[key]) return inkCache[key];
  const bgL = lum('#EEEFF1');
  let [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let out = hex;
  for (let k = 0; k < 40 && (bgL + 0.05) / (lum(out) + 0.05) < 3; k++) {
    [r, g, b] = [r, g, b].map((v) => Math.round(v * 0.9));
    out = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  inkCache[key] = out;
  return out;
};
const ink = (c: {acc: string; th: {dark: boolean}}) => accInk(c.acc, c.th.dark);
const rgba = (hex: string, a: number) =>
  `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

type Theme = {
  dark: boolean; base: string; grid: string; ink: string; mut: string; glass: string; glassStrong: string;
  line: string; hi: string; shadow: string; orb: number; track: string;
};
const THEMES: Record<'dark' | 'light', Theme> = {
  dark: {
    dark: true, base: 'radial-gradient(900px 620px at 50% 52%, #222327 0%, #141518 55%, #0C0C0E 100%)',
    grid: 'rgba(255,255,255,0.05)', ink: '#FFFFFF', mut: 'rgba(255,255,255,0.62)',
    glass: 'rgba(255,255,255,0.065)', glassStrong: 'rgba(255,255,255,0.11)', line: 'rgba(255,255,255,0.18)',
    hi: 'rgba(255,255,255,0.28)', shadow: '0 30px 70px rgba(0,0,0,0.5)', orb: 0.075, track: 'rgba(255,255,255,0.12)',
  },
  light: {
    dark: false, base: 'radial-gradient(900px 620px at 50% 52%, #FAFAFB 0%, #EEEFF1 60%, #E4E5E8 100%)',
    grid: 'rgba(10,10,12,0.05)', ink: '#0A0A0B', mut: 'rgba(10,10,12,0.56)',
    glass: 'rgba(255,255,255,0.5)', glassStrong: 'rgba(255,255,255,0.72)', line: 'rgba(255,255,255,0.95)',
    hi: 'rgba(255,255,255,1)', shadow: '0 26px 60px rgba(20,20,30,0.14)', orb: 0.09, track: 'rgba(10,10,12,0.09)',
  },
};

/** Psihologija boja: loše = crveno, upozorenje = narandžasto, dobro = boja brenda. */
// Naglasak je UVEK boja brenda ili crvena za loše/rizik — nikad treća (žuta/narandžasta) boja
// (recenzija test v2, s27): "warn" se crta bojom brenda.
const TONES: Record<string, string> = {bad: '#FF4D4D'};
const toneColor = (tone: string | undefined, acc: string) => (tone && TONES[tone]) || acc;

type Ctx = {t: number; dur: number; fps: number; th: Theme; acc: string; hero: boolean; sweep: boolean; first?: boolean;
  /** zamena u istom okviru (principles.md 78): delovi koji ulaze na početku su odmah tu, bez bloom-a (bljesak je na celom momentu) */
  swap?: boolean;
  /** skrivena kopija za merenje konačnog izgleda (CenterFit) */
  measure?: boolean};
const C = createContext<Ctx>({t: 0, dur: 1, fps: 30, th: THEMES.dark, acc: '#FFE600', hero: false, sweep: false});
const useC = () => useContext(C);

// ------------------------------------------------------------------ kretanje
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const ease = (x: number, from: number, len: number, curve: (n: number) => number = EASE_OUT) =>
  interpolate(x - from, [0, len], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: curve});
// Prvi moment videa: delovi koji ulaze na samom početku su već prisutni u prvom frejmu (od 60% pokreta: vidljivi,
// još se blago smeštaju). principles.md 55, CCC 22.11. (test s01: prazan prvi frejm pa logo).
// Ulazi idu kroz sistem pokreta (motion.ts, principles.md 70): ista dužina i kriva u svim šablonima; duže dužine (> 0.8 s)
// su namerno spori pokreti i ostaju svoje.
const prog = (c: Ctx, at: number, len = MOTION.enter) => {
  const k = enterK(c.t, at, len <= 0.8 ? MOTION.enter : len);
  if (c.swap && at <= 0.05) return 1;
  return c.first && at <= 0.05 ? Math.max(0.6, k) : k;
};
/** Ulaz: fade + meko klizanje nagore + skidanje zamućenja (nikad pad spolja). */
/** Ulaz sa dubinom: blagi 3D nagib (rotateX) koji se ispravi dok element dolazi — ne ravan fade. */
// Ulaz = bloom (principles.md 75, odluka d08: ulazi i izlazi kao reference, bez glitch-a): odmah u punoj veličini,
// kratak beli sjaj koji se smiri. `dy` je ostao zbog poziva (stari ulaz odozdo, principles.md 70, zamenjen).
const pop = (p: number, _dy = MOTION.dy): React.CSSProperties => ({...bloomStyle(p), transformOrigin: '50% 50%'});
const at0 = (x: any, fallback = 0) => (typeof x?.atT === 'number' ? x.atT : fallback);
const txt = (x: any) => (typeof x === 'string' ? x : x?.text ?? x?.label ?? '');
/** Vreme pojave i-tog dela: `atT`, inače ravnomerno; prvi deo odmah (nikad prazno na početku). */
const beat = (c: Ctx, x: any, i: number, n: number) => {
  // bez sopstvene reči: jedan za drugim na MOTION.stagger (sistem pokreta), ne razvučeno preko scene
  const t = typeof x?.atT === 'number' ? x.atT : n <= 1 ? 0 : staggerAt(0, i);
  // prvi deo je na ekranu od prvog frejma: posle tvrdog reza prazna površina se vidi kao greška (22.12.2026)
  return i === 0 ? Math.min(t, 0) : t;
};
// text-wrap-style 'balance' (recenzija test v1, "Just record / it"): kad se tekst prelama, redovi su
// ujednačeni, pa nijedna reč ne ostaje sama u poslednjem redu (principles.md 5, 48). Longhand (ne `textWrap`): skraćenica
// `text-wrap` je poništavala `whiteSpace: 'nowrap'` pa su trake i natpisi u jednom redu pucali u više redova (14. nov,
// traka breaking vesti u 3 reda). Chrome 158 (Remotion) podržava longhand.
const font = (w: number, size: number, lh = 1.15): React.CSSProperties =>
  ({fontFamily: CAPTION_FONT, fontWeight: w, fontSize: size, lineHeight: lh, letterSpacing: '-0.03em', textWrapStyle: 'balance'} as React.CSSProperties);

/**
 * Auto-fit teksta (QA 0.8.0, P1-23): šabloni su birali veličinu po broju slova i `nowrap` — dugačko ime ili brojka
 * izlazila je iz kartice / preko susednog stubića. Širina se meri pravim fontom (canvas u Chrome-u koji renderuje),
 * pa se veličina smanji tačno toliko da stane (najmanje `min`). `ls` = letter-spacing u em (font(): -0.03).
 */
let MEASURE: CanvasRenderingContext2D | null = null;
const textW = (s: string, w: number, size: number, ls = -0.03) => {
  const str = String(s ?? '');
  if (!MEASURE && typeof document !== 'undefined') MEASURE = document.createElement('canvas').getContext('2d');
  if (!MEASURE) return str.length * size * 0.56;
  MEASURE.font = `${w} ${size}px "${CAPTION_FONT}", sans-serif`;
  return MEASURE.measureText(str).width + ls * size * str.length;
};
const fit = (s: string, w: number, size: number, maxW: number, min = Math.round(size * 0.5), ls = -0.03) => {
  const tw = textW(s, w, size, ls) * 1.04;  // 4% rezerve: subpikseli, kerning u stvarnom layout-u
  return tw <= maxW ? size : Math.max(min, Math.floor((size * maxW) / tw));
};
/** Koliko redova zauzima tekst koji se prelama u širini maxW (procena za visinu kartice). */
const lines = (s: string, w: number, size: number, maxW: number) => {
  let n = 1, cur = 0;
  const space = textW(' ', w, size);
  for (const word of String(s ?? '').split(/\s+/).filter(Boolean)) {
    const ww = textW(word, w, size);
    if (cur > 0 && cur + space + ww > maxW) { n += 1; cur = ww; } else cur += (cur > 0 ? space : 0) + ww;
  }
  return n;
};
/** Drži kutiju širine bw (centar x) u sigurnoj zoni po x. */
const clampY = (y: number, bh: number) =>
  bh >= ZONE.h ? ZONE.y + ZONE.h / 2 : Math.min(ZONE.y + ZONE.h - bh / 2, Math.max(ZONE.y + bh / 2, y));
const clampX = (x: number, bw: number) =>
  bw >= ZONE.w ? ZONE.x + ZONE.w / 2 : Math.min(ZONE.x + ZONE.w - bw / 2, Math.max(ZONE.x + bw / 2, x));

/**
 * Vertikalna grupa koja se glatko re-centrira: delovi (visina h, pojava at) zauzimaju mesto od početka,
 * a grupa je pomerena tako da je VIDLJIVI deo uvek na sredini zone — kad stigne nov deo, sve klizne gore.
 */
/**
 * `focus`: kontrola pažnje — kad stigne nov deo liste, prethodni se utišaju (manji opacity + tamnije),
 * pa oko gledaoca ide na najnoviji. Naslov/zaglavlje liste (`keep`) se ne utišava.
 */
const Stack: React.FC<{parts: {h: number; at: number; el: React.ReactNode; keep?: boolean; ghost?: React.ReactNode}[]; gap?: number; focus?: boolean}> = ({
  parts, gap = 24, focus,
}) => {
  const c = useC();
  const total = parts.reduce((s, p) => s + p.h, 0) + gap * (parts.length - 1);
  // obrisi (principles.md 97): delovi koji tek dolaze stoje kao prazni obrisi od prvog frejma, pa grupa ne raste
  const ghosts = parts.some((p) => p.ghost);
  const shown = ghosts ? total : parts.reduce((s, p, i) => s + (p.h + (i ? gap : 0)) * (p.at <= 0.05 ? 1 : ease(c.t, p.at, 0.7)), 0);  // prvi deo je odmah na svom mestu (bez klizanja odozdo)
  // uz titl (kartica scene 1, anchor): vidljivi deo stoji dnom uz dno zone, novi delovi je guraju naviše;
  // samostalan vizual (principles.md 103): vidljivi deo je uvek u sredini površine, nov deo ga glatko re-centrira
  const anchored = useContext(AnchorCtx);
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap,
      transform: `translateY(${anchored ? total - shown : (total - shown) / 2}px)`}}>
      {parts.map((p, i) => {
        const next = parts.slice(i + 1).find((q) => !q.keep);
        const dim = focus && !p.keep && next ? ease(c.t, next.at, 0.5) : 0;
        const base = pop(prog(c, p.at));
        return (
          <div key={i} style={{minHeight: p.h, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            {p.ghost ? (
              <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                opacity: 1 - Math.min(1, (base.opacity as number) * 1.4)}}>{p.ghost}</div>
            ) : null}
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', ...base,
              opacity: (base.opacity as number) * (1 - 0.65 * dim),
              filter: [base.filter, dim > 0.01 ? `brightness(${1 - 0.45 * dim}) saturate(${1 - 0.5 * dim})` : ''].filter(Boolean).join(' ') || undefined}}>
              <AtCtx.Provider value={p.at}>{p.el}</AtCtx.Provider>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Moment je vezan za titl (kartica scene 1, `anchor`) — tada Stack raste od dna; inače je vizual centriran. */
const AnchorCtx = createContext<boolean>(false);

/**
 * Optičko centriranje samostalnog vizuala (CCC 27.11., forbes 00:05 i 00:46; principles.md 103): meri se STVARNI
 * vizual — unija svega što se crta (kartice, tekst, slike, ikonice), bez praznih okvira šablona — i pomera tako da je
 * njegova sredina u sredini površine, pa je prazan prostor ravnomeran sa svih strana. Meri se raspored (offset*), bez
 * transformacija, pa ulazne animacije (pop, klizanje) ne pomeraju centar; elementi koji tek dolaze (obrisi, opacity 0)
 * su u rasporedu od prvog frejma, pa ništa ne skače. Veći od površine: dno uz dno površine (titl ostaje čist).
 */
const opaque = (c: string) => Boolean(c) && c !== 'transparent' && !/rgba\([^)]*,\s*0(\.0+)?\)$/.test(c);
const layoutPos = (el: HTMLElement, root: HTMLElement): {x: number; y: number} | null => {
  let x = 0, y = 0, e: HTMLElement | null = el;
  while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  if (e !== root) return null;
  // + pomeraji (translate) elementa i svih roditelja do korena: element centriran sa `left: 50%; translateX(-50%)` ili
  // karte lepeze pomerene u stranu stoje tamo gde se VIDE (CCC 27.11., test 1:51 i 1:57: bez ovoga je
  // natpis "6x" meren od sredine udesno, pa je cela grupa otišla ~70 px ulevo). Uvećanje se ne računa (ulaz/pulsiranje).
  for (let p: HTMLElement | null = el; p && p !== root; p = p.parentElement) {
    const tf = getComputedStyle(p).transform;
    if (tf && tf !== 'none') { const m = new DOMMatrixReadOnly(tf); x += m.m41; y += m.m42; }
  }
  return {x, y};
};
/** Nevidljivo u konačnom izgledu (providnost ~0 na elementu ili roditelju) se ne meri. */
const hiddenIn = (el: HTMLElement, root: HTMLElement) => {
  for (let p: HTMLElement | null = el; p && p !== root; p = p.parentElement) {
    if (parseFloat(getComputedStyle(p).opacity) < 0.05) return true;
  }
  return false;
};
export const visualBox = (root: HTMLElement): {l: number; t: number; r: number; b: number} | null => {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  // ono što okvir seče (overflow: hidden) se ne vidi, pa se ni ne meri: velika slika u prozoru ili zumirana fotografija je
  // merena cela, pa je grupa otišla ~60 px ulevo (actor-dyn 0:05, 22.12.2026)
  let clip = {l: -Infinity, t: -Infinity, r: Infinity, b: Infinity};
  const clipOf = (el: HTMLElement) => {
    const c = {l: -Infinity, t: -Infinity, r: Infinity, b: Infinity};
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
      if (getComputedStyle(p).overflowX === 'visible') continue;
      const q = layoutPos(p, root);
      if (!q) continue;
      c.l = Math.max(c.l, q.x); c.t = Math.max(c.t, q.y); c.r = Math.min(c.r, q.x + p.offsetWidth); c.b = Math.min(c.b, q.y + p.offsetHeight);
    }
    return c;
  };
  const add = (x: number, y: number, w: number, h: number) => {
    const x0 = Math.max(x, clip.l), y0 = Math.max(y, clip.t), x1 = Math.min(x + w, clip.r), y1 = Math.min(y + h, clip.b);
    if (x1 - x0 < 2 || y1 - y0 < 2) return;
    l = Math.min(l, x0); t = Math.min(t, y0); r = Math.max(r, x1); b = Math.max(b, y1);
  };
  // deo unutar elementa (red teksta, svg) u lokalnim px elementa: razlika BCR-ova / uvećanje elementa
  const inner = (el: HTMLElement, rect: DOMRect, p: {x: number; y: number}) => {
    const er = el.getBoundingClientRect();
    if (er.width < 1 || er.height < 1) return;
    const kx = el.offsetWidth / er.width, ky = el.offsetHeight / er.height;
    add(p.x + (rect.left - er.left) * kx, p.y + (rect.top - er.top) * ky, rect.width * kx, rect.height * ky);
  };
  root.querySelectorAll('*').forEach((node) => {
    if (node.closest('[data-ccc-nomeasure]')) return;
    if (!(node instanceof HTMLElement)) {
      // ikonica/oblik: spoljni <svg> u HTML roditelju
      if (node.tagName.toLowerCase() === 'svg' && node.parentElement instanceof HTMLElement) {
        const par = node.parentElement, p = layoutPos(par, root);
        clip = clipOf(par);
        if (p) inner(par, node.getBoundingClientRect(), p);
      }
      return;
    }
    const el = node;
    if (!el.offsetParent && el !== root) return;  // display: none
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') return;
    if (hiddenIn(el, root)) return;
    if (/blur\((\d{2,}|[89])/.test(cs.filter)) return;  // sjaj/oreol: ukras oko elementa, nije njegova veličina
    const p = layoutPos(el, root);
    if (!p) return;
    clip = clipOf(el);
    const paints = ['IMG', 'VIDEO', 'CANVAS'].includes(el.tagName) || opaque(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none')
      || (parseFloat(cs.borderTopWidth) > 0.5 && opaque(cs.borderTopColor));
    if (paints) add(p.x, p.y, el.offsetWidth, el.offsetHeight);
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType !== 3 || !(n.textContent ?? '').trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      inner(el, rg.getBoundingClientRect(), p);
    }
  });
  return Number.isFinite(l) ? {l, t, r, b} : null;
};
/** Razmak do dna zone (px): `open` dok je hook na ekranu (prvi moment), `rest` posle; `below` = deo slobodnog prostora ispod. */
export type Pads = {open?: number; rest?: number; below?: number};
const CenterFit: React.FC<{zoneW: number; areaH: number; children: React.ReactNode; measure?: React.ReactNode; below?: number}> = ({zoneW, areaH, children, measure, below = 0.5}) => {
  // Meri se KONAČAN izgled momenta (skrivena kopija na kraju momenta, `measure`), ne trenutni frejm: centar se nikad ne
  // menja usred animacije (CCC 27.11., forbes v2 00:22 i 1:23: natpis koji se izoštri, prst i "Following" su menjali
  // meru, pa je cela grupa poskakivala). Isti centar u svakom frejmu i u svakom tabu renderovanja.
  const ref = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState({x: 0, y: 0});
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const vb = visualBox(el);
    if (!vb) return;
    const x = Math.round(zoneW / 2 - (vb.l + vb.r) / 2);
    // `below` = deo slobodnog prostora ispod grupe (0.5 = sredina). Scena 2: grupa niže, bliže hooku/titlu, jer je vrh
    // ekrana zona Instagram trake (CCC 27.11., test 00:03)
    let y = Math.round(areaH - vb.b - (areaH - (vb.b - vb.t)) * below);
    if (vb.b - vb.t > areaH) y = Math.round(areaH - vb.b);
    if (Math.abs(x - off.x) > 0.5 || Math.abs(y - off.y) > 0.5) setOff({x, y});
  });
  const box: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: zoneW, display: 'flex', flexDirection: 'column', alignItems: 'center'};
  return (
    <>
      <div ref={ref} aria-hidden style={{...box, opacity: 0, pointerEvents: 'none'}}>
        <MeasureCtx.Provider value>{measure ?? children}</MeasureCtx.Provider></div>
      <div style={{...box, transform: `translate(${off.x}px, ${off.y}px)`}}>{children}</div>
    </>
  );
};

/** Kada je deo ušao (s od početka momenta) — Glass po tome pušta "light sweep". */
const AtCtx = createContext<number>(0);

const Glass: React.FC<{style?: React.CSSProperties; glow?: number; strong?: boolean; children?: React.ReactNode; r?: number; at?: number}> = ({
  style, glow = 0, strong, children, r = 36, at,
}) => {
  const c = useC();
  const {th, acc} = c;
  const t0 = at ?? useContext(AtCtx);
  // Light sweep: meki odsjaj jednom pređe preko stakla dok kartica ulazi — samo u momentima koje engine označi
  // (otvaranje + payoff momenti, razmak ≥ 12 s) i samo na glavnoj kartici (onoj koja ulazi prva), ne na svakom redu.
  const sw = c.sweep && t0 <= 0.3 ? ease(c.t, t0 + 0.12, 0.95, Easing.inOut(Easing.cubic)) : 0;
  return (
    <div style={{
      // bez overflow hidden na kartici: sjaj sadržaja (stubić, traka) uz ivicu ostaje ceo (principles.md 71, geometrijska
      // proba 22.11.); seče se samo sloj odsjaja ispod
      position: 'relative', borderRadius: r, boxSizing: 'border-box',
      background: strong ? th.glassStrong : th.glass, backdropFilter: 'blur(26px) saturate(150%)',
      WebkitBackdropFilter: 'blur(26px) saturate(150%)', border: `1.5px solid ${th.line}`,
      boxShadow: `${th.shadow}, inset 0 1.5px 0 ${th.hi}` + (glow ? `, 0 0 ${70 * glow}px ${rgba(acc, 0.42 * glow)}` : ''),
      ...style,
    }}>
      <div style={{position: 'absolute', inset: 0, borderRadius: r, pointerEvents: 'none',
        background: `linear-gradient(140deg, rgba(255,255,255,${th.dark ? 0.16 : 0.5}) 0%, rgba(255,255,255,0) 42%)`}} />
      {sw > 0 && sw < 1 ? (
        <div style={{position: 'absolute', inset: 0, borderRadius: r, overflow: 'hidden', pointerEvents: 'none'}}>
          {/* ispod sadržaja (redosled u DOM-u): odsjaj prelazi preko stakla, nikad preko teksta i brojeva (22.12.2026) */}
          <div style={{position: 'absolute', top: 0, bottom: 0, left: 0, width: '60%',
            transform: `translateX(${-120 + sw * 290}%) skewX(-18deg)`,
            background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,${th.dark ? 0.13 : 0.55}) 50%, rgba(255,255,255,0) 100%)`}} />
        </div>
      ) : null}
      <div style={{position: 'relative'}}>{children}</div>
    </div>
  );
};

/**
 * "Backlit" pločica (odluka 12. nov 2026: Bold · minimal): tamna grafitna pločica (i na Light podlozi), tanka svetla
 * ivica u boji na vrhu, jedva primetan sjaj; ikonica Phosphor Bold u boji (tona). Mikro-pokret: kad stigne (`at`),
 * ikonica blago "iskoči" (skala + mali zaokret) — živo, bez preterivanja.
 */
const NeonTile: React.FC<{name?: string; size?: number; tone?: string; at?: number; radius?: number; children?: React.ReactNode}> = ({
  name, size = 120, tone, at, radius,
  children,
}) => {
  const c = useC();
  const col = toneColor(tone, c.acc);
  const I = (name && ICONS[name]) || Ph.Sparkle;
  const t0 = at ?? useContext(AtCtx);
  const k = ease(c.t, t0 + 0.08, 0.7, Easing.bezier(0.34, 1.4, 0.64, 1));  // blagi "overshoot" za iskok
  return (
    <div style={{width: size, height: size, borderRadius: radius ?? size * 0.29, flex: 'none', display: 'grid', placeItems: 'center',
      background: 'linear-gradient(180deg, #26272C 0%, #141518 100%)', border: '1.5px solid rgba(255,255,255,0.07)',
      boxShadow: `inset 0 1px 0 ${rgba(col, 0.42)}, inset 0 0 ${size * 0.15}px ${rgba(col, 0.07)}, 0 ${size * 0.12}px ${size * 0.23}px rgba(0,0,0,${c.th.dark ? 0.35 : 0.22})`}}>
      <div style={{transform: `scale(${0.7 + 0.3 * k}) rotate(${(1 - Math.min(1, k)) * -10}deg)`, display: 'grid', placeItems: 'center',
        filter: `drop-shadow(0 0 ${size * 0.02}px ${rgba(col, 0.3)})`}}>
        {children ?? <I size={size * 0.54} color={col} weight="bold" />}
      </div>
    </div>
  );
};
const IconTile: React.FC<{name?: string; size?: number; on?: number; tone?: string; at?: number}> = ({name, size = 120, tone, at}) => (
  <NeonTile name={name} size={size} tone={tone} at={at} />
);

/** Čist highlight koji se iscrtava ispod ključne reči (sekundarni takt — tekst nikad ne stoji "mrtav"). */
const Highlight: React.FC<{children: React.ReactNode; at: number; size: number; tone?: string}> = ({children, at, size, tone}) => {
  const c = useC();
  const k = ease(c.t, at + 0.3, 0.6);
  const col = toneColor(tone, c.acc);
  return (
    <span style={{position: 'relative', display: 'inline-block', zIndex: 0}}>
      <span style={{position: 'absolute', left: -size * 0.06, right: -size * 0.06, bottom: size * 0.04, height: size * 0.3,
        borderRadius: size * 0.15, background: col, opacity: c.th.dark ? 0.9 : 0.85, zIndex: -1,
        transform: `scaleX(${k})`, transformOrigin: 'left center', boxShadow: `0 0 ${30 * k}px ${rgba(col, 0.55)}`}} />
      {children}
    </span>
  );
};

// ------------------------------------------------------------------ šabloni
/** Broj od jedne vrednosti do druge (callback: isti objekat, nov broj; principles.md 79): format kao ciljni tekst. */
const countBetween = (from: string, to: string, k: number) => {
  if (k >= 0.999) return to;
  const nf = parseFloat(String(from).replace(/,/g, '').replace(/[^0-9.]/g, ''));
  const m = String(to).match(/^([^0-9]*)([0-9][0-9,.]*)(.*)$/);
  if (!m || isNaN(nf)) return countUp(to, k);
  const nt = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length;
  const v = nf + (nt - nf) * k;
  return m[1] + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US')) + m[3];
};
const countUp = (v: string, k: number) => {
  // QA 0.8.0, P0: odbrojavanje je menjalo izgovorene brojeve ("Since 2019" → "Since 2,019", "4,2 Mio" → "42 Mio").
  // Pravila: na kraju animacije UVEK tačno tekst govornika; godine (1900–2099), decimalni zarez ("4,2") i tačke
  // kao hiljade ("1.000.000") ili verzije ("v1.2.3") se ne odbrojavaju uopšte.
  if (k >= 0.999) return v;
  if (/(^|[^0-9.,])(19|20)\d\d(?![0-9])/.test(v) || /\d,\d{1,2}(?!\d)/.test(v) || /\d\.\d+\.\d/.test(v)) return v;
  // Raspon ("3–4 hrs") ili više brojeva: bez odbrojavanja (međuvrednosti tipa "1–4" zbunjuju) — animaciju nosi vizual.
  const nums = v.match(/[0-9][0-9,.]*/g) || [];
  if (nums.length > 1) {
    if (!nums.every((x) => parseFloat(x.replace(/,/g, '')) >= 10)) return v;
    return v.replace(/[0-9][0-9,.]*/g, (x) => {
      const n = parseFloat(x.replace(/,/g, '')), dec = (x.split('.')[1] || '').length;
      return dec ? (n * k).toFixed(dec) : Math.round(n * k).toLocaleString('en-US');
    });
  }
  if (nums.length !== 1) return v;
  const m = v.match(/^([^0-9]*)([0-9][0-9,.]*)(.*)$/);
  if (!m) return v;
  const n = parseFloat(m[2].replace(/,/g, ''));
  const dec = (m[2].split('.')[1] || '').length;
  return m[1] + (dec ? (n * k).toFixed(dec) : Math.round(n * k).toLocaleString('en-US')) + m[3];
};

const Stat: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const at = d.atT ?? 0;
  const v = String(d.value);
  const size = Math.max(120, Math.min(190, Math.floor(1350 / Math.max(4, v.length))));
  const subAt = at0(d.sub, Math.min(0.8, c.dur * 0.45));
  // Nikad prazan kadar (recenzija test v1, s15): kartica sa natpisom ulazi odmah, a broj se odbrojava na reč.
  const parts = [
    {h: (d.src ? Math.min(size, 150) + 164 : size) + (d.label ? 70 : 0) + (d.of ? 90 : 0) + 60, at: 0, el: (
      <Glass glow={0.5} style={{width: 880, padding: '42px 56px 46px', textAlign: 'center'}}>
        {d.src ? <div style={{display: 'flex', justifyContent: 'center', marginBottom: 14}}><Face f={d} size={150} ring={ease(c.t, at, 0.8)} tone={d.tone} /></div> : null}
        {d.label ? <div style={{...font(600, 44), color: c.th.mut}}>{d.label}</div> : null}
        <div style={{...font(800, d.src ? Math.min(size, 150) : size, 1), letterSpacing: '-0.05em', color: c.th.ink, marginTop: 12, fontVariantNumeric: 'tabular-nums',
          opacity: 0.25 + 0.75 * ease(c.t, at - 0.1, 0.35)}}>
          {countUp(v, counterK(c.t, at))}
        </div>
        {d.of ? (
          <div style={{marginTop: 30}}>
            <div style={{height: 18, borderRadius: 99, background: c.th.track, overflow: 'hidden'}}>
              <div style={{width: `${ease(c.t, at + 0.15, 1.2) * Math.max(2, d.ring ?? 50)}%`, height: '100%', borderRadius: 99,
                background: c.acc, boxShadow: `0 0 24px ${rgba(c.acc, 0.8)}`}} />
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 12, ...font(600, 32), color: c.th.mut}}>
              <span style={{color: c.th.ink}}>{v}</span><span>{d.of}</span>
            </div>
          </div>
        ) : null}
      </Glass>
    )},
  ];
  if (d.sub) parts.push({h: 76, at: subAt, el: (
    <div style={{...font(800, 46), background: toneColor(d.sub?.tone ?? d.tone, c.acc), color: onAccent(toneColor(d.sub?.tone ?? d.tone, c.acc)),
      padding: '12px 34px', borderRadius: 99, boxShadow: `0 0 34px ${rgba(toneColor(d.sub?.tone ?? d.tone, c.acc), 0.5)}`}}>{txt(d.sub)}</div>
  )});
  return <Stack parts={parts} gap={22} />;
};

/** Vreme: 7 dana, svaki dan dobija svoj blok jedan za drugim, ukupno se odbrojava — skala je odmah jasna. */
const Week: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const at = d.atT ?? 0;
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].slice(0, Math.min(7, Math.max(3, d.days ?? 7)));
  const v = String(d.value);
  const fillEnd = at + 0.15 + days.length * 0.12 + 0.5;
  // Oblik (7 praznih dana) stoji od početka momenta; dani se pune tek kad krene broj (`at`).
  const parts = [{h: 470, at: 0, el: (
    <Glass glow={0.4} style={{width: 880, padding: '36px 46px 40px'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <div style={{...font(700, 40), color: c.th.mut}}>{d.label ?? 'per week'}</div>
        <div style={{...font(800, 76, 1), color: c.th.ink, letterSpacing: '-0.045em', fontVariantNumeric: 'tabular-nums'}}>
          {countUp(v, ease(c.t, at + 0.15, fillEnd - at))}
        </div>
      </div>
      <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 30}}>
        {days.map((dd, i) => {
          const k = ease(c.t, at + 0.15 + i * 0.12, 0.6);
          return (
            <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
              <div style={{width: 92, height: 230, borderRadius: 22, background: c.th.track, position: 'relative',
                border: `1.5px solid ${c.th.line}`}}>
                <div style={{position: 'absolute', left: 10, right: 10, bottom: 10, height: 46 * k, borderRadius: 14,
                  background: c.acc, boxShadow: `0 0 22px ${rgba(c.acc, 0.7)}`}} />
              </div>
              <div style={{...font(700, 32), color: c.th.mut}}>{dd}</div>
            </div>
          );
        })}
      </div>
    </Glass>
  )}];
  if (d.per || d.sub) parts.push({h: 70, at: at0(d.sub, fillEnd - 0.2), el: (
    <div style={{...font(800, 42), background: c.acc, color: onAccent(c.acc), padding: '10px 30px', borderRadius: 99}}>
      {txt(d.sub) || d.per}
    </div>
  )});
  return <Stack parts={parts} gap={20} />;
};

/**
 * Framework (recenzija test-video-3 v1, s02/s07/s12/s18): kad video najavi N stvari, okvir se pokaže odmah — N pločica
 * sa skrivenim sadržajem ("?") — i ISTI okvir se vraća za svaki korak i na kraju (svi otkriveni).
 *   active = -1 → uvod: pločice ulaze jedna za drugom, imena skrivena; `total` ({text, at}) → pločice se spuste i
 *                 spoje zagradom u jednu celinu, a iznad njih se ispiše zajednička vrednost (npr. "20 min").
 *   active = n  → kraj: sve pločice otkrivene (imena + ✓), pale se redom — npr. "šablon sa sva 4 fajla".
 */
const Framework: React.FC<{d: any; done: boolean}> = ({d, done}) => {
  const c = useC();
  const items: any[] = d.items;
  const n = items.length;
  // 2–3 koraka: veće pločice i natpisi (test-24-10 00:26: dve male pločice u praznoj sceni, natpisi nečitljivi)
  const tile = n >= 5 ? 128 : n === 4 ? 150 : n === 3 ? 196 : 236;
  const pitch = Math.min(n <= 3 ? 330 : 220, (ZONE.w - 20) / n);
  const rowW = pitch * n;
  const tot = d.total;
  const tt = tot ? at0(tot, Math.min(1.2, c.dur * 0.5)) : null;
  const join = tt === null ? 0 : ease(c.t, tt - 0.15, 0.8, CAM_GLIDE);
  const titleK = d.title ? prog(c, 0) : 0;
  // Razmak između elemenata je obavezan (recenzija v2, s02: "20 min" nabijeno uz naslov): naslov (0–60) → ≥ 40 px →
  // zajednička vrednost (96) → 24 px → zagrada (34) → pločice. Sa vrednošću red kreće niže da sve stane bez gužve.
  const GAP = 40;
  const top = tot ? 60 + GAP + 96 + 24 + 34 - 46 : n <= 2 ? 136 : 150;  // red pločica (y vrha) pre spajanja; spajanje ga spusti za 46 px
  const rowY = top + 46 * join;
  return (
    <div style={{width: ZONE.w, height: 520, position: 'relative'}}>
      {d.title ? <div style={{...pop(titleK), position: 'absolute', top: 6, left: 0, right: 0, textAlign: 'center',
        ...font(800, n <= 3 ? 64 : 50), color: c.th.ink}}>{txt(d.title)}</div> : null}
      {tot ? (
        <>
          {/* zagrada: vodoravna linija iznad pločica + kratke vertikale do svake, iscrtava se od sredine */}
          <div style={{position: 'absolute', left: (ZONE.w - rowW) / 2 + pitch / 2, width: (rowW - pitch) * join, top: rowY - 34,
            height: 6, borderRadius: 6, marginLeft: (rowW - pitch) * (1 - join) / 2, background: c.acc, boxShadow: `0 0 18px ${rgba(c.acc, 0.7)}`}} />
          {items.map((_, i) => (
            <div key={i} style={{position: 'absolute', left: (ZONE.w - rowW) / 2 + pitch * (i + 0.5) - 3, top: rowY - 34, width: 6,
              height: 34 * join, borderRadius: 6, background: c.acc, opacity: join}} />
          ))}
          <div style={{position: 'absolute', left: 0, right: 0, top: rowY - 34 - 96 - 24, display: 'flex', justifyContent: 'center',
            ...pop(ease(c.t, tt ?? 0, 0.6))}}>
            <div style={{...font(800, 62, 1), background: c.acc, color: onAccent(c.acc), padding: '16px 40px', borderRadius: 99,
              boxShadow: `0 0 40px ${rgba(c.acc, 0.55)}`, fontVariantNumeric: 'tabular-nums'}}>{countUp(txt(tot), ease(c.t, tt ?? 0, 0.9))}</div>
          </div>
        </>
      ) : null}
      {items.map((x, i) => {
        const tIn = done ? beat(c, x, i, n) : Math.min(staggerAt(0, i), c.dur * 0.4);
        // hook (moment od 0 s): pločice su tu od prvog frejma (principles.md 55), a na broj ("three") svaka redom
        // "udari" (110) — prvi frejm pun, a ipak prati izgovoreno
        const p = c.first && !done ? 1 : prog(c, tIn);
        const hit = c.first && !done ? Math.sin(Math.PI * Math.min(1, Math.max(0, (c.t - tIn) / 0.32))) : 0;
        const on = done ? ease(c.t, tIn + 0.1, 0.5) : 0;
        const base = pop(p, 30);
        // Najava (imena skrivena): talas "skeniranja" ide preko pločica dok čekamo imena, da ništa ne stoji mirno
        // duže od 2 s (CCC 22.11., test 0:05–0:10; principles.md 63).
        // Ime sa "at" se izoštri TAČNO kad ga izgovori (CCC 26.11., test-24-10 00:29: pokazao je na pločice i rekao
        // šta piše, a tekst ostao zamućen; principles.md 101). Izgovoreno ime više ne talasa.
        const nameAt = !done && typeof x?.atT === 'number' ? x.atT : null;
        const seen = nameAt === null ? 0 : ease(c.t, nameAt, 0.35);
        const live = done ? 0 : ease(c.t, 0.15 + n * 0.16 + 0.6, 0.8) * (1 - seen);
        const wave = live * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (c.t * 0.55 - i / n))), 4);
        return (
          <div key={i} style={{position: 'absolute', left: (ZONE.w - rowW) / 2 + pitch * i, width: pitch, top: rowY - 14 * wave,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, ...base}}>
            <div style={{position: 'relative', transform: hit > 0 ? `scale(${1 + 0.12 * hit}) translateY(${-18 * hit}px)` : undefined,
              filter: hit > 0.01 ? `drop-shadow(0 0 ${26 * hit}px ${rgba(c.acc, 0.7)})` : undefined}}>
              <NeonTile name={x?.icon ?? d.icon ?? 'folder'} size={tile} at={tIn} />
              <div style={{position: 'absolute', right: -10, top: -10, width: 52, height: 52, borderRadius: 99, display: 'grid', placeItems: 'center',
                background: done ? c.acc : '#2A2B31', border: `2px solid ${done ? 'transparent' : 'rgba(255,255,255,0.12)'}`,
                transform: `scale(${done ? 0.6 + 0.4 * on : 1})`, boxShadow: done ? `0 0 20px ${rgba(c.acc, 0.6 * on)}` : undefined}}>
                {done ? <Check size={30} color={onAccent(c.acc)} strokeWidth={3} />
                  : <div style={{...font(800, 32, 1), color: 'rgba(255,255,255,0.78)'}}>{i + 1}</div>}
              </div>
            </div>
            {/* najava bez "?" (principles.md 76): pravo ime je tu, zamućeno dok ga ne izgovori; ikonica već kaže temu */}
            <div style={{...font(800, n >= 4 ? 34 : n === 3 ? 48 : 56, 1.1), color: done || seen > 0.5 ? c.th.ink : c.th.mut,
              textAlign: 'center', width: pitch - 12,
              opacity: done ? 0.4 + 0.6 * on : (0.55 + 0.25 * wave) * (1 - seen) + seen,
              filter: done || seen > 0.995 ? undefined : `blur(${(9 - 3 * wave) * (1 - seen)}px)`,
              transform: seen > 0 && seen < 1 ? `scale(${1 + 0.08 * Math.sin(Math.PI * seen)})` : undefined}}>
              {txt(x)}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Koraci: ceo oblik od početka, tekst trenutnog koraka zamućen dok ga ne izgovori; budući koraci se ne vide. */
const Steps: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const items: any[] = d.items;
  const n = items.length;
  if ((d.active ?? 0) < 0 || (d.active ?? 0) >= n) return <Framework d={d} done={(d.active ?? 0) >= n} />;
  const a = Math.min(n - 1, Math.max(0, d.active ?? 0));
  const at = at0(items[a], 0);
  const reveal = ease(c.t, at, 0.6);
  const label = txt(items[a]);
  return (
    <div style={{width: 900, display: 'flex', flexDirection: 'column', alignItems: 'center', ...pop(prog(c, 0))}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 20, marginBottom: 26}}>
        <div style={{...font(800, 36), letterSpacing: '0.14em', color: c.th.mut}}>{tr('STEP')} {a + 1} / {n}</div>
        <div style={{display: 'flex', gap: 10}}>
          {items.map((_, i) => (
            // staza ne seče: traka ima svoje zaobljenje, pa se i njen sjaj vidi ceo (principles.md 71, geometrijska proba)
            <div key={i} style={{width: 80, height: 12, borderRadius: 99, background: c.th.track}}>
              <div style={{width: `${(i < a ? 1 : i === a ? reveal : 0) * 100}%`, height: '100%', background: c.acc, borderRadius: 99,
                boxShadow: `0 0 14px ${rgba(c.acc, 0.8)}`}} />
            </div>
          ))}
        </div>
      </div>
      {a > 0 ? (
        <div style={{display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap', justifyContent: 'center'}}>
          {items.slice(0, a).map((x, i) => (
            <Glass key={i} r={99} style={{padding: '10px 24px 10px 14px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 12, ...font(600, 32), color: c.th.mut}}>
                <span style={{width: 38, height: 38, borderRadius: 99, background: c.acc, display: 'grid', placeItems: 'center'}}>
                  <Check size={24} color={onAccent(c.acc)} strokeWidth={3} />
                </span>
                {txt(x)}
              </div>
            </Glass>
          ))}
        </div>
      ) : null}
      <Glass glow={0.3 + 0.7 * reveal} strong style={{width: 900, padding: '44px 46px', display: 'flex', alignItems: 'center'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 36}}>
          <NeonTile size={136} at={at}><div style={{...font(800, 76, 1), color: ink(c)}}>{a + 1}</div></NeonTile>
          <div style={{...font(800, label.length > 24 ? 58 : 70, 1.08), color: c.th.ink, textAlign: 'left',
            filter: reveal < 0.995 ? `blur(${(1 - reveal) * 18}px)` : undefined, opacity: 0.35 + 0.65 * reveal}}>{label}</div>
        </div>
      </Glass>
    </div>
  );
};

/** Tok: čvor ulazi na reč, linija se iscrtava do njega; u hero verziji (otvaranje) čestice teku, rezultat "pukne". */
/**
 * Proces / uzrok → posledica. Raspored (`layout`) menja oblik da se isti flow ne ponavlja kroz video:
 * row (u redu), column (odozgo nadole, natpis desno), quad (kvadrant: dole → desno → gore), zigzag (gore-dole).
 */
const Flow: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const nodes: any[] = d.nodes;
  const n = nodes.length;
  const hero = c.hero || d.hero;
  const layout: string = ['column', 'quad', 'hub'].includes(d.layout) ? d.layout : 'row';  // zigzag (ukoso) izbačen — recenzija v2
  const H = 520, W = ZONE.w;
  const times = nodes.map((x, i) => beat(c, x, i, n));
  const titleH = d.title ? 70 : 0;
  // hub: čvor 0 (npr. logo alata) gore, ostali u redu ispod — sve linije idu IZ njega (recenzija test-video-3 v1, s03)
  const hub = layout === 'hub';
  // loop (samo quad): poslednji čvor se spaja sa prvim, tačke kruže stalno, u sredini natpis petlje (s16)
  const loopT = layout === 'quad' && d.loop ? at0(d.loop, Math.max(times[n - 1] + 0.6, c.dur * 0.6)) : null;
  const looped = loopT === null ? 0 : ease(c.t, loopT, 0.6);
  const edges: [number, number, number][] = hub
    ? nodes.slice(1).map((_, i) => [0, i + 1, times[i + 1]])
    : nodes.slice(1).map((_, i) => [i, i + 1, times[i + 1]]);
  if (loopT !== null) edges.push([n - 1, 0, loopT]);
  // centri pločica (x, y) i veličina pločice po rasporedu
  let tile: number, pts: {x: number; y: number}[];
  if (hub) {
    tile = n >= 4 ? 136 : 156;
    const kids = n - 1, pitch = W / kids;
    pts = nodes.map((_, i) => (i === 0 ? {x: W / 2, y: titleH + 96} : {x: pitch * (i - 0.5), y: titleH + 365}));
  } else if (layout === 'column') {
    tile = n >= 4 ? 104 : 124;
    const gap = (H - titleH) / n;
    pts = nodes.map((_, i) => ({x: W / 2 - 200, y: titleH + gap * (i + 0.5)}));
  } else if (layout === 'quad') {
    tile = hero ? 176 : 156;
    const cols = [W * 0.27, W * 0.27, W * 0.73, W * 0.73], rows = [titleH + 140, titleH + 395, titleH + 395, titleH + 140];
    pts = nodes.map((_, i) => ({x: cols[i], y: rows[i]}));
  } else if (layout === 'zigzag') {
    tile = n >= 4 ? 150 : 176;
    const pitch = W / n;
    pts = nodes.map((_, i) => ({x: pitch * (i + 0.5), y: titleH + (i % 2 ? 330 : 110)}));
  } else {
    tile = hero ? (n >= 3 ? 200 : 240) : n >= 4 ? 160 : 196;
    const pitch = W / n;
    pts = nodes.map((_, i) => ({x: pitch * (i + 0.5), y: (hero ? 150 : 120) + tile / 2}));
  }
  const labelSize = layout === 'column' ? 46 : hero ? 46 : n >= 4 || layout !== 'row' ? 36 : 40;
  return (
    <div style={{width: W, position: 'relative', height: H}}>
      {d.title ? <div style={{...pop(prog(c, 0)), position: 'absolute', top: 10, left: 0, right: 0, textAlign: 'center',
        ...font(700, 46), color: c.th.mut}}>{d.title}</div> : null}
      {edges.map(([ia, ib, te], i) => {
        const a = pts[ia], b = pts[ib];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const pad = tile / 2 + 12, span = Math.max(0, len - pad * 2);
        const k = ease(c.t, te - 0.3, 0.55);
        const flowing = k >= 1;
        // petlja: kad se zatvori, tačke teku jedna za drugom kroz SVE ivice (krug), ne svaka za sebe
        const phase = loopT !== null && looped > 0.5 ? i / edges.length : 0;
        return (
          <div key={i} style={{position: 'absolute', left: a.x + Math.cos(ang) * pad, top: a.y + Math.sin(ang) * pad - 4,
            width: span * k, height: 8, borderRadius: 9, transformOrigin: '0 50%', transform: `rotate(${ang}rad)`,
            background: `linear-gradient(90deg, ${rgba(c.acc, 0.25)}, ${c.acc})`, boxShadow: `0 0 18px ${rgba(c.acc, 0.7)}`}}>
            {flowing ? (hero || looped > 0.5 ? [0, 0.33, 0.66] : [0]).map((o, j) => {
              const ph = Easing.inOut(Easing.sin)(((c.t * 0.75) + o + phase) % 1);
              return <div key={j} style={{position: 'absolute', top: -7, left: `calc(${ph * 100}% - 11px)`, width: 22, height: 22,
                borderRadius: 99, background: '#fff', boxShadow: `0 0 20px ${c.acc}`, opacity: Math.sin(ph * Math.PI)}} />;
            }) : null}
          </div>
        );
      })}
      {loopT !== null && d.center ? (
        // Unutar dijagrama BEZ iscrtanog highlight-a (recenzija v2, s16: gužva) — samo čist tekst sa vazduhom oko sebe;
        // highlight je za tekst koji je sam na ekranu (headline, naslov vesti).
        <div style={{position: 'absolute', left: pts[0].x + tile / 2 + 40, right: W - pts[n - 1].x + tile / 2 + 40,
          top: (pts[0].y + pts[1].y) / 2 - 70, height: 140, display: 'grid', placeItems: 'center', textAlign: 'center',
          ...pop(ease(c.t, at0(d.center, loopT), 0.6)), ...font(800, 44, 1.1), color: c.th.ink}}>
          {txt(d.center)}
        </div>
      ) : null}
      {/* obrisi čvorova koji tek dolaze (principles.md 97): mesta su tu od prvog frejma, pune se na reč */}
      {nodes.map((x, i) => {
        const g = 1 - Math.min(1, (pop(prog(c, times[i])).opacity as number) * 1.4);
        if (g <= 0.01 || (hub && i === 0 && !txt(x)) || times[i] <= 0.05) return null;
        const pt = pts[i];
        return <div key={`g${i}`} style={{position: 'absolute', left: pt.x - tile / 2, top: pt.y - tile / 2, width: tile, height: tile,
          boxSizing: 'border-box', borderRadius: tile * 0.29, border: `3px dashed ${rgba(c.th.ink, 0.2)}`, background: rgba(c.th.ink, 0.03), opacity: g}} />;
      })}
      {nodes.map((x, i) => {
        const p = prog(c, times[i]);
        const last = i === n - 1;
        const burst = hero && last ? ease(c.t, times[i], 0.9) : 0;
        // kontrola pažnje: oko ide na najnoviji čvor (hub ostaje pun); kad se petlja zatvori, ceo sistem je opet pun
        const dim = last || (hub && i === 0) ? 0
          : (hub ? (i + 1 < n ? ease(c.t, times[i + 1], 0.5) * 0.5 : 0) : ease(c.t, times[i + 1], 0.5) * 0.5) * (1 - looped);
        const base = pop(p);
        const side = layout === 'column';
        const above = (layout === 'quad' && (i === 0 || i === 3)) || (hub && i === 0);  // gornji red: natpis IZNAD
        const pt = pts[i];
        if (hub && i === 0 && !txt(x)) {  // hub bez natpisa (logo govori sam) — samo pločica, veća
          return (
            <div key={i} style={{position: 'absolute', left: pt.x - tile * 0.65, top: pt.y - tile * 0.65, ...base}}>
              {x.src ? <LogoPlate f={x} size={tile * 1.3} /> : <IconTile name={x.icon} size={tile * 1.3} on={1} />}
            </div>
          );
        }
        return (
          <div key={i} style={{position: 'absolute', top: above ? undefined : pt.y - tile / 2, bottom: above ? H - (pt.y + tile / 2) : undefined,
            left: side ? pt.x - tile / 2 : pt.x - 140,
            width: side ? W - (pt.x - tile / 2) : 280, display: 'flex', flexDirection: side ? 'row' : above ? 'column-reverse' : 'column',
            alignItems: 'center', gap: side ? 30 : 0, ...base, opacity: (base.opacity as number) * (1 - dim),
            filter: [base.filter, dim > 0.01 ? `brightness(${1 - 0.5 * dim})` : ''].filter(Boolean).join(' ') || undefined}}>
            <div style={{position: 'relative', flex: 'none'}}>
              {burst > 0 && burst < 1 ? (
                <div style={{position: 'absolute', left: tile / 2, top: tile / 2, width: tile * (1 + burst * 1.2), height: tile * (1 + burst * 1.2),
                  transform: 'translate(-50%,-50%)', borderRadius: tile * 0.4, border: `4px solid ${c.acc}`, opacity: 1 - burst}} />
              ) : null}
              {x.src ? <LogoPlate f={x} size={tile} /> : <IconTile name={x.icon} size={tile} on={1} />}
            </div>
            <div style={{...font(800, labelSize, 1.1), color: c.th.ink, marginTop: side || above ? 0 : 20, marginBottom: above ? 18 : 0,
              textAlign: side ? 'left' : 'center',
              width: side ? undefined : 270}}>{txt(x)}</div>
          </div>
        );
      })}
    </div>
  );
};

/** Poređenje: levo se precrta, desno ulazi sa sjajem i ✓. */
const Versus: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const tl = at0(d.left, 0);
  const tr = at0(d.right, Math.min(1.0, c.dur * 0.45));
  // Recenzija test-video-3 v1 (s14): elementi u sigurnoj zoni (ne uz ivice), kartice blizu jedna drugoj, strelica
  // NASTAJE preko razmaka i preklapa obe kartice; bez linije precrtavanja (preko teksta u dva reda izgleda kao greška) —
  // "staro" se utiša i izgubi boju kad stigne "novo".
  const fade = ease(c.t, tr - 0.1, 0.55);
  const CW = 390, GAP = 60, CH = 400;
  const arrowK = ease(c.t, tr - 0.25, 0.7, Easing.bezier(0.34, 1.4, 0.64, 1));
  const card = (x: any, good: boolean, p: number) => (
    <Glass glow={good ? 0.9 : 0} strong={good} style={{...pop(p), width: CW, height: CH, padding: '36px 30px', boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
      opacity: (pop(p).opacity as number) * (good ? 1 : 1 - fade * 0.5),
      filter: !good && fade > 0.01 ? `saturate(${1 - 0.8 * fade}) brightness(${1 - 0.3 * fade})` : undefined,
      transform: `${pop(p).transform} scale(${good ? 1 : 1 - 0.04 * fade})`}}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
        <NeonTile name={good ? 'check' : 'x'} size={104} radius={99} tone={good ? undefined : 'bad'} at={good ? tr : tl} />
        <div style={{...font(800, txt(x).length > 12 ? 56 : 64, 1.05), color: c.th.ink, maxWidth: CW - 60}}>{txt(x)}</div>
        {x.sub ? <div style={{...font(600, 34, 1.15), color: good ? ink(c) : c.th.mut, maxWidth: CW - 60}}>{txt(x.sub)}</div> : null}
      </div>
    </Glass>
  );
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      {d.title ? <div style={{...pop(prog(c, 0)), ...font(700, 46), color: c.th.mut, marginBottom: 26}}>{d.title}</div> : null}
      {/* dok druga strana ne stigne, prva stoji u sredini; pred dolazak druge pomeri se ulevo i napravi mesto (reflow,
          principles.md 44, 56; revizija 24.11.: prva kartica je ~3 s stajala sama uz levu ivicu) */}
      <div style={{position: 'relative', width: CW * 2 + GAP, display: 'flex', gap: GAP, alignItems: 'center',
        transform: `translateX(${(1 - reflowK(c.t, tr - MOTION.reflow - 0.05)) * (CW + GAP) / 2}px)`}}>
        {card(d.left, false, prog(c, tl))}
        {card(d.right, true, prog(c, tr))}
        <div style={{position: 'absolute', left: CW + GAP / 2 - 56, top: CH / 2 - 56, width: 112, height: 112, borderRadius: 99, zIndex: 4,
          display: 'grid', placeItems: 'center', background: c.acc, opacity: Math.min(1, arrowK * 2),
          transform: `scale(${arrowK}) translateX(${(1 - Math.min(1, arrowK)) * -40}px)`,
          boxShadow: `0 0 0 10px ${c.th.dark ? '#0B0D12' : '#F4F5F8'}, 0 0 40px ${rgba(c.acc, 0.6)}`}}>
          <Ph.ArrowRight size={60} color={onAccent(c.acc)} weight="bold" />
        </div>
      </div>
    </div>
  );
};

/** Grafikon sa kontekstom: šta se meri (ose), kroz šta (oznake), i zaključak na kraju. */
const Chart: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const bars: number[] = d.bars;
  const at = d.atT ?? 0;
  const mx = Math.max(...bars);
  const n = bars.length;
  const xs: string[] = d.x ?? [];
  const bw = Math.min(n <= 3 ? 130 : 104, Math.floor(560 / n));
  const cw = n <= 2 ? 600 : n === 3 ? 680 : n <= 5 ? 800 : 900;  // kompaktno kad je malo stubića — bez praznog prostora
  const grown = at + 0.1 + n * 0.1 + 0.4;
  const noteAt = at0(d.note, grown);
  const kn = ease(c.t, noteAt, 0.6);
  // Boja nosi emociju: pad = loše (crveno), osim ako plan kaže drugačije.
  const tone = d.tone ?? (bars[n - 1] < bars[0] ? 'bad' : undefined);
  const col = toneColor(tone, c.acc);
  const noteCol = toneColor(d.note?.tone ?? tone, c.acc);
  return (
    // Kartica grafikona (naslov, ose) je na ekranu od prvog frejma; na `at` rastu stubići (nikad prazan kadar, principles.md 19)
    <Glass glow={0.35} style={{...pop(prog(c, 0)), width: cw, padding: '34px 44px 30px'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 60, flexWrap: 'wrap', gap: '12px 20px'}}>
        <div style={{...font(700, 42), color: c.th.ink, textAlign: 'left'}}>{d.label ?? ''}</div>
        {d.note ? (
          <div style={{opacity: kn, transform: `translateY(${(1 - kn) * 14}px)`, ...font(800, 36), background: noteCol,
            color: onAccent(noteCol), padding: '8px 22px', borderRadius: 99, whiteSpace: 'nowrap',
            boxShadow: `0 0 26px ${rgba(noteCol, 0.5)}`}}>{txt(d.note)}</div>
        ) : null}
      </div>
      <div style={{display: 'flex', marginTop: 18}}>
        {d.y ? (
          <div style={{width: 46, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <div style={{transform: 'rotate(-90deg)', whiteSpace: 'nowrap', ...font(600, 28), color: c.th.mut}}>{d.y} →</div>
          </div>
        ) : null}
        <div style={{flex: 1}}>
          <div style={{height: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around',
            borderBottom: `2px solid ${c.th.line}`, borderLeft: d.y ? `2px solid ${c.th.line}` : undefined}}>
            {bars.map((b, i) => {
              const k = ease(c.t, at + 0.1 + i * 0.1, 0.8);
              const last = i === n - 1;
              return (
                <div key={i} style={{width: bw, height: Math.max(6, (b / mx) * 270 * k), borderRadius: '16px 16px 6px 6px',
                  background: last ? col : c.th.dark ? 'rgba(255,255,255,0.18)' : 'rgba(10,10,12,0.14)',
                  boxShadow: last ? `0 0 ${36 * k}px ${rgba(col, 0.7)}` : undefined}} />
              );
            })}
          </div>
          {xs.length ? (
            <div style={{display: 'flex', justifyContent: 'space-around', marginTop: 10}}>
              {bars.map((_, i) => <div key={i} style={{width: bw + 40, textAlign: 'center', ...font(600, 26), color: c.th.mut}}>{xs[i] ?? ''}</div>)}
            </div>
          ) : null}
        </div>
      </div>
    </Glass>
  );
};

/** Checklist: stavka se pojavljuje (i štiklira) tek kad se izgovori; lista raste nadole, grupa se re-centrira. */
const Checklist: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const items: any[] = d.items;
  const off = d.title ? 1 : 0;
  const times = items.map((x, i) => beat(c, x, i + off, items.length + off));
  const parts = [
    ...(d.title ? [{h: 60, at: 0, keep: true, el: <div style={{...font(700, 46), color: c.th.mut}}>{d.title}</div>}] : []),
    ...items.map((x, i) => {
      const k = ease(c.t, times[i] + 0.2, 0.45);
      // obris stavke dok ne bude izgovorena: prazan krug + siva linija teksta (tekst se ne otkriva ranije)
      const ghost = i === 0 && times[0] <= 0.05 ? undefined : (
        <div style={{width: 860, height: 112, boxSizing: 'border-box', borderRadius: 28, padding: '0 30px', display: 'flex', alignItems: 'center',
          gap: 28, border: `2px dashed ${rgba(c.th.ink, 0.16)}`, background: rgba(c.th.ink, 0.03)}}>
          <div style={{width: 72, height: 72, borderRadius: 99, border: `3px solid ${rgba(c.th.ink, 0.14)}`, flex: 'none'}} />
          <div style={{height: 22, borderRadius: 11, width: Math.min(520, 160 + txt(x).length * 16), background: rgba(c.th.ink, 0.09)}} />
        </div>
      );
      return {h: 112, at: times[i], ghost, el: (
        <Glass glow={0.35 * k} strong style={{width: 860, padding: '22px 30px'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 28}}>
            <NeonTile name={x?.tone === 'bad' ? 'x' : 'check'} size={72} tone={x?.tone} at={times[i] + 0.15} />
            <div style={{...font(800, txt(x).length > 22 ? 48 : 56), color: c.th.ink}}>{txt(x)}</div>
          </div>
        </Glass>
      )};
    }),
  ];
  return <Stack parts={parts} gap={18} focus />;
};

/**
 * "Native to the platform": kad rekreiramo pravu aplikaciju, dizajn i boje odaju platformu bez loga.
 * Instagram DM — crna (svetla) podloga, sive primljene poruke, ljubičasto→plavi gradijent za poslate,
 * zaglavlje sa avatarom u story prstenu i "Active now", polje "Message…" sa plavom kamerom.
 */
const IG = {
  dark: {bg: '#000000', line: '#262626', recv: '#262626', ink: '#FFFFFF', mut: '#A8A8A8'},
  light: {bg: '#FFFFFF', line: '#DBDBDB', recv: '#EFEFEF', ink: '#000000', mut: '#737373'},
  sent: 'linear-gradient(135deg, #A033FF 0%, #5851DB 45%, #3797F0 100%)',
  ring: 'linear-gradient(45deg, #F58529, #DD2A7B 55%, #8134AF)',
  blue: '#3797F0',
};
const IgAvatar: React.FC<{size: number; ring?: boolean}> = ({size, ring}) => (
  <div style={{width: size, height: size, borderRadius: 99, padding: ring ? 4 : 0, background: ring ? IG.ring : undefined, flex: 'none', boxSizing: 'border-box'}}>
    <div style={{width: '100%', height: '100%', borderRadius: 99, border: ring ? '3px solid #000' : undefined, boxSizing: 'border-box',
      background: 'linear-gradient(135deg, #FFB86B, #FF5A8A 60%, #7A5CFF)'}} />
  </div>
);
const IgChat: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const P = c.th.dark ? IG.dark : IG.light;
  const msgs: any[] = d.messages;
  const times = msgs.map((x, i) => beat(c, x, i, msgs.length));
  return (
    <div style={{...pop(prog(c, 0)), width: 860, background: P.bg, borderRadius: 44, border: `1.5px solid ${P.line}`,
      overflow: 'hidden', boxShadow: c.th.shadow, fontFamily: CAPTION_FONT}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 20, padding: '26px 30px', borderBottom: `1.5px solid ${P.line}`}}>
        <div style={{...font(500, 54, 1), color: P.ink}}>‹</div>
        <IgAvatar size={78} ring />
        <div style={{flex: 1}}>
          <div style={{...font(700, 38, 1.1), letterSpacing: '-0.01em', color: P.ink}}>{d.title ?? 'your.client'}</div>
          <div style={{...font(500, 28, 1.2), letterSpacing: 0, color: P.mut}}>{tr('Active now')}</div>
        </div>
        <Video size={46} color={P.ink} strokeWidth={2} />
      </div>
      <div style={{padding: '18px 30px 8px', minHeight: 150}}>
        {msgs.map((x, i) => {
          const you = x.from === 'you';
          const k = prog(c, times[i], 0.5);
          if (c.t < times[i]) return null;
          const dim = i < msgs.length - 1 && c.t >= times[i + 1] ? ease(c.t, times[i + 1], 0.5) * 0.45 : 0;
          return (
            <div key={i} style={{display: 'flex', justifyContent: you ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 14,
              marginTop: 16, ...pop(k, 16), opacity: Math.min(1, k * 1.8) * (1 - dim)}}>
              {!you ? <IgAvatar size={56} /> : null}
              <div style={{maxWidth: 620, padding: '22px 30px', borderRadius: 44, background: you ? IG.sent : P.recv,
                color: you ? '#FFFFFF' : P.ink, ...font(500, 42, 1.25), letterSpacing: '-0.01em'}}>{txt(x)}</div>
            </div>
          );
        })}
      </div>
      <div style={{margin: '14px 24px 24px', padding: '14px 18px', borderRadius: 99, border: `1.5px solid ${P.line}`,
        display: 'flex', alignItems: 'center', gap: 18}}>
        <div style={{width: 62, height: 62, borderRadius: 99, background: IG.blue, display: 'grid', placeItems: 'center'}}>
          <Camera size={34} color="#FFFFFF" strokeWidth={2.2} />
        </div>
        <div style={{...font(500, 34), letterSpacing: 0, color: P.mut}}>{tr('Message...')}</div>
      </div>
    </div>
  );
};

/** Instagram komentar (native): avatar, korisničko ime + vreme, tekst, "Reply", srce; odgovor kreatora ispod. */
const IgComment: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const P = c.th.dark ? IG.dark : IG.light;
  // CTA kucanje bez `at`: odgovor autora tek POSLE objavljenog komentara (ai-skills test: odgovor se video dok se kucalo)
  const ra = d.atT ?? (d.typing ? Math.min(c.dur - 0.25, 0.25 + String(d.text).length * 0.07 + 0.75) : Math.min(0.8, c.dur * 0.45));
  const kr = prog(c, ra, 0.55);
  const row = (name: string, text: string, size: number, author?: boolean) => (
    <div style={{display: 'flex', gap: 22, alignItems: 'flex-start'}}>
      <IgAvatar size={size} />
      <div style={{flex: 1}}>
        <div style={{...font(700, 32, 1.2), letterSpacing: 0, color: P.ink}}>
          {name} <span style={{fontWeight: 500, color: P.mut}}>{author ? '· Author' : '2m'}</span>
        </div>
        <div style={{...font(500, author ? 40 : 52, 1.25), letterSpacing: '-0.01em', color: P.ink, marginTop: 6}}>{text}</div>
        <div style={{...font(600, 28), letterSpacing: 0, color: P.mut, marginTop: 10}}>{tr('Reply')}</div>
      </div>
      <Heart size={36} color={P.mut} strokeWidth={2} />
    </div>
  );
  if (d.typing) {
    // CTA "komentariši KLJUČNU REČ" (recenzija test-video-3 v1, s18): nativno Instagram polje za komentar — reč se
    // ukuca krupno, "Post" postane plav, komentar se objavi (krupan, bold), srce pukne crveno, pa stiže odgovor.
    const kw = String(d.text);
    const tEnd = Math.min(0.25 + kw.length * 0.07, Math.max(0.6, ra - 0.6));
    const typed = kw.slice(0, Math.round(kw.length * Math.min(1, Math.max(0, (c.t - 0.2) / Math.max(0.3, tEnd - 0.2)))));
    const posted = ease(c.t, tEnd + 0.15, 0.5);
    const heart = ease(c.t, tEnd + 0.55, 0.45, Easing.bezier(0.34, 1.6, 0.64, 1));
    return (
      <div style={{...pop(prog(c, 0)), width: 880, background: P.bg, borderRadius: 44, border: `1.5px solid ${P.line}`,
        padding: '30px 34px', boxShadow: c.th.shadow, boxSizing: 'border-box', fontFamily: CAPTION_FONT}}>
        <div style={{...font(700, 34, 1), letterSpacing: 0, color: P.ink, textAlign: 'center', paddingBottom: 22,
          borderBottom: `1.5px solid ${P.line}`, marginBottom: 26}}>{tr('Comments')}</div>
        {posted > 0.01 ? (
          <div style={{...pop(posted, 20), display: 'flex', gap: 22, alignItems: 'flex-start'}}>
            <IgAvatar size={84} />
            <div style={{flex: 1}}>
              <div style={{...font(700, 32, 1.2), letterSpacing: 0, color: P.ink}}>{d.user ?? 'your.viewer'} <span style={{fontWeight: 500, color: P.mut}}>{tr('now')}</span></div>
              {/* nativno: komentar je običan tekst iste veličine kao u aplikaciji (srazmerno kartici), ne ogroman bold (v2, s30) */}
              <div style={{...font(400, 44, 1.25), letterSpacing: 0, color: P.ink, marginTop: 6}}>{kw}</div>
              <div style={{...font(600, 28), letterSpacing: 0, color: P.mut, marginTop: 10}}>{tr('Reply')}</div>
            </div>
            <div style={{transform: `scale(${0.8 + 0.4 * heart})`, marginTop: 30}}>
              <Heart size={46} color={heart > 0.5 ? '#FF3040' : P.mut} fill={heart > 0.5 ? '#FF3040' : 'none'} strokeWidth={2} />
            </div>
          </div>
        ) : null}
        {d.reply && c.t >= ra ? (
          <div style={{marginTop: 22, marginLeft: 106, ...pop(kr, 16), opacity: (pop(kr, 16).opacity as number)}}>{row(d.author ?? 'you', d.reply, 60, true)}</div>
        ) : null}
        <div style={{marginTop: posted > 0.01 ? 30 : 0, display: 'flex', alignItems: 'center', gap: 20, padding: '16px 18px 16px 16px',
          borderRadius: 99, border: `1.5px solid ${P.line}`, opacity: 1 - 0.55 * posted}}>
          <IgAvatar size={64} />
          <div style={{flex: 1, ...font(400, posted > 0.5 ? 34 : 40, 1), letterSpacing: 0,
            color: typed && posted < 0.5 ? P.ink : P.mut, textAlign: 'left'}}>
            {posted > 0.5 ? tr('Add a comment…') : typed || tr('Add a comment…')}
            {posted < 0.5 && Math.floor(c.t * 2.2) % 2 === 0 ? <span style={{color: IG.blue}}>|</span> : null}
          </div>
          <div style={{...font(700, 34, 1), letterSpacing: 0, color: typed.length === kw.length && posted < 0.5 ? IG.blue : rgba(IG.blue, 0.4)}}>{tr('Post')}</div>
        </div>
      </div>
    );
  }
  return (
    <div style={{...pop(prog(c, 0)), width: 860, background: P.bg, borderRadius: 44, border: `1.5px solid ${P.line}`,
      padding: '34px 34px 30px', boxShadow: c.th.shadow, boxSizing: 'border-box', fontFamily: CAPTION_FONT}}>
      <div style={{opacity: d.reply ? 1 - 0.45 * ease(c.t, ra, 0.5) : 1}}>{row(d.user ?? 'your.viewer', d.text, 80)}</div>
      {d.reply && c.t >= ra ? (
        <div style={{marginTop: 26, marginLeft: 100, ...pop(kr, 16)}}>{row(d.author ?? 'you', d.reply, 60, true)}</div>
      ) : null}
    </div>
  );
};

/**
 * Resurs iz CTA-a (izveštaj, vodič, šablon) kao pravi predmet (recenzija test v2, s29): stranice ulaze odmah,
 * naslov na reč, redovi se popunjavaju jedan po jedan, pozadinske stranice se rašire, oznaka ("FREE REPORT") iskoči —
 * vizual prati ono što govornik nudi, ne nasumičan šablon. Podaci: title, sub, badge, icon, rows (3–6), at, badgeAt.
 */
const Resource: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const tAt = at0(d, 0.4);
  const sAt = at0(d.sub, tAt + 0.5);
  const bAt = typeof d.badgeAt === 'number' ? d.badgeAt : at0(d.badge, sAt + 0.6);
  // Pravi sadržaj resursa (principles.md 43): `rows: ["…"]` = stvarne sekcije, vidljive ODMAH od početka CTA-a.
  const textRows: any[] | null = Array.isArray(d.rows) ? d.rows.slice(0, 5) : null;
  const rows = textRows ? textRows.length : Math.min(5, Math.max(3, d.rows ?? 4));
  const enter = prog(c, 0, 0.7);
  const fan = ease(c.t, sAt, 0.8, Easing.bezier(0.34, 1.3, 0.64, 1));
  const bk = ease(c.t, bAt, 0.5, Easing.bezier(0.34, 1.6, 0.64, 1));
  const PW = 470, PH = 540;  // sav sadržaj staje u stranicu (ništa se ne seče — recenzija v3)
  const Ic: React.FC<any> = (d.icon && ICONS[d.icon]) || Ph.FileText;
  const paper = c.th.dark ? '#151821' : '#FFFFFF';
  const page = (rot: number, dx: number, z: number, children?: React.ReactNode) => (
    <div style={{position: 'absolute', left: '50%', top: 0, width: PW, height: PH, marginLeft: -PW / 2, borderRadius: 26, background: paper,
      border: `1.5px solid ${c.th.line}`, boxShadow: c.th.shadow, transform: `translateX(${dx}px) rotate(${rot}deg)`, zIndex: z,
      overflow: 'hidden'}}>{children}</div>
  );
  const title = txt(d.title);
  // Auto-fit (QA 0.8.0, P1-23): dug naslov ili 5 dugih redova su izlazili ispod stranice (overflow: hidden ih je sekao).
  // Procena visine sadržaja → svi tekstovi se smanje istim faktorom dok ne stane (najviše do 62%).
  const subT = d.sub ? txt(d.sub) : '';
  const tBase = title.length > 18 ? 38 : title.length > 12 ? 44 : 56;
  const TW = PW - 68, RW = TW - 40 - 30 - 28;
  const bodyH = (f: number) => {
    const ts = tBase * f, ss = 28 * f, rs = 29 * f;
    let h = 116 + 30 + lines(title, 800, ts, TW) * ts * 1.05 + 24;
    if (subT) h += 14 + lines(subT, 600, ss, TW) * ss * 1.2;
    if (textRows) h += textRows.reduce((a, r) => a + Math.max(30, lines(txt(r), 700, rs, RW) * rs * 1.15) + 14, 0);
    else h += rows * 38;
    return h;
  };
  let F = 1;
  while (F > 0.62 && bodyH(F) > PH - 24) F -= 0.04;
  const titleSize = Math.min(Math.round(tBase * F), ...title.split(/\s+/).map((w: string) => fit(w, 800, Math.round(tBase * F), TW)));
  return (
    <div style={{position: 'relative', width: 900, height: PH + 20, ...pop(enter, 40)}}>
      {page(-7 * fan, -170 * fan, 1)}
      {page(7 * fan, 170 * fan, 2)}
      {page(0, 0, 3, (
        <div style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
          <div style={{background: c.acc, padding: '26px 30px', display: 'flex', alignItems: 'center', gap: 18}}>
            <div style={{width: 64, height: 64, borderRadius: 18, background: rgba('#000000', 0.12), display: 'grid', placeItems: 'center'}}>
              <Ic size={40} color={onAccent(c.acc)} weight="bold" />
            </div>
            <div style={{...font(800, 26, 1.1), letterSpacing: '0.12em', color: onAccent(c.acc)}}>{d.kicker ?? 'REPORT'}</div>
          </div>
          <div style={{padding: '30px 34px 0', display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={{...pop(prog(c, tAt, 0.5), 14), ...font(800, titleSize, 1.05), letterSpacing: '-0.03em', color: c.th.ink}}>{title}</div>
            {d.sub ? <div style={{...pop(prog(c, sAt, 0.5), 10), ...font(600, Math.round(28 * F), 1.2), color: c.th.mut}}>{subT}</div> : null}
            <div style={{display: 'flex', flexDirection: 'column', gap: 14, marginTop: 10}}>
              {Array.from({length: rows}, (_, i) => {
                const k = ease(c.t, textRows ? at0(textRows[i], 0.25 + i * 0.22) : sAt + 0.15 + i * 0.16, 0.4);
                if (textRows) return (
                  <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, ...pop(k, 10)}}>
                    <div style={{...font(800, 24, 1), color: ink(c), width: 40, fontVariantNumeric: 'tabular-nums'}}>{String(i + 1).padStart(2, '0')}</div>
                    <div style={{...font(700, Math.round(29 * F), 1.15), color: c.th.ink, flex: 1}}>{txt(textRows[i])}</div>
                    <Ph.CheckCircle size={30} weight="fill" color={c.acc} style={{opacity: k}} />
                  </div>
                );
                return (
                  <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, opacity: 0.25 + 0.75 * k}}>
                    <div style={{...font(800, 24, 1), color: k > 0.5 ? ink(c) : c.th.mut, width: 40, fontVariantNumeric: 'tabular-nums'}}>{String(i + 1).padStart(2, '0')}</div>
                    <div style={{height: 14, borderRadius: 99, background: c.th.track, flex: 1, overflow: 'hidden'}}>
                      <div style={{width: `${k * (92 - ((i * 23) % 35))}%`, height: '100%', borderRadius: 99, background: rgba(c.acc, 0.85)}} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
      {d.badge ? (
        <div style={{position: 'absolute', zIndex: 5, right: 140, top: 8, transform: `scale(${bk}) rotate(${(1 - bk) * -12 + 6}deg)`,
          opacity: Math.min(1, bk * 1.5), ...font(800, fit(txt(d.badge), 800, 30, 380, 20, 0.08), 1), letterSpacing: '0.08em', color: '#FFFFFF', background: '#FF3040',
          whiteSpace: 'nowrap',
          padding: '14px 24px', borderRadius: 99, boxShadow: '0 14px 30px rgba(255,48,64,0.35)'}}>{txt(d.badge)}</div>
      ) : null}
    </div>
  );
};

/** DM: poruke ulaze redom nadole na reč; pre "you" poruke kucanje. */
const Chat: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  if (d.platform === 'instagram') return <IgChat d={d} />;
  const msgs: any[] = d.messages;
  const times = msgs.map((x, i) => beat(c, x, i, msgs.length));
  return (
    <Glass glow={0.3} style={{...pop(prog(c, 0)), width: 860, padding: '30px 36px 36px'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, paddingBottom: 22, marginBottom: 6,
        borderBottom: `1.5px solid ${c.th.line}`}}>
        <div style={{width: 68, height: 68, borderRadius: 99, background: `linear-gradient(135deg, ${c.acc}, #7A5CFF)`}} />
        <div style={{...font(700, 40), color: c.th.ink}}>{d.title ?? tr('Direct message')}</div>
      </div>
      {msgs.map((x, i) => {
        const tt = times[i];
        const you = x.from === 'you';
        const start = you ? tt - 0.4 : tt;
        if (c.t < start) return null;
        const typing = you && c.t < tt;
        const space = ease(c.t, start, 0.45);
        return (
          <div key={i} style={{display: 'flex', justifyContent: you ? 'flex-end' : 'flex-start', marginTop: 18 * space}}>
            {typing ? (
              <div style={{padding: '24px 32px', borderRadius: 30, background: rgba(c.acc, 0.3), display: 'flex', gap: 10, ...pop(space, 14)}}>
                {[0, 1, 2].map((k) => <div key={k} style={{width: 14, height: 14, borderRadius: 9, background: c.th.ink,
                  opacity: 0.3 + 0.7 * Math.abs(Math.sin((c.t * 5) + k * 0.9))}} />)}
              </div>
            ) : (
              <div style={{...pop(prog(c, tt, 0.5), 18), maxWidth: 640, padding: '22px 30px', borderRadius: you ? '34px 34px 8px 34px' : '34px 34px 34px 8px',
                background: you ? c.acc : c.th.glassStrong, color: you ? onAccent(c.acc) : c.th.ink, ...font(700, 46, 1.22),
                border: you ? 'none' : `1.5px solid ${c.th.line}`, boxShadow: you ? `0 0 30px ${rgba(c.acc, 0.5)}` : undefined}}>{txt(x)}</div>
            )}
          </div>
        );
      })}
    </Glass>
  );
};

/** Filter publike: mreža ljudi → na reč ostaju samo "pravi" (sjaj + ✓), ostali blede. */
const FilterGrid: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const total = Math.min(28, Math.max(12, d.total ?? 24));
  const keep = Math.min(6, Math.max(1, d.keep ?? 3));
  const cols = total % 7 === 0 ? 7 : 6;
  const rows = Math.ceil(total / cols);
  const at = d.atT ?? Math.min(0.9, c.dur * 0.45);
  const k = ease(c.t, at, 0.6);
  const gap = 20;
  // mreža staje u zonu zajedno sa naslovom i podnaslovom: ništa ne izlazi iznad zone pod gornju traku (principles.md 60)
  const room = ZONE.h - 36 - (66 + 22) - (d.sub ? 56 + 22 : 0);
  const sz = Math.min(96, Math.floor((room - (rows - 1) * gap) / rows));
  // ikonica onoga što se bira (podrazumevano ljudi; npr. "rocket" za firme) — da grid ne laže šta se bira
  const Ico: React.FC<any> = (d.icon && ICONS[d.icon]) || User;
  const picks = new Set(Array.from({length: keep}, (_, i) => Math.floor(((i + 0.5) * total) / keep + (i % 2 ? 2 : -1)) % total));
  const parts = [
    {h: 66, at: 0, el: <div style={{...font(800, 54), color: c.th.ink}}>{d.label}</div>},
    {h: rows * sz + (rows - 1) * gap, at: 0.05, el: (
      <div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${sz}px)`, gap}}>
        {Array.from({length: total}, (_, i) => {
          const on = picks.has(i);
          return (
            <div key={i} style={{...pop(prog(c, 0.08 + 0.015 * i, 0.5), 12), width: sz, height: sz, borderRadius: 99,
              background: on ? rgba(c.acc, k) : c.th.track, opacity: on ? 1 : 1 - 0.72 * k,
              boxShadow: on ? `0 0 ${38 * k}px ${rgba(c.acc, 0.8)}` : undefined, border: `1.5px solid ${c.th.line}`,
              display: 'grid', placeItems: 'center'}}>
              {on && k > 0.4 ? <Check size={50} color={onAccent(c.acc)} strokeWidth={3} /> : <Ico size={48} color={c.th.mut} strokeWidth={2} />}
            </div>
          );
        })}
      </div>
    )},
  ];
  if (d.sub) parts.push({h: 56, at: at0(d.sub, at + 0.3), el: <div style={{...font(700, 44), color: c.th.mut}}>{txt(d.sub)}</div>});
  return <Stack parts={parts} gap={22} />;
};

/** Kinetički naslov: smisleni delovi ulaze na reč; ključni deo dobija highlight koji se iscrtava ispod. */
const Headline: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const words: any[] = d.words;
  const all = words.map(txt).join(' ');
  // Svaki smisleni deo stoji u jednom redu (nikad se ne lomi unutar sebe); font prati najduži deo.
  const longest = Math.max(...words.map((x) => txt(x).length));
  const size = Math.min(c.hero ? 132 : all.length > 30 ? 96 : all.length > 18 ? 116 : 136, Math.floor(ZONE.w / (longest * 0.54)));
  const times = words.map((x, i) => {
    const raw = typeof x?.atT === 'number' ? x.atT : i * Math.min(0.22, (c.dur * 0.5) / words.length);
    return i === 0 ? Math.min(raw, 0.2) : raw;
  });
  let lines = 1, lineW = 0;  // procena broja redova (delovi se ne lome) — za re-centriranje grupe
  words.forEach((x) => { const w = txt(x).length * size * 0.54 + size * 0.26; if (lineW + w > ZONE.w && lineW > 0) { lines++; lineW = w; } else lineW += w; });
  const parts = [{h: lines * size * 1.08, at: 0, el: (
    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: ZONE.w, gap: `${size * 0.08}px ${size * 0.26}px`}}>
      {words.map((x, i) => {
        const acc = d.accent && txt(x).toLowerCase().includes(String(d.accent).toLowerCase());
        const el = <span style={{...font(800, size, 1.04), letterSpacing: '-0.045em', color: c.th.ink, whiteSpace: 'nowrap'}}>{txt(x)}</span>;
        return (
          <span key={i} style={{...pop(prog(c, times[i], 0.55), 34), display: 'inline-block'}}>
            {acc ? <Highlight at={times[i]} size={size} tone={d.tone}>{el}</Highlight> : el}
          </span>
        );
      })}
    </div>
  )}];
  if (d.sub) parts.push({h: 64, at: at0(d.sub, Math.min(0.9, c.dur * 0.5)), el: <div style={{...font(600, 50), color: c.th.mut}}>{txt(d.sub)}</div>});
  return <Stack parts={parts} gap={26} />;
};

/** Notifikacije: stižu redom ODOZGO NADOLE (redosled čitanja), meko klizaju nagore; grupa se re-centrira. */
const Notify: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const items: any[] = d.items.slice(0, 4);
  const times = items.map((x, i) => beat(c, x, i, items.length));
  const parts = items.map((x, i) => ({h: 140, at: times[i], el: (
    <Glass glow={0.25} strong r={34} style={{width: 880, padding: '24px 30px'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
        {x.src ? <Face f={x} size={92} tone={x.tone} /> : <NeonTile name={x.icon ?? 'bell'} size={92} tone={x.tone} />}
        <div style={{flex: 1, textAlign: 'left'}}>
          <div style={{...font(800, 46), color: c.th.ink}}>{x.title}</div>
          {x.body ? <div style={{...font(600, 34), color: c.th.mut, marginTop: 4}}>{x.body}</div> : null}
        </div>
        <div style={{...font(600, 30), color: c.th.mut}}>{txt(x.time) || tr('now')}</div>
      </div>
    </Glass>
  )}));
  return <Stack parts={parts} gap={18} focus />;
};

const Key: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  // Jedna reč nikad ne stoji sama u svom redu (recenzija test-video-3 v1, s16 "loop") — spoji je sa naslovom.
  if (d.line2 && !/\s/.test(txt(d.line2).trim())) d = {...d, line1: `${d.line1} ${txt(d.line2).trim()}`, line2: undefined};
  if (d.layout === 'row') {
    // Varijanta "row" (CCC 22.11., test s07): ikonica levo, tekst desno poravnat levo — niža, ne gura se uz titl.
    // Dynamic Edit je koristi za karticu scene 1.
    const big = d.line1.length > 14 ? 80 : 100;
    // Ručni prelom u ravnoteži (svaki red bez prelamanja): širina bloka = najduži red, pa je cela kartica tačno
    // centrirana (CCC 22.11., test s07). Prelom koji pravi pregledač širi kolonu do maxWidth i gura je ulevo.
    const w1 = String(d.line1).split(' ');
    let rows1: string[] = [d.line1];
    if (d.line1.length > 14 && w1.length > 1) {
      let best = 1, diff = 1e9;
      for (let i = 1; i < w1.length; i++) {
        const dd = Math.abs(w1.slice(0, i).join(' ').length - w1.slice(i).join(' ').length);
        if (dd < diff) { diff = dd; best = i; }
      }
      rows1 = [w1.slice(0, best).join(' '), w1.slice(best).join(' ')];
    }
    return (
      <div style={{display: 'flex', alignItems: 'center', gap: 40, maxWidth: ZONE.w}}>
        {d.icon ? <div style={{flex: '0 0 auto', ...pop(prog(c, 0))}}><IconTile name={d.icon} size={170} /></div> : null}
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 12, maxWidth: 660}}>
          <div style={{...font(800, big, 1.05), letterSpacing: '-0.045em', color: c.th.ink, textAlign: 'left', ...pop(prog(c, 0.1))}}>
            {rows1.map((r, i) => <div key={i} style={{whiteSpace: 'nowrap'}}>{r}</div>)}
          </div>
          {d.line2 ? <div style={{...font(600, 52, 1.1), color: c.th.mut, textAlign: 'left', whiteSpace: 'nowrap', ...pop(prog(c, at0(d.line2, 0.4)))}}>{txt(d.line2)}</div> : null}
        </div>
      </div>
    );
  }
  const parts = [
    ...(d.icon ? [{h: 190, at: 0, el: <IconTile name={d.icon} size={190} />}] : []),
    {h: d.line1.length > 22 ? 190 : 120, at: 0.1, el: (
      <div style={{...font(800, d.line1.length > 22 ? 88 : 110, 1.05), letterSpacing: '-0.045em', color: c.th.ink, textAlign: 'center', maxWidth: ZONE.w}}>{d.line1}</div>
    )},
    ...(d.line2 ? [{h: 64, at: at0(d.line2, 0.4), el: <div style={{...font(600, 54), color: c.th.mut, textAlign: 'center'}}>{txt(d.line2)}</div>}] : []),
  ];
  return <Stack parts={parts} gap={30} />;
};

/**
 * Pretraga + merač (recenzija test-video-3 v1, s01): kad govornik kaže da se alat koristi POGREŠNO ("kao search
 * engine"), metafora se rekreira doslovno — traka za pretragu sa CELIM logom alata i upitom koji se kuca — a tvrdnja
 * sa brojem ("trošiš 90% njegove snage") postaje merač: mali deo iskorišćen, ostatak u crvenom, broj se odbrojava na reč.
 */
const Search: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const q = txt(d.query);
  const qa = at0(d.query, 0.15);
  const typed = q.slice(0, Math.round(q.length * Math.min(1, Math.max(0, (c.t - qa) / Math.max(0.5, q.length * 0.045)))));
  const caret = Math.floor(c.t * 2.2) % 2 === 0 && typed.length < q.length + 1;
  const m = d.meter;
  const ma = m ? at0(m, Math.min(1.4, c.dur * 0.5)) : 0;
  const used = Math.max(2, Math.min(98, Number(m?.used ?? 10)));
  const fill = m ? ease(c.t, ma, 1.1, CAM_GLIDE) : 0;
  const bad = toneColor(m?.tone ?? 'bad', c.acc);
  const parts = [{h: 150, at: 0, el: (
    <Glass glow={0.35} strong r={99} style={{width: 880, height: 140, padding: '0 30px 0 20px', boxSizing: 'border-box'}}>
      {/* Glass umotava decu u svoj div — raspored ide u unutrašnji red */}
      <div style={{height: 140, display: 'flex', alignItems: 'center', gap: 24}}>
      <LogoPlate f={d.logo} size={100} at={0} />
      <div style={{flex: 1, minWidth: 0, ...font(600, 50, 1), letterSpacing: '-0.02em', color: typed ? c.th.ink : c.th.mut,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'clip', textAlign: 'left'}}>
        {typed || (d.placeholder ?? tr('Ask anything…'))}{caret ? <span style={{color: ink(c)}}>|</span> : null}
      </div>
      <div style={{width: 84, height: 84, borderRadius: 99, display: 'grid', placeItems: 'center', background: c.th.track}}>
        <Ph.MagnifyingGlass size={46} color={c.th.ink} weight="bold" />
      </div>
      </div>
    </Glass>
  )}];
  if (m) parts.push({h: 250, at: ma, el: (
    <Glass glow={0.2} style={{width: 880, padding: '32px 40px 36px', boxSizing: 'border-box'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <div style={{...font(700, 40), color: c.th.mut}}>{m.label ?? 'power used'}</div>
        <div style={{...font(800, 96, 1), color: bad, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums'}}>
          {countUp(String(m.value), fill)}
        </div>
      </div>
      <div style={{position: 'relative', height: 44, borderRadius: 99, marginTop: 22, overflow: 'hidden', background: c.th.track}}>
        <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${used}%`, background: c.acc,
          boxShadow: `0 0 22px ${rgba(c.acc, 0.8)}`, borderRadius: 99}} />
        <div style={{position: 'absolute', left: `${used}%`, top: 0, bottom: 0, width: `${(100 - used) * fill}%`, borderRadius: '0 99px 99px 0',
          background: `repeating-linear-gradient(135deg, ${rgba(bad, 0.85)} 0 14px, ${rgba(bad, 0.55)} 14px 28px)`}} />
      </div>
      <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 12, ...font(600, 30), color: c.th.mut}}>
        <span style={{color: ink(c)}}>{m.usedLabel ?? `${used}% used`}</span><span style={{color: bad, opacity: fill}}>{m.wasteLabel ?? 'wasted'}</span>
      </div>
    </Glass>
  )});
  return <Stack parts={parts} gap={30} />;
};

const Comment: React.FC<{d: any}> = ({d}) => d.platform === 'instagram' ? <IgComment d={d} /> : (
  <Chat d={{title: d.user ?? 'your.viewer', messages: [{from: 'them', text: d.text, atT: 0},
    ...(d.reply ? [{from: 'you', text: d.reply, atT: d.atT ?? 0.6}] : [])]}} />
);

/**
 * Klijentova slika/video: isti glass okvir, ulaz, "dah" i kontrola pažnje kao šabloni — ne odskače od ostatka.
 * Okvir prati oblik fajla (vertikalan screenshot, horizontalan snimak ekrana…) i staje u zonu; slika dobija spor
 * zoom unutar okvira; video kreće od `start` (s u klipu) i, ako je kraći od momenta, zadržava poslednji kadar.
 */
const Media: React.FC<{it: TopItem; sf: number}> = ({it, sf}) => {
  const c = useC();
  const d = it.data;
  const capH = d.caption ? 76 : 0;
  const maxW = 860, maxH = 580 - capH;
  const ar = d.w && d.h ? d.w / d.h : 16 / 9;
  // Nikad više od 2× prirodne veličine — mala slika ostaje oštra (manja), umesto razvučena i mutna.
  const w = Math.min(maxW, maxH * ar, d.w ? d.w * 2 : maxW), h = w / ar;
  const zoom = 1 + 0.06 * interpolate(c.t, [0, Math.max(1, c.dur)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin)});
  const start = Math.max(0, Number(d.start ?? 0));
  const clipLeft = d.clipDur ? Math.max(0.1, d.clipDur - start) : c.dur;
  const frozen = it.kind === 'video' && c.t >= clipLeft;
  const fill: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', display: 'block'};
  // Providan PNG (logo, izrezan predmet): bez kutije — samo predmet sa senkom i sjajem, na podlozi.
  if (it.kind === 'image' && d.alpha) {
    const parts = [{h: h, at: 0, el: (
      <Img src={staticFile(it.src ?? '')} style={{width: w, height: h, objectFit: 'contain', transform: `scale(${zoom})`,
        filter: `drop-shadow(0 24px 40px rgba(0,0,0,${c.th.dark ? 0.55 : 0.2})) drop-shadow(0 0 30px ${rgba(c.acc, 0.25)})`}} />
    )}];
    if (d.caption) parts.push({h: 56, at: at0(d.caption, 0.35), el: <div style={{...font(800, 46), color: c.th.ink}}>{txt(d.caption)}</div>});
    return <Stack parts={parts} gap={20} />;
  }
  const parts = [{h: h + 24, at: 0, el: (
    <Glass glow={0.5} strong r={36} style={{padding: 12, lineHeight: 0}}>
      <div style={{width: w, height: h, borderRadius: 24, overflow: 'hidden', position: 'relative', background: it.kind === 'video' ? '#000' : 'transparent'}}>
        {it.kind === 'video' ? (
          frozen && it.last ? <Img src={staticFile(it.last)} style={fill} /> : (
            <Sequence from={sf} durationInFrames={Math.max(1, Math.round(clipLeft * c.fps))} layout="none">
              <Vid src={staticFile(it.src ?? '')} muted trimBefore={Math.round(start * c.fps)} style={fill} />
            </Sequence>
          )
        ) : (
          <Img src={staticFile(it.src ?? '')} style={{...fill, transform: `scale(${zoom})`}} />
        )}
      </div>
    </Glass>
  )}];
  if (d.caption) parts.push({h: 56, at: at0(d.caption, 0.35), el: <div style={{...font(800, 46), color: c.th.ink}}>{txt(d.caption)}</div>});
  return <Stack parts={parts} gap={20} />;
};


// ------------------------------------------------------------------ oblici iz klijentske recenzije (PLAN §13, faza B)
/** Slika ili snimak u okviru: lagani zoom sve vreme (slika) / snimak od `start` (zamrzne se na kraju klipa). */
/**
 * Lice u sredini okvira (recenzija test v1, s05/s09): kod `cover` prikaza položaj slike se računa iz lica —
 * centar lica vodoravno u sredini okvira, uspravno na ~40% visine (prostor iznad glave). Bez lica: sredina.
 */
const facePos = (f: any, w: number, h: number) => {
  if (!f?.face || !f.w || !f.h) return '50% 40%';
  const s = Math.max(w / f.w, h / f.h), sw = f.w * s, sh = f.h * s;
  const cx = (f.face.x + f.face.w / 2) * s, cy = (f.face.y + f.face.h / 2) * s;
  // object-position p%: pomeraj = (okvir − slika) · p → tačka `at` slike dolazi na `want` u okviru
  const p = (box: number, size: number, at: number, want: number) =>
    size - box < 1 ? 50 : Math.round(Math.min(100, Math.max(0, ((at - want) / (size - box)) * 100)));
  return `${p(w, sw, cx, w / 2)}% ${p(h, sh, cy, h * 0.4)}%`;
};

const MediaBox: React.FC<{f: any; w: number; h: number; sf: number; r?: number}> = ({f, w, h, sf, r = 30}) => {
  const c = useC();
  const fill: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', display: 'block'};
  const face = facePos(f, w, h);
  const zoom = 1 + 0.07 * interpolate(c.t, [0, Math.max(1, c.dur)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin)});
  const isVideo = f.mkind === 'video';
  const start = Math.max(0, Number(f.start ?? 0));
  const clipLeft = f.clipDur ? Math.max(0.1, f.clipDur - start) : c.dur;
  return (
    <div style={{width: w, height: h, borderRadius: r, overflow: 'hidden', position: 'relative', flex: 'none',
      background: '#000', boxShadow: `0 30px 60px rgba(0,0,0,${c.th.dark ? 0.5 : 0.22})`, border: `1.5px solid ${c.th.line}`}}>
      {isVideo ? (c.t >= clipLeft && f.last ? <Img src={staticFile(f.last)} style={{...fill, objectPosition: face}} /> : (
        <Sequence from={sf} durationInFrames={Math.max(1, Math.round(clipLeft * c.fps))} layout="none">
          <Vid src={staticFile(f.src ?? '')} muted trimBefore={Math.round(start * c.fps)} style={{...fill, objectPosition: face}} />
        </Sequence>
      )) : <Img src={staticFile(f.src ?? '')} style={{...fill, objectPosition: face, transform: `scale(${zoom})`, transformOrigin: face}} />}
    </div>
  );
};

/**
 * Vertikalni snimak/slika: od ivice do ivice gornjeg dela (cela visina), a iza zamućena uvećana verzija istog
 * (klijentska recenzija v2, s14). Opcioni natpis dole, naslov i logo iznad (hero).
 */
const VerticalFull: React.FC<{d: any; sf: number; height: number; children?: React.ReactNode}> = ({d, sf, height, children}) => {
  const c = useC();
  const isVideo = d.mkind === 'video';
  const ar = d.w && d.h ? d.w / d.h : 9 / 16;
  const H = height, W = Math.round(H * ar);
  const start = Math.max(0, Number(d.start ?? 0));
  const clipLeft = d.clipDur ? Math.max(0.1, d.clipDur - start) : c.dur;
  const zoom = 1 + 0.05 * interpolate(c.t, [0, Math.max(1, c.dur)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin)});
  const media = (style: React.CSSProperties) => isVideo ? (c.t >= clipLeft && d.last ? <Img src={staticFile(d.last)} style={style} /> : (
    <Sequence from={sf} durationInFrames={Math.max(1, Math.round(clipLeft * c.fps))} layout="none">
      <Vid src={staticFile(d.src ?? '')} muted trimBefore={Math.round(start * c.fps)} style={style} />
    </Sequence>
  )) : <Img src={staticFile(d.src ?? '')} style={{...style, transform: `scale(${zoom})`}} />;
  const cover: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'};
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>
      <div style={{position: 'absolute', inset: -60, filter: 'blur(38px) brightness(0.62) saturate(1.15)'}}>{media(cover)}</div>
      <div style={{position: 'absolute', top: 0, height: H, left: (1080 - W) / 2, width: W, overflow: 'hidden',
        boxShadow: '0 0 80px rgba(0,0,0,0.55)'}}>{media(cover)}</div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: LIGHT_SHADE.h,
        background: `linear-gradient(180deg, rgba(12,12,16,0) 0%, rgba(12,12,16,${LIGHT_SHADE.a * 0.4}) 62%, rgba(12,12,16,${LIGHT_SHADE.a}) 100%)`}} />
      {d.caption ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: H - 250, display: 'flex', justifyContent: 'center', ...pop(prog(c, at0(d.caption, 0.3)), 16)}}>
          <div style={{...font(800, 50), color: '#fff', background: 'rgba(12,13,16,0.62)', backdropFilter: 'blur(14px)', padding: '14px 30px',
            borderRadius: 22}}>{txt(d.caption)}</div>
        </div>
      ) : null}
      {children}
    </div>
  );
};

/**
 * Brza montaža pravih rezultata (reference E.9: "the result", 0.2 do 0.6 s po kadru): isti okvir preko cele pozornice,
 * kadrovi se smenjuju tvrdim rezom (na `at` reč ili ravnomerno), svaki uđe sa kratkim udarom 1.06 → 1; ne resetuje se
 * ništa osim kadra. Opcioni naslov stoji preko svih kadrova (kao spotlight).
 */
const Montage: React.FC<{d: any; sf: number; height: number}> = ({d, sf, height}) => {
  const c = useC();
  const its: any[] = (d.items ?? []).filter((x: any) => x?.src);
  if (!its.length) return null;
  const per = Math.min(0.6, Math.max(0.2, Number(d.per) || c.dur / its.length));
  const starts = its.map((x, i) => at0(x, i * per));
  let k = 0;
  starts.forEach((st, i) => { if (c.t >= st) k = i; });
  const x = its[k];
  const since = c.t - starts[k];
  const punch = 1 + 0.06 * Math.max(0, 1 - since / 0.14);
  const flash = k > 0 && since < 0.06 ? 0.35 * (1 - since / 0.06) : 0;
  const title = d.title ? txt(d.title) : '';
  const tk = d.title ? prog(c, at0(d.title, 0), 0.5) : 0;
  const cover: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
    objectPosition: facePos(x, 1080, height)};
  const fit: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain'};
  const file = String(x.file ?? '');
  const logo = Boolean(x.alpha) || /^web-logo-/.test(file);  // logo: ceo, u sredini, na tamnoj pozadini
  // stranica/screenshot: cela (contain) preko zamućene sebe; fotografija i klip: ivica do ivice (cover)
  const page = !logo && (Boolean(x.focus) || /^web-shot-/.test(file) || (/^web-/.test(file) && !/^web-(photo|clip)-/.test(file)));
  const tall = !page && !logo && x.w && x.h ? x.h / x.w > 1.15 && height < 1200 : false;
  const shot = page;
  const media = (style: React.CSSProperties) => x.mkind === 'video' ? (
    <Sequence key={k} from={sf + Math.round(starts[k] * c.fps)} layout="none">
      <Vid src={staticFile(x.src)} muted trimBefore={Math.round(Math.max(0, Number(x.start ?? 0)) * c.fps)} style={style} />
    </Sequence>
  ) : <Img src={staticFile(x.src)} style={style} />;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>
      {shot || tall ? <div style={{position: 'absolute', inset: -60, filter: 'blur(38px) brightness(0.55)'}}>{media(cover)}</div> : null}
      {logo ? <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 45%, #1c1f2a 0%, #0b0c10 70%)'}} /> : null}
      <div style={{position: 'absolute', inset: logo ? `${height * 0.3}px 24%` : 0, transform: `scale(${punch})`}}>{media(shot || tall || logo ? fit : cover)}</div>
      {flash > 0 ? <div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} /> : null}
      {title ? (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: height > 1500 ? 560 : 150, display: 'flex', justifyContent: 'center',
          opacity: interpolate(tk, [0, 0.4], [0, 1], {extrapolateRight: 'clamp'}), transform: `scale(${0.86 + 0.14 * tk})`}}>
          <div style={{...font(800, title.length > 18 ? 76 : 92, 1.02), letterSpacing: '-0.04em', color: onAccent(c.acc), background: c.acc,
            padding: '18px 36px 22px', borderRadius: 26, boxShadow: `0 20px 60px rgba(0,0,0,0.45)`, textAlign: 'center', maxWidth: 940}}>{title}</div>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Položen snimak/slika preko cele pozornice scene 3 (test 24.11.: 16:9 klip je bio mala kartica na praznom
 * ekranu): pun po širini, u sredini, iza zamućena uvećana verzija istog kadra; natpis dole kao kod uspravnog.
 */
const WideFull: React.FC<{d: any; sf: number; height: number}> = ({d, sf, height}) => {
  const c = useC();
  const isVideo = d.mkind === 'video';
  const ar = d.w && d.h ? d.w / d.h : 16 / 9;
  const W = 1080, H = Math.min(height, Math.round(W / ar));
  const start = Math.max(0, Number(d.start ?? 0));
  const clipLeft = d.clipDur ? Math.max(0.1, d.clipDur - start) : c.dur;
  const zoom = 1 + 0.04 * interpolate(c.t, [0, Math.max(1, c.dur)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin)});
  const media = (style: React.CSSProperties) => isVideo ? (c.t >= clipLeft && d.last ? <Img src={staticFile(d.last)} style={style} /> : (
    <Sequence from={sf} durationInFrames={Math.max(1, Math.round(clipLeft * c.fps))} layout="none">
      <Vid src={staticFile(d.src ?? '')} muted trimBefore={Math.round(start * c.fps)} style={style} />
    </Sequence>
  )) : <Img src={staticFile(d.src ?? '')} style={{...style, transform: `scale(${zoom})`}} />;
  const cover: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'};
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>
      <div style={{position: 'absolute', inset: -60, filter: 'blur(38px) brightness(0.55) saturate(1.15)'}}>{media(cover)}</div>
      <div style={{position: 'absolute', left: 0, top: (height - H) / 2, width: W, height: H, overflow: 'hidden',
        boxShadow: '0 0 80px rgba(0,0,0,0.55)'}}>{media(cover)}</div>
      {d.caption ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: Math.min(height - 120, (height + H) / 2 + 24), display: 'flex',
          justifyContent: 'center', ...pop(prog(c, at0(d.caption, 0.3)), 16)}}>
          <div style={{...font(800, 46), color: '#fff', background: 'rgba(12,13,16,0.62)', padding: '12px 28px', borderRadius: 20}}>{txt(d.caption)}</div>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Hook / spotlight: glavna tema velika na ekranu, iznad nje upadljiv naslov (sme da preklopi medij), a sa strane
 * logo kompanije kad je pomenu — bez drugog teksta. Hook mora biti jasan i upadljiv, ne scena iz sredine videa.
 */
const Spotlight: React.FC<{d: any; sf: number; height: number}> = ({d, sf, height}) => {
  const c = useC();
  const tAt = at0(d.title, 0.1);
  const k = prog(c, tAt, 0.6);
  const lk = d.logo?.src ? ease(c.t, at0(d.logo, Math.min(1.5, c.dur * 0.4)), 0.7, Easing.bezier(0.34, 1.4, 0.64, 1)) : 0;
  const portrait = d.w && d.h ? d.h / d.w > 1.15 : true;
  const title = d.title ? txt(d.title) : '';
  const tsize = title.length > 18 ? 76 : 92;
  const inner = (
    <>
      {/* naslov stoji NISKO, malo iznad titla na liniji podele — gornja sigurna zona ostaje slobodna (recenzija test v2, s04) */}
      {title ? <div style={{position: 'absolute', left: 0, right: 0, bottom: 150, display: 'flex', justifyContent: 'center',
        opacity: interpolate(k, [0, 0.4], [0, 1], {extrapolateRight: 'clamp'}),
        transform: `translateY(${(1 - k) * 30}px) scale(${0.86 + 0.14 * k})`}}>
        <div style={{...font(800, tsize, 1.02), letterSpacing: '-0.04em', color: onAccent(c.acc), background: c.acc, padding: '18px 36px 22px',
          borderRadius: 26, boxShadow: `0 20px 60px rgba(0,0,0,0.45), 0 0 50px ${rgba(c.acc, 0.45)}`, textAlign: 'center', maxWidth: 940}}>{title}</div>
      </div> : null}
      {d.logo?.src ? (
        <div style={{position: 'absolute', right: portrait ? 70 : 60, top: height * 0.47, opacity: Math.min(1, lk * 1.4),
          transform: `translateY(-50%) scale(${0.6 + 0.4 * lk}) rotate(${(1 - lk) * -8}deg)`}}>
          <LogoPlate f={d.logo} size={200} at={at0(d.logo, 0)} />
        </div>
      ) : null}
    </>
  );
  const fx = d.fx && (d.fx.type ?? 'vanish') === 'vanish' ? d.fx : null;
  const layer = portrait
    ? <VerticalFull d={{...d, caption: undefined}} sf={sf} height={height} />
    : <div style={{position: 'absolute', inset: 0}}><MediaBox f={d} w={1080} h={height} sf={sf} r={0} /></div>;
  if (!fx) {
    if (portrait) return <VerticalFull d={{...d, caption: undefined}} sf={sf} height={height}>{inner}</VerticalFull>;
    return <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>{layer}{inner}</div>;
  }
  // "Ne postoji": na reč slika mirno izbledi u sivi "duh" (principles.md 21, 75: bez glitch-a, pojaseva i linija skeniranja).
  const v = ease(c.t, at0(fx, Math.min(0.8, c.dur * 0.3)), 0.9);
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>
      <div style={{position: 'absolute', inset: 0, opacity: 1 - 0.72 * v, filter: `grayscale(${v}) blur(${1.4 * v}px)`}}>{layer}</div>
      {inner}
    </div>
  );
};

/** Logo fajl (ccc logo / providan PNG): prikazuje se ceo u pločici, nikad kao slika u okviru (cover bi ga isekao). */
const isLogo = (f: any) => Boolean(f?.src) && f?.mkind !== 'video' && (/web-logo-/.test(String(f.src)) || Boolean(f.alpha));

/** Medij + tekst: slika/snimak sa jedne strane, rečenice o njemu sa druge — pojavljuju se na reč, ranije se utišaju. */
const MediaText: React.FC<{d: any; sf: number}> = ({d, sf}) => {
  const c = useC();
  const lines: any[] = d.lines ?? [];
  const times = lines.map((x, i) => beat(c, x, i, lines.length));
  const mediaRight = d.side === 'right';
  const longest = Math.max(0, ...lines.map((x) => txt(x).length));
  const size = longest > 34 ? 44 : longest > 22 ? 52 : 60;
  const pm = prog(c, 0, 0.7);
  // Logo se NIKAD ne iseca (recenzija test-video-3 v1, s06): ceo, u neon pločici, sa blagim lebdenjem — ne u okviru slike.
  const bob = Math.sin(c.t * 1.8) * 8;
  // Duža scena = 2–3 slike u istom okviru (recenzija test v1, s21): `more: [{file, at}]` se smenjuju na reč
  // (meki prelaz + blagi zoom-in nove), da jedna slika ne stoji 8 s.
  const more: any[] = (d.more ?? []).filter((m: any) => m?.src);
  const media = isLogo(d)
    ? <div style={{width: 430, height: 560, display: 'grid', placeItems: 'center', transform: `translateY(${bob}px)`}}><LogoPlate f={d} size={340} at={0} /></div>
    : more.length ? (
      <div style={{width: 430, height: 560, position: 'relative'}}>
        <MediaBox f={d} w={430} h={560} sf={sf} />
        {more.map((m, i) => {
          const k = ease(c.t, at0(m, (c.dur / (more.length + 1)) * (i + 1)), 0.5);
          return k > 0 ? (
            <div key={i} style={{position: 'absolute', inset: 0, opacity: k, transform: `scale(${1.04 - 0.04 * k})`}}>
              <MediaBox f={m} w={430} h={560} sf={sf} />
            </div>
          ) : null;
        })}
      </div>
    ) : <MediaBox f={d} w={430} h={560} sf={sf} />;
  return (
    <div style={{width: ZONE.w, height: 560, display: 'flex', flexDirection: mediaRight ? 'row-reverse' : 'row', alignItems: 'center', gap: 44}}>
      <div style={{...pop(pm, 30)}}>{media}</div>
      <div style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 22, textAlign: 'left'}}>
        {d.title ? <div style={{...pop(prog(c, 0.1)), ...font(700, 32), color: c.th.mut, letterSpacing: '0.02em', textTransform: 'uppercase'}}>{d.title}</div> : null}
        {lines.map((x, i) => {
          const base = pop(prog(c, times[i]), 18);
          const dim = i < lines.length - 1 ? ease(c.t, times[i + 1], 0.5) * 0.55 : 0;
          return (
            <div key={i} style={{...base, opacity: (base.opacity as number) * (1 - dim), ...font(800, size, 1.08),
              color: x.tone ? toneColor(x.tone, c.acc) : c.th.ink, fontVariantNumeric: 'tabular-nums'}}>{countUp(txt(x), ease(c.t, times[i], 1.0))}</div>
          );
        })}
      </div>
    </div>
  );
};

/** Objave jedna preko druge: svaka nova ulazi pomereno, prethodne se povuku i utišaju. */
const PostStack: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const list: any[] = d.items ?? [];
  const n = list.length;
  const times = list.map((x, i) => beat(c, x, i, n));
  const rot = [-3, 2.5, -1.5, 2];
  return (
    <div style={{width: ZONE.w, height: 580, position: 'relative'}}>
      {list.map((x, i) => {
        const p = prog(c, times[i], 0.7);
        const after = list.slice(i + 1).filter((_, j) => c.t >= times[i + 1 + j]).length;
        const back = after > 0 ? ease(c.t, times[i + 1], 0.55) : 0;
        const base = pop(p, 40);
        const fit = x.src ? Math.min(760 / (x.w || 1000), 540 / (x.h || 1000)) : 0.78;  // slika: u okvir 760×540; nativna objava: 78%
        const iw2 = x.src ? (x.w || 1000) * fit : 880 * fit;
        const scale = 1 - 0.05 * Math.min(2, after - 1 + back);
        const off = i - (n - 1) / 2;
        const cx = ZONE.w / 2 + off * 70, cy = 290 + off * 46;
        return (
          <div key={i} style={{position: 'absolute', left: cx, top: cy, transformOrigin: '50% 50%', ...base,
            transform: `translate(-50%, -50%) ${base.transform} rotate(${rot[i % 4] * (1 - 0.4 * back)}deg) scale(${scale})`, width: iw2,
            opacity: (base.opacity as number) * (1 - 0.45 * Math.min(1, after - 1 + back)),
            filter: [base.filter, back > 0.01 ? `brightness(${1 - 0.25 * Math.min(1, after - 1 + back)})` : ''].filter(Boolean).join(' ') || undefined}}>
            {x.src ? (
              <Img src={staticFile(x.src)} style={{width: iw2, borderRadius: 24, display: 'block', boxShadow: c.th.shadow,
                border: '6px solid #fff'}} />
            ) : <div style={{transform: `scale(${fit})`, transformOrigin: '0 0', width: 880}}><Post d={{...x, atT: 0}} /></div>}
          </div>
        );
      })}
    </div>
  );
};

/** Osoba kojoj je glava na slici odsečena: kartica (beo okvir) sa licem u kadru + natpis sa trouglićem ispod. */
const PersonCard: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const pm = prog(c, 0, 0.7);
  const tagAt = at0(d, 0.45);
  const k = d.name ? ease(c.t, tagAt - 0.25, 0.75, CAM_GLIDE) : 1;  // pre natpisa: velika u sredini; natpis stiže → smanji se
  const sc = 1.24 - 0.24 * k;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30, transform: `translateY(${(1 - k) * 70}px)`}}>
      <div style={{...pop(pm, 30), transform: `${pop(pm, 30).transform} scale(${sc})`, transformOrigin: '50% 60%', background: '#FFFFFF', padding: 14,
        borderRadius: 40, boxShadow: `0 30px 70px rgba(0,0,0,${c.th.dark ? 0.5 : 0.2})`}}>
        <MediaBox f={{...d, mkind: 'image'}} w={470} h={460} sf={0} r={28} />
      </div>
      <div style={{position: 'relative', height: 120, width: ZONE.w}}><NameTag d={d} top={22} /></div>
    </div>
  );
};

/**
 * Face-off (recenzija test v1, s01–s03): kad se dve strane porede, OBE su u kadru od prvog frejma —
 * gledalac odmah vidi KO se poredi, a onda se animira ono o čemu se priča. Svaka strana: kartica sa licem
 * (centrirano iz detekcije), logo brenda zakačen na dnu kartice, ime ispod, pa vrednosti koje ulaze na reč i
 * odbrojavaju (`values: [{text, at, tone, label}]` — nova zameni prethodnu, ista kartica ostaje). `tone: "bad"` =
 * crvena vrednost + strana se blago utiša; `tone: "good"` = sjaj u boji brenda. Mirno: spor zoom i lagano lebdenje,
 * bez jurnjave — pažnju nosi to ko je u kadru, ne brzina.
 */
const Faceoff: React.FC<{d: any; sf: number}> = ({d, sf}) => {
  const c = useC();
  const sides: any[] = (d.sides ?? []).slice(0, 2);
  const W = 390, Hc = 430, LOGO = 112;
  const vs = ease(c.t, 0.3, 0.7, Easing.bezier(0.34, 1.4, 0.64, 1));
  return (
    <div style={{width: ZONE.w, height: 640, position: 'relative', display: 'flex', justifyContent: 'center', gap: 110, marginTop: 30}}>
      {sides.map((s, i) => {
        const inn = ease(c.t, i * 0.14, 0.85);
        const vals: any[] = s.values ?? [];
        const times = vals.map((v, j) => at0(v, 0.8 + j * 1.2));
        let cur = -1;
        times.forEach((tt, j) => { if (c.t >= tt) cur = j; });
        const v = cur >= 0 ? vals[cur] : null;
        const kv = cur >= 0 ? ease(c.t, times[cur], 0.6) : 0;
        const bad = v?.tone === 'bad' ? kv : 0;
        const good = v?.tone === 'good' ? kv : 0;
        const bob = Math.sin((c.t + i * 1.3) * 1.6) * 5;
        return (
          <div key={i} style={{width: W, display: 'flex', flexDirection: 'column', alignItems: 'center',
            opacity: Math.min(1, inn * 1.5), transform: `translateY(${(1 - inn) * 60 + bob}px)`}}>
            <div style={{position: 'relative', borderRadius: 32,
              boxShadow: good > 0.01 ? `0 0 ${70 * good}px ${rgba(c.acc, 0.55 * good)}` : undefined,
              filter: bad > 0.01 ? `brightness(${1 - 0.28 * bad}) saturate(${1 - 0.45 * bad})` : undefined}}>
              <MediaBox f={{...s, mkind: s.mkind === 'video' ? 'video' : 'image'}} w={W} h={Hc} sf={sf} r={32} />
              {s.logo?.src ? (
                <div style={{position: 'absolute', left: '50%', bottom: -LOGO / 2, transform: 'translateX(-50%)'}}>
                  <LogoPlate f={s.logo} size={LOGO} at={0.2 + i * 0.14} />
                </div>
              ) : null}
            </div>
            <div style={{marginTop: s.logo?.src ? LOGO / 2 + 18 : 22, ...font(800, fit(s.name ?? '', 800, 44, W + 40), 1.05), color: c.th.ink,
              textAlign: 'center', whiteSpace: 'nowrap'}}>{s.name ?? ''}</div>
            <div style={{position: 'relative', height: 120, width: W + 120, marginTop: 6}}>
              {vals.map((x, j) => {
                if (j !== cur && j !== cur - 1) return null;
                const kin = ease(c.t, times[j], 0.6);
                const kout = j < cur ? ease(c.t, times[cur], 0.45) : 0;
                if (kin <= 0) return null;
                return (
                  <div key={j} style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
                    opacity: kin * (1 - kout), transform: `translateY(${(1 - kin) * 18 - kout * 22}px)`}}>
                    <div style={{...font(900, fit(txt(x), 900, txt(x).length <= 8 ? 66 : txt(x).length <= 13 ? 52 : 40, W + 50, 26, -0.04), 1.0),
                      letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
                      color: x.tone === 'bad' ? TONES.bad : x.tone === 'good' ? ink(c) : c.th.ink}}>{countUp(txt(x), ease(c.t, times[j], 1.1))}</div>
                    {x.label ? <div style={{...font(600, fit(x.label, 600, 30, W + 50, 20)), color: c.th.mut, marginTop: 8, whiteSpace: 'nowrap'}}>{x.label}</div> : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: '50%', top: Hc / 2, width: 118, height: 118, marginLeft: -59, marginTop: -59,
        borderRadius: 999, background: c.acc, display: 'grid', placeItems: 'center', opacity: Math.min(1, vs * 1.4),
        transform: `scale(${0.4 + 0.6 * vs})`, boxShadow: `0 0 ${50 * vs}px ${rgba(c.acc, 0.5)}`,
        ...font(900, 50, 1), letterSpacing: '-0.02em', color: onAccent(c.acc)}}>VS</div>
    </div>
  );
};

/**
 * Pillars (recenzija test v3, s02/s27): brojke dve-tri strane kao stubići, a na vrhu SVAKOG stubića lice/logo
 * te strane — zna se čiji je koji. `sets`: [{label, at, values: [n…], display: ["$4.2M"…], tones: ["good","bad"],
 * note: {text, at}}] — svaki skup ulazi na reč, stubići glatko narastu/smanje se na nove vrednosti (pratioci → prihod),
 * lica putuju sa vrhom stubića. Ime ispod osnove.
 */
const Pillars: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const bars: any[] = (d.bars ?? []).slice(0, 3);
  const sets: any[] = d.sets ?? [];
  const n = bars.length;
  // vrh najvišeg stubića: vrednost (70) + lice (AV) ispod natpisa skupa i "note" (0–120) — ništa se ne dodiruje (principle 13)
  const BW = n === 3 ? 170 : 200, GAP = n === 3 ? 90 : 170, AV = 132, BASE = 541, MAXH = 161, MINH = 28;  // cela grupa ≤ 624 px: natpis ostaje ispod gornje IG trake (y ≥ 240)
  const times = sets.map((s, i) => at0(s, i === 0 ? 0.25 : 0.8 + i));
  let cur = 0;
  times.forEach((tt, i) => { if (c.t >= tt) cur = i; });
  const hOf = (si: number, bi: number) => {
    const vals: number[] = (sets[si]?.values ?? []).map(Number);
    const mx = Math.max(1e-9, ...vals);
    return MINH + (MAXH - MINH) * Math.max(0, (vals[bi] ?? 0) / mx);
  };
  const totalW = n * BW + (n - 1) * GAP;
  const x0 = (ZONE.w - totalW) / 2;
  const SLOT = Math.min(BW + GAP - 24, BW + 2 * x0 + 60);  // širina za vrednost/ime: ne prelazi u susedni stubić
  const setLabel = sets[cur]?.label;
  // isti natpis kao u prethodnom skupu ostaje miran (ne trepne) — principle 44
  const kl = cur > 0 && sets[cur - 1]?.label === setLabel ? 1 : ease(c.t, times[cur] ?? 0, 0.55);
  const note = sets[cur]?.note;
  const noteT = note ? at0(note, (times[cur] ?? 0) + 0.9) : 0;
  const kn = note ? ease(c.t, noteT, 0.6, Easing.bezier(0.34, 1.4, 0.64, 1)) : 0;
  return (
    <div style={{width: ZONE.w, height: 606, position: 'relative'}}>
      {setLabel ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center', ...font(700, fit(setLabel, 700, 36, ZONE.w, 24)), color: c.th.mut,
          whiteSpace: 'nowrap',
          letterSpacing: '0.01em', opacity: kl, transform: `translateY(${(1 - kl) * 10}px)`}}>{setLabel}</div>
      ) : null}
      {note && kn > 0 ? (
        <div style={{position: 'absolute', left: '50%', top: 58, transform: `translateX(-50%) scale(${0.7 + 0.3 * kn})`, opacity: Math.min(1, kn * 1.4),
          ...font(900, fit(txt(note), 900, 46, ZONE.w - 60, 28)), color: onAccent(note.tone === 'bad' ? TONES.bad : c.acc), background: note.tone === 'bad' ? TONES.bad : c.acc,
          padding: '8px 24px', borderRadius: 16, whiteSpace: 'nowrap', boxShadow: `0 0 40px ${rgba(c.acc, 0.35)}`}}>{txt(note)}</div>
      ) : null}
      <div style={{position: 'absolute', left: x0 - 40, width: totalW + 80, top: BASE, height: 3, borderRadius: 3, background: c.th.line}} />
      {bars.map((b, i) => {
        // ulaz stubića: za ~0.3 s cela kolona (lice, ime) na mestu, bez bledog početka (test 00:03)
        const inn = c.swap ? 1 : enterK(c.t, staggerAt(0, i), 0.5);
        // visina: od prethodnog skupa ka trenutnom (glatko), prvi skup raste od nule
        const k = ease(c.t, (times[cur] ?? 0) + i * 0.12, 1.0, CAM_GLIDE);
        // visina se nastavlja od one koja je TRENUTNO na ekranu: i kad novi skup stigne pre nego što je prethodni narastao,
        // stubić ne skoči na punu staru visinu (test 19.2 s, 22.12.2026)
        let hh = 0;
        for (let si = 0; si <= cur; si++) hh += (hOf(si, i) - hh) * ease(c.t, (times[si] ?? 0) + i * 0.12, 1.0, CAM_GLIDE);
        const tone = sets[cur]?.tones?.[i];
        const col = tone === 'bad' ? TONES.bad : tone === 'good' ? c.acc : c.th.hi;
        const shown = sets[cur]?.display?.[i] ?? String(sets[cur]?.values?.[i] ?? '');
        // Ono što je već na ekranu se NE resetuje kad stigne novi skup (recenzija test v4, s02, principle 44):
        // nepromenjena vrednost stoji puna; promenjena prelazi iz stare u novu (bez vraćanja na nulu).
        const before = cur > 0 ? (sets[cur - 1]?.display?.[i] ?? String(sets[cur - 1]?.values?.[i] ?? '')) : null;
        const same = before !== null && before === shown;
        const kv = same ? 1 : cur > 0 ? ease(c.t, times[cur] ?? 0, 0.25) : k;  // nova vrednost je odmah čitljiva
        const valueText = same ? shown : countUp(shown, k);
        const left = x0 + i * (BW + GAP);
        const top = BASE - hh;
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left, width: BW, top, height: hh, borderRadius: '22px 22px 6px 6px',
              background: `linear-gradient(180deg, ${rgba(col.startsWith('#') ? col : '#FFFFFF', 0.95)} 0%, ${rgba(col.startsWith('#') ? col : '#FFFFFF', 0.45)} 100%)`,
              boxShadow: tone === 'good' ? `0 0 50px ${rgba(c.acc, 0.45 * kv)}` : undefined, opacity: inn}} />
            <div style={{position: 'absolute', left: left + BW / 2 - AV / 2, top: top - AV - 14, width: AV, height: AV, opacity: inn,
              transform: `scale(${0.85 + 0.15 * inn})`}}>
              {b.logo?.src && !b.src ? <LogoPlate f={b.logo} size={AV} at={0} /> : (
                <div style={{width: AV, height: AV, borderRadius: 999, overflow: 'hidden', border: `5px solid ${tone === 'bad' ? TONES.bad : c.acc}`,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.45)', background: '#000'}}>
                  <Img src={staticFile(b.src ?? '')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: facePos(b, AV, AV)}} />
                </div>
              )}
            </div>
            <div style={{position: 'absolute', left: left - 60, width: BW + 120, top: top - AV - 14 - 74, textAlign: 'center', opacity: kv,
              ...font(900, fit(shown, 900, 60, SLOT, 30, -0.04), 1), letterSpacing: '-0.04em', color: tone === 'bad' ? TONES.bad : tone === 'good' ? ink(c) : c.th.ink,
              fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'}}>{valueText}</div>
            <div style={{position: 'absolute', left: left - 60, width: BW + 120, top: BASE + 16, textAlign: 'center', ...font(800, fit(b.name ?? '', 800, 38, SLOT, 22)),
              color: c.th.ink, opacity: inn, whiteSpace: 'nowrap'}}>{b.name ?? ''}</div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

/**
 * Scena — full-screen custom animacija (recenzija test v3 + vlasnik): kad govornik objašnjava nešto što
 * gledalac treba da ZAMISLI, ceo gornji deo postaje pozornica i stvari o kojima se priča odglume to na reč.
 * Glumci su PRAVI asseti (reklama, proizvod, logo, lice); grafika (ikonica/tekst) samo kad asseta nema.
 *   actors: [{id, file | icon | text, x, y, size, aspect?, at?, frame?, round?}] — x/y = centar u px gornjeg dela (1080 × visina), size = širina
 *   beats:  [{at, do, target?, …}] — do: "move" {x, y, scale} · "clone" {n, cols, x, y, scale, gap} · "cycle" {rx, ry,
 *           speed, icon} · "tag" {text, x, y, tone} · "stamp" {text, tone} · "dim" · "focus" (ostali se utišaju) ·
 *           "swap" {file} (nova slika u istom okviru) · "exit"
 * Sve se kreće stalno (lagano lebdenje), ništa ne skače: svaki pokret je meka kriva.
 */
/** Tekst-glumac: font staje u širinu glumca, najduža reč u jedan red, najviše 3 reda (ranije je `size` = i font). */
const textSize = (a: any, w: number) => {
  let fs = a.fontSize ?? 64;
  const words = String(a.text ?? '').split(/\s+/).filter(Boolean);
  while (fs > 26 && (lines(a.text, 900, fs, w) > 3 || words.some((x) => textW(x, 900, fs) * 1.04 > w))) fs -= 2;
  return fs;
};

const Scene: React.FC<{d: any; sf: number; height: number}> = ({d, height}) => {
  const c = useC();
  const actors: any[] = d.actors ?? [];
  const beats: any[] = (d.beats ?? []).map((b: any, i: number) => ({...b, T: at0(b, 0.8 + i * 0.9)})).sort((a: any, b: any) => a.T - b.T);
  const forT = (id: string) => beats.filter((b) => b.target === id);
  const nodes: React.ReactNode[] = [];
  const glide = (T: number, len = 0.9) => ease(c.t, T, len, CAM_GLIDE);
  const actorBox = (a: any, w: number, h: number, key: string, extra: React.CSSProperties, img?: any) => {
    const f = img ?? a;
    const logo = a.logo === false ? false : isLogo(f);  // fotografija proizvoda na crnoj/providnoj podlozi nije logo (transformer test)
    const inner = f.src
      ? (logo ? <LogoPlate f={f} size={Math.min(w, h)} at={0} /> : (
        <div style={{width: w, height: h, borderRadius: a.round ? 999 : 22, overflow: 'hidden', background: a.frame ? '#fff' : '#000',
          padding: a.frame ? 8 : 0, boxSizing: 'border-box', boxShadow: '0 24px 60px rgba(0,0,0,0.5)', border: `1.5px solid ${c.th.line}`}}>
          <Img src={staticFile(f.src)} style={{width: '100%', height: '100%', objectFit: a.fit ?? 'cover', objectPosition: facePos(f, w, h),
            borderRadius: a.frame ? 16 : 0, background: a.fit === 'contain' ? '#fff' : undefined}} />
        </div>))
      : a.icon ? <IconTile name={a.icon} size={Math.min(w, h)} at={0} />
        : <div style={{...font(900, textSize(a, w), 1.05), color: c.th.ink, textAlign: 'center', width: w}}>{a.text}</div>;
    return <div key={key} style={{position: 'absolute', left: 0, top: 0, ...extra}}>{inner}</div>;
  };
  const focusB = beats.filter((b) => b.do === 'focus');
  // Sigurna zona (QA 0.8.0, P1-23/24): glumac, mreža klonova, krug i natpisi uvek staju u x 90–990, y 240–840.
  const sizeOf = (a: any) => {
    const w = a.size ?? 300;
    if (a.text) { const fs = textSize(a, w); return [w, Math.round(lines(a.text, 900, fs, w) * fs * 1.05)]; }
    return [w, a.icon ? w : Math.round(w * (a.aspect ?? (a.w && a.h ? a.h / a.w : 1.25)))];
  };
  actors.forEach((a, ai) => {
    // `size` = širina glumca u px (w/h na čvoru su prave dimenzije slike koje engine upiše) → visina iz aspect ili slike
    const [w, h] = sizeOf(a);
    const tin = at0(a, 0);
    const kin = ease(c.t, tin, 0.7);
    if (kin <= 0) return;
    let x = clampX(a.x ?? 540, w), y = clampY(a.y ?? height / 2, h), s = 1, op = 1, dim = 0;
    let img: any = null;
    const mine = forT(a.id);
    for (const b of mine) {
      const k = glide(b.T);
      if (b.do === 'move') {
        const ts = b.scale ?? s;
        x += (clampX(b.x ?? x, w * ts) - x) * k; y += (clampY(b.y ?? y, h * ts) - y) * k; s += (ts - s) * k;
      }
      if (b.do === 'dim') dim = Math.max(dim, ease(c.t, b.T, 0.6));
      if (b.do === 'exit') op *= 1 - ease(c.t, b.T, 0.5);
      if (b.do === 'swap' && c.t >= b.T && b.src) img = b;
    }
    for (const f of focusB) {
      if (f.target !== a.id && c.t >= f.T) dim = Math.max(dim, 0.6 * ease(c.t, f.T, 0.5));
    }
    const clone = mine.find((b) => b.do === 'clone');
    const cyc = mine.find((b) => b.do === 'cycle');
    const bob = Math.sin((c.t + ai * 0.9) * 1.7) * 5;
    const style = (px: number, py: number, sc: number, o: number, rot = 0): React.CSSProperties => ({
      transform: `translate(${px - (w * sc) / 2}px, ${py - (h * sc) / 2 + bob}px) scale(${sc}) rotate(${rot}deg)`, transformOrigin: '0 0',
      opacity: o * Math.min(1, kin * 1.4),
      filter: dim > 0.01 ? `grayscale(${0.8 * dim}) brightness(${1 - 0.4 * dim})` : undefined,
    });
    if (!clone) {
      nodes.push(actorBox(a, w, h, `a${ai}`, style(x, y, s * (0.92 + 0.08 * kin), op), img));
    } else {
      const N = Math.max(1, Math.round(clone.n ?? 10));
      const cols = clone.cols ?? Math.ceil(Math.sqrt(N * 1.6));
      const rows = Math.ceil(N / cols);
      let sc = clone.scale ?? 0.38;
      let gap = clone.gap ?? 26;
      // mreža veća od zone → cela se smanji (i razmak), pa centar ostaje u zoni
      const gw = (cols - 1) * (w * sc + gap) + w * sc, gh = (rows - 1) * (h * sc + gap) + h * sc;
      const shrink = Math.min(1, ZONE.w / gw, ZONE.h / gh);
      sc *= shrink; gap *= shrink;
      const cw = w * sc + gap, ch = h * sc + gap;
      const gx = clampX(clone.x ?? 540, gw * shrink), gy = clampY(clone.y ?? height / 2 + 30, gh * shrink);
      for (let k = 0; k < N; k++) {
        const r = Math.floor(k / cols), cc = k % cols;
        const inRow = Math.min(cols, N - r * cols);
        const tx = gx + (cc - (inRow - 1) / 2) * cw, ty = gy + (r - (rows - 1) / 2) * ch;
        const p = k === 0 ? glide(clone.T, 0.8) : glide(clone.T + 0.12 + k * 0.07, 0.75);
        let px = x + (tx - x) * p, py = y + (ty - y) * p;
        let pS = s + (sc - s) * p;
        let rot = 0;
        if (cyc) {
          const q = glide(cyc.T, 1.0);
          const om = (cyc.speed ?? 0.9) * Math.max(0, c.t - cyc.T);
          const th0 = (k / N) * Math.PI * 2 - Math.PI / 2 + om;
          const cs = cyc.scale ?? sc * 0.85;
          const rx = Math.min(cyc.rx ?? 330, Math.max(0, ZONE.w / 2 - (w * cs) / 2));
          const ry = Math.min(cyc.ry ?? 220, Math.max(0, ZONE.h / 2 - (h * cs) / 2));
          const cx = clampX(cyc.x ?? 540, 2 * rx + w * cs), cy = clampY(cyc.y ?? height / 2 + 20, 2 * ry + h * cs);
          const ex = cx + rx * Math.cos(th0), ey = cy + ry * Math.sin(th0);
          px += (ex - px) * q; py += (ey - py) * q;
          pS += ((cyc.scale ?? sc * 0.85) - pS) * q;
          rot = q * Math.sin(th0) * 6;
        }
        const o = k === 0 ? op : op * Math.min(1, p * 1.6);
        if (o > 0.01) nodes.push(actorBox(a, w, h, `a${ai}c${k}`, {...style(px, py, pS, o, rot), zIndex: Math.round(py)}, img));
      }
      if (cyc) {
        const q = ease(c.t, cyc.T + 0.2, 0.7, Easing.bezier(0.34, 1.4, 0.64, 1));
        const I = (cyc.icon && ICONS[cyc.icon]) || Ph.ArrowsClockwise;
        const cs = cyc.scale ?? sc * 0.85;
        const rx = Math.min(cyc.rx ?? 330, Math.max(0, ZONE.w / 2 - (w * cs) / 2));
        const ry = Math.min(cyc.ry ?? 220, Math.max(0, ZONE.h / 2 - (h * cs) / 2));
        const cx = clampX(cyc.x ?? 540, 2 * rx + w * cs), cy = clampY(cyc.y ?? height / 2 + 20, 2 * ry + h * cs);
        nodes.push(
          <div key={`cyc${ai}`} style={{position: 'absolute', left: cx - 70, top: cy - 70, width: 140, height: 140, borderRadius: 999,
            background: c.acc, display: 'grid', placeItems: 'center', opacity: Math.min(1, q * 1.4), zIndex: 2000,
            transform: `scale(${0.4 + 0.6 * q}) rotate(${(c.t - cyc.T) * 160}deg)`, boxShadow: `0 0 60px ${rgba(c.acc, 0.55)}`}}>
            <I size={84} weight="bold" color={onAccent(c.acc)} />
          </div>,
        );
      }
    }
  });
  beats.filter((b) => b.do === 'tag' || b.do === 'stamp').forEach((b, i) => {
    const k = ease(c.t, b.T, 0.55, Easing.bezier(0.34, 1.4, 0.64, 1));
    if (k <= 0) return;
    const tgt = actors.find((a) => a.id === b.target);
    // oznaka vezana za glumca nestaje zajedno sa njim (exit) — inače ostaje kao krhotina kad glumci odu (transformer test)
    const gone = tgt ? beats.filter((x) => x.do === 'exit' && x.target === b.target).reduce((m, x) => Math.max(m, ease(c.t, x.T, 0.4)), 0) : 0;
    const col = b.tone === 'bad' ? TONES.bad : c.acc;
    const stamp = b.do === 'stamp';
    const ts = fit(stamp ? String(b.text ?? '').toUpperCase() : b.text, 900, b.size ?? (stamp ? 64 : 46), ZONE.w - 80 - (stamp ? 12 : 0), 26,
      stamp ? 0.02 : -0.02);
    const bw = textW(stamp ? String(b.text ?? '').toUpperCase() : b.text, 900, ts, stamp ? 0.02 : -0.02) + 52 + (stamp ? 12 : 0);
    const bh = ts + 20 + (stamp ? 12 : 0);
    const x = clampX(b.x ?? tgt?.x ?? 540, bw * (stamp ? 1 : 1)), y = clampY(b.y ?? (tgt ? (tgt.y ?? 480) : 780), bh);
    nodes.push(
      <div key={`t${i}`} style={{position: 'absolute', left: x, top: y, zIndex: 3000, whiteSpace: 'nowrap',
        transform: `translate(-50%, -50%) scale(${(stamp ? 1.5 - 0.5 * k : 0.7 + 0.3 * k)}) rotate(${stamp ? -8 : 0}deg)`, opacity: Math.min(1, k * 1.5) * (1 - gone),
        ...font(900, ts, 1), letterSpacing: stamp ? '0.02em' : '-0.02em',
        color: stamp ? col : onAccent(col), background: stamp ? rgba(c.th.dark ? '#0A0A0B' : '#FFFFFF', 0.86) : col,
        border: stamp ? `6px solid ${col}` : undefined, padding: stamp ? '10px 26px' : '10px 26px', borderRadius: 18,
        textTransform: stamp ? 'uppercase' : undefined, boxShadow: `0 0 40px ${rgba(col, 0.35)}`}}>{b.text}</div>,
    );
  });
  return <div style={{position: 'absolute', inset: 0}}>{nodes}</div>;
};

// ------------------------------------------------------------------ pravi asseti sa interneta (PLAN §12)
/**
 * Pravi logo u ISTOJ backlit neon pločici kao ikonice (doslednost — odluka 12. nov 2026): tamna grafitna pločica,
 * tanka svetla ivica, logo u svojim bojama; taman logo (crn/tamnosiv) se prikazuje beo da se vidi na tamnoj pločici.
 */
const LogoPlate: React.FC<{f: any; size: number; at?: number}> = ({f, size, at}) => {
  const c = useC();
  const ar = f?.w && f?.h ? f.w / f.h : 1;
  const wide = ar > 2.2;
  const tw = wide ? size * 1.9 : size;
  const inner = size * 0.56;
  const iw = wide ? tw - size * 0.36 : ar >= 1 ? inner : inner * ar;
  const ih = wide ? (tw - size * 0.36) / ar : ar >= 1 ? inner / ar : inner;
  const t0 = at ?? useContext(AtCtx);
  const k = ease(c.t, t0 + 0.08, 0.7, Easing.bezier(0.34, 1.4, 0.64, 1));
  return (
    <div style={{width: tw, height: size, borderRadius: size * 0.29, flex: 'none', display: 'grid', placeItems: 'center',
      background: 'linear-gradient(180deg, #26272C 0%, #141518 100%)', border: '1.5px solid rgba(255,255,255,0.07)',
      boxShadow: `inset 0 1px 0 ${rgba(c.acc, 0.42)}, inset 0 0 ${size * 0.15}px ${rgba(c.acc, 0.07)}, 0 ${size * 0.12}px ${size * 0.23}px rgba(0,0,0,${c.th.dark ? 0.35 : 0.22})`}}>
      {f?.src ? <Img src={staticFile(f.src)} style={{width: iw, height: ih, objectFit: 'contain',
        transform: `scale(${0.7 + 0.3 * k})`, filter: f.dark ? 'brightness(0) invert(1)' : undefined}} /> : null}
    </div>
  );
};

/** Logo: jedan (pločica + ime + opis) ili više (red pločica koje ulaze na reč, fokus na najnovijoj). */
const Logo: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const list: any[] = d.logos ?? [{...d, atT: d.atT}];
  if (list.length === 1) {
    const x = list[0];
    const parts = [{h: 330, at: 0, el: <LogoPlate f={x} size={c.hero ? 330 : 300} />}];
    // ime sme da uđe na svoju reč (`name: {text, at}`; hook: "column" → "Your column", principles.md 110)
    const nm = x.name ?? d.name;
    if (txt(nm)) parts.push({h: 92, at: at0(nm, 0.15), el: <div style={{...font(800, 78, 1.05), letterSpacing: '-0.04em', color: c.th.ink}}>{txt(nm)}</div>});
    if (d.sub) parts.push({h: 60, at: at0(d.sub, 0.45), el: <div style={{...font(600, 46), color: c.th.mut}}>{txt(d.sub)}</div>});
    return <Stack parts={parts} gap={24} />;
  }
  // Velike pločice: sve su tu od početka, prigušene; svaka se upali (i dobije ime) kad se brend pomene.
  const times = list.map((x, i) => (typeof x?.atT === 'number' ? x.atT : beat(c, x, i, list.length)));
  // tačno 4 logoa = mreža 2×2 sa velikim pločicama (forbes 26.11.: 4 u redu = pločice od 190 px, 10 % pozornice,
  // poluprazan kadar dok se čeka prvo ime; principles.md 97); inače svi u JEDNOM redu
  const cols = list.length === 4 ? 2 : Math.min(4, list.length);
  const size0 = list.length === 4 ? 250 : list.length >= 4 ? 190 : list.length === 3 ? 240 : 300;
  // test 24.11.: širok znak "FIGURE" je pao u drugi red → pločice i imena se smanje koliko treba da red stane
  const gapX = list.length > 4 ? 30 : 56, nm0 = 44;
  // širina imena (font 800): ~0.66 visine slova po znaku; rezerva 30 px da red sigurno stane
  const units = list.map((x) => Math.max((x?.w && x?.h && x.w / x.h > 2.2 ? 1.9 : 1), String(x?.name ?? '').length * 0.66 * nm0 / size0));
  const rowsU = Array.from({length: Math.ceil(units.length / cols)}, (_, r) => units.slice(r * cols, r * cols + cols));
  const kFit = Math.min(1, ...rowsU.map((u) => (ZONE.w - 30 - gapX * (u.length - 1)) / (size0 * u.reduce((a, b) => a + b, 0))));
  const size = Math.round(size0 * kFit), nmSize = Math.round(nm0 * kFit);
  const wait = c.th.dark ? 0.55 : 0.8;  // dok čeka reč: prigušena, ali se logo čita (na svetloj podlozi 0.38 je bila siva mrlja)
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34}}>
      {d.title ? <div style={{...font(700, 46), color: c.th.mut}}>{d.title}</div> : null}
      <div style={{display: 'flex', columnGap: gapX, rowGap: 26, justifyContent: 'center', flexWrap: 'wrap',
        width: cols === 2 ? size * Math.max(...units) * 2 + gapX + 2 : ZONE.w}}>
        {list.map((x, i) => {
          const on = ease(c.t, times[i], 0.55);
          const nm = ease(c.t, times[i] + 0.12, 0.5);
          const inn = pop(prog(c, i * 0.06));  // ulazak: bloom kao svi šabloni (principles.md 75), cela mreža za ~0.3 s
          const bob = (1 - on) * Math.sin((c.t + i * 0.7) * 2.4) * 6;            // dok čeka: lagano lebdi
          return (
            <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22,
              ...inn, transform: `translateY(${bob}px) ${inn.transform}`}}>
              <div style={{opacity: wait + (1 - wait) * on, filter: on < 0.99 ? `grayscale(${0.6 * (1 - on)})` : undefined,
                transform: `scale(${0.9 + 0.1 * on + 0.06 * Math.sin(Math.PI * on)})`, boxShadow: `0 0 ${46 * on}px ${rgba(c.acc, 0.35 * on)}`, borderRadius: size * 0.29}}>
                <LogoPlate f={x} size={size} at={times[i]} />
              </div>
              <div style={{height: 50, opacity: nm, transform: `translateY(${(1 - nm) * 12}px)`, ...font(800, nmSize), color: c.th.ink, whiteSpace: 'nowrap'}}>{x.name ?? ''}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Slike i screenshotovi (pravila CCC revizije 12. nov 2026):
 *  - "bleed": ceo gornji deo (bez prozora) kad god označeni deo može da stoji u sredini sigurne zone, a da nigde
 *    nije uz ivicu ni isečen;
 *  - "blend": slika jednobojne ivice (telefon, beo sajt) → podloga gornjeg dela u boji ivice, slika se stopi u celinu
 *    i može da se naglasi bilo koji deo bez vidljivih ivica;
 *  - "frame": prozor pregledača / telefona kad ništa od toga ne ide.
 * Kamera: PRAVOLINIJSKI zoom (vidljivi pravougaonik se linearno sužava ka cilju, meko ubrzanje/usporavanje).
 * Isticanje: "flat cut-out" — označeni deo ostaje pun, ostatak izbledi ka boji podloge iza slike.
 */
/** Kretanje kamere (zoom/pan): S-kriva — sporo krene, ubrza na pola, sporo stane (ease-in-out quart), duže trajanje. */
const CAM_EASE = Easing.bezier(0.76, 0, 0.24, 1);

/**
 * Kamera + zatamnjenje kao JEDAN pokret (klijentska recenzija 12. nov 2026): kreće se od prvog kadra (nikad mirno pa
 * naglo), meko ubrzava i usporava dolazeći na označeni deo malo posle reči koja ga pominje, pa mirna pauza za čitanje.
 * Zatamnjenje ostatka ide istom krivom i traje jednako dugo kao zoom.
 */
const CAM_GLIDE = Easing.bezier(0.42, 0.08, 0.22, 1);
const camGlide = (t: number, dur: number, hlAt: number | null, arriveHint?: number) => {
  if (hlAt === null) return ease(t, 0, Math.max(1, dur), Easing.inOut(Easing.sin));  // bez isticanja: lagano celom scenom
  const hold = Math.min(1.4, Math.max(0.8, dur * 0.3));
  const arrive = Math.min(Math.max(1.0, dur - hold), Math.max(1.0, typeof arriveHint === 'number' ? arriveHint : hlAt + 0.5));
  return ease(t, 0, arrive, CAM_GLIDE);
};
type View = {x: number; y: number; w: number; h: number};
type PicPlan = {mode: 'bleed' | 'blend' | 'frame'; v0: View; v1: View; bg: string; W: number; H: number};
const FOCUS_C = {x: 540, y: 540};  // centar sigurne zone gornjeg dela (x 90–990, y 240–840)

const picPlan = (d: any, H: number, kind = 'screenshot'): PicPlan => {
  const W = 1080, iw = d.w || 1600, ih = d.h || 1000;
  // Fotografija se NIKAD ne seče da popuni ekran (recenzija test v2, s19): preko celog gornjeg dela samo kad
  // `cover` odseca ≤ 12 % — inače ceo kadar, manji, na čistoj podlozi (prozor), kao ostali asseti.
  if (kind === 'image' && !d.focus && !d.highlight) {
    const cut = 1 - Math.min((iw / ih) / (W / H), (W / H) / (iw / ih));
    const sB0 = Math.max(W / iw, H / ih);
    const cov: View = {x: (iw - W / sB0) / 2, y: (ih - H / sB0) / 2, w: W / sB0, h: H / sB0};
    if (cut > 0.12) return {mode: 'frame', v0: cov, v1: cov, bg: '#FFFFFF', W, H};
  }
  const f = d.highlight ? {...(d.focus ?? {}), ...d.highlight} : d.focus;
  const hasF = f && f.w > 0 && f.h > 0;
  const sB = Math.max(W / iw, H / ih);
  const cover: View = {x: (iw - W / sB) / 2, y: (ih - H / sB) / 2, w: W / sB, h: H / sB};
  const toward = (s1: number, inBounds: boolean): View | null => {
    if (!hasF) return null;
    const v = {x: f.x + f.w / 2 - FOCUS_C.x / s1, y: f.y + f.h / 2 - FOCUS_C.y / s1, w: W / s1, h: H / s1};
    if (!inBounds) return v;
    const cx = Math.min(Math.max(v.x, 0), iw - v.w), cy = Math.min(Math.max(v.y, 0), ih - v.h);
    const off = Math.hypot(cx - v.x, cy - v.y) * s1;  // koliko bi fokus otišao sa sredine (px na ekranu)
    const fx = (f.x - cx) * s1, fy = (f.y - cy) * s1;
    const inZone = fx >= 90 && fx + f.w * s1 <= 990 && fy >= 240 && fy + f.h * s1 <= 840;
    return off <= 60 && inZone ? {x: cx, y: cy, w: v.w, h: v.h} : null;
  };
  if (d.window || d.frameOnly) return {mode: 'frame', v0: cover, v1: cover, bg: '#FFFFFF', W, H};  // stranica kao prozor (Dynamic scena 4; Split/scena 2: frameOnly)
  // 1) bleed
  const arOk = Math.max(iw / ih, (W / H)) / Math.min(iw / ih, (W / H)) <= 1.6;
  if (hasF) {
    const sMax = Math.min(800 / f.w, 500 / f.h);
    const s1 = Math.min(sMax, sB * 2.4);
    const v1 = s1 >= sB ? toward(s1, true) : null;
    if (v1) return {mode: 'bleed', v0: cover, v1, bg: d.edge ?? '#FFFFFF', W, H};
  } else if (arOk) {
    const k = 1 / 1.06;
    return {mode: 'bleed', v0: cover, v1: {x: cover.x + cover.w * (1 - k) / 2, y: cover.y + cover.h * (1 - k) / 2, w: cover.w * k, h: cover.h * k},
      bg: d.edge ?? '#FFFFFF', W, H};
  }
  // 2) blend — i svetla stranica sa izgovorenim oznakama čija je ivica jednobojna bar sa 2 strane (članak: belo
  // oko teksta, tamno zaglavlje gore): kamera sme da priđe tekstu krupno, iza je boja stranice (recenzija
  // test v1, s13/s17 — prozor je ostavljao citat i cene sitnim)
  const markedLight = (d.marks ?? []).some((m: any) => m.rect && m.rect.w && !m.blur) && (d.edgeSides?.length ?? 0) >= 2
    && typeof d.edge === 'string' && d.edge.length === 7 && lum(d.edge) > 0.6;
  if (d.edgeUniform || markedLight) {
    const s0 = Math.min((W * 0.92) / iw, (H - 60) / ih);
    const v0 = {x: (iw * s0 - W) / 2 / s0, y: (ih * s0 - H) / 2 / s0 + (H / 2 - 500) / s0, w: W / s0, h: H / s0};
    const v1 = hasF ? (toward(Math.max(s0 * 1.15, Math.min(800 / f.w, 500 / f.h, s0 * 3)), false) as View)
      : {x: v0.x + v0.w * 0.03, y: v0.y + v0.h * 0.03, w: v0.w * 0.94, h: v0.h * 0.94};
    return {mode: 'blend', v0, v1, bg: d.edge, W, H};
  }
  return {mode: 'frame', v0: cover, v1: cover, bg: '#FFFFFF', W, H};
};

/** Pogled koji stavlja označenu frazu (marker) u sredinu, malo bliže od trenutnog pogleda (s14/s15 recenzije). */
const markView = (v1: View, m: any, iw: number, ih: number, free = false, W = 1080, main?: any,
                  center: {x: number; y: number} = FOCUS_C, fitW = 860): View => {
  // Recenzija test v1 (s13, s17): istaknut tekst na KRAJU pokreta je u sredini kadra i KRUPAN.
  // `center` = sredina vidljivog dela (gornji deo: FOCUS_C; prozor: sredina prozora — ranije je i prozor koristio
  // 540/540 sa celog ekrana, pa je fraza završavala dole desno). Zoom: red teksta ~70 px na ekranu, a sve označene
  // fraze zajedno staju u `fitW`; nikad dalje od dosadašnjeg pogleda osim kad mora da stane.
  const r = m.rect;
  const lh = Math.max(8, m.lh || r.h);
  const sv = W / v1.w;
  let sc = Math.min(fitW / r.w, Math.max(sv * 1.05, Math.min(70 / lh, sv * 3.2)));
  // Oznaka unutar NASLOVA (kratak istaknut deo, do ~4 reda): ceo naslov mora da stane — zoom staje tamo gde staje
  // (test-r2 pregled kadrova: "$38000" i "ad pulled" krupno, a naslov isečen desno; principles.md 51).
  // Pasus (duži istaknut deo) ostaje krupno na oznaci.
  // Samo pravi naslov: krupan font, pa i kad ceo stane, red teksta ostaje ≥ 34 px (inače je to pasus — ostaje zoom na
  // oznaci; prva verzija pravila je i kratke pasuse smanjila na celu stranicu sa sitnim tekstom).
  if (main && main.w && main.h && main.h <= lh * 4.5) {
    const whole = Math.max(sv, fitW / main.w);
    if (whole * lh >= 34) sc = Math.min(sc, whole);
  }
  // Oznaka u PASUSU: redovi pasusa se nikad ne seku sa strane (video-86f7e4 pregled kadrova: "channe|", "Adob|"
  // odsečeni desno jer je zoom gledao samo oznaku). Kolona pasusa staje u širinu kadra kad tekst i tada ostaje
  // čitljiv (red ≥ 26 px); samo preširoka desktop kolona sme da se seče.
  const para = Boolean(main && main.w && main.h && main.h > lh * 4.5);
  const colW = para ? Math.max(fitW, W * 0.9) : fitW;
  if (para && (colW / main.w) * lh >= 26) sc = Math.min(sc, colW / main.w);
  const w = W / sc, h = w * (v1.h / v1.w);
  let x = r.x + r.w / 2 - center.x / sc;
  const y = r.y + r.h / 2 - center.y / sc;
  // ceo istaknuti deo (npr. naslov) ostaje vidljiv kad god staje uz krupne oznake — ne seče se zbog markera
  if (main && main.w && main.w * sc <= colW + 0.5) {
    const lo = main.x + main.w - (center.x + colW / 2) / sc, hi = main.x - (center.x - colW / 2) / sc;
    if (lo <= hi) x = Math.min(Math.max(x, lo), hi);
  }
  if (free) return {x, y, w, h};
  return {x: Math.min(Math.max(x, 0), Math.max(0, iw - w)), y: Math.min(Math.max(y, 0), Math.max(0, ih - h)), w, h};
};

/** Redovi oznake spremni za marker: komadi istog reda (izmereni odvojeno, npr. poslednji razmak) spojeni u jedan, da se
 *  marker ne duplira na kraju reda (test 0:51). Preklop između redova rešava zajednički sloj (opacity na grupi). */
const markLines = (m: any, gap = 3): any[] => {
  const out: any[] = [];
  for (const q of (m.lines?.length ? m.lines : [m.rect]) as any[]) {
    const p = out[out.length - 1];
    if (p && Math.abs(p.y - q.y) < 0.5 * Math.min(p.h, q.h) && q.x - (p.x + p.w) < Math.max(p.h, q.h) && q.x >= p.x) {
      const y = Math.min(p.y, q.y), r = Math.max(p.x + p.w, q.x + q.w), b = Math.max(p.y + p.h, q.y + q.h);
      out[out.length - 1] = {x: p.x, y, w: r - p.x, h: b - y};
    } else out.push({...q});
  }
  // redovi se na stranici preklapaju (slovo je više od proreda): marker nikad preko markera (principles.md 120)
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i], over = a.y + a.h + gap - b.y;
    if (over > 0 && b.y > a.y) { a.h -= over / 2; b.y += over / 2; b.h -= over / 2; }
  }
  return out;
};

/** Sve izgovorene oznake zajedno (ne samo prva): pravougaonik koji ih obuhvata + visina reda + prvi takt. */
const markUnion = (d: any): any | null => {
  const ms: any[] = (d.marks ?? []).filter((m: any) => m.rect && m.rect.w && !m.blur);
  if (!ms.length) return null;
  const x0 = Math.min(...ms.map((m) => m.rect.x)), y0 = Math.min(...ms.map((m) => m.rect.y));
  const x1 = Math.max(...ms.map((m) => m.rect.x + m.rect.w)), y1 = Math.max(...ms.map((m) => m.rect.y + m.rect.h));
  const lh = Math.min(...ms.flatMap((m) => (m.lines?.length ? m.lines : [m.rect]).map((q: any) => q.h)));
  return {rect: {x: x0, y: y0, w: x1 - x0, h: y1 - y0}, lh, atT: Math.min(...ms.map((m) => at0(m, 0.6)))};
};

/** Kamera kroz sliku: pravougaonik pogleda ide PRAVO od v0 do v1 (bez krive), meko ubrzanje/usporavanje. */
const camera = (v0: View, v1: View, z: number, W: number) => {
  const v = {x: v0.x + (v1.x - v0.x) * z, y: v0.y + (v1.y - v0.y) * z, w: v0.w + (v1.w - v0.w) * z, h: v0.h + (v1.h - v0.h) * z};
  const s = W / v.w;
  return {s, tx: -v.x * s, ty: -v.y * s};
};

/** Istaknuti deo stranice izlazi iz prozora krupno, u sredinu (liftBig): isečak slike + markeri izgovorenih oznaka.
 *  Prelaz: sa svog mesta u prozoru (razmera s0) do sredine, širina do ~860 px (k = isti pokret kao zatamnjenje). */
const LiftCard: React.FC<{d: any; r: any; k: number; s0: number; x0: number; y0: number; rootW: number; rootH: number}> = ({d, r, k, s0, x0, y0, rootW, rootH}) => {
  const c = useC();
  const iw = d.w || 1600, ih = d.h || 1000, p = 14, pv = 4;  // gore/dole malo: ni komadić reda iznad/ispod
  const wP = r.w + 2 * p, hP = r.h + 2 * pv;
  const big = Math.max(s0, Math.min(860 / wP, 440 / hP, 1.6));  // do 1.6× originalnih piksela (oštro), ne vezano za mali telefon
  const sc = s0 + (big - s0) * k;
  const c0 = {x: x0 + (r.x + r.w / 2) * s0, y: y0 + (r.y + r.h / 2) * s0};
  const cx = c0.x + (rootW / 2 - c0.x) * k, cy = c0.y + (rootH / 2 - c0.y) * k;
  const lightPage = lum((d.edge && d.edge.length === 7 ? d.edge : '#FFFFFF')) > 0.5;
  const marks: any[] = (d.marks ?? []).filter((m: any) => m.rect && m.rect.w && !m.blur && !m.redact);
  return (
    <div style={{position: 'absolute', left: cx - (wP * sc) / 2, top: cy - (hP * sc) / 2, width: wP * sc, height: hP * sc, borderRadius: 18,
      overflow: 'hidden', zIndex: 5, background: d.edge && d.edge.length === 7 ? d.edge : '#FFFFFF',
      boxShadow: `0 ${30 * k}px ${80 * k}px rgba(0,0,0,${0.55 * k}), 0 0 0 1.5px rgba(255,255,255,${0.15 * k})`}}>
      {d.src ? <Img src={staticFile(d.src)} style={{position: 'absolute', left: -(r.x - p) * sc, top: -(r.y - pv) * sc, width: iw * sc, height: ih * sc}} /> : null}
      <div style={{position: 'absolute', inset: 0, opacity: lightPage ? 0.55 : 0.4, mixBlendMode: lightPage ? 'multiply' : 'screen'}}>
        {marks.flatMap((m, i) => {
          const at = at0(m, 0.4), lines: any[] = markLines(m);
          const total = lines.reduce((a, q) => a + q.w, 0) || 1;
          let acc = 0;
          return lines.map((q, j) => {
            const mk = ease(c.t, at + (acc / total) * 0.45, 0.45 * (q.w / total) + 0.05);
            acc += q.w;
            if (mk <= 0) return null;
            return <div key={`${i}-${j}`} style={{position: 'absolute', left: (q.x - 6 - (r.x - p)) * sc, top: (q.y - 6 - (r.y - pv)) * sc,
              width: (q.w + 12) * sc * mk, height: (q.h + 12) * sc, borderRadius: 6 * sc, background: c.acc}} />;
          });
        })}
      </div>
    </div>
  );
};

/** Slika + flat cut-out isticanje; `bg` = boja "oblika" iza slike u koju ostatak izbledi. */
const PicLayer: React.FC<{d: any; s: number; tx: number; ty: number; kh: number; bg: string}> = ({d, s, tx, ty, kh, bg}) => {
  const c = useC();
  const iw = d.w || 1600, ih = d.h || 1000;
  // oznake (ime, cifra): na reč se ta fraza izdvoji iz zatamnjenja i dobije marker u boji brenda, s leva na desno
  const lightPage = lum((d.edge && d.edge.length === 7 ? d.edge : '#FFFFFF')) > 0.5;
  const marks: any[] = (d.marks ?? []).filter((m: any) => m.rect && m.rect.w);
  const hl = d.highlight ? {...(d.focus ?? {}), ...d.highlight} : null;
  const pad = 10;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: iw, height: ih, transformOrigin: '0 0',
      transform: `translate(${tx}px, ${ty}px) scale(${s})`}}>
      <div style={{position: 'absolute', inset: 0, background: bg}} />
      {/* Isticanje (principles.md 59, CCC 22.11.): iza slike oblik u boji pozadine OKO istaknutog dela (dimBg, izmereno
          u engine-u), preko cele pozornice; ostatak slike smanji vidljivost i utopi se u njega, bez "isečene" ivice. */}
      {kh > 0 && d.dimBg && !d.lift ? <div style={{position: 'absolute', left: -iw * 4, top: -ih * 4, width: iw * 9, height: ih * 9,
        background: d.dimBg, opacity: Math.min(1, kh * 1.6)}} /> : null}
      {/* pozadina oko istaknutog dela NIJE jednobojna (gradijent, slika): "podizanje" umesto utapanja — stranica se
          zamuti i potamni, istaknuti deo izađe napred kao kartica sa senkom (CCC 22.11. v6, s02; principles.md 59) */}
      {d.src ? <Img src={staticFile(d.src)} style={{position: 'absolute', inset: 0, width: iw, height: ih,
        ...(d.lift ? {filter: kh > 0.01 ? `blur(${7 * kh}px) brightness(${1 - 0.5 * kh})` : undefined} : {opacity: 1 - 0.78 * kh})}} /> : null}
      {hl && hl.w && !d.hideFocus ? (
        <div style={{position: 'absolute', left: hl.x - pad, top: hl.y - pad, width: hl.w + pad * 2, height: hl.h + pad * 2,
          overflow: 'hidden', borderRadius: d.lift ? 16 : 8, opacity: kh > 0 ? 1 : 0,
          ...(d.lift ? {transform: `scale(${1 + 0.04 * kh})`, boxShadow: `0 ${24 * kh}px ${60 * kh}px rgba(0,0,0,${0.5 * kh})`} : {})}}>
          {d.src ? <Img src={staticFile(d.src)} style={{position: 'absolute', left: -(hl.x - pad), top: -(hl.y - pad), width: iw, height: ih}} /> : null}
        </div>
      ) : null}
      {(d.hideFocus ? [] : marks).flatMap((m, i) => {
        const at = at0(m, 0.4), p2 = 6, lines: any[] = markLines(m, 2 * p2 + 3);
        const total = lines.reduce((a, q) => a + q.w, 0) || 1;
        let acc = 0;
        return lines.map((r, j) => {
          // marker prelazi liniju po liniju, kao rukom
          const k = m.blur ? 1 : ease(c.t, at + (acc / total) * 0.45, 0.45 * (r.w / total) + 0.05);
          acc += r.w;
          if (k <= 0) return null;
          return (
            <div key={`${i}-${j}`} style={{position: 'absolute', left: r.x - p2, top: r.y - p2, width: r.w + p2 * 2, height: r.h + p2 * 2}}>
              <div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 6}}>
                {d.src ? <Img src={staticFile(d.src)} style={{position: 'absolute', left: -(r.x - p2), top: -(r.y - p2), width: iw, height: ih}} /> : null}
              </div>
              {m.redact ? (
                <div style={{position: 'absolute', left: -2, top: 0, bottom: 0, width: `calc(${k * 100}% + 4px)`, borderRadius: 3, background: '#0A0A0B'}} />
              ) : m.blur ? (
                <div style={{position: 'absolute', inset: -4, borderRadius: 10, backdropFilter: `blur(${14 * k}px)`,
                  background: `rgba(${lightPage ? '255,255,255' : '20,20,24'},${0.25 * k})`}} />
              ) : (
                <div style={{position: 'absolute', left: 0, top: 0, bottom: 0, width: `${k * 100}%`, borderRadius: 6,
                  background: rgba(c.acc, lightPage ? 0.55 : 0.4), mixBlendMode: lightPage ? 'multiply' : 'screen'}} />
              )}
            </div>
          );
        });
      })}
    </div>
  );
};

/** Pečat preko dokumenta/screenshota (ekran, ne slika): nakrivljen, udari na reč — "LEAKED", "CONFIDENTIAL", "SOLD OUT". */
const DocStamp: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  if (!d.stamp) return null;
  const k = ease(c.t, at0(d.stamp, 0.8), 0.35, Easing.bezier(0.34, 1.7, 0.64, 1));
  if (k <= 0) return null;
  const col = d.stamp.tone === 'good' ? c.acc : TONES.bad;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: '44%', display: 'flex', justifyContent: 'center', zIndex: 20, pointerEvents: 'none'}}>
      <div style={{padding: '14px 36px', border: `8px solid ${col}`, borderRadius: 18, ...font(900, 84, 1), color: col, letterSpacing: '0.06em',
        background: rgba(c.th.dark ? '#0A0A0B' : '#FFFFFF', 0.55), transform: `rotate(-9deg) scale(${2.2 - 1.2 * k})`, opacity: Math.min(1, k * 1.4),
        boxShadow: `0 0 40px ${rgba(col, 0.35)}`, whiteSpace: 'nowrap'}}>{txt(d.stamp).toUpperCase()}</div>
    </div>
  );
};

/** Ceo gornji deo (bleed / blend): slika je površina za edit; titl na liniji dobija blagu senku ako je slika svetla. */
const PictureFull: React.FC<{d: any; plan: PicPlan}> = ({d, plan}) => {
  const c = useC();
  const hl = d.highlight;
  const hlAt = hl ? at0(hl, Math.min(0.9, c.dur * 0.4)) : null;
  const light = lum(plan.bg.length === 7 ? plan.bg : '#FFFFFF') > 0.5;
  const mk = markUnion(d);  // sve izgovorene oznake zajedno; zamućena oznaka: bez približavanja
  // jedan pravolinijski pokret od početka do konačnog cilja — bez skretanja na pola puta (recenzija v3, s15)
  const main = d.highlight ? {...(d.focus ?? {}), ...d.highlight} : d.focus;
  const target = mk ? markView(plan.v1, mk, d.w || 1600, d.h || 1000, plan.mode === 'blend' || Boolean(d.edgeUniform) || light, plan.W, main) : plan.v1;
  const z = camGlide(c.t, c.dur, mk ? at0(mk, hlAt ?? 0.6) : hlAt, d.zoomAt);
  const {s, tx, ty} = camera(plan.v0, target, z, plan.W);
  const kh = hl ? z : 0;  // zatamnjenje = isti pokret kao zoom
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: plan.bg}}>
      <PicLayer d={d} s={s} tx={tx} ty={ty} kh={kh} bg={plan.bg} />
      <DocStamp d={d} />
      {plan.mode === 'bleed' || light ? (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: LIGHT_SHADE.h,
          background: `linear-gradient(180deg, rgba(12,12,16,0) 0%, rgba(12,12,16,${LIGHT_SHADE.a * 0.12}) 35%, rgba(12,12,16,${LIGHT_SHADE.a * 0.4}) 62%, rgba(12,12,16,${LIGHT_SHADE.a * 0.75}) 84%, rgba(12,12,16,${LIGHT_SHADE.a}) 100%)`}} />
      ) : null}
    </div>
  );
};

/**
 * Čitanje sa stranice (CCC 24.11., test 00:21, principles.md 96) — JEDAN stil za svaki istaknut tekst na
 * screenshotu, u gornjoj polovini (Split, Dynamic scena 2) i preko celog ekrana (scena 4):
 *  - kamera od prvog frejma ide KA delu koji se ističe (zoom + pomeranje), nikad mirna stranica;
 *  - istaknuta rečenica (ceo red, cela širina kolone, `block` iz `ccc shot --mark`) ostaje puna, ostatak stranice
 *    izbledi na 20 % (isti pokret kao kamera);
 *  - rečenica je u SREDINI kadra i cela u sigurnoj zoni; izbledeli ostatak sme da ide do ivica i preko njih;
 *  - marker u boji brenda preko izgovorene fraze, na reč, s leva na desno; posle dolaska kamera lagano nastavlja.
 * Više delova stranice (tour, oznake u raznim rečenicama): kamera prelazi sa rečenice na rečenicu na reč.
 */
const READ_DIM = 0.2;
type ReadStop = {at: number; b: {x: number; y: number; w: number; h: number}; lh: number};
const readMarks = (d: any): any[] => (d.marks ?? []).filter((m: any) => m.rect && m.rect.w && !m.blur && !m.redact);
const readStops = (d: any): ReadStop[] => {
  const ms = readMarks(d);
  const col: any = d.focus && d.focus.w ? d.focus : null;
  const blockOf = (m: any): ReadStop['b'] => {
    if (m.block && m.block.w) return m.block;
    const ls: any[] = m.lines?.length ? m.lines : [m.rect];
    const y0 = Math.min(...ls.map((q) => q.y)), y1 = Math.max(...ls.map((q) => q.y + q.h));
    // bez izmerene rečenice: redovi same fraze preko cele širine kolone (ako je fraza u njoj)
    if (col && m.rect.x >= col.x - 4 && m.rect.x + m.rect.w <= col.x + col.w + 4) return {x: col.x, y: y0, w: col.w, h: y1 - y0};
    return {x: m.rect.x, y: y0, w: m.rect.w, h: y1 - y0};
  };
  const lhOf = (m: any) => (m.block?.lh || Math.min(...(m.lines?.length ? m.lines : [m.rect]).map((q: any) => q.h)));
  let stops: ReadStop[] = [];
  const tour: any[] = d.tour ?? [];
  if (tour.length && ms.length) {
    tour.forEach((k: any, i: number) => {
      const m = k.mark ? ms.find((x: any) => String(x.text ?? '').toLowerCase() === String(k.mark).toLowerCase()) : null;
      if (m) stops.push({at: at0(k, at0(m, 0.6 + i)), b: blockOf(m), lh: lhOf(m)});
    });
  }
  if (!stops.length && ms.length) stops = ms.map((m: any) => ({at: at0(m, 0.6), b: blockOf(m), lh: lhOf(m)}));
  if (!stops.length && d.highlight) {
    const hl = {...(d.focus ?? {}), ...d.highlight};
    if (hl.w && hl.h) stops = [{at: at0(d.highlight, 0), b: {x: hl.x, y: hl.y, w: hl.w, h: hl.h}, lh: 40}];
  }
  stops.sort((a, b) => a.at - b.at);
  // ista rečenica više puta (oznake u istoj rečenici) = jedno zaustavljanje; prvo vreme važi
  const same = (p: ReadStop['b'], q: ReadStop['b']) => Math.abs(p.y - q.y) < 4 && Math.abs(p.h - q.h) < 4 && Math.abs(p.x - q.x) < 4;
  return stops.filter((s0, i) => i === 0 || !same(stops[i - 1].b, s0.b));
};

const Read: React.FC<{d: any; height: number; zone: {t: number; b: number}}> = ({d, height, zone}) => {
  const c = useC();
  const iw = d.w || 1600, ih = d.h || 1000, W = 1080, H = height;
  const stops = readStops(d);
  const Z = {l: 90, r: 990, t: zone.t, b: zone.b};
  const zc = {x: (Z.l + Z.r) / 2, y: (Z.t + Z.b) / 2};
  const viewOf = (st: ReadStop): View => {
    const b = st.b;
    // cela rečenica staje u sigurnu zonu; red teksta najviše ~90 px (kratka fraza ne postaje ogromna)
    // + okvir rečenice (10 px sa strane, ~0.18 reda gore/dole) i lagani nastavak zuma (+4 %) moraju da ostanu u zoni
    const DRIFT = 1.04, bw = b.w + 20, bh = b.h + 2 * Math.max(4, st.lh * 0.18);
    // red teksta najviše 90 px u gornjoj polovini, 130 px preko celog ekrana (test: naslov je bio sitan na celom ekranu)
    const lhMax = Z.b - Z.t > 800 ? 130 : 90;
    const sc = Math.min((Z.r - Z.l) / (bw * DRIFT), (Z.b - Z.t - 10) / (bh * DRIFT), lhMax / Math.max(8, st.lh), (W / iw) * 4);
    return {x: b.x + b.w / 2 - zc.x / sc, y: b.y + b.h / 2 - zc.y / sc, w: W / sc, h: H / sc};
  };
  const v1 = viewOf(stops[0]);
  // početak: šire (1.25×) i pomereno ka sredini kolone/stranice — pokret KA rečenici od prvog frejma
  const col: any = d.focus && d.focus.w ? d.focus : {x: 0, y: 0, w: iw, h: ih};
  const s1 = W / v1.w, s0 = s1 / 1.25;
  const b0 = stops[0].b;
  const cx0 = b0.x + b0.w / 2 + (col.x + col.w / 2 - (b0.x + b0.w / 2)) * 0.5, cy0 = b0.y + b0.h / 2 + (col.y + col.h / 2 - (b0.y + b0.h / 2)) * 0.25;
  const v0: View = {x: cx0 - zc.x / s0, y: cy0 - zc.y / s0, w: W / s0, h: H / s0};
  const arrive = Math.min(1.3, Math.max(0.8, c.dur * 0.3));
  const k0 = ease(c.t, 0, arrive, CAM_GLIDE);
  // zaustavljanje i (od 2.): prelaz na reč (malo pre nje), 0.7 s
  let i = 0;
  stops.forEach((st, j) => { if (j > 0 && c.t >= st.at - 0.25) i = j; });
  const kj = i > 0 ? ease(c.t, stops[i].at - 0.25, 0.7, CAM_GLIDE) : 1;
  const from = i > 0 ? viewOf(stops[i - 1]) : v0, to = i > 0 ? viewOf(stops[i]) : v1;
  const k = i > 0 ? kj : k0;
  const lerpV = (a: View, b: View, q: number): View => ({x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, w: a.w + (b.w - a.w) * q, h: a.h + (b.h - a.h) * q});
  let v = lerpV(from, to, k);
  // posle dolaska kamera lagano nastavlja ka rečenici (ništa ne stoji mrtvo), oko njene sredine
  const settle = i > 0 ? stops[i].at + 0.45 : arrive;
  const drift = 1 + 0.035 * ease(c.t, settle, Math.max(0.5, c.dur - settle), Easing.inOut(Easing.sin));
  const bc = stops[i].b, cxB = bc.x + bc.w / 2, cyB = bc.y + bc.h / 2;
  const fx = (cxB - v.x) / v.w, fy = (cyB - v.y) / v.h;
  v = {x: cxB - fx * v.w / drift, y: cyB - fy * v.h / drift, w: v.w / drift, h: v.h / drift};
  const s = W / v.w, tx = -v.x * s, ty = -v.y * s;
  const dim = k0;  // izbledi zajedno sa prvim pokretom kamere; dalje ostaje
  const light = lum(d.edge && d.edge.length === 7 ? d.edge : '#FFFFFF') > 0.5;
  const ms = readMarks(d);
  const inside = (m: any, b: ReadStop['b']) => m.rect.y >= b.y - 4 && m.rect.y + m.rect.h <= b.y + b.h + 4;
  const blockLayer = (st: ReadStop, op: number, key: string) => {
    const py = Math.max(4, st.lh * 0.18), px = 10;
    const r = {x: st.b.x - px, y: st.b.y - py, w: st.b.w + 2 * px, h: st.b.h + 2 * py};
    return (
      <div key={key} data-ccc-focus="1" style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, overflow: 'hidden', opacity: op}}>
        <Img src={staticFile(d.src)} style={{position: 'absolute', left: -r.x, top: -r.y, width: iw, height: ih}} />
        <div style={{position: 'absolute', inset: 0, opacity: light ? 0.6 : 0.42, mixBlendMode: light ? 'multiply' : 'screen'}}>
          {ms.filter((m) => inside(m, st.b)).flatMap((m, mi) => {
            const at = at0(m, 0.4), lines: any[] = markLines(m);
            const total = lines.reduce((a, q) => a + q.w, 0) || 1;
            let acc = 0;
            return lines.map((q, j) => {
              const mk = ease(c.t, at + (acc / total) * 0.45, 0.45 * (q.w / total) + 0.05);
              acc += q.w;
              if (mk <= 0) return null;
              return <div key={`${mi}-${j}`} style={{position: 'absolute', left: q.x - 5 - r.x, top: q.y - 3 - r.y, width: (q.w + 10) * mk, height: q.h + 6,
                borderRadius: 6, background: c.acc}} />;
            });
          })}
        </div>
      </div>
    );
  };
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: d.edge ?? '#FFFFFF'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: iw, height: ih, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${s})`}}>
        <div style={{position: 'absolute', left: -iw * 4, top: -ih * 4, width: iw * 9, height: ih * 9, background: d.edge ?? '#FFFFFF'}} />
        <Img src={staticFile(d.src)} style={{position: 'absolute', inset: 0, width: iw, height: ih, opacity: 1 - (1 - READ_DIM) * dim}} />
        {i > 0 && kj < 1 ? blockLayer(stops[i - 1], 1 - kj, 'prev') : null}
        {blockLayer(stops[i], i > 0 ? kj : 1, 'cur')}
        <DocStamp d={d} />
      </div>
      {H <= 1000 ? (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: LIGHT_SHADE.h,
          background: `linear-gradient(180deg, rgba(12,12,16,0) 0%, rgba(12,12,16,${LIGHT_SHADE.a * 0.12}) 35%, rgba(12,12,16,${LIGHT_SHADE.a * 0.4}) 62%, rgba(12,12,16,${LIGHT_SHADE.a * 0.75}) 84%, rgba(12,12,16,${LIGHT_SHADE.a}) 100%)`}} />
      ) : null}
    </div>
  );
};

/**
 * Virtuelna kamera kroz pravi ekran (reference R19, Split v2): cela stranica (po širini) → na reč kamera za ~0.45 s ide
 * do ~3x na deo koji se imenuje (oznaka iz `marks` ili `rect`), okolina se zamuti i potamni, deo ostaje oštar → na
 * sledeću reč prelaz na drugu tačku → `all` = nazad na celinu. Pokret samo na izgovorenu reč (principles.md 85).
 */
const Tour: React.FC<{d: any; height: number}> = ({d, height}) => {
  const c = useC();
  const iw = d.w || 1600, ih = d.h || 1000, W = 1080, H = height;
  const base = W / iw;
  const marks: any[] = d.marks ?? [];
  // "cela stranica" = po širini, a kod visoke stranice vertikalno oko delova ture (ne vrh stranice sa zaglavljem)
  const tr: any[] = (d.tour ?? []).map((k: any) => k.rect ?? (k.mark ? marks.find((x: any) => String(x.text ?? '').toLowerCase() === String(k.mark).toLowerCase())?.rect : null)).filter(Boolean);
  // široka stranica (desktop, tekst u koloni): "cela" = pasus koji je `ccc shot --find` našao (focus), ne cela širina sa
  // praznim marginama i ugrađenim sadržajem (test 24.11.: "Video unavailable" iznad pasusa, desno prazno)
  const fx: any = d.focus && d.focus.w && d.focus.w < iw * 0.8 ? d.focus : null;
  const ax = fx ? Math.max(0, fx.x - 40) : 0, aw = fx ? Math.min(iw - ax, fx.w + 80) : iw;
  const allH = Math.min(ih, (H / W) * aw);
  const cy = tr.length ? (Math.min(...tr.map((r: any) => r.y)) + Math.max(...tr.map((r: any) => r.y + r.h))) / 2 : allH / 2;
  const all: View = {x: ax, y: Math.min(Math.max(cy - allH / 2, 0), ih - allH), w: aw, h: allH};
  const keys = (d.tour ?? []).map((k: any, i: number) => {
    const m = k.mark ? marks.find((x: any) => String(x.text ?? '').toLowerCase() === String(k.mark).toLowerCase()) : null;
    const r = k.all ? null : (k.rect ?? m?.rect ?? null);
    return {at: at0(k, 0.6 + i * 1.2), r};
  }).sort((a: any, b: any) => a.at - b.at);
  const viewOf = (r: any): View => {
    if (!r || !r.w) return all;
    // kamera staje kad se vidi fraza SA kontekstom: kadar bar ~55% širine stranice (p6-split 24.11.: na 3x se videla
    // samo jedna reč, rečenica oko nje je nestala), najviše 3x
    // kadar oko ~4 širine izgovorene reči (najmanje 600 px stranice), ali ne uži od pola uske stranice: na širokoj stranici
    // (2560 px) reč mora biti krupna, na uskoj se vidi i rečenica oko nje (p6-split, test 24.11.)
    const vw = Math.min(iw * 0.55, Math.max(r.w * 4, 600));
    const sc = Math.max(base * 1.2, Math.min(base * 3, W / vw, (H * 0.6) / r.h));
    const w = W / sc, h = H / sc;
    return {x: Math.min(Math.max(r.x + r.w / 2 - w / 2, 0), Math.max(0, iw - w)),
      y: Math.min(Math.max(r.y + r.h / 2 - h / 2, 0), Math.max(0, ih - h)), w, h};
  };
  let i = -1;
  keys.forEach((k: any, j: number) => { if (c.t >= k.at) i = j; });
  const cur = i >= 0 ? keys[i] : null, prev = i >= 1 ? keys[i - 1] : null;
  const k = cur ? ease(c.t, cur.at, 0.45, ENTER_CURVE) : 0;
  const a = viewOf(prev?.r), b = viewOf(cur?.r);
  const lerp = (p: number, q: number) => p + (q - p) * k;
  const v: View = {x: lerp(a.x, b.x), y: lerp(a.y, b.y), w: lerp(a.w, b.w), h: lerp(a.h, b.h)};
  const s = W / v.w;
  // zamućenje okoline: raste ka tački, opada ka celini; kratak motion blur dok se kamera kreće
  const fa = prev?.r ? 1 : 0, fb = cur?.r ? 1 : 0;
  const kh = fa + (fb - fa) * k;
  const moving = k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
  const r = (k >= 0.5 ? cur?.r : prev?.r) ?? null;
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: d.edge ?? '#FFFFFF',
      filter: moving > 0.05 ? `blur(${2.5 * moving}px)` : undefined}}>
      {/* oznake (marker na izgovorenu frazu) samo kad su CELE u kadru: napola isečen oštar marker na ivici ne (66, 71) */}
      <PicLayer d={{...d, lift: true, focus: r ?? undefined, highlight: r ? {} : null,
        marks: marks.filter((m: any) => m.rect && m.rect.x >= v.x && m.rect.y >= v.y && m.rect.x + m.rect.w <= v.x + v.w && m.rect.y + m.rect.h <= v.y + v.h)}}
        s={s} tx={-v.x * s} ty={-v.y * s} kh={r ? kh : 0}
        bg={d.edge ?? '#FFFFFF'} />
      {/* ista blaga senka na dnu kao kod stranice preko celog dela: titl na liniji se čita preko teksta stranice */}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: LIGHT_SHADE.h,
        background: `linear-gradient(180deg, rgba(12,12,16,0) 0%, rgba(12,12,16,${LIGHT_SHADE.a * 0.12}) 35%, rgba(12,12,16,${LIGHT_SHADE.a * 0.4}) 62%, rgba(12,12,16,${LIGHT_SHADE.a * 0.75}) 84%, rgba(12,12,16,${LIGHT_SHADE.a}) 100%)`}} />
    </div>
  );
};

/** Prozor (pregledač ili telefon) — kad ni pun prikaz ni stapanje ne mogu; ista kamera i cut-out. */
const Screenshot: React.FC<{d: any; photo?: boolean}> = ({d, photo}) => {
  const c = useC();
  const phone = d.device === 'phone' || (d.w && d.h && d.h / d.w > 1.4);
  const iw = d.w || 1600, ih = d.h || 1000, ar = iw / ih;
  // fotografija (image) nije stranica: bez trake pregledača, samo ceo kadar u okviru na čistoj podlozi
  const barH = phone || photo ? 0 : 46;
  const capH = photo && d.caption ? 80 : 0;  // natpis ispod fotografije (npr. naziv serije)
  // Dynamic scena 4 (`window`): stranica krupno, preko većeg dela ekrana (CCC 22.11. v6: vizual pokriva više prostora)
  const maxW = d.window ? (phone ? 540 : 960) : phone ? 360 : 880, maxH = (d.window ? 1080 : 560) - barH - capH;
  const fw = Math.min(maxW, maxH * ar), fh = fw / ar;
  const hl = d.highlight ? {...(d.focus ?? {}), ...d.highlight} : null;
  const f = hl ?? d.focus;
  const hlAt = hl ? at0(d.highlight, Math.min(0.9, c.dur * 0.4)) : null;
  const v0: View = {x: 0, y: 0, w: iw, h: ih};
  // fotografija bez fokusa: blag zoom celom scenom (ništa ne stoji mrtvo), kadar ostaje ceo na početku
  let v1 = photo && !(f && f.w) ? {x: iw * 0.03, y: ih * 0.03, w: iw * 0.94, h: ih * 0.94} : v0;
  if (f && f.w) {
    const s1 = Math.max(1, Math.min(2.6, (iw * 0.62) / f.w, (ih * 0.7) / f.h));
    const w = iw / s1, h = ih / s1;
    v1 = {x: Math.min(Math.max(f.x + f.w / 2 - w / 2, 0), iw - w), y: Math.min(Math.max(f.y + f.h / 2 - h / 2, 0), ih - h), w, h};
  }
  const mk = markUnion(d);  // sve izgovorene oznake zajedno; zamućena oznaka: bez približavanja
  // Krupna kartica (liftBig, Split i Dynamic, CCC 22.11.): stranica ostaje CELA u prozoru (bez zuma koji seče), ostatak
  // se zamuti i potamni, a istaknuti deo (highlight ili izgovorene oznake) izlazi krupno kao kartica u sredini (59, 71).
  // kartica = redovi od prvog do poslednjeg sa izgovorenom oznakom, preko cele širine kolone (highlight): krupno i
  // čitljivo; ivice kartice su tačno na redovima sa oznakom, pa nijedan red nije presečen (principles.md 71)
  const bigR0: any = !d.liftBig ? null : mk ? (hl && hl.w ? {x: hl.x, w: hl.w, y: mk.rect.y, h: mk.rect.h} : mk.rect) : null;
  // Zum u pravi UI (principles.md 77, odluka d09): istaknut je DEO UI-ja (profil, brojevi, dugme), ne redovi teksta →
  // kamera prilazi do 2x tom delu, ostatak se zamuti i potamni, pa ivica prozora seče samo zamućeno; deo ostaje ceo i oštar.
  // zum ima smisla tek od ~1.3x; širok deo (preko cele stranice) ide kao krupna kartica (liftBig), kao do sada
  const zoomS = hl && hl.w ? Math.max(1, Math.min(2, (iw * 0.8) / hl.w, (ih * 0.8) / hl.h)) : 1;
  const zoomUI = Boolean(d.liftBig && !mk && hl && hl.w && zoomS >= 1.3);
  let vZoom: View | null = null;
  if (zoomUI) {
    const s1 = zoomS;
    const w = iw / s1, h = ih / s1;
    vZoom = {x: Math.min(Math.max(hl.x + hl.w / 2 - w / 2, 0), iw - w), y: Math.min(Math.max(hl.y + hl.h / 2 - h / 2, 0), ih - h), w, h};
  }
  const bigR: any = bigR0 ?? (d.liftBig && !zoomUI && hl && hl.w ? hl : null);
  // prozor: slika ostaje u svojim ivicama; sredina = sredina PROZORA (ne ekrana)
  const target = vZoom ?? (bigR ? v0 : mk ? markView(v1, mk, iw, ih, false, fw, f, {x: fw / 2, y: fh / 2}, fw * 0.86) : v1);
  const z = camGlide(c.t, c.dur, mk ? at0(mk, hlAt ?? 0.6) : f && f.w ? (hlAt ?? Math.min(0.9, c.dur * 0.4)) : null, d.zoomAt);
  const {s, tx, ty} = camera(v0, target, z, fw);
  const kh = hl || bigR ? z : 0;  // zatamnjenje = isti pokret kao zoom
  const host = (d.url || '').replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  const gp = phone ? 14 : 10;
  return (
    <div style={{...pop(prog(c, 0)), position: 'relative'}}>
      <Glass glow={0.35} strong r={phone ? 54 : 30} style={{padding: gp}}>
        {!phone && !photo ? (
          <div style={{height: barH, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px'}}>
            {['#FF5F57', '#FEBC2E', '#28C840'].map((col) => <div key={col} style={{width: 14, height: 14, borderRadius: 9, background: col}} />)}
            <div style={{flex: 1, marginLeft: 14, height: 28, borderRadius: 9, background: c.th.dark ? 'rgba(255,255,255,0.08)' : 'rgba(10,10,12,0.06)',
              ...font(600, 18, 1.55), letterSpacing: 0, color: c.th.mut, textAlign: 'center'}}>{host}</div>
          </div>
        ) : null}
        <div style={{width: fw, height: fh, borderRadius: phone ? 42 : 14, overflow: 'hidden', position: 'relative', background: '#fff'}}>
          <PicLayer d={bigR ? {...d, lift: true, hideFocus: true} : zoomUI ? {...d, lift: true} : d} s={s * (iw / iw)} tx={tx} ty={ty} kh={kh} bg={d.edge ?? '#FFFFFF'} />
          <DocStamp d={d} />
        </div>
      </Glass>
      {bigR && kh > 0 ? <LiftCard d={d} r={bigR} k={kh} s0={fw / iw} x0={gp} y0={gp + barH} rootW={fw + 2 * gp} rootH={fh + barH + 2 * gp} /> : null}
      {capH ? (
        <div style={{display: 'flex', justifyContent: 'center', marginTop: 22, ...pop(prog(c, at0(d.caption, 0.3)), 14)}}>
          <div style={{...font(800, 46), color: c.th.ink}}>{txt(d.caption)}</div>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Prava fotografija (osoba, proizvod, mesto): isti način prikaza kao slike (ceo gornji deo / stapanje / prozor);
 * kod osobe kamera polako ide ka licu (glava i ramena), lice se nikad ne iseče. Natpis imena i opisa ulazi na reč.
 */
/**
 * Natpis sa imenom i malim trouglićem na vrhu (pokazuje na osobu iznad). Stil `d.tagStyle`:
 *  glass (staklo, kao do sada) · accent (boja brenda) · light (beo, ime + uloga u boji brenda).
 */
const NameTag: React.FC<{d: any; top?: number}> = ({d, top = 690}) => {
  const c = useC();
  if (!d.name) return null;
  const k = prog(c, at0(d, 0.45), 0.6);
  const st: string = d.tagStyle ?? 'glass';
  const bg = st === 'accent' ? c.acc : st === 'light' ? '#FFFFFF' : 'rgba(14,15,18,0.72)';
  const ink = st === 'accent' ? onAccent(c.acc) : st === 'light' ? '#0B0D12' : '#FFFFFF';
  const sub = st === 'accent' ? rgba(onAccent(c.acc), 0.72) : st === 'light' ? c.acc : 'rgba(255,255,255,0.72)';
  const tri = 24;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', ...pop(k, 18)}}>
      <div style={{position: 'relative', filter: 'drop-shadow(0 14px 30px rgba(0,0,0,0.35))'}}>
        <div style={{position: 'absolute', left: '50%', top: -tri + 2, width: tri * 2, height: tri, marginLeft: -tri,
          background: bg, clipPath: 'polygon(50% 0, 100% 100%, 0 100%)', backdropFilter: st === 'glass' ? 'blur(18px)' : undefined}} />
        <div style={{background: bg, borderRadius: 24, padding: st === 'glass' ? '16px 30px' : '16px 32px',
          backdropFilter: st === 'glass' ? 'blur(18px)' : undefined, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <div style={{...font(800, 46, 1.05), color: ink, fontVariantNumeric: 'tabular-nums'}}>{countUp(String(d.name), ease(c.t, at0(d, 0.45), 1.0))}</div>
          {d.sub ? <div style={{...font(700, 30, 1.2), color: sub, marginTop: 4}}>{txt(d.sub)}</div> : null}
        </div>
      </div>
    </div>
  );
};

const photoFocus = (d: any) => {
  if (d.focus) return d.focus;
  const f = d.face;
  if (!f) return null;
  // glava i ramena oko lica
  return {x: f.x - f.w * 0.9, y: f.y - f.h * 0.6, w: f.w * 2.8, h: f.h * 2.9};
};

const photoPlan = (d: any, H: number): PicPlan => {
  const W = 1080, iw = d.w || 1600, ih = d.h || 1000;
  const sB = Math.max(W / iw, H / ih);
  const f = photoFocus(d);
  const clampV = (v: View): View => ({...v, x: Math.min(Math.max(v.x, 0), iw - v.w), y: Math.min(Math.max(v.y, 0), ih - v.h)});
  const at = (s1: number, cx: number, cy: number) => clampV({x: cx - FOCUS_C.x / s1, y: cy - (FOCUS_C.y - 40) / s1, w: W / s1, h: H / s1});
  const cx = f ? f.x + f.w / 2 : iw / 2, cy = f ? f.y + f.h / 2 : ih / 2;
  const v0 = at(sB, cx, cy), v1 = at(sB * 1.08, cx, cy);
  // samo LICE mora stati u sigurnu zonu pri cover prikazu (glava/ramena služe za kadriranje), inače okvir
  const face = d.face;
  // i CELA glava (teme ≈ 0.6 visine lica iznad okvira lica) mora biti u kadru — inače kartica osobe, ne odsečena glava
  const fitsFace = !face || (face.w * sB <= 760 && face.h * sB <= 520 && ((face.y - face.h * 0.6 - v0.y) * sB) >= 20);
  if (fitsFace) return {mode: 'bleed', v0, v1, bg: d.edge ?? '#111', W, H};
  return {mode: 'frame', v0, v1, bg: '#111', W, H};
};

const PhotoFull: React.FC<{d: any; plan: PicPlan}> = ({d, plan}) => {
  const c = useC();
  const z = ease(c.t, 0, Math.max(1, c.dur), Easing.inOut(Easing.sin));  // stalni lagani zoom dok slika traje
  const {s, tx, ty} = camera(plan.v0, plan.v1, z, plan.W);
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: plan.bg}}>
      <PicLayer d={{...d, highlight: null}} s={s} tx={tx} ty={ty} kh={0} bg={plan.bg} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: LIGHT_SHADE.h,
        background: `linear-gradient(180deg, rgba(12,12,16,0) 0%, rgba(12,12,16,${LIGHT_SHADE.a * 0.12}) 35%, rgba(12,12,16,${LIGHT_SHADE.a * 0.4}) 62%, rgba(12,12,16,${LIGHT_SHADE.a * 0.75}) 84%, rgba(12,12,16,${LIGHT_SHADE.a}) 100%)`}} />
      <NameTag d={d} />
    </div>
  );
};

/**
 * Objava sa društvene mreže — "native to the platform" (izgled i boje platforme, bez loga): X, Reddit, LinkedIn,
 * Threads. Kad govornik čita objavu naglas, delovi teksta se ističu na reč (`highlight: [{text, at}]`).
 * Ako postoji pravi screenshot objave (`file`), koristi se on (kao screenshot).
 */
const POST_THEME = {
  x: {bg: '#000000', ink: '#E7E9EA', mut: '#71767B', line: '#2F3336', accent: '#1D9BF0'},
  threads: {bg: '#101010', ink: '#F3F5F7', mut: '#777777', line: '#323232', accent: '#F3F5F7'},
  reddit: {bg: '#0E1113', ink: '#F2F4F5', mut: '#8BA2AD', line: '#2A3236', accent: '#FF4500'},
  linkedin: {bg: '#1B1F23', ink: '#FFFFFFE6', mut: '#FFFFFF99', line: '#38434F', accent: '#71B7FB'},
} as const;
const POST_LIGHT = {
  x: {bg: '#FFFFFF', ink: '#0F1419', mut: '#536471', line: '#EFF3F4', accent: '#1D9BF0'},
  threads: {bg: '#FFFFFF', ink: '#000000', mut: '#999999', line: '#E5E5E5', accent: '#000000'},
  reddit: {bg: '#FFFFFF', ink: '#1C1C1C', mut: '#576F76', line: '#E5EBEE', accent: '#FF4500'},
  linkedin: {bg: '#FFFFFF', ink: '#000000E6', mut: '#00000099', line: '#E8E8E8', accent: '#0A66C2'},
} as const;

const fmtCount = (n: any) => (typeof n === 'number' ? (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`) : n);

const ReadAlong: React.FC<{text: string; hls: any[]; color: string; size: number}> = ({text, hls, color, size}) => {
  const c = useC();
  const segs: {t: string; at?: number}[] = [];
  let rest = text;
  (hls ?? []).map((h) => ({t: txt(h), at: at0(h, 0.5)})).forEach((h) => {
    const i = rest.toLowerCase().indexOf(h.t.toLowerCase());
    if (i < 0) return;
    if (i > 0) segs.push({t: rest.slice(0, i)});
    segs.push({t: rest.slice(i, i + h.t.length), at: h.at});
    rest = rest.slice(i + h.t.length);
  });
  if (rest) segs.push({t: rest});
  return (
    <>
      {segs.map((sg, i) => {
        if (typeof sg.at !== 'number') return <span key={i}>{sg.t}</span>;
        const k = ease(c.t, sg.at, 0.45, CAM_EASE);
        return (
          <span key={i} style={{background: `linear-gradient(90deg, ${rgba(color, 0.35)} ${k * 100}%, transparent ${k * 100}%)`,
            borderRadius: size * 0.12, padding: `0 ${size * 0.06}px`, margin: `0 -${size * 0.06}px`}}>{sg.t}</span>
        );
      })}
    </>
  );
};

const Avatar: React.FC<{d: any; size: number}> = ({d, size}) => {
  const a = d.avatar;
  return a?.src ? (
    <Img src={staticFile(a.src)} style={{width: size, height: size, borderRadius: d.platform === 'reddit' ? 99 : 99, objectFit: 'cover', flex: 'none'}} />
  ) : (
    <div style={{width: size, height: size, borderRadius: 99, flex: 'none', display: 'grid', placeItems: 'center',
      background: 'linear-gradient(135deg, #7A5CFF, #FF5A8A)', ...font(800, size * 0.42, 1), color: '#fff'}}>
      {(d.name || d.handle || '?').replace('@', '').slice(0, 1).toUpperCase()}
    </div>
  );
};

const Post: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const pf: keyof typeof POST_THEME = d.platform;
  const T = (c.th.dark ? POST_THEME : POST_LIGHT)[pf] ?? POST_THEME.x;
  const len = (d.text || '').length + (d.title || '').length;
  const size = len > 220 ? 36 : len > 140 ? 42 : 48;
  const Ico = ({I}: {I: any}) => <I size={30} color={T.mut} weight="regular" />;
  const stat = (I: any, v: any) => (v === undefined || v === null ? null : (
    <div style={{display: 'flex', alignItems: 'center', gap: 10, ...font(500, 28), letterSpacing: 0, color: T.mut}}><Ico I={I} />{fmtCount(v)}</div>
  ));
  return (
    <div style={{...pop(prog(c, d.atT ?? 0)), width: 880, background: T.bg, borderRadius: 34, border: `1.5px solid ${T.line}`,
      padding: '30px 36px 26px', boxShadow: c.th.shadow, boxSizing: 'border-box', textAlign: 'left', fontFamily: CAPTION_FONT}}>
      {pf === 'reddit' ? (
        <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16}}>
          <div style={{width: 52, height: 52, borderRadius: 99, background: T.accent, display: 'grid', placeItems: 'center'}}>
            <Ph.RedditLogo size={34} color="#fff" weight="fill" />
          </div>
          <div style={{...font(700, 28), letterSpacing: 0, color: T.ink}}>{d.community ?? 'r/community'}</div>
          <div style={{...font(500, 26), letterSpacing: 0, color: T.mut}}>· {d.time ?? '5h'} · {d.handle ?? 'u/user'}</div>
        </div>
      ) : (
        <div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 18}}>
          <Avatar d={d} size={76} />
          <div style={{flex: 1, minWidth: 0}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <div style={{...font(800, 32, 1.15), letterSpacing: '-0.01em', color: T.ink}}>{d.name ?? d.handle}</div>
              {d.verified ? <Ph.SealCheck size={30} color={pf === 'x' ? '#1D9BF0' : T.accent} weight="fill" /> : null}
            </div>
            <div style={{...font(500, 26, 1.2), letterSpacing: 0, color: T.mut}}>
              {pf === 'linkedin' ? (d.headline ?? '') : `${d.handle ?? ''}${d.time ? ' · ' + d.time : ''}`}
            </div>
            {pf === 'linkedin' && d.time ? <div style={{...font(500, 24), letterSpacing: 0, color: T.mut}}>{d.time} · 🌐</div> : null}
          </div>
          {pf === 'x' ? <Ph.DotsThree size={34} color={T.mut} /> : null}
        </div>
      )}
      {d.title ? <div style={{...font(700, size + 6, 1.2), letterSpacing: '-0.01em', color: T.ink, marginBottom: 10}}>{d.title}</div> : null}
      <div style={{...font(500, size, 1.32), letterSpacing: '-0.01em', color: T.ink, whiteSpace: 'pre-wrap'}}>
        <ReadAlong text={d.text} hls={d.highlight} color={pf === 'reddit' ? T.accent : pf === 'threads' ? '#8C8C8C' : T.accent} size={size} />
      </div>
      <div style={{display: 'flex', justifyContent: pf === 'linkedin' ? 'flex-start' : 'space-between', gap: 40, marginTop: 24,
        paddingTop: 16, borderTop: pf === 'x' ? 'none' : `1.5px solid ${T.line}`}}>
        {pf === 'reddit' ? (
          <>
            {stat(Ph.ArrowFatUp, d.likes)}{stat(Ph.ChatCircle, d.comments)}{stat(Ph.ShareFat, d.reposts)}
          </>
        ) : pf === 'linkedin' ? (
          <>
            {stat(Ph.ThumbsUp, d.likes)}{stat(Ph.ChatText, d.comments)}{stat(Ph.Repeat, d.reposts)}
          </>
        ) : (
          <>
            {stat(Ph.ChatCircle, d.comments)}{stat(Ph.Repeat, d.reposts)}{stat(Ph.Heart, d.likes)}{stat(Ph.ChartBar, d.views)}
          </>
        )}
      </div>
    </div>
  );
};

/** Vest: izdavač (logo + ime + datum), naslov krupno; ključne reči naslova dobijaju highlight kad se izgovore. */
const News: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const hls: any[] = d.highlight ?? [];
  const head: string = d.headline;
  const size = head.length > 70 ? 50 : head.length > 45 ? 58 : 66;
  // Delovi naslova: obeleženi izrazi (sa `at`) postaju Highlight, ostalo običan tekst.
  type Seg = {t: string; at?: number; lead?: string; tail?: string};
  const segs: Seg[] = [];
  let rest = head;
  hls.map((h) => ({t: txt(h), at: at0(h, 0.6)})).forEach((h) => {
    const i = rest.toLowerCase().indexOf(h.t.toLowerCase());
    if (i < 0) return;
    if (i > 0) segs.push({t: rest.slice(0, i)});
    segs.push({t: rest.slice(i, i + h.t.length), at: h.at});
    rest = rest.slice(i + h.t.length);
  });
  if (rest) segs.push({t: rest});
  // Interpunkcija priljubljena uz istaknuti deo (navodnici, tačka) ide u isti red sa njim: istaknuti deo se ne prelama,
  // pa bi `.”` inače pao sam u novi red (test 22.11., citat Sixth Tone)
  segs.forEach((sg, i) => {
    if (typeof sg.at !== 'number') return;
    const nx = segs[i + 1], pv = segs[i - 1];
    const tail = nx && typeof nx.at !== 'number' ? (nx.t.match(/^[^\s\w]+/) ?? [''])[0] : '';
    if (tail) { sg.tail = tail; nx.t = nx.t.slice(tail.length); }
    const lead = pv && typeof pv.at !== 'number' ? (pv.t.match(/[^\s\w]+$/) ?? [''])[0] : '';
    if (lead) { sg.lead = lead; pv.t = pv.t.slice(0, -lead.length); }
  });
  const hlSeg = (sg: Seg, i: number, sz: number) => (
    <Highlight key={i} at={sg.at as number} size={sz}><span>{sg.lead}{sg.t}{sg.tail}</span></Highlight>
  );
  if (d.layout === 'center') {
    // Jedna rečenica sa stranice (CCC 22.11., test v7 s14): bez telefona i prozora, krupno u sredini, istaknut deo u
    // boji brenda; iznad čip izvora (favicon + domen) da tekst ne stoji sam (principles.md 57, 69).
    const big = head.length > 70 ? 62 : head.length > 45 ? 72 : 84;
    const ck = prog(c, d.atT ?? 0), hk = prog(c, (d.atT ?? 0) + MOTION.stagger);
    // Dynamic scena 4 (d.group): rečenica + titl su jedna grupa u sredini ekrana; titl odmah ispod (principles.md 65, 67)
    // istaknut deo (Highlight) se ne prelama: računa se kao jedna celina, kao što ga browser slaže
    const toks = segs.flatMap((sg) => (typeof sg.at === 'number' ? [`${sg.lead ?? ''}${sg.t.trim()}${sg.tail ?? ''}`] : sg.t.split(/\s+/).filter(Boolean)));
    let nl = 1, curW = 0;
    const sp = textW(' ', 800, big);
    for (const tk of toks) {
      const ww = textW(tk, 800, big) + 16;
      if (curW > 0 && curW + sp + ww > 900) { nl += 1; curW = ww; } else curW += (curW > 0 ? sp : 0) + ww;
    }
    const H = 70 + 34 + nl * big * 1.12;
    const lift = 0;  // bez titla ispod (principles.md 73): rečenica sama u sredini
    if (d.group && fitReport.stageTop >= 0) fitReport.bottom = fitReport.stageTop + 480 - lift + H / 2;
    return (
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34,
        padding: `0 0 ${2 * lift}px`, boxSizing: 'border-box'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px 12px 14px', borderRadius: 999,
          background: c.th.glassStrong, boxShadow: c.th.shadow, ...pop(ck, 24)}}>
          {d.logo?.src ? <div style={{width: 46, height: 46, borderRadius: 12, overflow: 'hidden', background: '#fff', display: 'grid', placeItems: 'center'}}>
            <Img src={staticFile(d.logo.src)} style={{width: 38, height: 38, objectFit: 'contain'}} /></div> : null}
          <div style={{...font(700, 32), color: c.th.ink}}>{d.outlet}</div>
        </div>
        <div style={{...font(800, big, 1.12), letterSpacing: '-0.03em', color: c.th.ink, textAlign: 'center', maxWidth: 900, ...pop(hk, 24)}}>
          {segs.map((sg, i) => typeof sg.at === 'number' ? hlSeg(sg, i, big) : <span key={i}>{sg.t}</span>)}
        </div>
      </div>
    );
  }
  return (
    <Glass glow={0.3} strong style={{...pop(prog(c, d.atT ?? 0)), width: 880, padding: '34px 40px 40px'}}>
      {d.image?.src ? (
        <div style={{height: 240, borderRadius: 18, overflow: 'hidden', marginBottom: 26}}>
          <Img src={staticFile(d.image.src)} style={{width: '100%', height: '100%', objectFit: 'cover',
            // lice u kadru: traka od 240 px se postavlja na lice (ne na sredinu slike, gde je često vrat)
            objectPosition: d.image.face && d.image.h ? `50% ${Math.round(Math.min(100, Math.max(0, (d.image.face.y + d.image.face.h * 0.3) / d.image.h * 100)))}%` : '50% 40%',
            transform: `scale(${1 + 0.05 * ease(c.t, 0, Math.max(1, c.dur))})`, transformOrigin: '50% 35%'}} />
        </div>
      ) : null}
      <div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 22}}>
        {d.logo?.src ? <LogoPlate f={d.logo} size={64} /> : null}
        <div style={{...font(800, 34), color: c.th.ink}}>{d.outlet}</div>
        {d.date ? <div style={{...font(600, 30), color: c.th.mut}}>· {d.date}</div> : null}
      </div>
      <div style={{...font(800, size, 1.14), letterSpacing: '-0.03em', color: c.th.ink, textAlign: 'left'}}>
        {segs.map((sg, i) => typeof sg.at === 'number'
          ? <Highlight key={i} at={sg.at} size={size}><span>{sg.t}</span></Highlight>
          : <span key={i}>{sg.t}</span>)}
      </div>
    </Glass>
  );
};

// ------------------------------------------------------------------ KIT DOKAZA (faza 2, PLAN §29.8; principles.md 74, 80)
// Mali pravi dokazi koji staju ispod titla (Dynamic scena 1) i na pozornicu (Split, scena 2/3). Brojevi su uvek istiniti:
// dolaze iz plana (klijentovi fajlovi, linkovi, izgovoreno). Ulaz = bloom (75).

/** Avatar: slika (file) ili inicijal u krugu; `ring` = IG gradijent prsten. */
const KitAvatar: React.FC<{f?: any; name?: string; size: number; ring?: boolean; tone?: string}> = ({f, name, size, ring, tone}) => {
  const c = useC();
  const src = f?.src;
  const inner = (
    <div style={{width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: tone ?? '#2A2D35',
      display: 'grid', placeItems: 'center', border: ring ? `${Math.max(3, size * 0.035)}px solid ${c.th.dark ? '#0E0F12' : '#FFFFFF'}` : undefined, boxSizing: 'border-box'}}>
      {src && isLogo(f) ? <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'contain', padding: size * 0.18,
          boxSizing: 'border-box', background: '#FFFFFF'}} />  /* logo se nikad ne seče (principle 8) */
        : src ? <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: f.face && f.h ? facePos(f, size, size) : '50% 35%'}} />
        : <span style={{...font(800, size * 0.4, 1), color: '#FFFFFF'}}>{String(name ?? '?').replace('@', '').slice(0, 1).toUpperCase()}</span>}
    </div>
  );
  return ring ? (
    <div style={{width: size, height: size, borderRadius: '50%', padding: Math.max(3, size * 0.04), boxSizing: 'border-box', flex: 'none',
      background: 'conic-gradient(from 210deg, #FEDA75, #FA7E1E, #D62976, #962FBF, #4F5BD5, #FEDA75)'}}>{inner}</div>
  ) : <div style={{width: size, height: size, flex: 'none'}}>{inner}</div>;
};

/** CTA polje za komentar (reference: 13 od 20): avatar, tamna pilula, ključna reč se kuca verzalom, ljubičasto dugme;
 *  prvo slovo +0.32 s, cela reč do +0.6 s posle reči "comment"; ostaje do poslednjeg frejma. */
const CommentField: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  // samostalno u gornjoj polovini (nije kartica uz titl): skoro cela širina, da kadar nije poluprazan
  const z = useContext(AnchorCtx) ? 1 : 1.18, px = (n: number) => Math.round(n * z);
  const kw = String(d.text ?? '').toUpperCase();
  const at = at0(d, 0);
  const t0 = at + 0.32, per = Math.min(0.12, 0.28 / Math.max(1, kw.length - 1));
  const shown = kw.slice(0, Math.max(0, Math.min(kw.length, Math.floor((c.t - t0) / per) + 1)));
  const caret = c.t >= at && Math.floor(c.t * 2.2) % 2 === 0 && shown.length < kw.length + 1;
  const sendK = ease(c.t, t0 + per * kw.length + 0.1, 0.25);
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: px(20), ...pop(prog(c, 0))}}>
      {/* polje je tu od prvog frejma (test 56.8 s: 1 s prazno); na reč se samo kuca */}
      {/* komentar piše neko drugi, nikad govornik ni klijent (principles.md 121) */}
      <KitAvatar f={{src: `kit/faces/${String(1 + [...kw].reduce((a, q) => a + q.charCodeAt(0), 0) % 30).padStart(2, '0')}.jpg`}} size={px(96)} />
      <div style={{width: px(640), height: px(104), borderRadius: 999, background: c.th.dark ? 'rgba(30,32,38,0.92)' : 'rgba(20,22,28,0.88)',
        border: '1.5px solid rgba(255,255,255,0.14)', boxShadow: '0 18px 44px rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center',
        padding: '0 14px 0 36px', boxSizing: 'border-box', gap: 12}}>
        <div style={{flex: 1, minWidth: 0, height: px(64), display: 'flex', alignItems: 'center', ...font(800, px(50), 1), color: '#FFFFFF',
          letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden'}}>
          {/* flex red: kursor i tekst su stavke reda, pa linija nikad ne preraste polje (geometrija: "Add a comment…" overflow) */}
          {shown || <span style={{color: 'rgba(255,255,255,0.4)', ...font(500, px(34), 1)}}>{tr('Add a comment…')}</span>}
          {caret ? <span style={{display: 'block', flex: 'none', width: 4, height: px(48), marginLeft: 4, background: '#FFFFFF'}} /> : null}
        </div>
        <div style={{width: px(76), height: px(76), borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none',
          background: `rgba(124, 92, 255, ${0.45 + 0.55 * sendK})`, boxShadow: sendK > 0.5 ? '0 0 24px rgba(124,92,255,0.6)' : undefined}}>
          <Ph.ArrowUp size={px(38)} weight="bold" color="#FFFFFF" />
        </div>
      </div>
    </div>
  );
};

/** Follow kartica (reference: R07, R13, R16): avatar(i), ime + plava kvačica, domen, "Follow" postaje "Following". */
/**
 * Stepenice od pravih slika (CCC 24.11., test 1:20, principles.md 100) — umesto ikonica koje se spajaju:
 * osnova (logo/foto subjekta) dole levo, pa se na reč penju stepenice sa PRAVIM slikama iz priče (svaka na svom
 * gazištu), na `top` poslednja zasija i gore levo izađe poenta ("Next level"). Stepenice koje tek dolaze su obrisi (97).
 * data: {base: {file, label}, steps: [{file, label, at}] 2–3, top: {text, at}}
 */
const Climb: React.FC<{d: any; height: number}> = ({d, height}) => {
  const c = useC();
  const cols: any[] = [d.base, ...(d.steps ?? [])].filter(Boolean).slice(0, 4);
  const n = cols.length;
  const X0 = 90, WZ = 900, floor = Math.min(height - 110, 845), rise = Math.min(135, (floor - 470) / Math.max(1, n - 1));
  const colW = WZ / n, tile = Math.min(200, colW - 26);
  const times = cols.map((x, i) => (i === 0 ? 0 : beat(c, x, i, n)));
  const topAt = d.top ? at0(d.top, times[n - 1] + 0.8) : null;
  const glow = topAt !== null ? ease(c.t, topAt, 0.6) : 0;
  const tread = (i: number) => floor - i * rise;
  // obris stepenica: crta se deo po deo, kako stepenice stižu
  let path = `M ${X0} ${floor + 40}`;
  cols.forEach((_, i) => {
    const xl = X0 + colW * i, xr = X0 + colW * (i + 1);
    path += ` L ${xl} ${tread(i)} L ${xr} ${tread(i)}`;
    if (i < n - 1) path += ` L ${xr} ${tread(i + 1)}`;
  });
  path += ` L ${X0 + WZ} ${floor + 40} Z`;
  const shown = cols.reduce((a, _, i) => a + ease(c.t, times[i], 0.5), 0) / n;
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <svg width={1080} height={height} style={{position: 'absolute', left: 0, top: 0}}>
        <defs>
          <linearGradient id="climbFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.acc} stopOpacity={0.22} />
            <stop offset="100%" stopColor={c.acc} stopOpacity={0.02} />
          </linearGradient>
          <clipPath id="climbReveal"><rect x={0} y={0} width={X0 + WZ * shown + 2} height={height} /></clipPath>
        </defs>
        <path d={path} fill="url(#climbFill)" stroke={rgba(c.th.ink, 0.12)} strokeWidth={2} strokeDasharray="10 10" />
        <path d={path} fill="none" stroke={c.acc} strokeWidth={6} strokeLinejoin="round" clipPath="url(#climbReveal)" />
      </svg>
      {cols.map((x, i) => {
        const k = prog(c, times[i]);
        const cx = X0 + colW * (i + 0.5), top = tread(i) - 14 - tile;
        const last = i === n - 1;
        const ghost = 1 - Math.min(1, (pop(k).opacity as number) * 1.4);
        return (
          <React.Fragment key={i}>
            {ghost > 0.01 && times[i] > 0.05 ? (
              <div style={{position: 'absolute', left: cx - tile / 2, top, width: tile, height: tile, boxSizing: 'border-box', borderRadius: 26,
                border: `3px dashed ${rgba(c.th.ink, 0.2)}`, background: rgba(c.th.ink, 0.03), opacity: ghost}} />
            ) : null}
            <div style={{position: 'absolute', left: cx - tile / 2, top, width: tile, height: tile, borderRadius: 26, overflow: 'hidden',
              background: '#16181D', ...pop(k),
              boxShadow: last && glow > 0 ? `0 0 0 ${5 * glow}px ${c.acc}, 0 0 ${60 * glow}px ${rgba(c.acc, 0.6)}` : '0 18px 40px rgba(0,0,0,0.35)'}}>
              {x?.src ? (x.mkind === 'video' || /\.(mp4|mov|webm)$/i.test(x.src)
                ? <Vid src={staticFile(x.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                : <Img src={staticFile(x.src)} style={{width: '100%', height: '100%', objectFit: x.alpha ? 'contain' : 'cover',
                    background: x.alpha ? '#FFFFFF' : undefined, padding: x.alpha ? 26 : 0, boxSizing: 'border-box'}} />) : null}
              {txt(x?.label ?? x) ? (
                <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: '26px 10px 10px', textAlign: 'center',
                  background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.78) 70%)', ...font(800, 26, 1.1), color: '#FFFFFF'}}>
                  {txt(x?.label ?? x)}</div>
              ) : null}
            </div>
          </React.Fragment>
        );
      })}
      {d.top ? (
        <div style={{position: 'absolute', left: X0, top: Math.max(255, tread(n - 1) - tile - 10), display: 'flex', alignItems: 'center', gap: 16,
          ...pop(prog(c, topAt ?? 0))}}>
          <div style={{width: 76, height: 76, borderRadius: 22, background: c.acc, display: 'grid', placeItems: 'center',
            boxShadow: `0 0 34px ${rgba(c.acc, 0.6)}`}}><Ph.ArrowUpRight size={46} weight="bold" color={onAccent(c.acc)} /></div>
          <div style={{...font(900, 64, 1), color: c.th.ink, letterSpacing: '-0.03em'}}>{txt(d.top)}</div>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Follow CTA kao na platformi (CCC 24.11., test 1:23, principles.md 99): bez profilne, samo pravo dugme Follow
 * (Instagram plavo / TikTok crveno) — ulazi odmah, prst dolazi i dodirne ga na reč "follow", dugme se utisne, talas
 * dodira, pa postaje "Following" (sivo, kao u aplikaciji). Ispod opciono kratko `sub` (o čemu je nalog).
 */
const FollowTap: React.FC<{d: any; big?: boolean}> = ({d, big}) => {
  const c = useC();
  // gornja polovina (Split, scena 2/4): krupnije dugme (principles.md 97, test-24-10: 10 % pozornice); ispod titla ostaje kartica
  const Z = big ? 1.5 : 1;
  const at = Math.max(0.45, at0(d, 0.6));
  const tt = d.platform === 'tiktok';
  const blue = tt ? '#FE2C55' : '#0095F6';
  const k = prog(c, 0);
  const tap = at + 0.05;
  const press = Math.sin(Math.PI * Math.min(1, Math.max(0, (c.t - tap) / 0.22)));  // utisak 0 → 1 → 0
  const done = ease(c.t, tap + 0.12, 0.2);
  const ring = Math.max(0, Math.min(1, (c.t - tap) / 0.5));
  // prst: dolazi odozdo desno ~0.5 s pre dodira, posle dodira se malo odmakne
  const inF = ease(c.t, tap - 0.55, 0.5, Easing.bezier(0.2, 0.9, 0.25, 1));
  const outF = ease(c.t, tap + 0.25, 0.4);
  const fx = (70 + (1 - inF) * 160 + outF * 40) * Z, fy = (34 + (1 - inF) * 150 + outF * 50) * Z;
  const W = 520 * Z, H = 112 * Z;
  const bg = done > 0.5 ? (tt ? '#F1F1F2' : '#EFEFEF') : blue;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, ...pop(k)}}>
      <div style={{position: 'relative', width: W, height: H}}>
        {ring > 0 && ring < 1 ? (
          <div style={{position: 'absolute', left: W / 2 + 60 * Z - 90 * Z * (1 + ring), top: H / 2 - 90 * Z * (1 + ring) * 0.62, width: 180 * Z * (1 + ring),
            height: 180 * Z * (1 + ring) * 0.62, borderRadius: 999, border: `4px solid ${rgba(blue, 0.55 * (1 - ring))}`}} />
        ) : null}
        <div style={{position: 'absolute', inset: 0, borderRadius: tt ? 8 : 16, background: bg, display: 'flex', alignItems: 'center',
          justifyContent: 'center', gap: 14, transform: `scale(${1 - 0.06 * press})`,
          boxShadow: done > 0.5 ? '0 14px 34px rgba(0,0,0,0.22)' : `0 16px 40px ${rgba(blue, 0.45)}`}}>
          <span style={{...font(800, 54 * Z, 1), color: done > 0.5 ? '#0B0D12' : '#FFFFFF', letterSpacing: '-0.01em'}}>
            {done > 0.5 ? tr('Following') : tr('Follow')}</span>
          {done > 0.5 ? <Ph.CaretDown size={40 * Z} weight="bold" color="#0B0D12" /> : null}
        </div>
        {/* prst (beli krug dodira + senka), kao snimak ekrana telefona */}
        {inF > 0.01 && outF < 0.99 ? (
          <div style={{position: 'absolute', left: W / 2 + fx - 34, top: H / 2 + fy - 34, width: 68, height: 68, borderRadius: 99,
            background: 'rgba(255,255,255,0.92)', border: '3px solid rgba(0,0,0,0.12)', boxShadow: '0 10px 26px rgba(0,0,0,0.35)',
            transform: `scale(${1 - 0.18 * press})`, opacity: Math.min(1, inF * 1.5) * (1 - outF)}} />
        ) : null}
      </div>
      {d.sub ? <div style={{...font(700, 40 * (big ? 1.25 : 1), 1.15), color: c.th.ink, textAlign: 'center', maxWidth: 620 * Z, textShadow: '0 2px 14px rgba(0,0,0,0.45)'}}>{txt(d.sub)}</div> : null}
    </div>
  );
};

const FollowCard: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const at = at0(d, 0);
  const k = prog(c, at);
  const done = ease(c.t, at + 0.7, 0.25);
  const avs: any[] = (d.avatars ?? (d.avatar ? [d.avatar] : [])).slice(0, 2);
  return (
    <div style={{width: 440, borderRadius: 34, background: '#FFFFFF', padding: '38px 30px 30px', boxSizing: 'border-box', display: 'flex',
      flexDirection: 'column', alignItems: 'center', gap: 16, boxShadow: '0 30px 70px rgba(0,0,0,0.4)', ...pop(k)}}>
      <div style={{display: 'flex'}}>
        {(avs.length ? avs : [null]).map((f, i) => (
          <div key={i} style={{marginLeft: i ? -34 : 0, borderRadius: '50%', border: '6px solid #FFFFFF'}}>
            <KitAvatar f={f} name={d.name} size={avs.length > 1 ? 150 : 170} />
          </div>
        ))}
      </div>
      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
        <span style={{...font(800, 40, 1.1), color: '#0B0D12'}}>{txt(d.name)}</span>
        {d.verified !== false ? <Ph.SealCheck size={36} weight="fill" color="#1D9BF0" /> : null}
      </div>
      {d.domain || d.handle ? <div style={{...font(600, 28, 1.1), color: '#6B7280'}}>{txt(d.domain ?? d.handle)}</div> : null}
      <div style={{marginTop: 8, width: '100%', height: 78, borderRadius: 18, display: 'grid', placeItems: 'center',
        background: done > 0.5 ? '#E5E7EB' : '#7C5CFF', ...font(800, 34, 1), color: done > 0.5 ? '#111827' : '#FFFFFF'}}>
        {done > 0.5 ? tr('Following') : tr('Follow')}
      </div>
    </div>
  );
};

/** Pravi reelovi sa brojem pregleda (reference: 12 od 20): red ili 2×2; svaka sličica na svoju reč; broj može da se
 *  zameni na reč (`views: [{value, at}, {value, at}]`, isti objekti, novi brojevi). */
const Reels: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const its: any[] = (d.items ?? []).slice(0, 6);
  const n = Math.max(1, its.length);
  const grid = d.layout === 'grid' || n === 4;
  const cols = grid ? 2 : Math.min(3, n);
  const w = grid ? 300 : n === 1 ? 400 : n === 2 ? 340 : 270, h = Math.round(w * 16 / 9);
  const viewsAt = (x: any): string => {
    const v = x?.views;
    if (Array.isArray(v)) {
      // nova vrednost se vrti od stare (zvuk "pregledi se vrte" je ranije išao bez vrćenja)
      let cur = txt(v[0]?.value ?? v[0]), prev = cur, at = -1;
      v.forEach((q: any) => { if (typeof q?.atT === 'number' && c.t >= q.atT) { prev = cur; cur = txt(q.value ?? q); at = q.atT; } });
      return at >= 0 && prev !== cur ? countBetween(prev, cur, counterK(c.t, at)) : cur;
    }
    return txt(v);
  };
  return (
    <div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${w}px)`, gap: grid ? 18 : 22}}>
      {its.map((x, i) => {
        const tIn = beat(c, x, i, n);
        const v = viewsAt(x);
        const swapK = Array.isArray(x?.views) ? Math.max(0, ...x.views.slice(1).map((q: any) => (typeof q?.atT === 'number'
          ? 1 - Math.min(1, Math.abs(c.t - q.atT) / 0.18) : 0))) : 0;
        return (
          <div key={i} style={{position: 'relative', width: w, height: h, borderRadius: 18, overflow: 'hidden', background: '#16181D',
            boxShadow: '0 20px 50px rgba(0,0,0,0.45)', ...pop(prog(c, tIn))}}>
            {x?.src ? (x.mkind === 'video' || /\.(mp4|mov|webm)$/i.test(x.src)
              ? <Vid src={staticFile(x.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
              : <Img src={staticFile(x.src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: x.face && x.h ? facePos(x, w, h) : '50% 35%'}} />)
              : <div style={{position: 'absolute', inset: 0, background: `linear-gradient(160deg, ${rgba(c.acc, 0.55)}, #1B1D24 70%)`}} />}
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', background: 'linear-gradient(0deg, rgba(0,0,0,0.75), rgba(0,0,0,0))'}} />
            {v ? (
              <div style={{position: 'absolute', left: 16, bottom: 16, display: 'flex', alignItems: 'center', gap: 8,
                ...font(800, w >= 300 ? 40 : 34, 1), color: '#FFFFFF', filter: swapK > 0.01 ? `brightness(${1 + 1.2 * swapK})` : undefined}}>
                <Ph.Eye size={w >= 300 ? 38 : 32} weight="bold" color="#FFFFFF" />{v}
              </div>
            ) : null}
            {x?.label ? <div style={{position: 'absolute', left: 16, top: 16, right: 16, ...font(700, 26, 1.15), color: '#FFFFFF'}}>{txt(x.label)}</div> : null}
          </div>
        );
      })}
    </div>
  );
};

/** Instagram header kao kartica (reference: 7 od 20): avatar sa IG prstenom, ime, objave / pratioci / prate; pratioci
 *  broje od `from` do vrednosti za ~1.8 s (sporo pa brzo) i staju tačno na izgovorenom broju. */
const IgHeader: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const f = d.followers ?? {};
  const target = txt(typeof f === 'object' ? (f.value ?? f.to ?? '') : f);
  const fat = typeof f === 'object' && typeof f.atT === 'number' ? f.atT : at0(d, 0.3);
  // brojač vidljiv od prvog frejma, isto trajanje kao njegov zvuk; i u zameni okvira (test s06: zvuk bez vrćenja)
  const k = counterK(c.t, fat);
  const counting = k > 0.001 && k < 0.999;
  const solo = !txt(d.posts) && !txt(d.following);  // samo pratioci: broj je glavna stvar na kartici
  const stat = (v: any, l: string, live?: boolean) => (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: solo ? 'flex-start' : 'center', gap: solo ? 8 : 4}}>
      <span style={{...font(800, solo ? 72 : 44, 1), color: c.th.dark ? '#FFFFFF' : '#0B0D12', fontVariantNumeric: 'tabular-nums',
        padding: live && counting ? '4px 12px' : 0, borderRadius: 12, background: live && counting ? rgba(c.acc, 0.25) : 'transparent'}}>
        {live ? (typeof f === 'object' && f.from ? countBetween(txt(f.from), target, k) : countUp(target, k)) : txt(v)}</span>
      <span style={{...font(600, 26, 1), color: c.th.mut}}>{tr(l)}</span>
    </div>
  );
  return (
    <Glass strong r={34} style={{width: 840, padding: '30px 36px', ...pop(prog(c, at0(d, 0)))}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 30}}>
        <KitAvatar f={d.avatar} name={d.handle} size={150} ring />
        <div style={{flex: 1, minWidth: 0}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14}}>
            <span style={{...font(800, 38, 1.1), color: c.th.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{txt(d.handle)}</span>
            {d.verified ? <Ph.SealCheck size={32} weight="fill" color="#1D9BF0" /> : null}
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', gap: 16}}>
            {txt(d.posts) ? stat(d.posts, 'posts') : null}{stat('', 'followers', true)}{txt(d.following) ? stat(d.following, 'following') : null}
          </div>
        </div>
      </div>
    </Glass>
  );
};

/** Stripe uplate (reference: 6 od 20): bele kartice, iznos levo, zelena "Succeeded" desno, detalji zamućeni (privatnost);
 *  ulaze odozgo nadole na svoje reči (ili jedna za drugom, stagger). */
const Payments: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const its: any[] = (d.items ?? []).slice(0, 4);
  const n = Math.max(1, its.length);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16, width: 820}}>
      {its.map((x, i) => (
        <div key={i} style={{height: 150, borderRadius: 26, background: '#FFFFFF', boxShadow: '0 18px 44px rgba(0,0,0,0.35)', display: 'flex',
          alignItems: 'center', padding: '0 34px', boxSizing: 'border-box', gap: 22, ...pop(prog(c, beat(c, x, i, n)))}}>
          <div style={{width: 64, height: 64, borderRadius: 18, background: '#635BFF', display: 'grid', placeItems: 'center', flex: 'none'}}>
            <Ph.CurrencyDollarSimple size={38} weight="bold" color="#FFFFFF" /></div>
          <div style={{flex: 1, minWidth: 0}}>
            <div style={{...font(800, 52, 1.05), color: '#0B0D12', fontVariantNumeric: 'tabular-nums'}}>{txt(x?.amount ?? x)}</div>
            <div style={{display: 'flex', gap: 10, marginTop: 10, filter: 'blur(5px)'}}>
              <div style={{width: 170, height: 16, borderRadius: 8, background: '#C9CDD6'}} />
              <div style={{width: 110, height: 16, borderRadius: 8, background: '#DCDFE6'}} />
            </div>
          </div>
          <div style={{padding: '10px 18px', borderRadius: 12, background: '#D7F7C2', ...font(800, 28, 1), color: '#006908',
            display: 'flex', alignItems: 'center', gap: 8}}>{txt(x?.status) || tr('Succeeded')}<Check size={26} color="#006908" strokeWidth={3} /></div>
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ KIT DOKAZA, drugi talas (PLAN §29.9; reference R04–R20)

/** Balance (Stripe / banka) kartica: sivi naziv, veliki iznos broji do izgovorenog broja, opciono lice klijenta. */
const Balance: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const at = at0(d, 0.3);
  const k = counterK(c.t, at);  // isto trajanje kao zvuk brojača (motion.ts)
  return (
    <div style={{width: 720, borderRadius: 28, background: '#FFFFFF', padding: '30px 36px', boxSizing: 'border-box', display: 'flex',
      alignItems: 'center', gap: 28, boxShadow: '0 24px 60px rgba(0,0,0,0.4)', ...pop(prog(c, 0))}}>
      {d.avatar ? <KitAvatar f={d.avatar} name={d.name} size={120} /> : null}
      <div style={{flex: 1, minWidth: 0}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, ...font(600, 30, 1.1), color: '#6B7280'}}>
          {txt(d.label) || tr('Balance · Last Month')}<Ph.Eye size={28} color="#9CA3AF" /></div>
        <div style={{...font(800, 82, 1.05), color: '#1B2A9E', marginTop: 8, fontVariantNumeric: 'tabular-nums'}}>
          {d.from ? countBetween(txt(d.from), txt(d.value), k) : countUp(txt(d.value), k)}</div>
      </div>
    </div>
  );
};

/** Smena pravih profila (reference: R01, R04, R08, R13): `cuts` = jedan header po jedan na reč (bljesak), `list` = lista
 *  redova sa istaknutim brojem pratilaca (ostalo utišano). */
const Profiles: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const its: any[] = (d.items ?? []).slice(0, 6);
  const n = Math.max(1, its.length);
  if (d.mode === 'list') {
    return (
      <Glass strong r={30} style={{width: 860, padding: '18px 26px', ...pop(prog(c, 0))}}>
        {its.map((x, i) => {
          const tIn = beat(c, x, i, n);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 22, padding: '14px 0', borderTop: i ? `1px solid ${c.th.line}` : undefined,
              ...pop(prog(c, tIn))}}>
              <KitAvatar f={x.avatar} name={x.handle} size={84} ring />
              <div style={{flex: 1, ...font(700, 36, 1.1), color: c.th.mut, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{txt(x.handle)}</div>
              <div style={{...font(800, 44, 1), color: c.th.ink, padding: '6px 14px', borderRadius: 12, background: rgba(c.acc, 0.22),
                fontVariantNumeric: 'tabular-nums'}}>{txt(x.followers)}</div>
            </div>
          );
        })}
      </Glass>
    );
  }
  // cuts: jedan header na ekranu, smena na reč (ili ravnomerno), kratak bljesak pri zameni
  const times = its.map((x, i) => (typeof x?.atT === 'number' ? x.atT : (i * c.dur) / n));
  let cur = 0;
  times.forEach((tt, i) => { if (c.t >= tt - 0.02) cur = i; });
  const flash = 1 - Math.min(1, (c.t - times[cur]) / 0.18);
  const x = its[cur] ?? {};
  return (
    <div style={{filter: cur > 0 && flash > 0 ? `brightness(${1 + 0.7 * flash})` : undefined}}>
      <IgHeader d={{handle: x.handle, avatar: x.avatar, posts: x.posts ?? '', following: x.following ?? '', verified: x.verified,
        followers: {value: txt(x.followers), atT: -10}}} />
    </div>
  );
};

/** Outlier grid (reference: R08, R11, R13): mreža pravih objava utišana, outlier-i obojeni zeleno sa "4x". */
const Outliers: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const its: any[] = (d.items ?? []).slice(0, 9);
  // mreža staje u zonu (principles.md 60): visina pločice iz broja redova
  const cols = 3, rows = Math.ceil(Math.max(its.length, 6) / cols);
  const h = Math.min(360, Math.floor((ZONE.h - 50 - (rows - 1) * 8) / rows)), w = Math.round(h * 3 / 4);
  const outs: any[] = d.outliers ?? [];
  const dim = ease(c.t, Math.min(0.5, ...outs.map((o) => (typeof o?.atT === 'number' ? o.atT - 0.2 : 0.4))), 0.3);
  return (
    <div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${w}px)`, gap: 8, ...pop(prog(c, 0))}}>
      {Array.from({length: Math.max(its.length, 6)}, (_, i) => {
        const x = its[i] ?? {};
        const o = outs.find((q) => Number(q?.index) === i);
        const ok = o ? ease(c.t, typeof o.atT === 'number' ? o.atT : 0.6, 0.3) : 0;
        return (
          <div key={i} style={{position: 'relative', width: w, height: h, borderRadius: 8, overflow: 'hidden', background: '#20232A'}}>
            {x.src ? <Img src={staticFile(x.src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
              : <div style={{position: 'absolute', inset: 0, background: `linear-gradient(160deg, #2C3038, #16181D)`}} />}
            <div style={{position: 'absolute', inset: 0, background: `rgba(0,0,0,${o ? 0.6 * dim * (1 - ok) : 0.6 * dim})`}} />
            {/* tamni sloj ispod zelenog: i na beloj objavi se beli natpis čita */}
            {o ? <div style={{position: 'absolute', inset: 0, background: `rgba(6,40,10,${0.62 * ok})`}} /> : null}
            {o ? <div style={{position: 'absolute', inset: 0, background: `rgba(57,255,58,${0.3 * ok})`}} /> : null}
            {o && ok > 0 ? (
              <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                ...bloomStyle(ok)}}>
                <div style={{...font(900, 96, 1), color: '#FFFFFF', textShadow: '0 4px 20px rgba(0,0,0,0.5)'}}>{txt(o.label) || '4x'}</div>
                {x.views ? <div style={{display: 'flex', alignItems: 'center', gap: 6, ...font(800, 30, 1), color: '#FFFFFF', marginTop: 8}}>
                  <Ph.Eye size={28} weight="bold" color="#FFFFFF" />{txt(x.views)}</div> : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/** Nedeljni kalendar (reference: R20, R08, R04): termini na pravim danima; prazan termin = zelen isprekidan okvir,
 *  popunjen = blok u boji sa belim obodom i sjajem, na svoju reč (broj pretvoren u prostor). */
const Calendar: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const days: string[] = (d.days ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((s) => tr(s))).slice(0, 7);
  const slots: any[] = (d.slots ?? []).slice(0, 10);
  const W = 880, colW = (W - 70) / days.length, H = 520, top = 70;
  const hour = (s: any) => { const m = String(s ?? '').match(/(\d+)(?::(\d+))?\s*(am|pm)?/i); if (!m) return 9;
    let h = +m[1] % 12; if ((m[3] || '').toLowerCase() === 'pm') h += 12; else if (!m[3] && h < 7) h += 12; return h + (+(m[2] || 0)) / 60; };
  const h0 = 8, h1 = 20, y = (hh: number) => top + ((Math.min(h1, Math.max(h0, hh)) - h0) / (h1 - h0)) * (H - top - 10);
  return (
    <Glass strong r={30} style={{width: W, height: H, position: 'relative', ...pop(prog(c, 0))}}>
      {days.map((dn, i) => (
        <div key={i} style={{position: 'absolute', left: 60 + i * colW, top: 18, width: colW, textAlign: 'center', ...font(700, 28, 1), color: c.th.mut}}>{dn}</div>
      ))}
      {[9, 12, 15, 18].map((hh) => (
        <React.Fragment key={hh}>
          <div style={{position: 'absolute', left: 8, top: y(hh) - 12, ...font(600, 20, 1), color: c.th.mut}}>{hh > 12 ? `${hh - 12}pm` : `${hh}${hh === 12 ? 'pm' : 'am'}`}</div>
          <div style={{position: 'absolute', left: 60, right: 10, top: y(hh), height: 1, background: c.th.line}} />
        </React.Fragment>
      ))}
      {slots.map((x, i) => {
        const di = Math.max(0, days.findIndex((dn) => dn.toLowerCase().startsWith(String(x.day ?? '').slice(0, 3).toLowerCase())));
        const k = ease(c.t, typeof x?.atT === 'number' ? x.atT : 0.2 + i * 0.12, 0.25, Easing.bezier(0.34, 1.4, 0.64, 1));
        const yy = y(hour(x.start)), hh = Math.max(48, y(hour(x.end ?? hour(x.start) + 2)) - yy);
        const col = x.tone === 'bad' ? '#E5484D' : x.color ?? c.acc;
        const empty = x.empty === true;
        return (
          <div key={i} style={{position: 'absolute', left: 64 + di * colW, top: yy + 2, width: colW - 8, height: hh - 4, borderRadius: 14,
            boxSizing: 'border-box', opacity: Math.min(1, k * 2), transform: `scale(${0.9 + 0.1 * k})`,
            ...(empty ? {border: '4px dashed #3FA35A', background: 'rgba(63,163,90,0.10)'}
              : {background: col, border: '4px solid #FFFFFF', boxShadow: `0 0 20px ${rgba(col, 0.6)}`}),
            padding: 8, ...font(800, 22, 1.1), color: empty ? '#3FA35A' : onAccent(col), overflow: 'hidden'}}>{empty ? '' : txt(x.title)}</div>
        );
      })}
    </Glass>
  );
};

/** Definicija kao rečnik (reference: R09, R11): pojam bold sa ikonom zvučnika, rečenica ispod; izgovoreni deo dobija
 *  plavu pozadinu, ostalo utišano. */
const Define: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const text = String(d.text ?? '');
  const hls: any[] = d.highlight ?? [];
  const segs: {t: string; at?: number}[] = [];
  let rest = text;
  hls.map((h) => ({t: txt(h), at: at0(h, 0.6)})).forEach((h) => {
    const i = rest.toLowerCase().indexOf(h.t.toLowerCase());
    if (i < 0) return;
    if (i > 0) segs.push({t: rest.slice(0, i)});
    segs.push({t: rest.slice(i, i + h.t.length), at: h.at});
    rest = rest.slice(i + h.t.length);
  });
  if (rest) segs.push({t: rest});
  const anyOn = segs.some((sg) => typeof sg.at === 'number' && c.t >= sg.at);
  return (
    <div style={{width: 880, ...pop(prog(c, 0))}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 20}}>
        <div style={{width: 72, height: 72, borderRadius: 18, background: '#3B5BDB', display: 'grid', placeItems: 'center'}}>
          <Ph.SpeakerHigh size={42} weight="fill" color="#FFFFFF" /></div>
        <div style={{...font(800, 64, 1.05), color: c.th.ink}}>{txt(d.term)}</div>
      </div>
      <div style={{...font(700, 48, 1.3), textAlign: 'left'}}>
        {segs.map((sg, i) => {
          const on = typeof sg.at === 'number' ? ease(c.t, sg.at, 0.3) : 0;
          return <span key={i} style={{color: on > 0 ? '#FFFFFF' : anyOn ? rgba(c.th.dark ? '#FFFFFF' : '#000000', 0.32) : c.th.ink,
            background: on > 0 ? rgba('#3B5BDB', on) : 'transparent', borderRadius: 8, padding: on > 0 ? '0 6px' : 0,
            boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'} as React.CSSProperties}>{sg.t}</span>;
        })}
      </div>
    </div>
  );
};

/** Piramida publike (reference: R07, R09): ikonice ljudi u redovima; na reč se pali deo (belo, zeleno ili crveno). */
const Audience: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const total = Math.min(36, Math.max(3, Number(d.total) || 10));
  const rows: number[] = [];
  for (let r = 1, left = total; left > 0; r++) { rows.push(Math.min(r, left)); left -= r; }
  const lit: any[] = d.lit ?? [];
  const S = rows.length > 5 ? 58 : 84;
  let idx = 0;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: S * 0.18, ...pop(prog(c, 0))}}>
      {d.media?.src ? <div style={{width: 300, height: 400, borderRadius: 16, overflow: 'hidden', marginBottom: 20, boxShadow: '0 20px 50px rgba(0,0,0,0.45)'}}>
        <Img src={staticFile(d.media.src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /></div> : null}
      {rows.map((n, r) => (
        <div key={r} style={{display: 'flex', gap: S * 0.25}}>
          {Array.from({length: n}, () => {
            const i = idx++;
            let col = c.th.dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)', glow = 0;
            lit.forEach((l) => {
              const k = ease(c.t, typeof l?.atT === 'number' ? l.atT : 0.5, 0.25);
              if (k > 0 && i < Number(l.n)) {
                col = l.tone === 'good' ? '#22DD55' : l.tone === 'bad' ? '#FF4D4D' : '#FFFFFF'; glow = k;
              } else if (k > 0 && l.only) { col = c.th.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'; glow = 0; }
            });
            return <User key={i} size={S} color={col} fill={col} strokeWidth={1.5} style={{filter: glow ? `drop-shadow(0 0 ${14 * glow}px ${col})` : undefined}} />;
          })}
        </div>
      ))}
    </div>
  );
};

/** Kartica uloge (reference: R08, R14): fotografija levo, uloga u dva reda, zeleno dugme "Hire". */
/** Strelica kursora (desktop), bela sa tamnom ivicom i senkom. */
const Arrow: React.FC<{size?: number}> = ({size = 64}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{display: 'block', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.35))'}}>
    <path d="M4 2.5 L4 19.5 L8.6 15.3 L11.6 21.8 L14.6 20.4 L11.7 14 L18 14 Z" fill="#FFFFFF" stroke="#111111" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

const Hire: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  // kartica nije mirna slika (CCC 27.11., forbes v2 1:00, principles.md 108): kursor dolazi i klikne dugme na reč,
  // dugme se utisne i pređe u potvrđeno stanje (✓)
  const at = Math.max(0.7, at0(d, Math.min(1.3, c.dur * 0.45)));
  const k = ease(c.t, at, 0.25);
  const inC = ease(c.t, at - 0.65, 0.6, Easing.bezier(0.2, 0.9, 0.25, 1));
  const press = Math.sin(Math.PI * Math.min(1, Math.max(0, (c.t - at) / 0.22)));
  const done = c.t >= at + 0.12;
  const label = txt(d.button) || 'Hire';
  const shown = tr(done && label === 'Hire' ? 'Hired' : label);
  return (
    <Glass strong r={30} style={{width: 820, padding: '26px 30px', ...pop(prog(c, 0))}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26}}>
        <KitAvatar f={d.avatar ?? (d.src ? d : undefined)} name={d.role} size={150} />
        <div style={{flex: 1, minWidth: 0}}>
          <div style={{...font(800, 46, 1.1), color: c.th.ink}}>{txt(d.role)}</div>
          {d.sub ? <div style={{...font(600, 30, 1.2), color: c.th.mut, marginTop: 6}}>{txt(d.sub)}</div> : null}
        </div>
        <div style={{position: 'relative'}}>
          <div style={{padding: '16px 30px', borderRadius: 16, background: done ? '#16A34A' : '#22C55E', ...font(800, 36, 1), color: '#FFFFFF',
            display: 'flex', alignItems: 'center', gap: 10, transform: `scale(${(1 - 0.08 * press) * (1 + 0.06 * Math.sin(Math.PI * Math.min(1, k)) * (done ? 1 : 0))})`,
            boxShadow: k > 0 ? `0 0 ${24 * k}px rgba(34,197,94,0.6)` : undefined}}>
            {done ? <Ph.Check size={34} weight="bold" color="#FFFFFF" /> : null}{shown}</div>
          {/* kursor: odozdo desno ka dugmetu, posle klika ostaje uz njega */}
          <div style={{position: 'absolute', left: '55%', top: '55%', opacity: Math.min(1, inC * 1.6),
            transform: `translate(${(1 - inC) * 170}px, ${(1 - inC) * 120}px) scale(${1 - 0.12 * press})`, transformOrigin: '0 0'}}><Arrow /></div>
        </div>
      </div>
    </Glass>
  );
};

/** Pilula: naziv funkcije kako piše u aplikaciji (sa ikonicom) ili status alata (`look: "status"`, siva providna). */
const Pill: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const I = ICONS[d.icon] ?? ICONS.sparkles;
  const status = d.look === 'status';
  return (
    <div style={{display: 'flex', alignItems: 'center', gap: 18, padding: status ? '16px 30px' : '20px 34px 20px 24px', borderRadius: 999,
      background: status ? 'rgba(120,124,134,0.32)' : c.th.dark ? 'rgba(30,33,40,0.92)' : 'rgba(255,255,255,0.92)',
      border: `1.5px solid ${c.th.line}`, boxShadow: status ? undefined : c.th.shadow, ...pop(prog(c, at0(d, 0)))}}>
      {status ? <Ph.CircleNotch size={34} weight="bold" color={c.th.mut} style={{transform: `rotate(${c.t * 360}deg)`}} />
        : <div style={{width: 60, height: 60, borderRadius: 16, background: rgba(c.acc, 0.18), display: 'grid', placeItems: 'center'}}>
          <I size={34} weight="bold" color={c.acc} /></div>}
      <span style={{...font(status ? 600 : 800, status ? 32 : 40, 1.1), color: status ? c.th.mut : c.th.ink, whiteSpace: 'nowrap'}}>{txt(d.text)}</span>
      {status ? <Ph.CaretRight size={28} color={c.th.mut} /> : null}
    </div>
  );
};

/** Pozadina je scena, ne zvezda: tih grid koji se gubi ka ivicama + dva blaga svetla u boji brenda. */
// ------------------------------------------------------------------ PRIČA I LJUDI — faza 1 (14. nov 2026)
// Scene o ljudima, likovima i događajima: vremenska linija, citat, ko je ko (veze), dosije, natpis preko klipa, tada/sada.
// Svaka činjenica na ekranu mora iz izvora (citat doslovno, broj iz članka) — plan to nosi, šablon samo prikazuje.

/** Mala portret-pločica (lice u sredini kruga), opcioni prsten u boji brenda. */
const Face: React.FC<{f: any; size: number; ring?: number; tone?: string}> = ({f, size, ring = 0, tone}) => {
  const c = useC();
  const col = toneColor(tone, c.acc);
  return (
    <div style={{width: size, height: size, borderRadius: size / 2, padding: 6, boxSizing: 'border-box', flex: 'none',
      background: ring > 0 ? `conic-gradient(${col} ${ring * 360}deg, ${c.th.track} 0deg)` : c.th.track,
      boxShadow: `0 20px 44px rgba(0,0,0,${c.th.dark ? 0.45 : 0.18})` + (ring > 0.99 ? `, 0 0 40px ${rgba(col, 0.45)}` : '')}}>
      <div style={{width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: c.th.dark ? '#222' : '#ddd',
        border: `4px solid ${c.th.dark ? '#141518' : '#FFFFFF'}`, boxSizing: 'border-box'}}>
        {f?.src && isLogo(f) ? <Img src={staticFile(f.src)} style={{width: '100%', height: '100%', objectFit: 'contain', padding: size * 0.2, boxSizing: 'border-box',
          background: c.th.dark ? '#1C1D21' : '#FFFFFF'}} />  /* logo se nikad ne seče (principle 8) */
          : f?.src ? <Img src={staticFile(f.src)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: facePos(f, size, size)}} />
          : <div style={{width: '100%', height: '100%', display: 'grid', placeItems: 'center', ...font(800, size * 0.36), color: c.th.mut}}>
            {String(f?.name ?? '?').slice(0, 1).toUpperCase()}</div>}
      </div>
    </div>
  );
};

/**
 * Vremenska linija: godine/datumi na liniji, pokazivač klizi do tačke na njenu reč, iznad aktivne tačke kartica
 * sa slikom (lice centrirano) i opisom; ranije tačke ostaju (utišane) — gledalac vidi gde je u priči.
 */
const Timeline: React.FC<{d: any; sf: number; height: number}> = ({d, height}) => {
  const c = useC();
  const evs: any[] = (d.events ?? []).slice(0, 5);
  const n = Math.max(1, evs.length);
  const ats = evs.map((e, i) => beat(c, e, i, n));
  let cur = 0;
  ats.forEach((a, i) => { if (c.t >= a - 0.05) cur = i; });
  const X0 = 170, X1 = 910, LY = Math.min(height - 170, 770);
  const xs = evs.map((_, i) => (n === 1 ? (X0 + X1) / 2 : X0 + ((X1 - X0) * i) / (n - 1)));
  // pokazivač: klizi od prethodne do aktivne tačke
  const px = evs.reduce((x, _, i) => (i === 0 ? xs[0] : x + (xs[i] - xs[i - 1]) * ease(c.t, ats[i] - 0.15, 0.6, CAM_GLIDE)), xs[0]);
  const lineK = ease(c.t, 0, 0.7);
  return (
    <div style={{position: 'absolute', inset: 0}}>
      {d.title ? <div style={{position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', ...font(800, 40), color: c.th.mut, ...pop(prog(c, 0), 14)}}>{txt(d.title)}</div> : null}
      <div style={{position: 'absolute', left: X0 - 40, top: LY - 3, width: (X1 - X0 + 80) * lineK, height: 6, borderRadius: 3, background: c.th.track}} />
      <div style={{position: 'absolute', left: X0 - 40, top: LY - 3, width: Math.max(0, px - X0 + 40), height: 6, borderRadius: 3, background: c.acc,
        boxShadow: `0 0 20px ${rgba(c.acc, 0.5)}`}} />
      {evs.map((e, i) => {
        const k = ease(c.t, ats[i] - 0.1, 0.5, Easing.bezier(0.34, 1.5, 0.64, 1));
        const on = i === cur, done = i < cur;
        const col = toneColor(e?.tone, c.acc);
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: xs[i] - 16, top: LY - 16, width: 32, height: 32, borderRadius: 16, transform: `scale(${0.4 + 0.6 * Math.max(k, lineK * 0.5)})`,
              background: on || done ? col : c.th.dark ? '#2A2B30' : '#FFFFFF', border: `4px solid ${on || done ? col : c.th.track}`, boxSizing: 'border-box',
              boxShadow: on ? `0 0 0 10px ${rgba(col, 0.2)}, 0 0 30px ${rgba(col, 0.55)}` : undefined}} />
            <div style={{position: 'absolute', left: xs[i] - 110, width: 220, top: LY + 30, textAlign: 'center', ...font(800, on ? 44 : 34), color: on ? c.th.ink : c.th.mut,
              opacity: Math.max(0.35, k), fontVariantNumeric: 'tabular-nums'}}>{txt(e?.year ?? e?.date)}</div>
          </React.Fragment>
        );
      })}
      {evs.map((e, i) => {
        const inK = ease(c.t, ats[i] - 0.05, 0.55);
        const outK = i < evs.length - 1 ? ease(c.t, ats[i + 1] - 0.1, 0.4) : 0;
        if (inK <= 0 || outK >= 1) return null;
        const hasPic = Boolean(e?.src);
        const cw = hasPic ? 620 : 680, ch = hasPic ? 360 : 0;
        const cx = Math.min(1080 - 70 - cw / 2, Math.max(70 + cw / 2, xs[i]));
        const label = txt(e?.label ?? e?.text);
        const lh = lines(label, 800, 44, cw - 40) * 52;
        const top = LY - 60 - ch - lh - (hasPic ? 26 : 0);
        return (
          <div key={`card${i}`} style={{position: 'absolute', left: cx - cw / 2, top, width: cw, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22,
            opacity: inK * (1 - outK), transform: `translateX(${(1 - inK) * 60 - outK * 60}px)`, filter: outK > 0.01 ? `blur(${outK * 6}px)` : undefined}}>
            {hasPic ? <MediaBox f={{...e, mkind: e.mkind ?? 'image'}} w={cw} h={ch} sf={0} r={26} /> : null}
            <div style={{...font(800, 44, 1.15), color: c.th.ink, textAlign: 'center', width: cw}}>{label}</div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: px - 2, top: LY - 50, width: 4, height: 34, borderRadius: 2, background: c.acc}} />
    </div>
  );
};

/**
 * Citat: tačne reči osobe, krupno, delovi se ističu dok ih govornik čita (highlight), a ispod lice + ime + uloga.
 * Samo PRAVI citat iz izvora (`source` ide u izveštaj); izmišljen ili prepričan citat ne ide na ekran.
 */
const Quote: React.FC<{d: any; height: number}> = ({d, height}) => {
  const c = useC();
  const text = String(d.text ?? '');
  const size = text.length > 110 ? 46 : text.length > 70 ? 54 : 62;
  const k = prog(c, 0, 0.7);
  const pk = prog(c, Math.min(0.5, at0(d, 0.3)), 0.6);
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: `${Math.max(250, height * 0.26)}px 110px ${Math.max(120, height * 0.13)}px`, boxSizing: 'border-box', gap: 36}}>
      <div style={{position: 'relative', ...pop(k, 24)}}>
        <div style={{position: 'absolute', left: -70, top: -70, ...font(900, 190, 1), color: ink(c), opacity: 0.9}}>“</div>
        <div style={{...font(800, size, 1.22), color: c.th.ink, textAlign: 'center', maxWidth: 860}}>
          <ReadAlong text={text} hls={d.highlight ?? []} color={c.acc} size={size} />
        </div>
      </div>
      <div style={{display: 'flex', alignItems: 'center', gap: 22, ...pop(pk, 16)}}>
        <Face f={d} size={120} ring={pk} />
        <div>
          <div style={{...font(800, 40), color: c.th.ink}}>{txt(d.name)}</div>
          {d.sub ? <div style={{...font(700, 28, 1.2), color: c.th.mut, marginTop: 4}}>{txt(d.sub)}</div> : null}
        </div>
      </div>
    </div>
  );
};

/**
 * Ko je ko: 2–4 lica sa imenom i ulogom (`links: [{between: [0, 1], label, at, tone}]`), linije između njih nose odnos ("co-founder", "fired him", "invested $2M") —
 * linija se crta i oznaka iskoči na reč; crveno = sukob/gubitak. Lica ulaze kad ih pomenu.
 */
const NET_POS: Record<number, [number, number][]> = {
  2: [[300, 0.5], [780, 0.5]],
  3: [[540, 0.16], [270, 0.8], [810, 0.8]],
  4: [[270, 0.3], [810, 0.3], [270, 0.75], [810, 0.75]],
};
const Network: React.FC<{d: any; height: number}> = ({d, height}) => {
  const c = useC();
  const ppl: any[] = (d.people ?? []).slice(0, 4);
  const n = Math.max(2, ppl.length);
  const top = 250, bot = Math.min(height - 120, 860);
  const pos = (NET_POS[n] ?? NET_POS[4]).map(([x, fy]) => ({x, y: top + (bot - top) * fy - 30}));
  const ats = ppl.map((p, i) => beat(c, p, i, ppl.length));
  const S = n >= 4 ? 170 : n === 3 ? 190 : 210;
  // gde na liniji stoji oznaka veze: u slobodnom pojasu između IMENA gornje osobe i LICA donje (nikad preko njih)
  const lt = (A: {x: number; y: number}, B: {x: number; y: number}) => {
    if (Math.abs(A.y - B.y) < 1) return 0.5;
    const up = A.y < B.y ? A : B, dn = A.y < B.y ? B : A;
    const y0 = up.y + S / 2 + 96, y1 = dn.y - S / 2 - 26;
    const y = y1 > y0 ? (y0 + y1) / 2 : (up.y + dn.y) / 2 + S * 0.2;
    return (y - A.y) / (B.y - A.y);
  };
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <svg width={1080} height={height} style={{position: 'absolute', left: 0, top: 0}}>
        {(d.links ?? []).map((l: any, i: number) => {
          const [ia, ib] = Array.isArray(l?.between) ? l.between : [l?.a, l?.b];
          const A = pos[Number(ia)], B = pos[Number(ib)];
          if (!A || !B) return null;
          const k = ease(c.t, at0(l, 0.6) - 0.1, 0.6);
          const col = toneColor(l.tone, c.acc);
          return <line key={i} x1={A.x} y1={A.y} x2={A.x + (B.x - A.x) * k} y2={A.y + (B.y - A.y) * k} stroke={col} strokeWidth={6} strokeLinecap="round"
            strokeDasharray={l.tone === 'bad' ? '14 12' : undefined} opacity={0.9} />;
        })}
      </svg>
      {(d.links ?? []).map((l: any, i: number) => {
        const [ia, ib] = Array.isArray(l?.between) ? l.between : [l?.a, l?.b];
          const A = pos[Number(ia)], B = pos[Number(ib)];
        if (!A || !B || !l.label) return null;
        const k = ease(c.t, at0(l, 0.6) + 0.25, 0.45, Easing.bezier(0.34, 1.5, 0.64, 1));
        const col = toneColor(l.tone, c.acc);
        return (
          <div key={`l${i}`} style={{position: 'absolute', left: A.x + (B.x - A.x) * lt(A, B), top: A.y + (B.y - A.y) * lt(A, B),
            transform: `translate(-50%, -50%) scale(${k})`, zIndex: 3,
            padding: '10px 22px', borderRadius: 999, background: col, ...font(800, 30, 1.1), color: l.tone === 'bad' ? '#fff' : onAccent(col), whiteSpace: 'nowrap', textWrap: 'nowrap',
            boxShadow: `0 10px 28px ${rgba(col, 0.4)}`}}>{txt(l.label)}</div>
        );
      })}
      {ppl.map((p, i) => {
        const k = ease(c.t, ats[i] - 0.05, 0.55, Easing.bezier(0.34, 1.4, 0.64, 1));
        // svi su tu od prvog frejma, prigušeni (lice sivo, bez imena), i svako se upali na svoju reč — kao logoi
        // (principles.md 97, test-24-10: mreža je bila prazna dok se ne izgovori prvo ime); ulaz grupe na početku
        const inn = ease(c.t, i * 0.12, 0.6, Easing.bezier(0.2, 0.9, 0.25, 1));
        const nm = ease(c.t, ats[i] + 0.1, 0.45);
        return (
          <div key={i} style={{position: 'absolute', left: pos[i].x - 160, top: pos[i].y - S / 2, width: 320, display: 'flex', flexDirection: 'column', alignItems: 'center',
            gap: 12, zIndex: 2, opacity: Math.min(1, inn * 1.5) * (0.42 + 0.58 * Math.min(1, k)),
            transform: `translateY(${(1 - inn) * 40}px) scale(${0.9 + 0.1 * Math.min(1, k) + 0.05 * Math.sin(Math.PI * Math.min(1, k))})`,
            filter: k < 0.99 ? `grayscale(${1 - Math.min(1, k)})` : undefined}}>
            <Face f={p} size={S} ring={k} tone={p?.tone} />
            <div style={{...font(800, 36), color: c.th.ink, textAlign: 'center', opacity: nm, transform: `translateY(${(1 - nm) * 10}px)`}}>{txt(p?.name)}</div>
            {p?.role ? <div style={{...font(700, 26, 1.15), color: c.th.mut, textAlign: 'center', marginTop: -6, opacity: nm}}>{txt(p.role)}</div> : null}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Dosije: portret (lice centrirano) + 2–4 činjenice iz izvora koje ulaze na reč (vrednosti odbrojavaju) — "24 godine,
 * osnivač X, vredi $3B". Oznaka gore (kicker) npr. "PROFILE".
 */
const Dossier: React.FC<{d: any; sf: number}> = ({d, sf}) => {
  const c = useC();
  const facts: any[] = (d.facts ?? []).slice(0, 4);
  const pk = prog(c, 0, 0.7);
  // dok prva činjenica ne stigne fotografija stoji u sredini; pred nju se pomeri ulevo i napravi mesto koloni
  // (reflow, principles.md 44, 56; revizija 24.11.: slika levo + prazno desno ~1.5 s)
  const first = facts.length ? beat(c, facts[0], 0, facts.length) : 0;
  const rk = facts.length ? reflowK(c.t, first - MOTION.reflow - 0.05) : 1;
  const kk = facts.length ? prog(c, first - 0.1, 0.5) : pk;
  return (
    <div style={{position: 'absolute', left: ZONE.x, top: ZONE.y, width: ZONE.w, height: ZONE.h, display: 'flex', alignItems: 'center', gap: 44,
      transform: `translateX(${(1 - rk) * (ZONE.w - 384) / 2}px)`}}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, ...pop(pk, 24)}}>
        <div style={{background: '#FFFFFF', padding: 12, borderRadius: 34, boxShadow: `0 30px 70px rgba(0,0,0,${c.th.dark ? 0.5 : 0.2})`}}>
          <MediaBox f={{...d, mkind: d.mkind ?? 'image'}} w={360} h={440} sf={sf} r={24} />
        </div>
        <div style={{...font(800, 40), color: c.th.ink, textAlign: 'center', maxWidth: 400}}>{txt(d.name)}</div>
      </div>
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 26}}>
        <div style={{...font(800, 22, 1), color: ink(c), letterSpacing: '0.16em', ...pop(kk, 10)}}>{(txt(d.kicker) || tr('PROFILE')).toUpperCase()}</div>
        {facts.map((f, i) => {
          const a = beat(c, f, i, facts.length);
          const k = prog(c, a, 0.55);
          const v = String(f?.value ?? '');
          const col = toneColor(f?.tone, c.th.ink === '#FFFFFF' ? '#FFFFFF' : '#0A0A0B');
          return (
            <div key={i} style={{...pop(k, 16), borderLeft: `5px solid ${f?.tone === 'bad' ? TONES.bad : c.acc}`, paddingLeft: 20}}>
              <div style={{...font(700, 26, 1.15), color: c.th.mut}}>{txt(f?.label)}</div>
              <div style={{...font(800, fit(v, 800, 52, 420, 30), 1.12), color: f?.tone === 'bad' ? TONES.bad : col, fontVariantNumeric: 'tabular-nums'}}>
                {countUp(v, ease(c.t, a, 1.0))}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Natpis preko klipa (TV lower third): pravi snimak/foto preko cele gornje polovine (lice centrirano), dole levo traka
 * u boji brenda sa imenom, ulogom i mestom/datumom — kao u intervjuu na vestima. Ulazi na `at` (kad ga pomenu).
 */
const LowerThird: React.FC<{d: any; sf: number; height: number}> = ({d, sf, height}) => {
  const c = useC();
  const k = prog(c, at0(d, 0.4), 0.6);
  const tagK = prog(c, at0(d, 0.4) + 0.25, 0.5);
  const bottom = Math.max(120, height * 0.13);
  const f0 = {...d, mkind: d.mkind ?? (String(d.src ?? '').endsWith('.mp4') ? 'video' : 'image')};
  const ar = d.w && d.h ? d.w / d.h : 16 / 9;
  const wide = ar > 1.2;  // 16:9 intervju: ceo kadar po širini (cover bi isekao osobu sa strane — pregled kadrova 14. nov)
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>
      {wide ? (
        <>
          <div style={{position: 'absolute', inset: -60, filter: 'blur(36px) brightness(0.55)'}}><MediaBox f={f0} w={1200} h={height + 120} sf={sf} r={0} /></div>
          <div style={{position: 'absolute', left: 0, top: Math.max(200, (height - 1080 / ar) / 2 - 60), width: 1080, height: 1080 / ar}}>
            <MediaBox f={f0} w={1080} h={1080 / ar} sf={sf} r={0} /></div>
        </>
      ) : <MediaBox f={f0} w={1080} h={height} sf={sf} r={0} />}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 420, background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.6) 100%)'}} />
      {d.tag ? (
        <div style={{position: 'absolute', left: 70, bottom: bottom + 150, padding: '8px 18px', borderRadius: 8, background: TONES.bad, ...font(800, 26, 1), color: '#fff',
          letterSpacing: '0.08em', ...pop(tagK, 10)}}>{txt(d.tag).toUpperCase()}</div>
      ) : null}
      <div style={{position: 'absolute', left: 70, bottom, display: 'flex', alignItems: 'stretch', transform: `translateX(${(1 - k) * -80}px)`, opacity: Math.min(1, k * 1.5)}}>
        <div style={{width: 14, background: c.acc, borderRadius: '8px 0 0 8px'}} />
        <div style={{background: 'rgba(12,13,16,0.82)', backdropFilter: 'blur(16px)', padding: '18px 30px', borderRadius: '0 14px 14px 0'}}>
          <div style={{...font(800, 46, 1.05), color: '#fff'}}>{txt(d.name)}</div>
          {d.sub || d.place ? <div style={{...font(700, 28, 1.25), color: 'rgba(255,255,255,0.78)', marginTop: 6}}>
            {[txt(d.sub), txt(d.place)].filter(Boolean).join(' · ')}</div> : null}
        </div>
      </div>
    </div>
  );
};

/**
 * Tada i sada: ista osoba/mesto/proizvod pre i posle — "posle" se otkriva brisanjem s leva na desno na svoju reč,
 * linija sa ručicom ostaje na granici; oznake (godine) u uglovima.
 */
const Compare: React.FC<{d: any; sf: number; height: number}> = ({d, height}) => {
  const c = useC();
  const A = d.before ?? {}, B = d.after ?? {};
  const W = 820, H = Math.min(height - 360, 600);
  const k = ease(c.t, at0(B, 0.9) - 0.1, 1.0, Easing.inOut(Easing.cubic));
  const pk = prog(c, 0, 0.6);
  const x = W * k;
  const pic = (f: any) => f?.src ? <Img src={staticFile(f.src)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
    objectPosition: facePos(f, W, H)}} /> : <div style={{position: 'absolute', inset: 0, background: c.th.track}} />;
  const tag = (s: string, right: boolean, on: number) => s ? (
    <div style={{position: 'absolute', top: 22, [right ? 'right' : 'left']: 22, padding: '10px 20px', borderRadius: 12, opacity: on,
      background: right ? c.acc : 'rgba(12,13,16,0.75)', ...font(800, 32, 1), color: right ? onAccent(c.acc) : '#fff'}}>{s}</div>
  ) : null;
  return (
    <div style={{position: 'absolute', left: (1080 - W) / 2, top: Math.max(250, (height - H) / 2 + 20), width: W, height: H, borderRadius: 30, overflow: 'hidden',
      boxShadow: `0 30px 70px rgba(0,0,0,${c.th.dark ? 0.5 : 0.22})`, border: `1.5px solid ${c.th.line}`, ...pop(pk, 24)}}>
      {pic(A)}
      <div style={{position: 'absolute', inset: 0, clipPath: `inset(0 ${W - x}px 0 0)`}}>{pic(B)}</div>
      {k > 0 && k < 1 ? (
        <div style={{position: 'absolute', left: x - 3, top: 0, width: 6, height: H, background: '#fff', boxShadow: '0 0 20px rgba(0,0,0,0.4)'}}>
          <div style={{position: 'absolute', left: -25, top: H / 2 - 28, width: 56, height: 56, borderRadius: 28, background: '#fff', display: 'grid', placeItems: 'center'}}>
            <Ph.ArrowsLeftRight size={28} weight="bold" color="#111" /></div>
        </div>
      ) : null}
      {tag(txt(A.label), false, 1 - Math.max(0, k * 1.4 - 0.4))}
      {tag(txt(B.label), true, k)}
    </div>
  );
};

// ------------------------------------------------------------------ PRIČA I LJUDI — faza 2 (14. nov 2026)
// mapa (pinovi, linije, kamera do mesta), breaking news preko pravog snimka, grafik sa događajima, rang lista sa licima.

const mapXY = (lat: number, lon: number) => ({x: (lon + 180) * MAP_K, y: (90 - lat) * MAP_K});
type MapView = {cx: number; cy: number; span: number};  // span = širina pogleda u jedinicama mape
const fitView = (pts: {x: number; y: number}[], minSpan: number, ar: number): MapView => {
  if (!pts.length) return {cx: MAP_W / 2, cy: 820, span: MAP_W};
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.min(MAP_W, Math.max(minSpan, (x1 - x0) * 1.7, (y1 - y0) * 1.7 * ar));
  return {cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 + span / ar * 0.06, span};
};

/**
 * Mapa: tačkasto kopno (Natural Earth), pin pada na mesto na svoju reč (talas + oznaka sa imenom, opciono lice), linije
 * između pinova se iscrtavaju lukom ("proširilo se u 40 zemalja"); kamera se glatko uvlači do svega što je pomenuto.
 */
const WorldMap: React.FC<{d: any; height: number}> = ({d, height}) => {
  const c = useC();
  const pins: any[] = (d.pins ?? []).slice(0, 8).filter((p: any) => typeof p?.lat === 'number' && typeof p?.lon === 'number');
  const ats = pins.map((p, i) => beat(c, p, i, pins.length));
  const ar = 1080 / height;
  const minSpan = Number(d.zoom ?? 0) > 0 ? Number(d.zoom) * MAP_K : 260;
  const P = pins.map((p) => mapXY(p.lat, p.lon));
  // kamera: kreće šire, pa se na svaki nov pin glatko prilagodi tako da su svi pomenuti u kadru
  let v: MapView = fitView(P.slice(0, 1), minSpan, ar);
  if (d.focus) { const q = mapXY(Number(d.focus.lat), Number(d.focus.lon)); v = {cx: q.x, cy: q.y, span: minSpan}; }
  const start: MapView = {cx: v.cx, cy: v.cy, span: Math.min(MAP_W, v.span * 2.4)};
  const k0 = ease(c.t, 0, 1.3, CAM_GLIDE);
  let cam: MapView = {cx: start.cx + (v.cx - start.cx) * k0, cy: start.cy + (v.cy - start.cy) * k0, span: start.span + (v.span - start.span) * k0};
  if (!d.focus) {
    for (let i = 1; i < pins.length; i++) {
      const tgt = fitView(P.slice(0, i + 1), minSpan, ar);
      const k = ease(c.t, ats[i] - 0.2, 0.9, CAM_GLIDE);
      cam = {cx: cam.cx + (tgt.cx - cam.cx) * k, cy: cam.cy + (tgt.cy - cam.cy) * k, span: cam.span + (tgt.span - cam.span) * k};
    }
  }
  const s = 1080 / cam.span;
  const vx = cam.cx - cam.span / 2, vy = cam.cy - (height / s) / 2;
  const scr = (p: {x: number; y: number}) => ({x: (p.x - vx) * s, y: (p.y - vy) * s});
  const dot = 13 / s;  // razmak tačaka konstantan na ekranu (~13 px) bez obzira na zoom
  const landCol = c.th.dark ? 'rgba(255,255,255,0.32)' : 'rgba(10,10,12,0.28)';
  // oznake bez preklapanja: iznad pina (osim pri vrhu); ako bi pala preko ranije oznake → ispod pina
  const boxes: {x0: number; x1: number; y0: number; y1: number}[] = [];
  const sides = pins.map((p, i) => {
    const q = scr(P[i]);
    const w = textW(txt(p?.label), 800, 34) + textW(txt(p?.sub), 700, 26) + (p?.src ? 90 : 60);
    const cx = Math.min(1080 - 60, Math.max(60, q.x));
    const box = (up: boolean) => ({x0: cx - w / 2, x1: cx + w / 2, y0: up ? q.y - 76 - 62 : q.y + 18, y1: up ? q.y - 76 : q.y + 18 + 62});
    const hit = (b: any) => boxes.some((o) => b.x0 < o.x1 + 10 && b.x1 > o.x0 - 10 && b.y0 < o.y1 + 6 && b.y1 > o.y0 - 6);
    let up = q.y > height * 0.36;
    if (hit(box(up))) up = !up;
    boxes.push(box(up));
    return up;
  });
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden'}}>
      <svg width={1080} height={height} viewBox={`${vx} ${vy} ${cam.span} ${height / s}`} style={{position: 'absolute', left: 0, top: 0}}>
        <defs>
          <pattern id="mapdots" width={dot} height={dot} patternUnits="userSpaceOnUse">
            <circle cx={dot / 2} cy={dot / 2} r={dot * 0.28} fill={landCol} />
          </pattern>
        </defs>
        <path d={LAND} fill="url(#mapdots)" />
        <path d={BORDERS} fill="none" stroke={c.th.dark ? 'rgba(255,255,255,0.10)' : 'rgba(10,10,12,0.08)'} strokeWidth={1.4 / s} />
        {(d.lines ?? []).map((l: any, i: number) => {
          const ab = Array.isArray(l?.between) ? l.between : [];
          const A = P[Number(ab[0])], B = P[Number(ab[1])];
          if (!A || !B) return null;
          const k = ease(c.t, at0(l, Math.max(ats[Number(ab[1])] ?? 0, 0.6)) - 0.1, 0.9, Easing.inOut(Easing.cubic));
          const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - Math.hypot(B.x - A.x, B.y - A.y) * 0.25;
          const len = Math.hypot(B.x - A.x, B.y - A.y) * 1.15;
          const col = toneColor(l?.tone, c.acc);
          return <path key={i} d={`M${A.x},${A.y} Q${mx},${my} ${B.x},${B.y}`} fill="none" stroke={col} strokeWidth={5 / s} strokeLinecap="round"
            strokeDasharray={`${len}`} strokeDashoffset={len * (1 - k)} opacity={0.95} />;
        })}
      </svg>
      {pins.map((p, i) => {
        const q = scr(P[i]);
        const k = ease(c.t, ats[i] - 0.05, 0.55, Easing.bezier(0.34, 1.6, 0.64, 1));
        if (k <= 0) return null;
        const side = sides[i];
        const col = toneColor(p?.tone, c.acc);
        const pulse = ((c.t - ats[i]) % 1.6) / 1.6;
        const lab = txt(p?.label);
        const up = side;
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: q.x - 40, top: q.y - 40, width: 80, height: 80, borderRadius: 40, border: `4px solid ${col}`,
              transform: `scale(${0.3 + pulse * 1.2})`, opacity: (1 - pulse) * 0.7}} />
            <div style={{position: 'absolute', left: q.x - 22, top: q.y - 56 - (1 - k) * 60, width: 44, height: 56, opacity: Math.min(1, k * 2)}}>
              <svg width={44} height={56} viewBox="0 0 44 56"><path d="M22 54 C22 54 4 32 4 20 A18 18 0 1 1 40 20 C40 32 22 54 22 54 Z" fill={col}
                stroke="#fff" strokeWidth={3} /><circle cx={22} cy={20} r={7} fill="#fff" /></svg>
            </div>
            {lab ? (
              <div style={{position: 'absolute', left: Math.min(1080 - 60, Math.max(60, q.x)), top: up ? q.y - 76 : q.y + 18, zIndex: 3,
                transform: `translate(-50%, ${up ? '-100%' : '0'}) scale(${Math.min(1, k)})`, transformOrigin: up ? '50% 100%' : '50% 0%',
                display: 'flex', alignItems: 'center', gap: 12, padding: p?.src ? '8px 22px 8px 8px' : '12px 24px', borderRadius: 999,
                background: c.th.dark ? 'rgba(14,15,18,0.86)' : '#FFFFFF', boxShadow: `0 14px 34px rgba(0,0,0,${c.th.dark ? 0.5 : 0.18})`, whiteSpace: 'nowrap', textWrap: 'nowrap'}}>
                {p?.src ? <Face f={p} size={64} /> : null}
                <span style={{...font(800, 34, 1.1), color: c.th.ink}}>{lab}</span>
                {p?.sub ? <span style={{...font(700, 26, 1.1), color: c.th.mut}}>{txt(p.sub)}</span> : null}
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
      {d.title ? <div style={{position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', ...pop(prog(c, 0), 12)}}>
        <span style={{padding: '12px 26px', borderRadius: 999, background: c.acc, ...font(800, 36, 1), color: onAccent(c.acc)}}>{txt(d.title)}</span></div> : null}
    </div>
  );
};

/**
 * Breaking news: pravi snimak/foto preko cele gornje polovine (širok → ceo po širini), crveni blok "BREAKING NEWS"
 * ulazi, ispod beli naslov (tačan naslov vesti), na dnu traka koja klizi; gore levo LIVE. Kao vesti na TV-u.
 */
const Breaking: React.FC<{d: any; sf: number; height: number}> = ({d, sf, height}) => {
  const c = useC();
  const a = at0(d, 0.3);
  const k1 = prog(c, a, 0.45), k2 = prog(c, a + 0.25, 0.55);
  const f0 = {...d, mkind: d.mkind ?? (String(d.src ?? '').endsWith('.mp4') ? 'video' : 'image')};
  const ar = d.w && d.h ? d.w / d.h : 16 / 9;
  const wide = ar > 1.2;
  const head = txt(d.headline);
  const hs = head.length > 70 ? 36 : head.length > 44 ? 42 : 48;
  const bottom = Math.max(120, height * 0.13);
  const tick = txt(d.ticker);
  const tx = -((c.t * 120) % Math.max(1, textW(tick + '   •   ', 700, 28) || 1));
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: '#000'}}>
      {d.src ? (wide ? (
        <>
          <div style={{position: 'absolute', inset: -60, filter: 'blur(36px) brightness(0.5)'}}><MediaBox f={f0} w={1200} h={height + 120} sf={sf} r={0} /></div>
          <div style={{position: 'absolute', left: 0, top: Math.max(170, (height - 1080 / ar) / 2 - 90), width: 1080, height: 1080 / ar}}><MediaBox f={f0} w={1080} h={1080 / ar} sf={sf} r={0} /></div>
        </>
      ) : <MediaBox f={f0} w={1080} h={height} sf={sf} r={0} />) : <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(160deg,#1B2340,#0B0E1A)'}} />}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 460, background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.7) 100%)'}} />
      {d.live !== false ? (
        <div style={{position: 'absolute', left: 60, top: 260, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', borderRadius: 8, background: 'rgba(0,0,0,0.55)',
          ...font(800, 26, 1), color: '#fff', ...pop(prog(c, 0), 8)}}>
          <div style={{width: 14, height: 14, borderRadius: 7, background: TONES.bad, opacity: Math.floor(c.t * 2) % 2 ? 0.4 : 1}} />LIVE</div>
      ) : null}
      <div style={{position: 'absolute', left: 50, right: 50, bottom: bottom + 46}}>
        <div style={{display: 'inline-block', padding: '10px 22px', background: TONES.bad, ...font(900, 34, 1), color: '#fff', letterSpacing: '0.04em',
          transform: `translateX(${(1 - k1) * -60}px)`, opacity: Math.min(1, k1 * 1.5)}}>{(txt(d.label) || tr('BREAKING NEWS')).toUpperCase()}</div>
        <div style={{background: '#FFFFFF', padding: '16px 24px', clipPath: `inset(0 ${(1 - k2) * 100}% 0 0)`, ...font(800, hs, 1.15), color: '#0A0A0B',
          boxShadow: '0 16px 40px rgba(0,0,0,0.4)'}}>{head}</div>
      </div>
      {tick ? (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: bottom, height: 46, background: '#0A0A0B', overflow: 'hidden', display: 'flex', alignItems: 'center',
          opacity: k2}}>
          <div style={{flex: 'none', height: '100%', padding: '0 18px', background: c.acc, display: 'grid', placeItems: 'center', ...font(900, 22, 1), color: onAccent(c.acc), zIndex: 2}}>
            {txt(d.channel) || tr('NEWS')}</div>
          <div style={{transform: `translateX(${tx}px)`, ...font(700, 28, 1), color: '#fff', paddingLeft: 20, whiteSpace: 'nowrap', textWrap: 'nowrap'}}>
            {Array.from({length: 4}).map(() => tick).join('   •   ')}</div>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Grafik sa događajima: prava kriva (vrednosti iz izvora), oznake događaja padaju na tačku na svoju reč ("posle
 * skandala", "lansiranje") — kriva se otkriva do tog događaja dok se priča; crveno = pad/loše. Poslednja vrednost broji.
 */
const Trend: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const pts: any[] = (d.points ?? []).slice(0, 24);
  const vals = pts.map((p) => (typeof p === 'number' ? p : Number(String(p?.value ?? '').replace(/[^0-9.\-]/g, '')) || 0));
  const n = Math.max(2, vals.length);
  const evs: any[] = (d.events ?? []).slice(0, 3);
  const W = 860, H = 500, PL = 30, PR = 30, PT = 120, PB = 70;
  const mx = Math.max(...vals), mn = Math.min(0, ...vals);
  const xy = (i: number) => ({x: PL + (i / (n - 1)) * (W - PL - PR), y: PT + (1 - (vals[i] - mn) / (mx - mn || 1)) * (H - PT - PB)});
  // otkrivanje krive: do prvog događaja na početku, do svakog sledećeg na njegovu reč, ostatak pred kraj
  const idxOf = (e: any) => Math.max(0, Math.min(n - 1, Number(e?.index ?? n - 1)));
  let reveal = ease(c.t, 0, 1.1) * (evs.length ? idxOf(evs[0]) / (n - 1) : 1);
  evs.forEach((e, i) => {
    const nxt = i + 1 < evs.length ? idxOf(evs[i + 1]) / (n - 1) : 1;
    const a = at0(e, 0.6 + i * 0.8);
    reveal = Math.max(reveal, idxOf(e) / (n - 1) + (nxt - idxOf(e) / (n - 1)) * ease(c.t, a + 0.5, 1.1));
  });
  if (!evs.length) reveal = ease(c.t, 0, 1.4);
  const upto = reveal * (n - 1);
  const pp: {x: number; y: number}[] = [];
  for (let i = 0; i <= Math.floor(upto); i++) pp.push(xy(i));
  if (Math.floor(upto) < n - 1) { const a = xy(Math.floor(upto)), b = xy(Math.floor(upto) + 1), f = upto - Math.floor(upto); pp.push({x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f}); }
  const line = pp.map((q, i) => `${i ? 'L' : 'M'}${q.x},${q.y}`).join(' ');
  const down = vals[vals.length - 1] < vals[0];
  const col = d.tone === 'bad' || (d.tone !== 'good' && down) ? TONES.bad : c.acc;
  const tip = pp[pp.length - 1];
  const lastV = String(txt(pts[Math.min(n - 1, Math.round(upto))]?.label ?? pts[Math.min(n - 1, Math.round(upto))]?.display) || '');
  return (
    <Glass glow={0.4} strong r={36} style={{width: W, height: H, ...pop(prog(c, 0), 24)}}>
      <div style={{position: 'absolute', left: 34, top: 28, right: 34, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between'}}>
        <div style={{...font(700, 26, 1.1), color: c.th.mut}}>{txt(d.label)}</div>
        {lastV ? <div style={{...font(900, 54, 1), color: col, fontVariantNumeric: 'tabular-nums'}}>{lastV}</div> : null}
      </div>
      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
        {[0, 1, 2, 3].map((i) => <line key={i} x1={PL} x2={W - PR} y1={PT + (i * (H - PT - PB)) / 3} y2={PT + (i * (H - PT - PB)) / 3} stroke={c.th.track} strokeWidth={1.5} />)}
        <path d={`${line} L${tip.x},${H - PB} L${pp[0].x},${H - PB} Z`} fill={rgba(col, 0.14)} />
        <path d={line} fill="none" stroke={col} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={tip.x} cy={tip.y} r={10} fill={col} stroke={c.th.dark ? '#141518' : '#fff'} strokeWidth={4} />
      </svg>
      {evs.map((e, i) => {
        const q = xy(idxOf(e));
        const k = ease(c.t, at0(e, 0.6 + i * 0.8), 0.5, Easing.bezier(0.34, 1.5, 0.64, 1));
        if (k <= 0) return null;
        const ec = toneColor(e?.tone, c.acc);
        const left = Math.min(W - 40, Math.max(40, q.x));
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: q.x - 1.5, top: q.y + 12, width: 3, height: Math.max(0, H - PB - q.y - 12), background: `repeating-linear-gradient(${ec} 0 8px, transparent 8px 14px)`, opacity: k}} />
            <div style={{position: 'absolute', left: q.x - 12, top: q.y - 12, width: 24, height: 24, borderRadius: 12, background: ec, border: '4px solid #fff', boxSizing: 'border-box',
              transform: `scale(${k})`, boxShadow: `0 0 24px ${rgba(ec, 0.6)}`}} />
            <div style={{position: 'absolute', left, top: q.y - 30, transform: `translate(-50%, -100%) scale(${k})`, transformOrigin: '50% 100%', padding: '10px 20px', borderRadius: 14,
              background: ec, ...font(800, 28, 1.1), color: e?.tone === 'bad' ? '#fff' : onAccent(ec), whiteSpace: 'nowrap', textWrap: 'nowrap', boxShadow: `0 10px 26px ${rgba(ec, 0.4)}`}}>{txt(e?.label)}</div>
          </React.Fragment>
        );
      })}
      {(d.x ?? []).length ? (
        <div style={{position: 'absolute', left: PL, right: PR, bottom: 22, display: 'flex', justifyContent: 'space-between', ...font(700, 24, 1), color: c.th.mut}}>
          {(d.x as any[]).map((s0, i) => <span key={i}>{txt(s0)}</span>)}</div>
      ) : null}
    </Glass>
  );
};

/**
 * Rang lista sa licima: 3–5 redova (lice, ime, traka sa vrednošću). `countdown: true` = otkriva od poslednjeg ka prvom
 * na reči; `tone: "good"` red svetli bojom brenda (o kome je priča).
 */
const Ranking: React.FC<{d: any}> = ({d}) => {
  const c = useC();
  const rows: any[] = (d.items ?? []).slice(0, 5);
  const n = rows.length;
  const nums = rows.map((r) => Number(String(r?.value ?? '').replace(/[^0-9.]/g, '')) || 0);
  const mx = Math.max(1, ...nums);
  const RH = n >= 5 ? 92 : 104;
  const order = rows.map((_, i) => (d.countdown ? n - 1 - i : i));
  return (
    <div style={{width: 880, display: 'flex', flexDirection: 'column', gap: 14}}>
      {d.title ? <div style={{...font(800, 40), color: c.th.ink, textAlign: 'center', marginBottom: 8, ...pop(prog(c, 0), 12)}}>{txt(d.title)}</div> : null}
      {rows.map((r, i) => {
        const a = beat(c, r, order.indexOf(i), n);
        const k = prog(c, a, 0.55);
        const bk = ease(c.t, a + 0.15, 0.9);
        const good = r?.tone === 'good', bad = r?.tone === 'bad';
        const col = bad ? TONES.bad : c.acc;
        const v = String(r?.value ?? '');
        return (
          <div key={i} style={{height: RH, display: 'flex', alignItems: 'center', gap: 18, padding: '0 22px', borderRadius: 24, ...pop(k, 18),
            background: good ? rgba(c.acc, 0.16) : c.th.glass, border: `1.5px solid ${good ? c.acc : c.th.line}`, boxShadow: good ? `0 0 40px ${rgba(c.acc, 0.35)}` : undefined}}>
            <div style={{width: 46, textAlign: 'center', ...font(900, 40, 1), color: good ? ink(c) : c.th.mut}}>{i + 1}</div>
            <Face f={r} size={RH - 22} ring={good ? 1 : 0} />
            <div style={{flex: 1, minWidth: 0}}>
              <div style={{...font(800, 34, 1.1), color: c.th.ink, whiteSpace: 'nowrap', textWrap: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{txt(r?.name)}</div>
              <div style={{height: 12, borderRadius: 6, background: c.th.track, marginTop: 10, overflow: 'hidden'}}>
                <div style={{width: `${(nums[i] / mx) * 100 * bk}%`, height: '100%', borderRadius: 6, background: col}} /></div>
            </div>
            <div style={{...font(900, 36, 1), color: good ? ink(c) : c.th.ink, fontVariantNumeric: 'tabular-nums', minWidth: 120, textAlign: 'right'}}>{countUp(v, ease(c.t, a, 1.0))}</div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Datum kao prelaz ("March 2024", "6 months later"): stranica kalendara, nova se okreće preko stare na svoju reč;
 * ispod kratka napomena. Kad priča skoči u vremenu, gledalac to vidi, ne samo čuje.
 */
const DateJump: React.FC<{d: any; height: number}> = ({d, height}) => {
  const c = useC();
  const dates: any[] = (d.dates ?? []).slice(0, 3);
  const ats = dates.map((x, i) => beat(c, x, i, dates.length));
  let cur = 0;
  ats.forEach((a, i) => { if (c.t >= a - 0.05) cur = i; });
  const W = 560, Hc = 440, top = Math.max(230, (height - Hc) / 2 - 40);
  const page = (x: any, i: number) => {
    const t0 = txt(x);
    const sp = t0.split(/\s+/);
    const big = sp.length > 1 && /^\d{4}$/.test(sp[sp.length - 1]) ? sp[sp.length - 1] : t0;
    const band = sp.length > 1 && /^\d{4}$/.test(sp[sp.length - 1]) ? sp.slice(0, -1).join(' ') : (txt(x?.band) || '');
    return (
      <div key={i} style={{position: 'absolute', inset: 0, borderRadius: 34, overflow: 'hidden', background: '#FFFFFF', boxShadow: `0 30px 70px rgba(0,0,0,${c.th.dark ? 0.5 : 0.2})`}}>
        <div style={{height: 110, background: x?.tone === 'bad' ? TONES.bad : c.acc, display: 'grid', placeItems: 'center', ...font(900, 52, 1),
          color: x?.tone === 'bad' ? '#fff' : onAccent(c.acc), letterSpacing: '0.04em'}}>{band.toUpperCase()}</div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 110, bottom: 0, display: 'grid', placeItems: 'center', ...font(900, fit(big, 900, 190, W - 80, 70), 1),
          color: '#0A0A0B', letterSpacing: '-0.04em'}}>{big}</div>
        {[0.28, 0.72].map((fx) => <div key={fx} style={{position: 'absolute', top: -18, left: `${fx * 100}%`, width: 26, height: 52, marginLeft: -13, borderRadius: 13,
          background: c.th.dark ? '#2A2B30' : '#C9CBD1'}} />)}
      </div>
    );
  };
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div style={{position: 'absolute', left: (1080 - W) / 2, top, width: W, height: Hc, perspective: 1600, ...pop(prog(c, 0), 30)}}>
        {dates.map((x, i) => {
          if (i > cur) return null;
          const fk = i === 0 ? 1 : ease(c.t, ats[i] - 0.05, 0.6, Easing.bezier(0.3, 1.25, 0.6, 1));
          const under = i < cur && ease(c.t, ats[i + 1] - 0.05, 0.6) >= 1;
          if (under) return null;
          return <div key={i} style={{position: 'absolute', inset: 0, transformOrigin: '50% 0%', transform: `rotateX(${(1 - fk) * -95}deg)`, zIndex: i}}>{page(x, i)}</div>;
        })}
      </div>
      {d.sub ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: top + Hc + 40, textAlign: 'center', ...pop(prog(c, at0(d.sub, ats[ats.length - 1] + 0.3)), 16)}}>
          <span style={{...font(800, 46), color: c.th.ink}}>{txt(d.sub)}</span></div>
      ) : null}
    </div>
  );
};

const Background: React.FC<{th: Theme; acc: string; t: number; noShade?: boolean}> = ({th, acc, t, noShade}) => {
  const o1 = {x: 330 + Math.sin(t / 3.4) * 80, y: 420 + Math.cos(t / 4.0) * 50};
  const o2 = {x: 760 + Math.cos(t / 3.0) * 70, y: 600 + Math.sin(t / 3.6) * 60};
  return (
    <div data-ccc="bg" style={{position: 'absolute', inset: 0}}>
      <div style={{position: 'absolute', inset: 0, background: th.base}} />
      {[o1, o2].map((o, i) => (
        <div key={i} style={{position: 'absolute', left: o.x - 230, top: o.y - 230, width: 460, height: 460, borderRadius: 999,
          background: rgba(acc, i ? th.orb * 0.8 : th.orb), filter: 'blur(120px)'}} />
      ))}
      <div style={{position: 'absolute', inset: 0,
        backgroundImage: `linear-gradient(${th.grid} 2px, transparent 2px), linear-gradient(90deg, ${th.grid} 2px, transparent 2px)`,
        backgroundSize: '72px 72px',
        WebkitMaskImage: 'radial-gradient(ellipse 48% 52% at 50% 54%, #000 0%, rgba(0,0,0,0.6) 45%, transparent 100%)'}} />
      {noShade ? null : th.dark ? (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 140,
          background: 'linear-gradient(180deg, transparent, rgba(0,0,0,0.35))'}} />
      ) : (
        // Light: blaga senka od linije podele naviše — beli titl na liniji dobija dovoljno odvajanja od svetle podloge.
        // Više tačaka (ease) da nema vidljive "trake".
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: LIGHT_SHADE.h,
          background: `linear-gradient(180deg, rgba(12,12,16,0) 0%, rgba(12,12,16,${LIGHT_SHADE.a * 0.12}) 35%, ` +
            `rgba(12,12,16,${LIGHT_SHADE.a * 0.4}) 62%, rgba(12,12,16,${LIGHT_SHADE.a * 0.75}) 84%, rgba(12,12,16,${LIGHT_SHADE.a}) 100%)`}} />
      )}
    </div>
  );
};

const LIGHT_SHADE = {h: 300, a: 0.42}; // Light: senka iznad linije podele (visina px, najveća tamnoća)
const EXIT = MOTION.exit; // s: moment izlazi (fade + blur + blago smanjenje, principles.md 75) tik pre sledećeg — novi ulazi na čistu podlogu

/** Poslednji takt momenta (najveći `atT` u podacima), u s od početka momenta. */
const lastAt = (n: any): number => {
  if (Array.isArray(n)) return n.reduce((m: number, x: any) => Math.max(m, lastAt(x)), 0);
  if (n && typeof n === 'object') {
    let m = typeof n.atT === 'number' ? n.atT : 0;
    for (const v of Object.values(n)) m = Math.max(m, lastAt(v));
    return m;
  }
  return 0;
};

// Prvi moment videa (start 0) je pun od PRVOG frejma, bez ulaza (CCC 21.11., test s01: prazan prvi frejm).
const Moment: React.FC<{it: TopItem; t: number; fps: number; th: Theme; acc: string; exit: number; height: number; safeTop?: number; fit?: 'component' | 'device';
  fitAlign?: 'center' | 'group'; uiBare?: boolean; anchor?: 'top' | 'bottom'; zoneBox?: {y: number; h: number}; seamless?: string;
  pads?: Pads}> = ({it, t, fps, th, acc, exit, height, safeTop = 240, fit, fitAlign, uiBare, anchor, zoneBox, seamless, pads}) => {
  const sf = Math.round(it.start * fps);
  const ctx: Ctx = {t: t - it.start, dur: it.end - it.start, fps, th, acc, hero: Boolean(it.data?.hero), sweep: Boolean(it.data?.sweep),
    first: it.start < 0.01, swap: Boolean(it.data?.swap)};
  const drift = 1 + 0.02 * interpolate(t - it.start, [0, Math.max(0.6, it.end - it.start)], [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin)});
  const out = exit > 0 ? Easing.in(Easing.cubic)(Math.min(1, exit)) : 0;
  const d = it.data;
  if (it.kind === 'photo' && d.src) {
    const pp = photoPlan(d, height);
    if (pp.mode !== 'frame') {
      return (
        <C.Provider value={ctx}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.35)) * 1.2),
            filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}>
            <PhotoFull d={d} plan={pp} />
          </div>
        </C.Provider>
      );
    }
  }
  if (it.kind === 'app') {  // verna rekreacija alata (Claude, ChatGPT, Notion, Sheets) — principles.md 45–47
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: 1 - out,
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}>
          <div style={{position: 'absolute', inset: 0}}>
            <AppMoment d={d} t={t - it.start} dur={it.end - it.start} acc={acc} dark={th.dark} height={height} safeTop={safeTop} fit={fit}
              fitAlign={fitAlign} bare={uiBare} seamless={seamless} />
          </div>
        </div>
      </C.Provider>
    );
  }
  if (['timeline', 'quote', 'network', 'dossier', 'lowerthird', 'compare', 'map', 'breaking', 'date'].includes(it.kind)) {  // priča i ljudi (faze 1–3)
    const el = it.kind === 'map' ? <WorldMap d={d} height={height} />
      : it.kind === 'date' ? <DateJump d={d} height={height} />
      : it.kind === 'breaking' ? <Breaking d={d} sf={sf} height={height} />
      : it.kind === 'timeline' ? <Timeline d={d} sf={sf} height={height} />
      : it.kind === 'quote' ? <Quote d={d} height={height} />
      : it.kind === 'network' ? <Network d={d} height={height} />
      : it.kind === 'dossier' ? <Dossier d={d} sf={sf} />
      : it.kind === 'lowerthird' ? <LowerThird d={d} sf={sf} height={height} />
      : <Compare d={d} sf={sf} height={height} />;
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.3)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}>{el}</div>
      </C.Provider>
    );
  }
  if (it.kind === 'scene') {  // full-screen custom animacija: cela gornja polovina je pozornica
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.3)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}>
          <Scene d={d} sf={sf} height={height} />
        </div>
      </C.Provider>
    );
  }
  const portrait = d.w && d.h && d.h / d.w > 1.15;
  // istaknut tekst na stranici: uvek stil čitanja (principles.md 96) — i u gornjoj polovini i preko celog ekrana
  if (it.kind === 'screenshot' && d.src && !d.cropped && readStops(d).length) {
    const zt = zoneBox ? zoneBox.y : safeTop, zb = zoneBox ? zoneBox.y + zoneBox.h : height - (height > 1000 ? 40 : 120);
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.35)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}><Read d={d} height={height} zone={{t: zt, b: zb}} /></div>
      </C.Provider>
    );
  }
  if (it.kind === 'screenshot' && Array.isArray(d.tour) && d.tour.length && d.src) {
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: 1 - out,
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}><Tour d={d} height={height} /></div>
      </C.Provider>
    );
  }
  if (it.kind === 'climb') {
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.3)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}><Climb d={d} height={height} /></div>
      </C.Provider>
    );
  }
  if (it.kind === 'montage') {
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: 1 - out,
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}><Montage d={d} sf={sf} height={height} /></div>
      </C.Provider>
    );
  }
  if ((it.kind === 'video' || (it.kind === 'image' && !d.alpha)) && d.wide && !portrait && d.src) {
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.35)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}><WideFull d={d} sf={sf} height={height} /></div>
      </C.Provider>
    );
  }
  if (it.kind === 'spotlight' || ((it.kind === 'video' || (it.kind === 'image' && !d.alpha)) && portrait && d.src)) {
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.35)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}>
          {it.kind === 'spotlight' ? <Spotlight d={d} sf={sf} height={height} /> : <VerticalFull d={{...d, mkind: it.kind === 'video' ? 'video' : 'image'}} sf={sf} height={height} />}
        </div>
      </C.Provider>
    );
  }
  const pic = (it.kind === 'screenshot' || (it.kind === 'image' && !d.alpha) || (it.kind === 'post' && d.src)) && d.src && !d.cropped
    ? picPlan(d, height, it.kind) : null;
  if (pic && pic.mode !== 'frame') {
    return (
      <C.Provider value={ctx}>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, opacity: (1 - out) * Math.min(1, (it.start < 0.01 ? 1 : ease(t - it.start, 0, 0.35)) * 1.2),
          filter: out > 0.01 ? `blur(${out * 10}px)` : undefined}}>
          <PictureFull d={d} plan={pic} />
        </div>
      </C.Provider>
    );
  }
  const body = it.kind === 'stat' ? <Stat d={d} />
    : it.kind === 'week' ? <Week d={d} />
    : it.kind === 'steps' ? <Steps d={d} />
    : it.kind === 'flow' ? <Flow d={d} />
    : it.kind === 'versus' ? <Versus d={d} />
    : it.kind === 'chart' ? <Chart d={d} />
    : it.kind === 'checklist' ? <Checklist d={d} />
    : it.kind === 'chat' ? <Chat d={d} />
    : it.kind === 'filter' ? <FilterGrid d={d} />
    : it.kind === 'headline' ? <Headline d={d} />
    : it.kind === 'notify' ? <Notify d={d} />
    : it.kind === 'comment' ? (d.look === 'field' ? <CommentField d={d} /> : <Comment d={d} />)
    : it.kind === 'follow' ? (d.name ? <FollowCard d={d} /> : <FollowTap d={d} big={!anchor} />)
    : it.kind === 'reels' ? <Reels d={d} />
    : it.kind === 'igheader' ? <IgHeader d={d} />
    : it.kind === 'payments' ? <Payments d={d} />
    : it.kind === 'balance' ? <Balance d={d} />
    : it.kind === 'profiles' ? <Profiles d={d} />
    : it.kind === 'outliers' ? <Outliers d={d} />
    : it.kind === 'calendar' ? <Calendar d={d} />
    : it.kind === 'define' ? <Define d={d} />
    : it.kind === 'audience' ? <Audience d={d} />
    : it.kind === 'hire' ? <Hire d={d} />
    : it.kind === 'pill' ? <Pill d={d} />
    : it.kind === 'key' ? <Key d={d} />
    : it.kind === 'search' ? <Search d={d} />
    : it.kind === 'logo' ? <Logo d={d} />
    : it.kind === 'screenshot' && d.cropped ? <Media it={{...it, kind: 'image'}} sf={sf} />
    : it.kind === 'screenshot' || (it.kind === 'image' && !d.alpha && d.src) ? <Screenshot d={d} photo={it.kind === 'image'} />
    : it.kind === 'news' ? <News d={d} />
    : it.kind === 'photo' ? <PersonCard d={d} />
    : it.kind === 'mediatext' ? <MediaText d={d} sf={sf} />
    : it.kind === 'faceoff' ? <Faceoff d={d} sf={sf} />
    : it.kind === 'pillars' ? <Pillars d={d} />
    : it.kind === 'trend' ? <Trend d={d} />
    : it.kind === 'ranking' ? <Ranking d={d} />
    : it.kind === 'resource' ? <Resource d={d} />
    : it.kind === 'posts' ? <PostStack d={d} />
    : it.kind === 'post' && d.src ? <Screenshot d={d} />
    : it.kind === 'post' ? <Post d={d} />
    : <Media it={it} sf={sf} />;
  // razmak do dna zone: otvaranje (hook na liniji) / ostalo; Scena 2 daje tačne mere iz hooka i titla (SplitTop)
  const padB = it.start < 0.01 ? (pads?.open ?? 90) : (pads?.rest ?? 20);
  // SVI momenti se mere u konačnom izgledu (CenterFit); snimak u skrivenoj kopiji ostaje samo okvir (MeasureCtx u Vid),
  // pa se ne dekodira dva puta. Ranije su faceoff/mediatext/video mereni frejm po frejm i grupa je skakala kad se
  // pojavi novi red (CCC 27.11., test 00:01 i 00:55).
  // (22.11. v6: "lebdenje/disanje" izbačeno na Petrov zahtev; ništa mirno > 2 s rešavaju taktovi u planu, principles.md 63)
  return (
    <C.Provider value={ctx}>
      <div style={{position: 'absolute', left: ZONE.x, top: zoneBox?.y ?? ZONE.y, width: ZONE.w, height: zoneBox?.h ?? ZONE.h,
        // kartica uz titl (Dynamic scena 1, anchor): odmah ispod/iznad titla; samostalan vizual: optički centriran u
        // površini (CenterFit, principles.md 103)
        display: 'flex', alignItems: anchor === 'top' ? 'flex-start' : anchor ? 'flex-end' : 'center', justifyContent: 'center',
        // otvaranje: hook stoji na liniji ~3 s, pa prvi vizual ostaje iznad njega
        paddingBottom: anchor === 'top' ? 0 : padB, boxSizing: 'border-box',
        opacity: 1 - out,
        // zamena: kratak beli bljesak celog okvira (0.18 s) umesto ulaza (reference R01, R05, R18; bez glitch-a, d08)
        filter: out > 0.01 ? `blur(${out * 10}px)` : ctx.swap && t - it.start < 0.18 ? `brightness(${1 + 0.9 * (1 - (t - it.start) / 0.18)})` : undefined,
        transform: `translateY(${-out * 24}px) rotate(0.02deg) scale(${drift * (1 - 0.05 * out)})`}}>
        {anchor ? <AnchorCtx.Provider value>{body}</AnchorCtx.Provider>
          : <CenterFit zoneW={ZONE.w} areaH={(zoneBox?.h ?? ZONE.h) - padB} below={pads?.below}
              measure={<C.Provider value={{...ctx, t: Math.max(0, ctx.dur - 0.05), measure: true}}>{body}</C.Provider>}>{body}</CenterFit>}
      </div>
    </C.Provider>
  );
};

/** bare = bez pozadine (Dynamic Edit: šablon u kartici/kutiji preko druge podloge). */
/** noShade = bez senke na dnu pozadine (ona je za liniju podele; Dynamic scena 3 je nema). */
export const TopHalf: React.FC<{height: number; spec?: TopSpec | null; bare?: boolean; noShade?: boolean; safeTop?: number; fit?: 'component' | 'device';
  fitAlign?: 'center' | 'group'; uiBare?: boolean; anchor?: 'top' | 'bottom'; zoneBox?: {y: number; h: number};
  /** okolina je u boji UI-ja (Dynamic scena 2): UI bez okvira kartice, jedna celina sa okolinom (principles.md 66) */
  seamless?: string; pads?: Pads}> = ({height, spec, bare, noShade, safeTop, fit, fitAlign, uiBare, anchor, zoneBox, seamless, pads}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  useFontSpec();
  const th = THEMES[spec?.style ?? 'dark'];
  const acc = spec?.accent ?? '#FFE600';
  const t = frame / fps;
  const items = spec?.items ?? [];
  const idx = items.findIndex((x) => t >= x.start && t < x.end);
  const it = idx >= 0 ? items[idx] : null;
  // zamena u istom okviru (principles.md 78): kad sledeći moment ima `swap`, ovaj ne izlazi; sledeći je odmah tu, uz bljesak
  const nextSwap = idx >= 0 && idx < items.length - 1 && Boolean((items[idx + 1] as any)?.data?.swap);
  const exit = it && idx < items.length - 1 && !nextSwap ? Math.max(0, (t - (it.end - EXIT)) / EXIT) : 0;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height, overflow: 'hidden'}}>
      {bare ? null : <Background th={th} acc={acc} t={t} noShade={noShade} />}
      {it ? <Moment key={`m${it.start}`} it={it} t={t} fps={fps} th={th} acc={acc} exit={exit} height={height} safeTop={safeTop} fit={fit}
        fitAlign={fitAlign} uiBare={uiBare} anchor={anchor} zoneBox={zoneBox} seamless={seamless} pads={pads} /> : null}
    </div>
  );
};
