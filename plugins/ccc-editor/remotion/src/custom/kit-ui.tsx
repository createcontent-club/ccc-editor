import React, {useContext} from 'react';
import {Img, staticFile} from 'remotion';
import * as Ph from '@phosphor-icons/react';
import {CURVE, SafeCtx, abs, glide, mix, useAsset, useFont} from './kit';

/**
 * Stil INTERFACE: pravi ekrani, ne kartice (ocena Petra 22.12.: prva verzija je bila pljosnata i detinjasta).
 * Sve se crta u iOS/macOS TAČKAMA (avatar 32, tekst 13 do 17) unutar <Pt>, koji ih uveća 2,8x u sigurnu zonu: tako mere,
 * linije i razmaci ostaju kao u pravoj aplikaciji. Dubinu daju zamućena pozadina iz snimka, staklo, dve senke i blaga perspektiva.
 */
export const IOS = CURVE.ios;
export const LT = {bg: '#FFFFFF', group: '#F2F2F7', ink: '#0B0D12', mut: '#6E7480', dim: '#A4A9B3', line: 'rgba(12,16,28,0.09)', fill: '#EFF0F4', blue: '#0A7AFF', green: '#30B457', red: '#F0382B'};
export const DK = {bg: '#0C0F14', group: '#1A1D24', ink: '#F6F7F9', mut: '#A3A8B4', dim: '#6C7280', line: 'rgba(255,255,255,0.11)', fill: '#262A33', blue: '#3B93FF', green: '#32D25F', red: '#FF5147'};
export type Tone = 'light' | 'dark';
export const pal = (tone: Tone) => (tone === 'dark' ? DK : LT);
/** Tekst aplikacije: 400 običan, 500 dugme, 600 ime i naslov. Nikad 800: teška zaobljena slova deluju dečije. */
export const tx = (size: number, w = 400, color?: string, lh = 1.3): React.CSSProperties => ({fontFamily: 'InterUI', fontWeight: w, fontSize: size, lineHeight: lh, color, letterSpacing: size >= 28 ? '-0.032em' : size >= 18 ? '-0.022em' : '-0.011em', fontOpticalSizing: 'auto'} as React.CSSProperties);

/** Koren scene: font i pozadina iz snimka (wall-dark.jpg / wall-light.jpg pravi `ccc scene-assets`), koja sporo putuje. `at` = koji deo pozadine. */
export const Screen: React.FC<{t: number; tone?: Tone; at?: [number, number]; dim?: number; children: React.ReactNode}> = ({t, tone = 'dark', at = [50, 40], dim = 0, children}) => {
  const a = useAsset(); useFont('InterUI', 'InterUI-Variable.ttf', '100 900');
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: tone === 'dark' ? '#12151C' : '#E9ECF2'}}>
      <Img data-ccc-bleed="" src={a(`wall-${tone}.jpg`)} style={{position: 'absolute', left: '-20%', top: '-20%', width: '140%', height: '140%', maxWidth: 'none', objectFit: 'cover', objectPosition: `${at[0]}% ${at[1]}%`, transform: `translate(${Math.sin(t * 0.22) * 22}px, ${-t * 5}px) scale(1.04)`}} />
      {dim ? <div style={{position: 'absolute', inset: 0, background: `rgba(6,8,14,${dim})`}} /> : null}
      {children}
    </div>
  );
};

/** Platno u tačkama: (0, 0) je gore levo u sigurnoj zoni, širina 300, visina `h` (Split 219, ceo ekran do oko 440); sve se samo smanji ako zona ima manje mesta (dok traje hook). `rx`, `ry`, `rz` = nagib kamere u stepenima;
 *  `z`, `fx`, `fy` = uvećanje oko tačke (fx, fy) koja dolazi u (`tx`, `ty`). */
