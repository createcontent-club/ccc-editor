import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import type {CaptionChunk, CaptionStyle, HookSpec} from '../types';
import {CardCaption, isCardCaption, joinOf} from './TextCard';
import {CAPTION_FONT, useFontSpec} from '../style';

const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** boxed = crna providna podloga iza titla (scene preko celog ekrana, CCC 22.11.: titl se čita na bilo kojoj pozadini). */
const rowStyle = (y: number, boxed = false): React.CSSProperties => (boxed ? {
  // vodoravno centriranje bez transform-a (stil titla sam postavlja transform: translateY(-50%) scale(…))
  position: 'absolute', top: y, left: 0, right: 0, marginLeft: 'auto', marginRight: 'auto', width: 'max-content',
  transform: 'translateY(-50%)', textAlign: 'center', whiteSpace: 'nowrap',
  lineHeight: 1, background: 'rgba(14,14,16,0.76)', padding: '15px 28px 17px', borderRadius: 22,
} : {
  position: 'absolute',
  top: y,
  left: 0,
  right: 0,
  transform: 'translateY(-50%)',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  lineHeight: 1,
});
const BoxedCtx = React.createContext(false);

/**
 * STIL 1 "Clean" — po referenci (references/captions/, prvih 5 s), izmereno frejm po frejm:
 *  Inter SemiBold 64 px (bilo 58, +15% 26.11., pa -5% 27.11.), tracking -45, beli, bez interpunkcije i naglasaka, meka senka;
 *  ULAZ fade + blur ~4 frejma (25% → 80% → 95% → 100%), bez pomeranja; IZLAZ trenutan.
 */
/** Izgled svih titlova (Stil 1, odobren). Kontura (stroke) se na titlovima NIKAD ne koristi. */
const CAPTION_LOOK: React.CSSProperties = {
  fontFamily: CAPTION_FONT,
  fontWeight: 600,
  fontSize: 64, // 58 × 1.15 × 0.95: CCC 26.11. +15% (test-24-10), 27.11. "za nijansu manji" (-5%, forbes)
  letterSpacing: '-0.045em', // tracking -45
  color: '#FFFFFF',
  textShadow: '0 4px 12px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.35)',
};
/** Isti izgled u svakom setu fontova; tracking prati izabrani font (Inter: -0.045em). */
const useLook = (): React.CSSProperties => ({...CAPTION_LOOK, letterSpacing: `${useFontSpec().tracking.caption}em`});

/** Boja brenda na titlu mora da se čita na snimku i na crnoj podlozi: tamna boja (npr. #0066FF) se posvetli, nijansa ostaje. */
export const legible = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
  let c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const lum = (q: number[]) => q.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (let i = 0; i < 20 && lum(c) < 0.34; i++) c = c.map((v) => v + (255 - v) * 0.08);
  return `rgb(${c.map(Math.round).join(',')})`;
};
/** Ulaz titla (Clean, Minimal): tekst se izoštri i digne 8 px; podloga stoji mirno, samo reči stižu. */
const RISE = 8;
const ENTER = 0.18;
const Clean: React.FC<{chunk: CaptionChunk; t: number; y: number}> = ({chunk, t, y}) => {
  const look = useLook();
  const e = easeOutCubic(clamp01((t - chunk.start) / ENTER));
  const blur = 7 * (1 - e);
  return (
    <div
      style={{
        ...rowStyle(y, React.useContext(BoxedCtx)),
        ...look,
      }}
    >
      <span style={{display: 'inline-block', opacity: 0.3 + 0.7 * e, transform: `translateY(${((1 - e) * RISE).toFixed(2)}px)`, filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined}}>{chunk.text}</span>
    </div>
  );
};

/**
 * STIL 2 "Karaoke": isti izgled kao Stil 1 (Inter SemiBold 58, tracking -45, beli, meka senka,
 *  originalna slova, bez konture), plus karaoke animacija: reč koja se upravo izgovara je u boji brenda
 *  i kratko "iskoči" (1.0 → 1.08 → 1.03); ulaz titla: pop 0.85 → 1 kroz ~3 frejma; izlaz trenutan.
 */
export const DEFAULT_ACCENT = '#FFE600'; // CCC žuta; klijent bira boju brenda

