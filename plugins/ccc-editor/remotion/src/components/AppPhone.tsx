import React from 'react';
import {t as tr} from '../i18n';
import {Img, staticFile, useVideoConfig} from 'remotion';
import * as Ph from '@phosphor-icons/react';
import {
  PW, PH, Pal, Rect, St, Skin, ease, T, txt, RED, rgba, ui, abs, POP, countAt, fmtIG, fmtNum, arrivals, slotY, Caret,
} from './appCore';
import {AppIcon, IgGradient} from './appIcons';
import {Vid} from './Vid';
import {MOTION} from '../motion';

/**
 * Telefon (faza 1 UI kita, 14. nov 2026): okvir iPhone-a + dodir prstom + aplikacije koje klijenti najčešće pominju
 * na telefonu. Dizajn 430 × 932 (iPhone Pro Max tačke); kamera uvek gleda DEO ekrana krupno (tekst ≥ 34 px na videu).
 *   instagram: screen "profile" (pratioci broje), "insights" (pregledi rastu, grafik se crta), "inbox" (DM-ovi stižu),
 *              "stories" (red priča, spotlight), "story" (jedna priča: seen by, ponovna gledanja, lista), "reel", "dm" (razgovor)
 *   iphone:    zaključan ekran — notifikacije (Stripe, Instagram, Gmail…) padaju jedna za drugom
 */

const IG_BLUE = '#0095F6';
const file = (x: any): string | null => (x && typeof x === 'object' && x.src ? x.src : null);

// ------------------------------------------------------------------ okvir + dodir
/** bare = bez okvira telefona i zaobljenja (ekran od ivice do ivice na beloj pozornici). */
export const PhoneChrome: React.FC<{st: St; dark: boolean; filter?: string; bare?: boolean; children: React.ReactNode}> = ({st, dark, filter, bare, children}) => {
  const light = st.app === 'iphone' || st.app === 'tiktok' || st.dark;  // beli status bar na tamnoj podlozi
  const ink = light ? '#FFFFFF' : '#000000';
  return (
    <>
      {bare ? null : <div style={{position: 'absolute', left: -14, top: -14, width: PW + 28, height: PH + 28, borderRadius: 72, background: '#0B0B0C',
        boxShadow: dark ? '0 50px 110px rgba(0,0,0,0.7), 0 0 0 2px #2A2A2D' : '0 50px 110px rgba(20,20,40,0.35), 0 0 0 2px #3A3A3D'}} />}
      {/* komponenta: ekran telefona ne seče (senke kartica uz ivicu), okvir komponente (clip-path) odlučuje šta se vidi */}
      <div style={{position: 'absolute', inset: 0, borderRadius: bare ? 0 : 58, overflow: st.comp ? 'visible' : 'hidden',
        background: st.comp ? 'transparent' : st.pal.bg, filter}}>
        {children}
        {/* komponenta (fit 'component') je samo deo ekrana: bez status bara, ostrva i trake za dom (ništa isečeno na ivici, principles.md 71) */}
        {st.comp ? null : <div style={{position: 'absolute', left: 0, top: 0, width: PW, height: 54, zIndex: 30, pointerEvents: 'none'}}>
          <span style={{position: 'absolute', left: 50, top: 17, ...ui(600, 18, ink, 1)}}>{txt(st.d.time) || '9:41'}</span>
          <div style={{position: 'absolute', left: (PW - 124) / 2, top: 11, width: 124, height: 36, borderRadius: 20, background: '#000'}} />
          <div style={{position: 'absolute', right: 30, top: 17, display: 'flex', gap: 6, alignItems: 'center'}}>
            <Ph.CellSignalFull size={19} weight="fill" color={ink} />
            <Ph.WifiHigh size={19} weight="bold" color={ink} />
            <Ph.BatteryFull size={26} weight="fill" color={ink} />
          </div>
        </div>}
        {st.comp ? null : <div style={{position: 'absolute', left: (PW - 140) / 2, bottom: 9, width: 140, height: 5, borderRadius: 3, background: ink, opacity: 0.85, zIndex: 30}} />}
      </div>
    </>
  );
};

/** Dodir prstom: mek krug + talas na tap (na telefonu nema strelice). */
export const Touch: React.FC<{x: number; y: number; click: number; s: number}> = ({x, y, click}) => (
  <div style={{position: 'absolute', left: x, top: y, zIndex: 60, pointerEvents: 'none'}}>
    {click > 0 && click < 1 ? (
      <div style={{position: 'absolute', left: -34, top: -34, width: 68, height: 68, borderRadius: 34, border: '3px solid rgba(255,255,255,0.9)',
        boxShadow: '0 0 0 2px rgba(0,0,0,0.15)', transform: `scale(${0.4 + click * 1.0})`, opacity: 1 - click}} />
    ) : null}
    <div style={{position: 'absolute', left: -19, top: -19, width: 38, height: 38, borderRadius: 19,
      background: 'rgba(255,255,255,0.55)', border: '2px solid rgba(255,255,255,0.95)', boxShadow: '0 4px 14px rgba(0,0,0,0.35)',
      transform: `scale(${click > 0 && click < 0.35 ? 0.82 : 1})`}} />
  </div>
);

// ------------------------------------------------------------------ Instagram
const IG_PAL: {light: Pal; dark: Pal} = {
  light: {bg: '#FFFFFF', rail: '#FFFFFF', card: '#FFFFFF', line: '#DBDBDB', ink: '#000000', mut: '#737373', bubble: '#EFEFEF', menu: '#FFFFFF'},
  dark: {bg: '#000000', rail: '#000000', card: '#121212', line: '#262626', ink: '#F5F5F5', mut: '#A8A8A8', bubble: '#262626', menu: '#262626'},
};
const TILE_BG = ['linear-gradient(135deg,#F6D365,#FDA085)', 'linear-gradient(135deg,#84FAB0,#8FD3F4)', 'linear-gradient(135deg,#A18CD1,#FBC2EB)',
  'linear-gradient(135deg,#FCCB90,#D57EEB)', 'linear-gradient(135deg,#E0C3FC,#8EC5FC)', 'linear-gradient(135deg,#F093FB,#F5576C)',
  'linear-gradient(135deg,#4FACFE,#00F2FE)', 'linear-gradient(135deg,#43E97B,#38F9D7)', 'linear-gradient(135deg,#FA709A,#FEE140)'];