export const S = 2.8, HI = 2 * S;
export const Pt: React.FC<{t?: number; dur?: number; push?: number; h?: number; rx?: number; ry?: number; rz?: number; z?: number; fx?: number; fy?: number; dx?: number; dy?: number; children: React.ReactNode}> = ({t = 0, dur = 1, push = 0.014, h = 219, rx = 0, ry = 0, rz = 0, z = 1, fx = 150, fy = h / 2, dx = 0, dy = 0, children}) => {
  const q = useContext(SafeCtx), tilt = 1 - (Math.abs(rx) + Math.abs(ry)) * 0.0035;  // nagib približi jednu stranu: malo manje, da ostane u zoni
  const s0 = Math.min((q.r - q.l) / 300, (q.b - q.t) / h), g = s0 * tilt * z * (1 - push * (1 - Math.min(1, t / Math.max(0.1, dur))));
  const place = `translate(${(q.l + q.r) / 2 + dx * s0}px, ${(q.t + q.b) / 2 + dy * s0}px)`;
  // Chrome sloj sa perspektivom crta u veličini 1x pa ga razvuče: tekst i ivice su bili mutni i nazubljeni (Ramp, 22.12.).
  // Zato je (i bez nagiba, jer se tekst u sporom zumu inače trese) sadržaj raspoređen ODMAH u dvostrukoj krajnjoj veličini (zoom), a transform ga samo smanji.
  return <div style={{position: 'absolute', left: 0, top: 0, width: 300 * HI, height: h * HI, transformOrigin: '0 0',
    transform: `${place} perspective(2600px) rotateX(${rx || 0.01}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${g / HI}) translate(${-fx * HI}px, ${-fy * HI}px)`}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: 300, height: h, zoom: HI} as React.CSSProperties}>{children}</div></div>;
};
export const usePtH = () => { const z = useContext(SafeCtx); return (z.b - z.t) / S; };

