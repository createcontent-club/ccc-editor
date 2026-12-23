import React from 'react';
import {AbsoluteFill, Easing, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {CaptionChunk, CaptionStyle, HookSpec, HookStyle} from '../types';
import {CAPTION_FONT, CARD_FONTS, HOOK_FONT, SERIF_FONT, useFontSpec} from '../style';

/**
 * Hook i titlovi na kartici (CCC 22.12.): Paper, Glass Serif, Glass, Card.
 *  - ceo hook je na ekranu od prvog kadra; reči dobijaju punu boju redom (hook.wt), glavna fraza je istaknuta (hook.key);
 *  - kad titlovi kreću na mestu hooka (linija podele), kartica se skupi u podlogu prvog titla; inače se hook meko povuče;
 *  - titl: podloga meko menja širinu, reč dobija punu boju kad se izgovori.
 * Mere hooka su iste kao u engine/ccc/hook.py (STYLES): tamo se računa prelom i mesto.
 */
type Surf = {bg: string; border?: string; shadow: string; blur?: string};
const PAPER: Surf = {bg: '#FBF9F4', shadow: '0 18px 44px rgba(20,16,8,0.22), 0 3px 8px rgba(20,16,8,0.12)'};
const WHITE: Surf = {bg: '#FFFFFF', shadow: '0 18px 44px rgba(6,12,28,0.24), 0 2px 6px rgba(6,12,28,0.10)'};
const GLASS: Surf = {bg: 'rgba(16,18,24,0.70)', blur: 'blur(30px) saturate(1.15)', border: 'inset 0 0 0 1.5px rgba(255,255,255,0.14)', shadow: '0 18px 44px rgba(0,0,0,0.28)'};
const surface = (s: Surf): React.CSSProperties => ({background: s.bg, boxShadow: [s.border, s.shadow].filter(Boolean).join(', '), backdropFilter: s.blur, WebkitBackdropFilter: s.blur});

type HookLook = {surf: Surf; font: string; own?: boolean; w: number; size: number; lh: number; ls: number; padX: number; r: number; ink: string; dim: number; italic?: boolean};
const HOOKS: Record<string, HookLook> = {
  paper: {surf: PAPER, font: SERIF_FONT, w: 400, size: 104, lh: 98, ls: -0.022, padX: 38, r: 14, ink: '#14120E', dim: 0.5},
  noir: {surf: GLASS, font: SERIF_FONT, w: 400, size: 104, lh: 96, ls: -0.022, padX: 42, r: 22, ink: '#FFFFFF', dim: 0.55, italic: true},
  glass: {surf: GLASS, font: CARD_FONTS.inter, own: true, w: 650, size: 80, lh: 88, ls: -0.035, padX: 42, r: 40, ink: '#FFFFFF', dim: 0.55},
  card: {surf: WHITE, font: CARD_FONTS.geist, own: true, w: 640, size: 80, lh: 88, ls: -0.045, padX: 42, r: 36, ink: '#0B0D12', dim: 0.48},
};
type CapLook = {surf: Surf; font: string; ls: number; pad: number; r: number; h: number; ink: string; dim: number};
const CAPS: Record<string, CapLook> = {
  paper: {surf: PAPER, font: CARD_FONTS.instrument, ls: -0.03, pad: 28, r: 14, h: 92, ink: '#14120E', dim: 0.36},
  glass: {surf: GLASS, font: CARD_FONTS.inter, ls: -0.03, pad: 32, r: 48, h: 96, ink: '#FFFFFF', dim: 0.4},
  card: {surf: WHITE, font: CARD_FONTS.geist, ls: -0.04, pad: 30, r: 26, h: 94, ink: '#0B0D12', dim: 0.32},
};
const CAP_SIZE = 58, CAP_W = 600, SPACE = 0.23 * CAP_SIZE, CAP_MAX = 900;
export const isCardHook = (s?: HookStyle) => Boolean(s && HOOKS[s]);
export const isCardCaption = (s?: CaptionStyle) => Boolean(s && CAPS[s]);

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const out = Easing.bezier(0.16, 1, 0.3, 1);
const MORPH = 0.28;      // hook → podloga titla
const HOOK_OUT = 0.09;   // tekst hooka nestaje pre nego što se kartica skupi

let ctx: CanvasRenderingContext2D | null = null;
const width = (s: string, font: string, w: number, size: number, ls: number) => {
  ctx = ctx ?? document.createElement('canvas').getContext('2d')!;
  ctx.font = `${w} ${size}px "${font}", sans-serif`;
  return ctx.measureText(s).width + ls * size * s.length;
};

const useHookLook = (style?: HookStyle): HookLook => {
  const fs = useFontSpec(), l = HOOKS[style ?? 'card'] ?? HOOKS.card;
  return l.own && fs.id !== 'ccc' ? {...l, font: HOOK_FONT, ls: fs.tracking.hook} : l;
};
const useCapLook = (style?: CaptionStyle, hook?: HookSpec | null): CapLook => {
  const fs = useFontSpec(), l = CAPS[style ?? 'card'] ?? CAPS.card;
  if (fs.id !== 'ccc') return {...l, font: CAPTION_FONT, ls: fs.tracking.caption};
  return style === 'glass' && hook?.style === 'noir' ? {...l, font: CARD_FONTS.instrument, r: 22, h: 94, pad: 30} : l;  // par Glass Serif hooka
};
const hookBox = (hook: HookSpec, L: HookLook) => ({
  w: Math.max(...hook.lines.map((x) => width(x, L.font, L.w, L.size, L.ls))) + 2 * L.padX,
  h: hook.lines.length * L.lh + 2 * (hook.padY ?? 12), r: L.r,
});
const wordsOf = (c: CaptionChunk) => (c.wt?.length ? c.wt : c.text.split(' ').map((text) => ({text, start: c.start})));
const capWidth = (c: CaptionChunk, K: CapLook) => {
  const ws = wordsOf(c);
  return ws.reduce((a, w) => a + width(w.text, K.font, CAP_W, CAP_SIZE, K.ls), 0) + SPACE * (ws.length - 1) + 2 * K.pad;
};

/** Prvi titl koji preuzima mesto hooka (ista visina na ekranu) ili null kad prelaza nema. */
export const joinOf = (hook: HookSpec | null | undefined, captions: CaptionChunk[], y: number, style?: CaptionStyle, from = 0): CaptionChunk | null => {
  if (!hook || !isCardHook(hook.style) || !isCardCaption(style) || hook.scale || from < hook.end - 0.02) return null;
  const c = captions.find((x) => hook.end >= x.start - 0.05 && hook.end < x.end - 0.2);
  const h = hook.lines.length * (HOOKS[hook.style!].lh) + 2 * (hook.padY ?? 12);
  return c && !(c as any).hide && Math.abs((c.y ?? y) - (hook.y + h / 2)) < 8 ? c : null;
};

type Box = {w: number; h: number; r: number};
/** Kartica hooka na putu ka podlozi titla (isti oblik koriste tekst hooka koji nestaje i podloga titla). */
const morphBox = (B: Box, K: Box, t: number, end: number): Box & {m: number} => {
  const m = Easing.bezier(0.45, 0, 0.1, 1)(clamp((t - end) / MORPH));
  return {w: mix(B.w, K.w, m), h: mix(B.h, K.h, m), r: mix(B.r, K.r, m), m};
};

export const CardHook: React.FC<{hook: HookSpec; join: CaptionChunk | null; style?: CaptionStyle; last: boolean}> = ({hook, join, style, last}) => {
  const frame = useCurrentFrame(), {fps} = useVideoConfig(), t = frame / fps;
  const L = useHookLook(hook.style), K = useCapLook(style, hook);
  const gone = last ? 0 : hook.cut ? (t >= hook.end - 0.5 / fps ? 1 : 0) : clamp((t - hook.end + 0.5 / fps) / HOOK_OUT);
  if (t < hook.start || gone >= 1) return null;
  const B = hookBox(hook, L), settle = spring({frame: frame - hook.start * fps, fps, config: {damping: 20, stiffness: 130, mass: 0.8}});
  const exiting = gone > 0;
  const M = join && exiting ? morphBox(B, {w: Math.min(CAP_MAX, capWidth(join, K)), h: K.h, r: K.r}, t, hook.end) : null;
  const clip = M ? `inset(${((B.h - M.h) / 2).toFixed(1)}px ${((B.w - M.w) / 2).toFixed(1)}px round ${M.r.toFixed(1)}px)` : undefined;
  let n = -1;
  const rows = hook.lines.map((l) => l.split(' ').map((w) => ({w, i: ++n})));
  const [k0, k1] = hook.key ?? [-1, -2];
  const isKey = (i: number) => i >= k0 && i <= k1;
  const textH = hook.lines.length * L.lh;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 540 - B.w / 2, top: hook.y, width: B.w, height: B.h, opacity: 1 - gone, clipPath: clip,
        transform: `scale(${(mix(0.965, 1, settle) - (join ? 0 : gone * 0.03)).toFixed(4)})`}}>
        {/* podlogu pri prelazu u titl crta CardCaption (skuplja se), ovde ostaje samo tekst koji nestaje */}
        {join && exiting ? null : <div style={{position: 'absolute', inset: 0, borderRadius: B.r, ...surface(L.surf)}} />}
        <div style={{position: 'absolute', left: 0, right: 0, top: (B.h - textH) / 2}}>
          {rows.map((row, li) => (
            <div key={li} style={{height: L.lh, lineHeight: `${L.lh}px`, textAlign: 'center', whiteSpace: 'nowrap', fontFamily: `"${L.font}", sans-serif`, fontWeight: L.w, fontSize: L.size, letterSpacing: `${L.ls}em`, color: L.ink}}>
              {row.map(({w, i}, k) => {
                const at = hook.wt?.[i] ?? 0, p = out(clamp((t - at + 0.03) / 0.26)), q = out(clamp((t - at) / 0.34)), key = isKey(i);
                const joined = key && k < row.length - 1 && isKey(row[k + 1].i);
                return (
                  <React.Fragment key={k}>{k ? ' ' : ''}
                    <span style={{display: 'inline-block', position: 'relative'}}>
                      {key && hook.marker ? <span style={{position: 'absolute', left: -7, right: joined ? -0.25 * L.size : -7, top: '20%', bottom: '10%', borderRadius: 5,
                        background: hook.marker, opacity: hook.markerAlpha ?? 0.42, transformOrigin: '0 50%', transform: `scaleX(${q.toFixed(4)})`}} /> : null}
                      <span style={{position: 'relative', display: 'inline-block', opacity: mix(L.dim, 1, p),
                        ...(key && hook.keyInk ? {color: hook.keyInk} : {}), ...(key && L.italic ? {fontFamily: `"${CARD_FONTS.serifItalic}", serif`} : {})}}>{w}</span>
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Titl na podlozi. `chunk` = titl na ekranu, `prev` = titl tik pre njega na istom mestu, `hook` = hook čije mesto preuzima. */
export const CardCaption: React.FC<{chunk: CaptionChunk; prev: CaptionChunk | null; y: number; style: CaptionStyle; hook?: HookSpec | null; join: boolean}> = ({chunk, prev, y, style, hook, join}) => {
  const frame = useCurrentFrame(), {fps} = useVideoConfig(), t = frame / fps;
  const K = useCapLook(style, hook), H = useHookLook(hook?.style);
  const full = capWidth(chunk, K), k = Math.min(1, CAP_MAX / full), W = full * k;
  const s = chunk.start, e = s <= 0.05 ? 1 : out(clamp((t - s) / 0.24)); // prvi titl videa je čitljiv od prvog kadra
  let box: Box = {w: W, h: K.h, r: K.r}, pop = 1, fadeIn = 1, over: {surf: Surf; o: number} | null = null;
  if (join && hook && t - hook.end < MORPH) {
    const M = morphBox(hookBox(hook, H), box, t, hook.end);
    box = M;
    if (H.surf !== K.surf) over = {surf: H.surf, o: 1 - M.m};
  } else if (prev) {
    const pw = capWidth(prev, K);
    box.w = mix(pw * Math.min(1, CAP_MAX / pw), W, out(clamp((t - s + 1 / fps) / (W > pw ? 0.14 : 0.26)))); // širi titl: podloga stigne pre teksta
  } else if (s > 0.05) {
    pop = mix(0.94, 1, e); fadeIn = clamp((t - s + 1 / fps) / 0.08);
  }
  const frameStyle: React.CSSProperties = {position: 'absolute', left: 540 - box.w / 2, top: y - box.h / 2, width: box.w, height: box.h, borderRadius: Math.min(box.r, box.h / 2), transform: `scale(${pop})`};
  const textIn = join && hook ? clamp((t - hook.end - 0.05) / 0.11) : 1;
  return (
    <AbsoluteFill>
      <div style={{...frameStyle, opacity: fadeIn * (over ? 1 - over.o : 1), ...surface(K.surf)}} />
      {over ? <div style={{...frameStyle, opacity: over.o, ...surface(over.surf)}} /> : null}
      <div style={{position: 'absolute', left: 0, right: 0, top: y - K.h / 2, height: K.h, display: 'flex', justifyContent: 'center', alignItems: 'baseline', lineHeight: `${K.h}px`, gap: SPACE, whiteSpace: 'nowrap',
        fontFamily: `"${K.font}", sans-serif`, fontWeight: CAP_W, fontSize: CAP_SIZE, letterSpacing: `${K.ls}em`, color: K.ink, opacity: textIn * fadeIn, transform: k < 1 ? `scale(${k})` : undefined}}>
        {wordsOf(chunk).map((w, i) => {
          const p = out(clamp((t - w.start + 0.02) / 0.2));
          return <span key={i} style={{display: 'inline-block', opacity: mix(K.dim, 1, p) * mix(0.2, 1, e), transform: `translateY(${((1 - e) * 12).toFixed(2)}px)`, filter: e < 0.97 ? `blur(${((1 - e) * 6).toFixed(2)}px)` : undefined}}>{w.text}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};