const Avatar: React.FC<{src: string | null; name: string; size: number; ring?: boolean; i?: number}> = ({src, name, size, ring, i = 0}) => {
  const inner = src ? <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    : <div style={{width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: TILE_BG[i % TILE_BG.length], ...ui(700, size * 0.42, '#fff', 1)}}>
      {name.replace(/^@/, '').slice(0, 1).toUpperCase()}</div>;
  return ring ? (
    <div style={{width: size, height: size, borderRadius: size / 2, background: IgGradient, padding: size * 0.045, boxSizing: 'border-box', flex: 'none'}}>
      <div style={{width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', border: `${size * 0.035}px solid #fff`, boxSizing: 'border-box'}}>{inner}</div>
    </div>
  ) : <div style={{width: size, height: size, borderRadius: size / 2, overflow: 'hidden', flex: 'none'}}>{inner}</div>;
};

const Verified: React.FC<{size: number}> = ({size}) => <Ph.SealCheck size={size} weight="fill" color={IG_BLUE} />;

const igProfileAnchors = (st: St): Record<string, Rect> => {
  const a: Record<string, Rect> = {
    header: {x: 0, y: 56, w: PW, h: 50}, avatar: {x: 16, y: 116, w: 96, h: 96}, stats: {x: 128, y: 120, w: 290, h: 72},
    posts: {x: 128, y: 120, w: 96, h: 72}, followers: {x: 224, y: 120, w: 100, h: 72}, following: {x: 324, y: 120, w: 96, h: 72},
    bio: {x: 16, y: 218, w: 400, h: 118}, button: {x: 16, y: 346, w: 196, h: 38}, grid: {x: 0, y: 452, w: PW, h: 576},  // 3 reda po 192 (ranije 480: treći red se sekao pri zumu na grid, p6-dyn 24.11.)
    profile: {x: 0, y: 56, w: PW, h: 330},
  };
  for (let i = 0; i < 9; i++) a[`tile${i}`] = {x: (i % 3) * 144, y: 452 + Math.floor(i / 3) * 192, w: 142, h: 190};
  return a;
};

const IgProfile: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, p = st.pal, t = st.t;
  const handle = txt(d.handle) || 'yourbrand';
  const followT = d.follow ? T(d.follow, 1e9) : 1e9;
  const followed = t >= followT;
  const fk = ease(t, followT, 0.3);
  const stat = (v: any, fb: string) => {
    if (v == null) return fb;
    const n = countAt(v, t, 0);
    return isFinite(n) ? (typeof v === 'object' ? fmtIG(n) : (typeof v === 'number' ? fmtIG(v) : txt(v))) : txt(v);
  };
  const bio: string[] = String(txt(d.bio) || '').split('\n').filter(Boolean).slice(0, 3);
  const grid: any[] = d.grid ?? [];
  const glow = (key: string) => {
    const v = d[key];
    if (!v || typeof v !== 'object' || typeof v.atT !== 'number') return 0;
    const k = ease(t, v.atT, 0.3) * (1 - ease(t, v.atT + 1.6, 0.6));
    return k;
  };
  const own = Boolean(d.own);
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: 54, width: PW, height: 52, display: 'flex', alignItems: 'center', padding: '0 16px', gap: 10}}>
        {own ? null : <Ph.CaretLeft size={28} weight="bold" color={p.ink} />}
        <span style={{...ui(700, own ? 24 : 21, p.ink), flex: own ? undefined : 1, textAlign: own ? 'left' : 'center', display: 'flex', alignItems: 'center',
          justifyContent: own ? 'flex-start' : 'center', gap: 6}}>
          {own ? <Ph.LockSimple size={18} weight="bold" color={p.ink} /> : null}{handle}{d.verified ? <Verified size={18} /> : null}
          {own ? <Ph.CaretDown size={16} weight="bold" color={p.ink} /> : null}
        </span>
        {own ? <div style={{marginLeft: 'auto', display: 'flex', gap: 22}}><Ph.At size={28} color={p.ink} /><Ph.PlusSquare size={28} color={p.ink} /><Ph.List size={28} color={p.ink} /></div>
          : <Ph.DotsThree size={28} weight="bold" color={p.ink} />}
      </div>
      <div style={abs(a.avatar)}><Avatar src={file(d.avatar)} name={handle} size={96} ring={d.story !== false} /></div>
      {([['posts', 'posts'], ['followers', 'followers'], ['following', 'following']] as const).map(([k, label]) => {
        const r = a[k];
        const g = glow(k);
        return (
          <div key={k} style={{...abs(r), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRadius: 14,
            background: g > 0 ? rgba(st.acc, 0.16 * g) : undefined, boxShadow: g > 0 ? `inset 0 0 0 ${2.5 * g}px ${st.acc}` : undefined}}>
            <span style={ui(700, 22, p.ink, 1.1)}>{stat(d[k], k === 'posts' ? '128' : k === 'followers' ? '12.4K' : '310')}</span>
            <span style={ui(400, 16, p.ink, 1.3)}>{tr(label)}</span>
          </div>
        );
      })}
      <div style={{...abs(a.bio), display: 'flex', flexDirection: 'column', gap: 3}}>
        <span style={ui(600, 17, p.ink)}>{txt(d.name) || handle}</span>
        {txt(d.category) ? <span style={ui(400, 15, p.mut)}>{txt(d.category)}</span> : null}
        {bio.map((l, i) => <span key={i} style={{...ui(400, 16, p.ink, 1.3), whiteSpace: 'nowrap', overflow: 'hidden'}}>{l}</span>)}
        {txt(d.link) ? <span style={{...ui(600, 16, st.dark ? '#E0F1FF' : '#00376B'), display: 'flex', alignItems: 'center', gap: 4}}>
          <Ph.Link size={15} weight="bold" />{txt(d.link)}</span> : null}
      </div>
      <div style={{position: 'absolute', left: 16, top: 346, width: PW - 32, height: 38, display: 'flex', gap: 8}}>
        {own ? (
          <>
            <div style={{flex: 1, borderRadius: 10, background: p.bubble, display: 'grid', placeItems: 'center', ...ui(600, 16, p.ink)}}>{tr('Edit profile')}</div>
            <div style={{flex: 1, borderRadius: 10, background: p.bubble, display: 'grid', placeItems: 'center', ...ui(600, 16, p.ink)}}>{tr('Share profile')}</div>
          </>
        ) : (
          <>
            <div style={{flex: 1, borderRadius: 10, background: followed ? p.bubble : IG_BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              transform: `scale(${followed ? 0.96 + 0.04 * fk : 1})`, ...ui(600, 16, followed ? p.ink : '#fff')}}>
              {followed ? <>{tr('Following')}<Ph.CaretDown size={14} weight="bold" /></> : txt(d.button) || tr('Follow')}
            </div>
            <div style={{flex: 1, borderRadius: 10, background: p.bubble, display: 'grid', placeItems: 'center', ...ui(600, 16, p.ink)}}>{tr('Message')}</div>
            <div style={{width: 38, borderRadius: 10, background: p.bubble, display: 'grid', placeItems: 'center'}}><Ph.UserPlus size={18} weight="bold" color={p.ink} /></div>
          </>
        )}
      </div>
      <div style={{position: 'absolute', left: 0, top: 404, width: PW, height: 46, display: 'flex', borderBottom: `1px solid ${p.line}`}}>
        {[Ph.SquaresFour, Ph.FilmSlate, Ph.UserSquare].map((I, i) => (
          <div key={i} style={{flex: 1, display: 'grid', placeItems: 'center', borderBottom: i === 0 ? `1.5px solid ${p.ink}` : undefined}}>
            <I size={26} weight={i === 0 ? 'fill' : 'regular'} color={i === 0 ? p.ink : p.mut} /></div>
        ))}
      </div>
      {Array.from({length: 9}).map((_, i) => {
        const g = grid[i];
        const r = a[`tile${i}`];
        const k = g && typeof g === 'object' && typeof g.atT === 'number' ? ease(t, g.atT, 0.4, POP) : 1;
        const src = file(g);
        return (
          <div key={i} style={{...abs(r), overflow: 'hidden', background: src ? '#ddd' : TILE_BG[(i * 4) % TILE_BG.length],
            opacity: Math.min(1, k * 1.2), transform: `scale(${0.85 + 0.15 * k})`, zIndex: g?.tone === 'good' ? 2 : 1,
            boxShadow: g?.tone === 'good' ? `inset 0 0 0 ${5 * k}px ${st.acc}, 0 0 24px ${rgba(st.acc, 0.6 * k)}` : undefined}}>
            {src ? <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : null}
            {txt(g?.views) ? <span style={{position: 'absolute', left: 8, bottom: 6, display: 'flex', alignItems: 'center', gap: 4,
              ...(g?.tone === 'good' ? {padding: '3px 8px', borderRadius: 8, background: st.acc, ...ui(800, 19, '#111')} : {...ui(600, 15, '#fff'), textShadow: '0 1px 4px rgba(0,0,0,0.5)'})}}>
              <Ph.Play size={g?.tone === 'good' ? 16 : 14} weight="fill" />{txt(g.views)}</span> : null}
          </div>
        );
      })}
    </>
  );
};