/** Pojava kao u iOS-u: iz blage mutnine, malo odozdo, bez odskoka. */
export const rise = (p: number, y = 14, blur = 7): React.CSSProperties => ({opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * y}px) scale(${mix(0.96, 1, p)})`, filter: p < 0.98 ? `blur(${(1 - p) * blur}px)` : undefined});

const SHADOW = {light: '0 0 0 0.5px rgba(14,20,40,0.07), 0 1px 2px rgba(14,20,40,0.07), 0 6px 14px rgba(14,20,40,0.09), 0 18px 38px rgba(14,20,40,0.15)', dark: '0 0 0 0.5px rgba(0,0,0,0.5), 0 2px 5px rgba(0,0,0,0.25), 0 10px 22px rgba(0,0,0,0.28), 0 24px 48px rgba(0,0,0,0.34)'};
/** Površina prozora ili kartice. `glass` = zamućeno staklo (samo iznad slike ili videa); inače puna boja aplikacije. */
export const Panel: React.FC<{x?: number; y?: number; w: number; h?: number; r?: number; tone?: Tone; glass?: boolean; solid?: number; clip?: boolean; style?: React.CSSProperties; children?: React.ReactNode}> = ({x, y, w, h, r = 20, tone = 'light', glass, solid = 0.7, clip = true, style, children}) => (
  <div style={{...(x !== undefined ? abs(x, y ?? 0, w, h) : {position: 'relative', width: w, height: h}), borderRadius: r, boxShadow: SHADOW[tone], ...style}}>
    <div style={{position: 'absolute', inset: 0, borderRadius: r, overflow: clip ? 'hidden' : undefined, background: glass ? (tone === 'dark' ? `rgba(28,31,40,${solid - 0.08})` : `rgba(250,251,254,${solid})`) : tone === 'dark' ? '#171A21' : '#FFFFFF', backdropFilter: glass ? 'blur(22px) saturate(1.7)' : undefined}}>{children}</div>
    <div style={{position: 'absolute', inset: 0, borderRadius: r, pointerEvents: 'none', boxShadow: tone === 'dark' ? 'inset 0 0 0 0.6px rgba(255,255,255,0.14), inset 0 0.8px 0 rgba(255,255,255,0.20)' : 'inset 0 0 0 0.6px rgba(255,255,255,0.75), inset 0 1px 0 rgba(255,255,255,0.95)'}} />
  </div>
);

/** Ikonica aplikacije iz jednog seta (Phosphor): ime u PascalCase, `w` = thin | light | regular | bold | fill. */
export const Ico: React.FC<{n: string; s?: number; c?: string; w?: 'thin' | 'light' | 'regular' | 'bold' | 'fill'; style?: React.CSSProperties}> = ({n, s = 18, c = LT.ink, w = 'regular', style}) => {
  const I = (Ph as unknown as Record<string, React.ComponentType<{size: number; color: string; weight: string; style?: React.CSSProperties}>>)[n];
  if (!I) throw new Error(`ikonica "${n}" ne postoji`);
  return <I size={s} color={c} weight={w} style={{display: 'block', flex: 'none', ...style}} />;
};
/** Prave Instagram ikonice (24 x 24). */
const IGP: Record<string, React.ReactNode> = {
  heart: <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938z" />,
  comment: <path d="M20.656 17.008a9.993 9.993 0 1 0-3.59 3.615L22 22Z" />,
  send: <><path d="M22 3 9.218 10.083" /><path d="M11.698 20.334 22 3.001H2l7.218 7.083Z" /></>,
  save: <path d="M20 21 12 13.440 4 21V3h16Z" />,
  reel: <><rect x="2.500" y="2.500" width="19" height="19" rx="5.500" /><path d="M2.500 7.300h19M8.200 2.600l2.700 4.700M14 2.600l2.700 4.700" /><path d="M9.800 11.200v6l5.200-3z" /></>,
};
export const IG: React.FC<{n: 'heart' | 'comment' | 'send' | 'save' | 'reel'; s?: number; c?: string; fill?: string; w?: number; style?: React.CSSProperties}> = ({n, s = 24, c = '#fff', fill = 'none', w = 1.9, style}) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={fill} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{display: 'block', flex: 'none', ...style}}>{IGP[n]}</svg>
);

const STORY = 'linear-gradient(45deg, #FFD15C 0%, #FF7A2F 28%, #E1306C 58%, #A33BC9 82%, #6A5BE8 100%)';
/** Profilna slika prave osobe: `i` 1 do 30 (isti broj = ista osoba kroz ceo video) ili `f` = slika iz materijala. `ring` = Instagram priča ili boja. `off` = siva. */
export const Face: React.FC<{i?: number; f?: string; s?: number; r?: number; ring?: 'story' | string; off?: number; pos?: string; zoom?: number; bg?: string; style?: React.CSSProperties}> = ({i = 1, f, s = 32, r, ring, off = 0, pos = '50% 30%', zoom = 1, bg = '#2A2F3A', style}) => {
  const a = useAsset(), n = ((Math.round(i) - 1) % 30 + 30) % 30 + 1, g = s * 0.075;
  return (
    <div style={{position: 'relative', width: s, height: s, flex: 'none', ...style}}>
      {ring ? <div style={{position: 'absolute', inset: -g * 1.9, borderRadius: s, background: ring === 'story' ? STORY : ring, padding: g * 0.85, boxSizing: 'border-box', WebkitMask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)'}} /> : null}
      <div style={{position: 'absolute', inset: 0, borderRadius: r ?? s, overflow: 'hidden', background: bg}}>
        <Img src={f ? a(f) : staticFile(`kit/faces/${String(n).padStart(2, '0')}.jpg`)} style={{width: '100%', height: '100%', maxWidth: 'none', objectFit: 'cover', objectPosition: pos, transform: `scale(${zoom})`, filter: off ? `grayscale(${off}) brightness(${1 - off * 0.12}) contrast(${1 - off * 0.1})` : undefined}} />
      </div>
      {r === 0 ? null : <div style={{position: 'absolute', inset: 0, borderRadius: r ?? s, boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.14)'}} />}
    </div>
  );
};

/** iOS prekidač, segmentna kontrola i dugme. */
export const Switch: React.FC<{p: number; c?: string; s?: number; tone?: Tone}> = ({p, c = '#30B457', s = 1, tone = 'light'}) => (
  <div style={{width: 51 * s, height: 31 * s, borderRadius: 31, background: tone === 'dark' ? '#3A3E48' : '#E4E5EA', position: 'relative', flex: 'none', overflow: 'hidden'}}>
    <div style={{position: 'absolute', inset: 0, background: c, opacity: p}} />
    <div style={{position: 'absolute', top: 0, left: 0, translate: `${(2 + 20 * p) * s}px ${2 * s}px`, width: 27 * s, height: 27 * s, borderRadius: 27, background: '#fff', boxShadow: '0 1px 1px rgba(0,0,0,0.10), 0 3px 7px rgba(0,0,0,0.20)'}} />
  </div>
);
export const Segment: React.FC<{opts: string[]; at: number; w: number; h?: number; fs?: number; tone?: Tone; style?: React.CSSProperties}> = ({opts, at, w, h = 34, fs = 14, tone = 'light', style}) => {
  const c = pal(tone), q = (w - 4) / opts.length;
  return (
    <div style={{position: 'relative', width: w, height: h, borderRadius: h / 2, background: tone === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(20,28,52,0.075)', flex: 'none', ...style}}>
      <div style={{...glide(2 + q * at, 2, q, h - 4), borderRadius: h / 2, background: tone === 'dark' ? '#5B606C' : '#fff', boxShadow: '0 0 0 0.5px rgba(0,0,0,0.04), 0 2px 6px rgba(10,16,34,0.16)'}} />
      {opts.map((o, i) => <div key={o} style={{...abs(2 + q * i, 0, q, h), display: 'flex', alignItems: 'center', justifyContent: 'center', ...tx(fs, Math.round(at) === i ? 600 : 500, Math.round(at) === i ? c.ink : c.mut), whiteSpace: 'nowrap'}}>{o}</div>)}
    </div>
  );
};
export const Btn: React.FC<{children: React.ReactNode; c?: string; ink?: string; h?: number; fs?: number; down?: number; w?: number; style?: React.CSSProperties}> = ({children, c = LT.blue, ink = '#fff', h = 32, fs = 14, down = 0, w, style}) => (
  <div style={{height: h, width: w, padding: w ? 0 : `0 ${h * 0.45}px`, borderRadius: h * 0.32, background: c, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, ...tx(fs, 600, ink, 1), whiteSpace: 'nowrap', flex: 'none', boxSizing: 'border-box', transform: `scale(${1 - 0.05 * down})`, filter: down ? `brightness(${1 - 0.12 * down})` : undefined, ...style}}>{children}</div>
);
/** Oznaka stanja: tačka i tekst na blagoj podlozi iste boje. */
export const Tag: React.FC<{children: React.ReactNode; c: string; fs?: number; dot?: boolean; tone?: Tone; style?: React.CSSProperties}> = ({children, c, fs = 12, dot = true, style}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: fs * 0.42, height: fs * 1.95, padding: `0 ${fs * 0.75}px`, borderRadius: fs, background: `color-mix(in srgb, ${c} 15%, transparent)`, ...tx(fs, 600, c, 1), whiteSpace: 'nowrap', flex: 'none', ...style}}>
    {dot ? <i style={{width: fs * 0.5, height: fs * 0.5, borderRadius: fs, background: c}} /> : null}{children}</div>
);
/** Dodir prsta: `p` 0..1 = pritisak (koristi press()). `o` = vidljivost. */
export const Tap: React.FC<{x: number; y: number; p: number; o?: number; s?: number}> = ({x, y, p, o = 1, s = 34}) => (
  <div data-ccc-bleed="" style={{...glide(x - s / 2, y - s / 2, s, s), borderRadius: s, background: 'rgba(120,126,140,0.42)', boxShadow: '0 0 0 0.8px rgba(255,255,255,0.65), 0 3px 9px rgba(0,0,0,0.28)', opacity: o, transform: `scale(${mix(1.12, 0.82, p)})`}} />
);

/** iPhone: metalni ram, ostrvo, ekran 390 x 844 tačaka. `h` = koliko ekrana se vidi (donji deo se seče ravno). */
export const Phone: React.FC<{x: number; y: number; s: number; h?: number; bg?: string; tone?: Tone; time?: string; bar?: boolean; children: React.ReactNode}> = ({x, y, s, h = 844, bg = '#000', tone = 'dark', time = '9:41', bar = true, children}) => {
  const cut = h < 844, R = 55;
  return (
    <div data-ccc-bleed="" style={{...abs(x, y), width: 412, height: h + (cut ? 11 : 22), transformOrigin: '0 0', transform: `scale(${s})`}}>
      <div style={{position: 'absolute', inset: 0, borderRadius: cut ? `${R + 11}px ${R + 11}px 0 0` : R + 11, background: 'linear-gradient(135deg, #8D919B 0%, #3B3E46 14%, #22242A 50%, #44474F 86%, #9A9EA8 100%)', boxShadow: '0 0 0 1px rgba(0,0,0,0.5), 0 40px 90px rgba(0,0,0,0.42), 0 12px 28px rgba(0,0,0,0.3)'}} />
      <div style={{position: 'absolute', left: 3, right: 3, top: 3, bottom: cut ? 0 : 3, borderRadius: cut ? `${R + 8}px ${R + 8}px 0 0` : R + 8, background: '#050506'}} />
      <div style={{...abs(11, 11, 390, h), borderRadius: cut ? `${R}px ${R}px 0 0` : R, overflow: 'hidden', background: bg}}>{children}
        {bar ? <StatusBar tone={tone} time={time} /> : null}
        <div style={{...abs(132, 11, 126, 37), borderRadius: 37, background: '#000'}} /></div>
    </div>
  );
};
export const StatusBar: React.FC<{tone?: Tone; time?: string}> = ({tone = 'dark', time = '9:41'}) => { const c = tone === 'dark' ? '#fff' : '#000'; return (
  <div style={{...abs(0, 0, 390, 54)}}><span style={{...abs(48, 19), ...tx(17, 600, c, 1.2)}}>{time}</span>
    <svg style={{...abs(286, 22)}} width={78} height={14} viewBox="0 0 78 14" fill={c}><rect x={0} y={8} width={3.2} height={5} rx={1} /><rect x={5} y={5.500} width={3.200} height={7.500} rx={1} /><rect x={10} y={3} width={3.200} height={10} rx={1} /><rect x={15} y={0.500} width={3.200} height={12.500} rx={1} />
      <path d="M33 3.200c2.400 0 4.600 1 6.200 2.500l1.200-1.300A10.800 10.800 0 0 0 33 1.500c-2.900 0-5.500 1.100-7.400 2.900l1.200 1.300A9 9 0 0 1 33 3.200zm0 4c1.300 0 2.500.5 3.400 1.300l1.200-1.300A6.800 6.800 0 0 0 33 5.400c-1.800 0-3.400.7-4.600 1.800l1.200 1.300c.9-.8 2.100-1.300 3.400-1.300zm0 3.600-2 2 2 2 2-2z" transform="translate(0,-1)" />
      <rect x={48.500} y={1} width={24} height={12} rx={3.800} fill="none" stroke={c} strokeOpacity={0.4} /><rect x={50} y={2.500} width={21} height={9} rx={2.500} /><path d="M74 5v4c.8-.3 1.300-1.100 1.300-2S74.800 5.300 74 5z" opacity={0.45} /></svg></div>); };

/** macOS prozor: semafor, traka sa naslovom ili adresom, sadržaj ispod nje (y = 38). */
export const Win: React.FC<{x: number; y: number; w: number; h: number; title?: string; url?: string; tone?: Tone; children: React.ReactNode; right?: React.ReactNode}> = ({x, y, w, h, title, url, tone = 'light', children, right}) => {
  const c = pal(tone);
  return (
    <Panel x={x} y={y} w={w} h={h} r={14} tone={tone}>
      <div style={{...abs(0, 38, w, h - 38), overflow: 'hidden'}}>{children}</div>
      <div style={{...abs(0, 0, w, 38), background: tone === 'dark' ? '#22252D' : '#F7F8FA', borderBottom: `0.6px solid ${c.line}`, boxSizing: 'border-box'}} />
      {['#FF5F57', '#FEBC2E', '#28C840'].map((q, i) => <i key={q} style={{...abs(14 + i * 17, 14, 10.500, 10.500), borderRadius: 11, background: q, boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.14)'}} />)}
      {title ? <div style={{...abs(72, 0, w - 144, 38), display: 'flex', alignItems: 'center', justifyContent: 'center', ...tx(14, 600, c.ink)}}>{title}</div> : null}
      {url ? <div style={{...abs(72, 7, w - 144, 24), borderRadius: 7, background: tone === 'dark' ? '#33373F' : '#E9EBEF', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, ...tx(12, 500, c.mut)}}><Ico n="LockSimple" s={10} c={c.mut} w="fill" />{url}</div> : null}
      {right ? <div style={{position: 'absolute', right: 12, top: 0, height: 38, display: 'flex', alignItems: 'center'}}>{right}</div> : null}
    </Panel>
  );
};

/** iOS obaveštenje: ikonica aplikacije ili lice, naslov, tekst, vreme. */
export const Notif: React.FC<{w?: number; icon: React.ReactNode; title: string; text: string; time?: string; tone?: Tone; right?: React.ReactNode; h?: number}> = ({w = 300, icon, title, text, time = 'now', tone = 'light', right, h = 58}) => { const c = pal(tone); return (
  <Panel w={w} h={h} r={20} tone={tone} glass solid={0.98}><div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', gap: 11, padding: '0 14px 0 12px'}}>{icon}
    <div style={{flex: 1, minWidth: 0}}><div style={{display: 'flex', justifyContent: 'space-between', gap: 8}}><span style={{...tx(15, 600, c.ink, 1.25), whiteSpace: 'nowrap'}}>{title}</span>{right ? null : <span style={{...tx(12, 400, c.mut, 1.5)}}>{time}</span>}</div>
      <div style={{...tx(14, 400, tone === 'dark' ? '#D3D6DE' : '#3A3F4A', 1.25), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{text}</div></div>{right}</div></Panel>); };
export const AppIcon: React.FC<{s?: number; bg: string; children: React.ReactNode}> = ({s = 38, bg, children}) => <div style={{width: s, height: s, borderRadius: s * 0.235, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.16), 0 1px 3px rgba(0,0,0,0.18)', overflow: 'hidden'}}>{children}</div>;

/** Red komentara iz Instagram lista: slika, ime, vreme, tekst, Reply, srce. `h` 62. */
export const Comment: React.FC<{w: number; face: React.ReactNode; name: string; text: React.ReactNode; time?: string; likes?: string; tone?: Tone; sub?: React.ReactNode; right?: React.ReactNode}> = ({w, face, name, text, time = '2h', likes, tone = 'dark', sub, right}) => { const c = pal(tone); return (
  <div style={{width: w, display: 'flex', gap: 11, alignItems: 'flex-start'}}>{face}
    <div style={{flex: 1, minWidth: 0}}><div style={{...tx(13, 600, c.ink, 1.3), whiteSpace: 'nowrap'}}>{name}<span style={{fontWeight: 400, color: c.mut, marginLeft: 6}}>{time}</span></div>
      <div style={{...tx(16, 400, c.ink, 1.3), whiteSpace: 'nowrap'}}>{text}</div>{sub === undefined ? <div style={{...tx(12, 500, c.mut, 1.5)}}>Reply</div> : sub}</div>
    {right === undefined ? <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, paddingTop: 7}}><IG n="heart" s={15} c={c.mut} /><span style={tx(11, 400, c.mut, 1.1)}>{likes}</span></div> : right}</div>); };
/** Poruka u Instagram razgovoru: `me` = desno, ljubičasto plavi preliv vezan za ekran; inače siva levo. */
export const Bubble: React.FC<{me?: boolean; tone?: Tone; fs?: number; children: React.ReactNode; style?: React.CSSProperties; y?: number}> = ({me, tone = 'dark', fs = 16, children, style, y = 0.5}) => (
  <div style={{padding: `${fs * 0.56}px ${fs * 0.9}px`, borderRadius: fs * 1.25, ...tx(fs, 400, me ? '#fff' : pal(tone).ink, 1.28), background: me ? `linear-gradient(180deg, ${`color-mix(in srgb, #8A3DF0 ${Math.round((1 - y) * 100)}%, #3D7BF5)`}, ${`color-mix(in srgb, #8A3DF0 ${Math.round((1 - y) * 70)}%, #2E86F7)`})` : tone === 'dark' ? '#262A32' : '#EDEEF2', width: 'fit-content', whiteSpace: 'nowrap', ...style}}>{children}</div>
);
/** Zaglavlje razgovora: nazad, slika, ime, korisničko ime, poziv. */
export const ChatHead: React.FC<{w: number; face: React.ReactNode; name: string; user: string; tone?: Tone}> = ({w, face, name, user, tone = 'dark'}) => { const c = pal(tone); return (
  <div style={{width: w, height: 52, display: 'flex', alignItems: 'center', gap: 11, borderBottom: `0.6px solid ${c.line}`, padding: '0 14px', boxSizing: 'border-box'}}><Ico n="CaretLeft" s={20} c={c.ink} w="bold" />{face}
    <div style={{flex: 1}}><div style={{...tx(15, 600, c.ink, 1.25), whiteSpace: 'nowrap'}}>{name}</div><div style={{...tx(12, 400, c.mut, 1.25), whiteSpace: 'nowrap'}}>{user}</div></div><Ico n="Phone" s={20} c={c.ink} /><Ico n="VideoCamera" s={22} c={c.ink} /></div>); };
/** Površina ispod krive: tačke 0..1 (x, y), `p` = koliko je nacrtano. */
export const Area: React.FC<{w: number; h: number; pts: [number, number][]; p?: number; c: string; id: string; sw?: number; fill?: number}> = ({w, h, pts, p = 1, c, id, sw = 2, fill = 0.28}) => {
  const P = pts.map(([x, y]) => [x * w, h - y * h]);
  const d = P.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = P[i - 1], q = (x - a) * 0.45; return `C${a + q} ${b} ${x - q} ${y} ${x} ${y}`; }).join(' ');
  return (<svg width={w} height={h} style={{display: 'block', overflow: 'visible'}}><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity={fill} /><stop offset="1" stopColor={c} stopOpacity={0} /></linearGradient><clipPath id={`${id}c`}><rect x={-4} y={-20} width={(w + 8) * p} height={h + 40} /></clipPath></defs>
    <g clipPath={`url(#${id}c)`}><path d={`${d} L${w} ${h} L0 ${h}Z`} fill={`url(#${id})`} /><path d={d} fill="none" stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /></g></svg>);
};
/** Broj koji prelazi u drugi broj bez skoka cifara (tabularne cifre). */
export const Num: React.FC<{v: number; pre?: string; post?: string; dec?: number}> = ({v, pre = '', post = '', dec = 0}) => <span style={{fontVariantNumeric: 'tabular-nums'}}>{pre}{v.toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec})}{post}</span>;