const Karaoke: React.FC<{chunk: CaptionChunk; t: number; y: number; fps: number; accent: string}> = ({
  chunk,
  t,
  y,
  fps,
  accent,
}) => {
  const look = useLook(), ink = legible(accent);
  const words = chunk.wt?.length ? chunk.wt : chunk.text.split(' ').map((text) => ({text, start: chunk.start}));
  let active = 0;
  words.forEach((w, i) => {
    if (t >= w.start - 0.5 / fps) active = i;
  });
  const enter = interpolate(t - chunk.start, [0, 4 / fps], [0.92, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  return (
    <div
      style={{
        ...rowStyle(y, React.useContext(BoxedCtx)),
        ...look,
        transform: `translateY(-50%) scale(${enter})`,
      }}
    >
      {words.map((w, i) => {
        const on = i === active;
        const pop = on
          ? interpolate(t - w.start, [0, 2 / fps, 6 / fps], [1, 1.07, 1.02], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          : 1;
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              margin: '0 0.15em', // razmak = obična razmaknica + mesta za "pop" aktivne reči
              color: on ? ink : '#FFFFFF',
              // aktivna reč u boji brenda preko kože/tople pozadine se gubi (revizija 24.11.): gušća meka senka tik uz
              // slova samo dok je reč u boji (nije kontura: bez stroke-a, samo tamni oreol)
              ...(on ? {textShadow: '0 0 3px rgba(0,0,0,0.7), 0 0 10px rgba(0,0,0,0.55), 0 4px 12px rgba(0,0,0,0.5)'} : {}),
              transform: `scale(${pop})`,
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

/**
 * STIL 3 "Box Fill": isti tekst kao Stil 1 (Inter SemiBold 58, tracking -45, beli) na crnom boksu
 *  85% neprozirnosti; neizgovorene reči su na 20% neprozirnosti, a reči se "pune" do 100% jedna po
 *  jedna tačno kad su izgovorene (i ostaju pune); BEZ animacije pojavljivanja — tvrd prelaz između titlova.
 */
// 0.85 → 0.72 → 0.62 (CCC 27.11., forbes v4: crna podloga pretamna, pa "još malo svetlije"; svuda gde se box koristi; principles.md 102)
const BOX_BG = 'rgba(14, 14, 16, 0.76)';
const DIM = 0.34;
const BoxFill: React.FC<{chunk: CaptionChunk; t: number; y: number; fps: number}> = ({chunk, t, y, fps}) => {
  const look = useLook();
  const words = chunk.wt?.length ? chunk.wt : chunk.text.split(' ').map((text) => ({text, start: chunk.start}));
  return (
    <div style={{...rowStyle(y), display: 'flex', justifyContent: 'center'}}>
      <div
        style={{
          ...look,
          textShadow: 'none', // na crnom boksu senka nije potrebna
          background: BOX_BG,
          borderRadius: 22,
          padding: '16px 28px 18px',
        }}
      >
        {words.map((w, i) => {
          // reč se "napuni" do 100% za ~2 frejma kad počne da se izgovara
          const fill = interpolate(t - w.start, [-0.5 / fps, 3 / fps], [DIM, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <span key={i} style={{opacity: fill}}>
              {i > 0 ? ' ' : ''}
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/**
 * STIL 4 "Minimal Contrast": isti tekst kao Stil 1 (Inter 58, tracking -45, beli, meka senka),
 *  ali jedna glavna reč u svakom titlu je Inter Bold, a ostatak Inter Light — kontrast nosi stil.
 *  Animacija kao Stil 1 (fade + blur ulaz ~4 frejma, trenutan izlaz). Glavnu reč bira engine (`key`).
 */
const Minimal: React.FC<{chunk: CaptionChunk; t: number; y: number}> = ({chunk, t, y}) => {
  const look = useLook();
  const e = easeOutCubic(clamp01((t - chunk.start) / ENTER));
  const blur = 7 * (1 - e);
  const words = chunk.wt?.length ? chunk.wt.map((w) => w.text) : chunk.text.split(' ');
  return (
    <div
      style={{
        ...rowStyle(y, React.useContext(BoxedCtx)),
        ...look,
      }}
    >
      <span style={{display: 'inline-block', opacity: 0.3 + 0.7 * e, transform: `translateY(${((1 - e) * RISE).toFixed(2)}px)`, filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined}}>
      {words.map((w, i) => (
        <span key={i} style={{fontWeight: i === (chunk.key ?? 0) ? 700 : 300}}>
          {i > 0 ? ' ' : ''}
          {w}
        </span>
      ))}
      </span>
    </div>
  );
};

export const Captions: React.FC<{captions: CaptionChunk[]; y: number; style?: CaptionStyle; accent?: string; from?: number; srcFps?: number; own?: number; hook?: HookSpec | null}> = ({
  captions,
  y,
  style = 'clean',
  accent = DEFAULT_ACCENT,
  from = 0,
  srcFps,
  own,
  hook,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (t < from - 0.5 / fps) return null; // Split Screen: na mestu titla je još hook (ista granica kao izlaz hooka, bez praznog kadra)
  const at0 = Math.max(t, from), found = captions.find((c) => at0 >= c.start - 0.5 / fps && at0 < c.end - 0.5 / fps); // ista granica kao rez scene: titl ne ostaje kadar duže
  if (!found) return null;
  // Titl koji je počeo dok je hook bio na ekranu ulazi u trenutku kad hook nestane (sa animacijom ulaska).
  const chunk = from > 0 && found.start < from ? {...found, start: from} : found;
  if ((chunk as any).hide) return null;  // principles.md 73: pun ekran sa UI-jem/stranicom/grafikom bez titla
  if (chunk.y != null && chunk.y < 0 && !own) return null;  // Dynamic scena 4: titl crta scena (prati element)
  if (isCardCaption(style)) {
    const at = (c: CaptionChunk) => own ?? c.y ?? y, i = captions.indexOf(found), p = i > 0 ? captions[i - 1] : null;
    const first = own == null ? joinOf(hook, captions, y, style, from) : null;
    // podloga se nastavlja iz prethodnog titla samo kad je on bio na istom mestu i bez pauze
    const prev = p && !(p as any).hide && p.end > from + 0.01 && p.end > chunk.start - 0.12 && Math.abs(at(p) - at(chunk)) < 2 ? p : null;
    return <CardCaption chunk={chunk} prev={prev} y={at(chunk)} style={style} hook={hook} join={first === found} />;
  }
  y = own ?? chunk.y ?? y; // Dynamic Edit: svaki titl nosi poziciju svoje scene
  return (
    <AbsoluteFill>
      <BoxedCtx.Provider value={Boolean((chunk as any).boxed) && style !== 'box'}>
      {style === 'karaoke' ? (
        <Karaoke chunk={chunk} t={t} y={y} fps={srcFps ?? fps} accent={accent} />
      ) : style === 'box' ? (
        <BoxFill chunk={chunk} t={t} y={y} fps={srcFps ?? fps} />
      ) : style === 'minimal' ? (
        <Minimal chunk={chunk} t={t} y={y} />
      ) : (
        <Clean chunk={chunk} t={t} y={y} />
      )}
      </BoxedCtx.Provider>
    </AbsoluteFill>
  );
};