const igInsightsAnchors = (st: St): Record<string, Rect> => {
  const rows: any[] = st.d.rows ?? [];
  const a: Record<string, Rect> = {
    header: {x: 0, y: 56, w: PW, h: 50}, period: {x: 16, y: 112, w: PW - 32, h: 40}, metric: {x: 16, y: 166, w: PW - 32, h: 90},
    value: {x: 16, y: 190, w: 300, h: 60}, chart: {x: 16, y: 270, w: PW - 32, h: 210}, rows: {x: 16, y: 500, w: PW - 32, h: Math.max(64, rows.length * 64)},
  };
  // chart: false → bez grafika (podrazumevani grafik raste, pa protivreči rečenici o padu/poređenju), redovi idu gore
  const ry = st.d.chart === false ? 280 : 500;
  a.rows.y = ry;
  rows.forEach((_, i) => { a[`row${i}`] = {x: 16, y: ry + i * 64, w: PW - 32, h: 64}; });
  return a;
};

const IgInsights: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, p = st.pal, t = st.t;
  const m = d.metric ?? {label: 'Views', value: 0};
  const mT = T(m, 0.2);
  const val = countAt(m.start != null ? m : {start: 0, to: m.value ?? m.to, atT: mT}, t, mT);
  const delta = m.delta ? (typeof m.delta === 'object' ? m.delta : {text: m.delta}) : null;
  const dT = delta ? T(delta, mT + 1.1) : 1e9;
  const dk = ease(t, dT, 0.4, POP);
  const bad = delta?.tone === 'bad' || /^-/.test(txt(delta));
  const ch = d.chart && typeof d.chart === 'object' ? d.chart : {};
  const vals: number[] = (ch.values ?? [3, 4, 3.5, 5, 6, 5.5, 8, 9, 12, 15, 21, 30]).map(Number);
  const cT = T(ch, mT);
  const ck = ease(t, cT, 1.6);
  const r = a.chart;
  const mx = Math.max(...vals), mn = Math.min(0, ...vals);
  const pts = vals.map((v, i) => ({x: r.x + 10 + (i / (vals.length - 1)) * (r.w - 20), y: r.y + r.h - 30 - ((v - mn) / (mx - mn || 1)) * (r.h - 50)}));
  const shown = Math.max(1, ck * (pts.length - 1));
  const cut = pts.slice(0, Math.floor(shown) + 1);
  const fr = shown - Math.floor(shown);
  if (Math.floor(shown) < pts.length - 1) {
    const p0 = pts[Math.floor(shown)], p1 = pts[Math.floor(shown) + 1];
    cut.push({x: p0.x + (p1.x - p0.x) * fr, y: p0.y + (p1.y - p0.y) * fr});
  }
  const line = cut.map((q, i) => `${i ? 'L' : 'M'}${q.x - r.x},${q.y - r.y}`).join(' ');
  const area = `${line} L${cut[cut.length - 1].x - r.x},${r.h - 30} L${cut[0].x - r.x},${r.h - 30} Z`;
  const tip = cut[cut.length - 1];
  const rows: any[] = d.rows ?? [];
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: 54, width: PW, height: 52, display: 'flex', alignItems: 'center', padding: '0 16px'}}>
        <Ph.CaretLeft size={28} weight="bold" color={p.ink} />
        <span style={{...ui(700, 21, p.ink), flex: 1, textAlign: 'center', marginRight: 28}}>{txt(d.title) || tr('Insights')}</span>
      </div>
      <div style={{...abs(a.period), display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <span style={{padding: '8px 14px', borderRadius: 10, background: p.bubble, display: 'flex', alignItems: 'center', gap: 6, ...ui(600, 15, p.ink)}}>
          {txt(d.period) || tr('Last 30 days')}<Ph.CaretDown size={13} weight="bold" /></span>
        <span style={ui(400, 15, p.mut)}>{txt(d.dates) || tr('Oct 15 – Nov 13')}</span>
      </div>
      <div style={abs(a.metric)}>
        <div style={ui(500, 17, p.mut)}>{tr(txt(m.label) || tr('Views'))}</div>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, marginTop: 4}}>
          <span style={ui(700, 46, p.ink, 1.1)}>{isFinite(val) ? fmtNum(val, m.value ?? m.to) : txt(m.value)}</span>
          {delta && dk > 0 ? (
            <span style={{padding: '5px 12px', borderRadius: 999, background: bad ? rgba(RED, 0.14) : 'rgba(0,186,124,0.14)', display: 'flex', alignItems: 'center', gap: 4,
              transform: `scale(${dk})`, ...ui(700, 17, bad ? RED : '#00A86B')}}>
              {bad ? <Ph.ArrowDownRight size={16} weight="bold" /> : <Ph.ArrowUpRight size={16} weight="bold" />}{txt(delta).replace(/^[+-]/, (s) => (bad ? '' : s))}
            </span>
          ) : null}
        </div>
      </div>
      {d.chart === false ? null : <div style={abs(r)}>
        {[0, 1, 2, 3].map((i) => <div key={i} style={{position: 'absolute', left: 0, right: 0, top: 20 + i * ((r.h - 50) / 3), borderTop: `1px dashed ${p.line}`}} />)}
        <svg width={r.w} height={r.h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          <defs>
            <linearGradient id="igl" x1="0" x2="1"><stop offset="0" stopColor="#833AB4" /><stop offset="0.6" stopColor="#E1306C" /><stop offset="1" stopColor="#F77737" /></linearGradient>
            <linearGradient id="iga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E1306C" stopOpacity="0.28" /><stop offset="1" stopColor="#E1306C" stopOpacity="0" /></linearGradient>
          </defs>
          <path d={area} fill="url(#iga)" />
          <path d={line} fill="none" stroke="url(#igl)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          {ck > 0 ? <circle cx={tip.x - r.x} cy={tip.y - r.y} r={8} fill="#E1306C" stroke="#fff" strokeWidth={3} /> : null}
        </svg>
        {(ch.x ?? []).length ? (
          <div style={{position: 'absolute', left: 10, right: 10, bottom: 0, display: 'flex', justifyContent: 'space-between', ...ui(400, 14, p.mut)}}>
            {(ch.x as any[]).map((s, i) => <span key={i}>{txt(s)}</span>)}</div>
        ) : null}
      </div>}
      {rows.map((row, i) => {
        const rr = a[`row${i}`];
        const k = typeof row?.atT === 'number' ? ease(t, row.atT, 0.4) : 1;
        const v = countAt(typeof row?.value === 'object' ? row.value : {start: 0, to: row?.value, atT: typeof row?.atT === 'number' ? row.atT : 0}, t);
        const rbad = row?.tone === 'bad' || /^-/.test(txt(row?.delta));
        return (
          <div key={i} style={{...abs(rr), display: 'flex', alignItems: 'center', borderBottom: `1px solid ${p.line}`, opacity: k, transform: `translateY(${(1 - k) * 14}px)`}}>
            <span style={{...ui(500, 18, p.ink), flex: 1}}>{txt(row?.label)}</span>
            <span style={ui(700, 18, p.ink)}>{isFinite(v) && row?.value != null && isFinite(Number(String(row.value).replace(/[,$]/g, ''))) ? fmtNum(v, row.value) : txt(row?.value)}</span>
            {txt(row?.delta) ? <span style={{marginLeft: 10, ...ui(700, 15, rbad ? RED : '#00A86B')}}>{txt(row.delta)}</span> : null}
          </div>
        );
      })}
    </>
  );
};