/** Instagram reel preko cele površine: `children` = snimak ili slika ispod; preko nje ime, Follow, opis i ikonice desno. `like` 0..1 = srce crveno. */
export const ReelView: React.FC<{w: number; h: number; r?: number; face: React.ReactNode; user: string; text?: string; likes?: string; comments?: string; like?: number; s?: number; follow?: boolean; ui?: number; children: React.ReactNode}> = ({w, h, r = 22, face, user, text, likes, comments, like = 0, s = 1, follow = true, ui = 1, children}) => (
  <Panel w={w} h={h} r={r} tone="dark"><div style={{position: 'absolute', inset: 0}}>{children}</div>
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.62) 100%)'}} />
    <div style={{position: 'absolute', right: 11 * s, bottom: 13 * s, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 11 * s, opacity: ui}}>
      {([['heart', likes], ['comment', comments], ['send', undefined]] as const).map(([n, v]) => <div key={n} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 * s}}><IG n={n} s={25 * s} c={n === 'heart' && like > 0.5 ? '#FF3040' : '#fff'} fill={n === 'heart' && like > 0.5 ? '#FF3040' : 'none'} style={{transform: n === 'heart' ? `scale(${1 + 0.35 * Math.sin(Math.PI * like)})` : undefined}} />{v ? <span style={tx(11 * s, 600, '#fff', 1.1)}>{v}</span> : null}</div>)}</div>
    <div style={{position: 'absolute', left: 13 * s, right: 52 * s, bottom: 13 * s, opacity: ui}}><div style={{display: 'flex', alignItems: 'center', gap: 8 * s}}>{face}<span style={{...tx(14 * s, 600, '#fff', 1.2), whiteSpace: 'nowrap'}}>{user}</span>
      {follow ? <span style={{...tx(12 * s, 600, '#fff', 1), padding: `${5 * s}px ${9 * s}px`, borderRadius: 8 * s, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.65)'}}>Follow</span> : null}</div>
      {text ? <div style={{...tx(13 * s, 400, '#fff', 1.3), marginTop: 7 * s, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{text}</div> : null}</div>
  </Panel>
);