const INBOX_TOP = 206, ROW = 80;
const igInboxAnchors = (st: St): Record<string, Rect> => {
  const n = Math.min(8, (st.d.threads ?? []).length);
  const a: Record<string, Rect> = {
    header: {x: 0, y: 56, w: PW, h: 50}, search: {x: 16, y: 110, w: PW - 32, h: 40}, requests: {x: 250, y: 160, w: 164, h: 36},
    list: {x: 0, y: INBOX_TOP, w: PW, h: Math.max(ROW, n * ROW)}, input: {x: 16, y: 860, w: PW - 32, h: 48},
  };
  for (let i = 0; i < 8; i++) a[`row${i}`] = {x: 0, y: INBOX_TOP + i * ROW, w: PW, h: ROW};
  return a;
};

const IgInbox: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, p = st.pal, t = st.t;
  const list = arrivals(d.threads ?? [], t).slice(0, 8);
  const req = d.requests != null ? countAt(d.requests, t) : NaN;
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: 54, width: PW, height: 52, display: 'flex', alignItems: 'center', padding: '0 16px', gap: 10}}>
        <Ph.CaretLeft size={28} weight="bold" color={p.ink} />
        <span style={{...ui(700, 22, p.ink), display: 'flex', alignItems: 'center', gap: 6}}>{txt(d.handle) || 'yourbrand'}<Ph.CaretDown size={15} weight="bold" /></span>
        <Ph.PencilSimpleLine size={28} color={p.ink} style={{marginLeft: 'auto'}} />
      </div>
      <div style={{...abs(a.search), borderRadius: 12, background: p.bubble, display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 14}}>
        <Ph.MagnifyingGlass size={20} color={p.mut} /><span style={ui(400, 17, p.mut)}>{tr('Search')}</span>
      </div>
      <span style={{position: 'absolute', left: 16, top: 166, ...ui(700, 18, p.ink)}}>{tr('Messages')}</span>
      <span style={{position: 'absolute', right: 16, top: 166, ...ui(600, 17, IG_BLUE)}}>
        {isFinite(req) ? `${tr('Requests')} (${fmtIG(req)})` : tr('Requests')}</span>
      {list.map((x, idx) => {
        const r = x.r ?? {};
        const y = INBOX_TOP + slotY(list, idx, ROW);
        const unread = r.unread !== false && x.T >= 0;
        const fresh = x.T >= 0 ? ease(t, x.T, 0.25) * (1 - ease(t, x.T + 1.2, 0.8)) : 0;
        return (
          <div key={x.i} style={{position: 'absolute', left: 0, top: y, width: PW, height: ROW, display: 'flex', alignItems: 'center', gap: 14, padding: '0 16px',
            boxSizing: 'border-box', opacity: x.k, transform: `translateX(${(1 - x.k) * -30}px)`, background: fresh > 0 ? rgba(st.acc, 0.1 * fresh) : undefined}}>
            <Avatar src={file(r.avatar)} name={txt(r.name) || '?'} size={58} i={x.i + 2} />
            <div style={{flex: 1, minWidth: 0}}>
              <div style={{...ui(unread ? 700 : 500, 17, p.ink), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{txt(r.name)}</div>
              <div style={{...ui(unread ? 600 : 400, 15, unread ? p.ink : p.mut), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                {txt(r.text)}<span style={{color: p.mut, fontWeight: 400}}>{` · ${txt(r.time) || tr(x.T >= 0 ? 'now' : '2h')}`}</span>
              </div>
            </div>
            {unread ? <div style={{width: 10, height: 10, borderRadius: 5, background: IG_BLUE, flex: 'none'}} /> : <Ph.Camera size={26} color={p.mut} />}
          </div>
        );
      })}
    </>
  );
};

// ------------------------------------------------------------------ Instagram, faza V2 (22. nov 2026, PLAN §27):
// ekrani o kojima klijenti najčešće pričaju — red priča (i "spotlight"), jedna priča (seen by, ponovna gledanja, lista),
// reel (lajkovi, srce), DM razgovor (automatski odgovor na ključnu reč). Pravi UI umesto ikonica (principles.md 64).
/** Klip u telefonu: trimBefore je u frejmovima kompozicije (fps kompozicije), start u sekundama klipa. */
const MediaVid: React.FC<{src: string; start: number; style: React.CSSProperties}> = ({src, start, style}) => {
  const {fps} = useVideoConfig();
  return <Vid src={staticFile(src)} muted trimBefore={Math.round(start * fps)} style={style} />;
};
const media = (m: any, i: number, style: React.CSSProperties = {}) => {
  const src = file(m);
  const box: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...style};
  // klip kao medij reel-a/priče (PLAN §29.34: <Img> sa .mp4 je bio prazan plavi telefon) → pravi snimak, bez zvuka
  if (src && /\.(mp4|mov|m4v|webm)$/i.test(src)) return <MediaVid src={src} start={Number(m?.start) || 0} style={box} />;
  return src ? <Img src={staticFile(src)} style={box} />
    : <div style={{position: 'absolute', inset: 0, background: TILE_BG[i % TILE_BG.length], ...style}} />;
};
const TRAY_Y = 112;
/** Širina mesta u redu priča: svi staju u ekran (ništa isečeno na ivici, Petar 22.11.). */
const trayW = (n: number) => Math.min(96, (PW - 16) / (n + 1));

const igStoriesAnchors = (st: St): Record<string, Rect> => {
  const n = 1 + Math.min(5, (st.d.stories ?? []).length);
  const a: Record<string, Rect> = {
    header: {x: 0, y: 56, w: PW, h: 50}, tray: {x: 0, y: TRAY_Y, w: PW, h: 128}, feed: {x: 0, y: 290, w: PW, h: 600},
    you: {x: 8, y: TRAY_Y, w: trayW(n - 1), h: 128},
  };
  for (let i = 0; i < n; i++) a[`story${i}`] = {x: 8 + i * trayW(n - 1), y: TRAY_Y, w: trayW(n - 1), h: 128};
  return a;
};
const IgStories: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, p = st.pal, t = st.t;
  const others: any[] = (d.stories ?? []).slice(0, 5);
  const me = {name: txt(d.handle) || 'yourbrand', avatar: d.avatar};
  // spotlight: tvoja priča je na kraju reda (među tuđim), na reč klizne na prvo mesto i zasvetli
  const spT = d.spotlight ? T(d.spotlight, 1e9) : -1;
  const sp = d.spotlight ? ease(t, spT, 0.9) : 1;
  const n = others.length;
  const TRAY_W = trayW(n);
  const AV = Math.min(82, TRAY_W - 8);
  const slot = (i: number) => 8 + i * TRAY_W;
  const ring = d.spotlight ? ease(t, spT + 0.5, 0.5) : 0;
  const glow = ring * (0.65 + 0.35 * Math.sin((t - spT) * 5));
  return (
    <>
      {st.comp ? null : <div style={{position: 'absolute', left: 0, top: 54, width: PW, height: 52, display: 'flex', alignItems: 'center', padding: '0 16px'}}>
        <span style={{...ui(700, 30, p.ink, 1), fontStyle: 'italic', letterSpacing: '-0.02em'}}>Instagram</span>
        <div style={{marginLeft: 'auto', display: 'flex', gap: 22}}><Ph.Heart size={28} color={p.ink} /><Ph.MessengerLogo size={28} color={p.ink} /></div>
      </div>}
      {others.map((s, i) => {
        const k = typeof s?.atT === 'number' ? ease(t, s.atT, 0.4) : 1;
        const x = d.spotlight ? slot(i) + TRAY_W * sp : slot(i + 1);
        return (
          <div key={i} style={{position: 'absolute', left: x, top: TRAY_Y, width: TRAY_W, display: 'flex', flexDirection: 'column', alignItems: 'center',
            gap: 6, opacity: k * (1 - 0.35 * ring), transform: `scale(${0.9 + 0.1 * k})`}}>
            {s?.seen ? <div style={{width: AV, height: AV, borderRadius: AV / 2, border: `2px solid ${p.line}`, padding: 3, boxSizing: 'border-box'}}>
              <Avatar src={file(s?.avatar)} name={txt(s?.name) || '?'} size={AV - 10} i={i + 1} /></div>
              : <Avatar src={file(s?.avatar)} name={txt(s?.name) || '?'} size={AV} ring i={i + 1} />}
            <span style={{...ui(400, 14, p.ink), maxWidth: TRAY_W - 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{txt(s?.name)}</span>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: d.spotlight ? slot(n) + (slot(0) - slot(n)) * sp : slot(0), top: TRAY_Y - 6 * ring, width: TRAY_W,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, zIndex: 5, transform: `scale(${1 + 0.18 * ring})`, transformOrigin: '50% 40%'}}>
        <div style={{borderRadius: 999, boxShadow: glow > 0 ? `0 0 ${34 * glow}px ${rgba('#E1306C', 0.75 * glow)}` : undefined}}>
          <Avatar src={file(me.avatar)} name={me.name} size={AV} ring i={0} />
        </div>
        <span style={{...ui(ring > 0.5 ? 700 : 400, 14, p.ink)}}>{d.spotlight ? me.name : 'Your story'}</span>
      </div>
      {d.spotlight && ring > 0 ? (
        <div style={{position: 'absolute', left: slot(0) + 4, top: TRAY_Y + 128, padding: '5px 12px', borderRadius: 999, background: IgGradient,
          ...ui(700, 13, '#fff', 1), opacity: ring, transform: `scale(${0.7 + 0.3 * ring})`, transformOrigin: '20% 0%', zIndex: 6}}>
          {txt(d.spotlight.label) || tr('Shown first')}</div>
      ) : null}
      {st.comp ? null : <div style={{position: 'absolute', left: 0, top: 290, width: PW, borderTop: `1px solid ${p.line}`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px'}}>
          <Avatar src={file(d.postAvatar)} name={txt(d.postName) || 'creator'} size={36} ring i={4} />
          <span style={ui(700, 16, p.ink)}>{txt(d.postName) || 'creator'}</span>
          <Ph.DotsThree size={24} weight="bold" color={p.ink} style={{marginLeft: 'auto'}} />
        </div>
        <div style={{position: 'relative', width: PW, height: 470, overflow: 'hidden'}}>{media(d.post, 5)}</div>
        <div style={{display: 'flex', gap: 18, padding: '12px 14px'}}><Ph.Heart size={28} color={p.ink} /><Ph.ChatCircle size={28} color={p.ink} />
          <Ph.PaperPlaneTilt size={28} color={p.ink} /><Ph.BookmarkSimple size={28} color={p.ink} style={{marginLeft: 'auto'}} /></div>
      </div>}
    </>
  );
};

/** Visina liste gledalaca po broju redova (bez praznog belog prostora ispod). */
export const igSheetH = (d: any) => Math.min(470, 130 + Math.min(5, (d?.sheet?.rows ?? []).length) * 72);
const igStoryAnchors = (st: St): Record<string, Rect> => ({
  header: {x: 0, y: 40, w: PW, h: 90}, media: {x: 0, y: 0, w: PW, h: PH}, sticker: {x: 40, y: 360, w: PW - 80, h: 160},
  seen: {x: 0, y: PH - 120, w: PW, h: 110}, sheet: {x: 0, y: PH - igSheetH(st.d), w: PW, h: igSheetH(st.d)}, input: {x: 12, y: PH - 92, w: PW - 24, h: 52},
});
const IgStory: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, t = st.t;
  const segs = Math.max(1, Math.min(8, Number(d.segments ?? 3)));
  const cur = Math.max(0, Math.min(segs - 1, Number(d.current ?? 0)));
  const prog = Math.min(1, t / 6);
  const own = d.own !== false;
  const sheet = d.sheet;
  const shT = sheet ? T(sheet, 1e9) : 1e9;
  const sk = ease(t, shT, 0.55);
  const stick = d.sticker;
  const stT = stick ? T(stick, 0.3) : 1e9;
  const stk = ease(t, stT, 0.5, POP);
  const views = d.viewers != null ? countAt(d.viewers, t) : NaN;
  const reps = d.replays != null ? countAt(d.replays, t) : NaN;
  const repT = d.replays ? T(d.replays, 0) : 0;
  const rk = d.replays ? ease(t, repT, 0.4, POP) : 0;
  const rows: any[] = sheet?.rows ?? [];
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: '#000'}}>{media(d.media, 3)}
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 200, background: 'linear-gradient(180deg, rgba(0,0,0,0.45), rgba(0,0,0,0))'}} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 260, background: 'linear-gradient(0deg, rgba(0,0,0,0.6), rgba(0,0,0,0))'}} /></div>
      <div style={{position: 'absolute', left: 10, right: 10, top: 60, display: 'flex', gap: 4}}>
        {Array.from({length: segs}).map((_, i) => (
          <div key={i} style={{flex: 1, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.35)', overflow: 'hidden'}}>
            <div style={{width: `${(i < cur ? 1 : i === cur ? prog : 0) * 100}%`, height: '100%', background: '#fff'}} /></div>
        ))}
      </div>
      <div style={{position: 'absolute', left: 14, top: 76, display: 'flex', alignItems: 'center', gap: 10}}>
        <Avatar src={file(d.avatar)} name={txt(d.handle) || 'yourbrand'} size={38} i={0} />
        <span style={ui(700, 16, '#fff')}>{txt(d.handle) || 'yourbrand'}</span><span style={ui(400, 15, 'rgba(255,255,255,0.75)')}>{txt(d.time) || '2h'}</span>
      </div>
      {stick ? (
        <div style={{position: 'absolute', left: 40, right: 40, top: 380, display: 'flex', justifyContent: 'center', transform: `scale(${stk}) rotate(-3deg)`, opacity: Math.min(1, stk * 2)}}>
          <div style={{padding: '14px 22px', borderRadius: 14, background: '#fff', ...ui(800, 26, '#111', 1.15), textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>{txt(stick)}</div>
        </div>
      ) : null}
      {own ? (
        <div style={{position: 'absolute', left: 16, right: 16, bottom: 30, display: 'flex', alignItems: 'center', gap: 10}}>
          <div style={{display: 'flex'}}>{[0, 1, 2].map((i) => <div key={i} style={{marginLeft: i ? -12 : 0, border: '2px solid #000', borderRadius: 99}}>
            <Avatar src={null} name={'abc'[i]} size={34} i={i + 2} /></div>)}</div>
          <span style={{...ui(600, 17, '#fff'), display: 'flex', alignItems: 'center', gap: 6}}><Ph.Eye size={20} color="#fff" />
            {isFinite(views) ? `${tr('Seen by')} ${fmtIG(views)}` : tr('Activity')}</span>
          {d.replays ? (
            <span style={{marginLeft: 'auto', padding: '6px 12px', borderRadius: 999, background: rgba(st.acc, 0.9), display: 'flex', alignItems: 'center', gap: 6,
              ...ui(700, 16, '#000'), transform: `scale(${rk})`}}><Ph.ArrowsClockwise size={18} weight="bold" />
              {isFinite(reps) ? `${fmtIG(reps)} ${txt(d.replays.label) || 'replays'}` : txt(d.replays)}</span>
          ) : null}
        </div>
      ) : (
        <div style={{...abs(a.input), borderRadius: 26, border: '1.5px solid rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', padding: '0 18px', gap: 12}}>
          <span style={{...ui(400, 17, 'rgba(255,255,255,0.85)'), flex: 1}}>{txt(d.input) || tr('Send message')}</span>
          <Ph.Heart size={26} color="#fff" /><Ph.PaperPlaneTilt size={26} color="#fff" /></div>
      )}
      {sheet && sk > 0 ? (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: igSheetH(d), transform: `translateY(${(1 - sk) * (igSheetH(d) + 10)}px)`, background: '#fff',
          borderRadius: '22px 22px 0 0', padding: '14px 18px', boxSizing: 'border-box', zIndex: 20}}>
          <div style={{width: 40, height: 5, borderRadius: 3, background: '#D0D0D0', margin: '0 auto 14px'}} />
          <div style={{...ui(700, 19, '#000'), marginBottom: 10}}>{txt(sheet.title) || tr('Viewers')}</div>
          {arrivals(rows, t).slice(0, 5).map((x, idx) => {
            const r = x.r ?? {};
            const hot = r.tone === 'good' || /×|x\b|times/i.test(txt(r.note));
            return (
              <div key={x.i} style={{position: 'absolute', left: 18, right: 18, top: 86 + slotY(arrivals(rows, t).slice(0, 5), idx, 72), height: 64, display: 'flex',
                alignItems: 'center', gap: 12, opacity: x.k, transform: `translateX(${(1 - x.k) * -24}px)`}}>
                <Avatar src={file(r.avatar)} name={txt(r.name) || '?'} size={48} i={x.i + 3} />
                <span style={{...ui(600, 17, '#000'), flex: 1}}>{txt(r.name)}</span>
                {txt(r.note) ? <span style={{padding: '5px 10px', borderRadius: 999, background: hot ? rgba(st.acc, 0.22) : '#EFEFEF', ...ui(700, 14, '#000')}}>{txt(r.note)}</span> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
};

const igReelAnchors = (st: St): Record<string, Rect> => ({
  media: {x: 0, y: 0, w: PW, h: PH}, rail: {x: PW - 80, y: 470, w: 80, h: 330}, likes: {x: PW - 80, y: 470, w: 80, h: 80},
  caption: {x: 0, y: PH - 210, w: PW - 80, h: 190}, center: {x: 90, y: 330, w: 250, h: 250},
});
const IgReel: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, t = st.t;
  const likes = d.likes != null ? countAt(d.likes, t) : NaN;
  const lT = d.like ? T(d.like, 1e9) : 1e9;
  const lk = ease(t, lT, 0.5, POP);
  const burst = lk * (1 - ease(t, lT + 0.7, 0.4));
  const views = d.views != null ? countAt(d.views, t) : NaN;
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: '#000'}}>{media(d.media, 6)}
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 360, background: 'linear-gradient(0deg, rgba(0,0,0,0.65), rgba(0,0,0,0))'}} /></div>
      <div style={{position: 'absolute', left: 16, top: 66, ...ui(700, 24, '#fff')}}>{tr('Reels')}</div>
      {isFinite(views) ? <div style={{position: 'absolute', right: 16, top: 70, display: 'flex', alignItems: 'center', gap: 6, ...ui(700, 17, '#fff')}}>
        <Ph.Play size={18} weight="fill" color="#fff" />{fmtIG(views)}</div> : null}
      <div style={{...abs(a.rail), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22}}>
        {[{I: Ph.Heart, v: isFinite(likes) ? fmtIG(likes) : txt(d.likesText) || '24.1K', on: lk > 0.5},
          {I: Ph.ChatCircle, v: txt(d.commentCount) || '312'}, {I: Ph.PaperPlaneTilt, v: txt(d.shares) || '1.2K'}, {I: Ph.DotsThreeVertical, v: ''}].map((x, i) => (
          <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4}}>
            <x.I size={34} weight={x.on ? 'fill' : 'regular'} color={x.on ? '#FF3040' : '#fff'} style={{transform: i === 0 ? `scale(${1 + 0.25 * burst})` : undefined}} />
            {x.v ? <span style={ui(600, 14, '#fff')}>{x.v}</span> : null}
          </div>
        ))}
      </div>
      {burst > 0.02 ? <div style={{position: 'absolute', left: PW / 2 - 70, top: 360, opacity: burst, transform: `scale(${0.6 + 0.6 * lk})`}}>
        <Ph.Heart size={140} weight="fill" color="#FF3040" /></div> : null}
      <div style={{...abs(a.caption), padding: '0 16px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'flex-end', paddingBottom: 26}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <Avatar src={file(d.avatar)} name={txt(d.handle) || 'yourbrand'} size={36} i={0} />
          <span style={ui(700, 16, '#fff')}>{txt(d.handle) || 'yourbrand'}</span>
          <span style={{padding: '4px 12px', borderRadius: 8, border: '1.5px solid rgba(255,255,255,0.8)', ...ui(600, 14, '#fff')}}>{tr('Follow')}</span>
        </div>
        {txt(d.caption) ? <div style={{...ui(400, 16, '#fff', 1.3), maxHeight: 44, overflow: 'hidden'}}>{txt(d.caption)}</div> : null}
        <div style={{display: 'flex', alignItems: 'center', gap: 8, ...ui(400, 14, '#fff')}}><Ph.MusicNotesSimple size={16} color="#fff" />{txt(d.sound) || tr('Original audio')}</div>
      </div>
    </>
  );
};

const DM_TOP = 128;
/** Raspored poruka (isti za kameru i crtanje): visina balona po dužini teksta, razmak veći ispod automatskog odgovora. */
const dmLayout = (msgs: any[]) => {
  let y = DM_TOP + 30;
  return msgs.map((m) => {
    const text = txt(m);
    const h = Math.ceil(Math.max(1, text.length) / 26) * 26 + 26 + (m?.auto ? 22 : 0);
    const r = {x: 0, y, w: PW, h};
    y += h + 12;
    return r;
  });
};
const igDmAnchors = (st: St): Record<string, Rect> => {
  const msgs = (st.d.messages ?? []).slice(0, 8);
  const a: Record<string, Rect> = {header: {x: 0, y: 64, w: PW, h: 52}, thread: {x: 0, y: DM_TOP, w: PW, h: 700}, input: {x: 12, y: PH - 92, w: PW - 24, h: 52}};
  dmLayout(msgs).forEach((r, i) => { a[`msg${i}`] = r; });
  return a;
};
const IgDm: React.FC<{st: St; a: Record<string, Rect>}> = ({st, a}) => {
  const d = st.d, p = st.pal, t = st.t;
  const msgs: any[] = (d.messages ?? []).slice(0, 8);
  const kw = txt(d.keyword).toLowerCase();
  const lay = dmLayout(msgs);
  return (
    <>
      <div style={{position: 'absolute', left: 0, top: 54, width: PW, height: 60, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 12,
        borderBottom: `1px solid ${p.line}`}}>
        <Ph.CaretLeft size={26} weight="bold" color={p.ink} />
        <Avatar src={file(d.avatar)} name={txt(d.name) || tr('Lead')} size={40} i={3} />
        <div><div style={ui(700, 17, p.ink)}>{txt(d.name) || tr('New lead')}</div><div style={ui(400, 13, p.mut)}>{txt(d.status) || tr('Active now')}</div></div>
      </div>
      {msgs.map((m0, i) => {
        const m = m0 ?? {};
        const T0 = typeof m?.atT === 'number' ? m.atT : -1;
        const you = m.from === 'you';
        const top = lay[i].y;
        // "kuca…" pre poruke (taktovi u razgovoru, nikad jedan balon mirno: principles.md 63)
        if (T0 >= 0 && t < T0 - 0.05) {
          const typing = t >= T0 - 0.75 && (i === 0 || t >= (msgs[i - 1]?.atT ?? -1));
          if (!typing) return null;
          return (
            <div key={i} style={{position: 'absolute', left: 14, right: 14, top, display: 'flex', justifyContent: you ? 'flex-end' : 'flex-start'}}>
              <div style={{padding: '14px 18px', borderRadius: 22, background: you ? 'rgba(123,63,228,0.18)' : p.bubble, display: 'flex', gap: 6}}>
                {[0, 1, 2].map((j) => <div key={j} style={{width: 9, height: 9, borderRadius: 5, background: p.mut,
                  opacity: 0.4 + 0.6 * Math.max(0, Math.sin((t * 7) - j * 0.9))}} />)}
              </div>
            </div>
          );
        }
        const k = T0 < 0 ? 1 : ease(t, T0 - 0.05, 0.4, POP);
        const text = txt(m);
        const isKw = kw && text.toLowerCase().trim() === kw;
        const last = i === msgs.length - 1 || (typeof msgs[i + 1]?.atT === 'number' && t < msgs[i + 1].atT - 0.75);
        const seen = you && last && T0 >= 0 && t > T0 + 1.0;
        return (
          <div key={i} style={{position: 'absolute', left: 14, right: 14, top, display: 'flex', flexDirection: 'column', alignItems: you ? 'flex-end' : 'flex-start',
            opacity: Math.min(1, k * 1.4), transform: `scale(${0.85 + 0.15 * k})`, transformOrigin: you ? '100% 50%' : '0% 50%'}}>
            <div style={{maxWidth: 300, padding: '12px 16px', borderRadius: 22, background: you ? 'linear-gradient(135deg,#7B3FE4,#3D7BFF)' : p.bubble,
              ...ui(isKw ? 800 : 400, isKw ? 20 : 17, you ? '#fff' : p.ink, 1.3), letterSpacing: isKw ? '0.04em' : undefined}}>{isKw ? text.toUpperCase() : text}</div>
            {m.auto ? <div style={{marginTop: 4, display: 'flex', alignItems: 'center', gap: 4, ...ui(500, 12, p.mut)}}><Ph.Sparkle size={12} weight="fill" color={p.mut} />{tr('Sent automatically')}</div> : null}
            {seen ? <div style={{marginTop: 3, ...ui(500, 12, p.mut), opacity: ease(t, T0 + 1.0, 0.3)}}>{tr('Seen')}</div> : null}
          </div>
        );
      })}
      <div style={{...abs(a.input), borderRadius: 26, background: p.bubble, display: 'flex', alignItems: 'center', padding: '0 18px', gap: 12}}>
        <span style={{...ui(400, 17, p.mut), flex: 1}}>{tr('Message…')}</span><Ph.Microphone size={24} color={p.ink} /><Ph.Image size={24} color={p.ink} />
      </div>
    </>
  );
};

const instagram: Skin = {
  menuFrom: 'header',
  frame: 'phone',
  size: {w: PW, h: PH},
  pal: IG_PAL,
  maxZoom: 2.6,
  anchors: (st) => {
    const sc = st.d.screen ?? 'profile';
    const a = sc === 'insights' ? igInsightsAnchors(st) : sc === 'inbox' ? igInboxAnchors(st) : sc === 'stories' ? igStoriesAnchors(st)
      : sc === 'story' ? igStoryAnchors(st) : sc === 'reel' ? igReelAnchors(st) : sc === 'dm' ? igDmAnchors(st) : igProfileAnchors(st);
    if (sc === 'profile' && st.d.follow) (a as any).__taps = [{x: a.button.x + a.button.w / 2, y: a.button.y + a.button.h / 2, T: T(st.d.follow, 1e9), click: true}];
    return a;
  },
  base: (st) => {
    const sc = st.d.screen ?? 'profile';
    return sc === 'inbox' ? {x: PW / 2, y: 370, s: 2.05} : sc === 'insights' ? {x: PW / 2, y: 392, s: 1.9}
      : sc === 'stories' ? {x: PW / 2, y: 196, s: 2.2} : sc === 'story' ? {x: PW / 2, y: 520, s: 1.6} : sc === 'reel' ? {x: PW / 2, y: 600, s: 1.5}
      : sc === 'dm' ? {x: PW / 2, y: 330, s: 1.9} : {x: PW / 2, y: 262, s: 2.15};
  },
  // priča: kad lista gledalaca izađe, kamera priđe listi (čitljivo na telefonu)
  autoZoom: (st) => (st.d.screen === 'story' && st.d.sheet ? [{to: 'sheet', T: T(st.d.sheet, 1e9) + 0.1}] : []),
  Body: ({st, a}) => {
    const sc = st.d.screen ?? 'profile';
    return sc === 'insights' ? <IgInsights st={st} a={a} /> : sc === 'inbox' ? <IgInbox st={st} a={a} /> : sc === 'stories' ? <IgStories st={st} a={a} />
      : sc === 'story' ? <IgStory st={st} a={a} /> : sc === 'reel' ? <IgReel st={st} a={a} /> : sc === 'dm' ? <IgDm st={st} a={a} /> : <IgProfile st={st} a={a} />;
  },
};

// ------------------------------------------------------------------ iPhone zaključan ekran (notifikacije)
const LOCK_PAL: {light: Pal; dark: Pal} = {
  light: {bg: '#1B2140', rail: '#1B2140', card: 'rgba(245,245,247,0.86)', line: 'rgba(0,0,0,0.08)', ink: '#111', mut: '#5E5E66', bubble: '#E9E9EE', menu: '#FFF'},
  dark: {bg: '#0B0B10', rail: '#0B0B10', card: 'rgba(40,40,46,0.86)', line: 'rgba(255,255,255,0.08)', ink: '#F5F5F7', mut: '#A1A1AA', bubble: '#2C2C30', menu: '#2C2C30'},
};
const N_TOP = 318, N_GAP = 10;
const noteH = (n: any) => (txt(n?.body).length > 44 ? 112 : 92);

const iphone: Skin = {
  menuFrom: 'clock',
  frame: 'phone',
  size: {w: PW, h: PH},
  pal: LOCK_PAL,
  maxZoom: 2.6,
  anchors: (st) => {
    const a: Record<string, Rect> = {clock: {x: 0, y: 80, w: PW, h: 190}, list: {x: 10, y: N_TOP, w: PW - 20, h: 470}};
    // stvarne visine kartica (noteH), redom čitanja: prva gore, svaka sledeća ispod (Petar 22.11., dyn-meta v7 s04)
    let ny = N_TOP;
    (st.d.notifications ?? []).slice(0, 5).forEach((n: any, i: number) => { a[`n${i}`] = {x: 10, y: ny, w: PW - 20, h: noteH(n)}; ny += noteH(n) + N_GAP; });
    a.top = {x: 0, y: 60, w: PW, h: 520};
    return a;
  },
  base: () => ({x: PW / 2, y: 366, s: 1.82}),
  Body: ({st}) => {
    const d = st.d, t = st.t;
    // komponenta (fit) na tamnoj okolini: tamna obaveštenja; pozadinu daje okolina (bez gradijenta u pravougaoniku)
    // u splitu (komponenta na NAŠOJ pozadini, bez plave podloge zaključanog ekrana, Petar 27.11. forbes 1:09):
    // obaveštenja prate temu pozornice (svetla pozadina → svetle iOS kartice)
    const glass = st.comp ? (st.stageDark ? LOCK_PAL.dark : LOCK_PAL.light) : st.dark ? LOCK_PAL.dark : LOCK_PAL.light;
    const list = arrivals(d.notifications ?? [], t).slice(0, 6);
    const wall = txt(d.wallpaper) || `radial-gradient(120% 70% at 20% 10%, ${rgba(st.acc, 0.55)} 0%, transparent 55%), radial-gradient(90% 60% at 90% 80%, #5B3CC4 0%, transparent 60%), linear-gradient(180deg, #141833 0%, #0C0E1F 100%)`;
    let y = N_TOP;
    return (
      <>
        {st.bare || st.comp ? null : <div style={{position: 'absolute', inset: 0, background: wall}} />}
        {st.comp ? null : (
          <>
            <div style={{position: 'absolute', left: 0, top: 62, width: PW, display: 'flex', justifyContent: 'center'}}><Ph.LockSimple size={22} weight="fill" color="rgba(255,255,255,0.9)" /></div>
            <div style={{position: 'absolute', left: 0, top: 96, width: PW, textAlign: 'center', ...ui(600, 22, 'rgba(255,255,255,0.92)')}}>{txt(d.date) || tr('Friday, November 14')}</div>
            <div style={{position: 'absolute', left: 0, top: 118, width: PW, textAlign: 'center', ...ui(600, 108, 'rgba(255,255,255,0.95)', 1), letterSpacing: '-0.02em'}}>
              {txt(d.time) || '9:41'}</div>
          </>
        )}
        {list.map((x, idx) => {
          const n = x.r ?? {};
          const h = noteH(n);
          const top = y;
          y += (h + N_GAP) * x.k;
          // ulazi odozdo, mekano (sistem pokreta, motion.ts); u komponenti se cela grupa podiže dok red ulazi, pa red ostaje
          // na svom mestu (inače bi dok ulazi bio ispod okvira, isečen)
          const drop = st.comp ? 0 : (1 - x.k) * MOTION.dy;
          return (
            <div key={x.i} style={{position: 'absolute', left: 10, top: top + drop, width: PW - 20, height: h, borderRadius: 24, background: glass.card,
              boxShadow: '0 10px 30px rgba(0,0,0,0.25)', opacity: x.k * (idx > 3 ? Math.max(0, 1 - (idx - 3) * 0.5) : 1),
              transform: `scale(${0.94 + 0.06 * x.k})`, display: 'flex', gap: 12, padding: '14px 14px', boxSizing: 'border-box'}}>
              <AppIcon app={txt(n.app) || 'messages'} size={42} />
              <div style={{flex: 1, minWidth: 0}}>
                <div style={{display: 'flex', alignItems: 'baseline', gap: 8}}>
                  <span style={{...ui(700, 17, glass.ink), flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{txt(n.title)}</span>
                  <span style={ui(400, 14, glass.mut)}>{txt(n.time) || tr(x.T >= 0 ? 'now' : '2m ago')}</span>
                </div>
                <div style={{...ui(400, 16, glass.ink, 1.3), display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}>{txt(n.body)}</div>
              </div>
            </div>
          );
        })}
{st.comp ? null : (
          <>
        <div style={{position: 'absolute', left: 44, top: 836, width: 54, height: 54, borderRadius: 27, background: 'rgba(255,255,255,0.18)', display: 'grid', placeItems: 'center'}}>
          <Ph.Flashlight size={26} weight="fill" color="#fff" /></div>
        <div style={{position: 'absolute', right: 44, top: 836, width: 54, height: 54, borderRadius: 27, background: 'rgba(255,255,255,0.18)', display: 'grid', placeItems: 'center'}}>
          <Ph.Camera size={26} weight="fill" color="#fff" /></div>
                </>
        )}
      </>
    );
  },
};

export const PHONE_SKINS: Record<string, Skin> = {instagram, iphone};
export {Caret};
