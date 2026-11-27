import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {EditProps} from './types';
import {Footage} from './CccEdit';
import {Captions} from './components/Captions';
import {Hook} from './components/Hook';
import {TopHalf} from './components/TopHalf';
import type {TopSpec} from './components/TopHalf';
import {DEFAULT_FONT, FontCtx, useCccFonts} from './style';

/**
 * Dynamic Edit, FAZA 1 (PLAN §26.6): probni kadrovi tri scene, samo za razvoj (tools/dynamic_mock.py).
 * Šabloni su postojeći Split Screen momenti (pozornica 1080×960, sadržaj u zoni 900×600 na y 240–840).
 *  1 = govornik preko celog ekrana + kartica ispod titla (titl po pravilu 0.24)
 *  2 = split: pozornica gore, govornik dole, titl na liniji
 *  3 = tamna pozadina, ista pozornica pomerena nadole, titl ispod nje
 */
export type MockProps = EditProps & {
  scene: 1 | 2 | 3;
  stage: TopSpec;
  /** scena 1: centar kartice (y) i skala šablona */
  cardY?: number;
  cardScale?: number;
  /** scena 1: podloga kartice: none | panel (tamno staklo) | scrim (meki gradijent odozdo) */
  cardBg?: 'none' | 'panel' | 'scrim' | 'shade';
  /** shade: najveća tamnoća na dnu ekrana (0–1) */
  shade?: number;
  cardTop?: number;
  /** scena 2: linija podele i isečak govornika */
  line?: number;
  stageScale?: number;
  /** scena 3: vrh pozornice */
  stageTop?: number;
  guides?: boolean;
};

const STAGE = 960; // visina pozornice šablona (Split Screen)

const Guides: React.FC<{lines: {y: number; c: string; label: string}[]}> = ({lines}) => (
  <>
    {/* IG/TikTok UI zone: gore 220, dole 1540, desno dugmad x > 960 */}
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 220, background: 'rgba(255,0,0,0.13)'}} />
    <div style={{position: 'absolute', left: 0, top: 1540, width: 1080, height: 380, background: 'rgba(255,0,0,0.13)'}} />
    <div style={{position: 'absolute', left: 960, top: 1000, width: 120, height: 540, background: 'rgba(255,0,0,0.10)'}} />
    {lines.map((l, i) => (
      <div key={i} style={{position: 'absolute', left: 0, top: l.y, width: 1080, borderTop: `3px dashed ${l.c}`}}>
        <span style={{position: 'absolute', left: 12, top: 4, font: '600 26px Inter, sans-serif', color: l.c}}>{l.label}</span>
      </div>
    ))}
  </>
);

export const DynamicMock: React.FC<MockProps> = (p) => {
  const spec = p.font ?? DEFAULT_FONT;
  const fontsReady = useCccFonts(spec);
  const muted = Boolean(p.audio);
  const line = p.line ?? 960;
  const ss = p.stageScale ?? 1;
  const cardY = p.cardY ?? 1340;
  const cs = p.cardScale ?? 1;
  const top3 = p.stageTop ?? 380;
  let capY = p.captionY;
  let body: React.ReactNode = null;
  let guides: {y: number; c: string; label: string}[] = [];
  if (p.scene === 1) {
    body = (
      <>
        <Footage video={p.video} segments={p.segments} muted={muted} camera={p.camera} srcFps={p.fps} />
        {p.cardBg === 'scrim' ? (
          <div style={{position: 'absolute', left: 0, top: (p.cardTop ?? 1149) - 160, width: 1080, height: 1920,
            background: 'linear-gradient(180deg, rgba(8,8,10,0) 0px, rgba(8,8,10,0.55) 220px, rgba(8,8,10,0.78) 420px, rgba(8,8,10,0.85) 100%)'}} />
        ) : p.cardBg === 'shade' ? (
          // Blaga senka od dna ekrana naviše, između snimka i vizuala: najjača na dnu, nestaje kod titla.
          <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 1920 - ((p.cardTop ?? 1149) - 200),
            background: `linear-gradient(0deg, rgba(0,0,0,${p.shade ?? 0.6}) 0%, rgba(0,0,0,${(p.shade ?? 0.6) * 0.85}) 30%, ` +
              `rgba(0,0,0,${(p.shade ?? 0.6) * 0.5}) 60%, rgba(0,0,0,${(p.shade ?? 0.6) * 0.15}) 85%, rgba(0,0,0,0) 100%)`}} />
        ) : p.cardBg === 'panel' ? (
          <div style={{position: 'absolute', left: 120, top: p.cardTop ?? 1149, width: 840, height: 2 * (cardY - (p.cardTop ?? 1149)),
            borderRadius: 40, background: 'rgba(14,14,17,0.72)', backdropFilter: 'blur(28px)',
            border: '2px solid rgba(255,255,255,0.10)', boxShadow: '0 30px 70px rgba(0,0,0,0.45)'}} />
        ) : null}
        {/* centar zone šablona (540, 540) → centar kartice */}
        <div style={{position: 'absolute', left: 0, top: cardY - 540 * cs, width: 1080, height: STAGE,
          transform: `scale(${cs})`, transformOrigin: '540px 0px'}}>
          <TopHalf height={STAGE} spec={p.stage} bare />
        </div>
      </>
    );
    guides = [{y: cardY, c: '#00E5FF', label: `centar kartice ${cardY}`}];
  } else if (p.scene === 2) {
    const crop = (p.layout as any)?.cropY ?? 505;
    body = (
      <>
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: line, overflow: 'hidden', background: '#0C0C0E'}}>
          <div style={{position: 'absolute', left: 0, top: line - STAGE * ss, width: 1080, height: STAGE,
            transform: `scale(${ss})`, transformOrigin: '540px 0px'}}>
            <TopHalf height={STAGE} spec={p.stage} />
          </div>
        </div>
        <div style={{position: 'absolute', left: 0, top: line, width: 1080, height: 1920 - line, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, top: -crop, width: 1080, height: 1920}}>
            <Footage video={p.video} segments={p.segments} muted={muted} srcFps={p.fps} />
          </div>
        </div>
      </>
    );
    capY = line;
    guides = [{y: line, c: '#00E5FF', label: `linija ${line}`}];
  } else {
    body = (
      <>
        <TopHalf height={1920} spec={{...p.stage, items: []}} />
        <div style={{position: 'absolute', left: 0, top: top3, width: 1080, height: STAGE}}>
          <TopHalf height={STAGE} spec={p.stage} bare />
        </div>
      </>
    );
    capY = top3 + STAGE;
    guides = [{y: top3 + 240, c: '#00E5FF', label: `zona ${top3 + 240}`}, {y: top3 + 840, c: '#00E5FF', label: `${top3 + 840}`}];
  }
  return (
    <FontCtx.Provider value={spec}>
      <AbsoluteFill style={{background: '#000'}}>
        {body}
        {p.hook ? <Hook hook={p.hook} fontsReady={fontsReady} srcFps={p.fps} /> : null}
        {fontsReady ? <Captions captions={p.captions} y={capY} style={p.captionStyle ?? 'clean'} accent={p.captionAccent}
          from={p.captionsFrom ?? 0} srcFps={p.fps} /> : null}
        {p.guides ? <Guides lines={[...guides, {y: capY, c: '#FFD400', label: `titl ${capY}`}]} /> : null}
      </AbsoluteFill>
    </FontCtx.Provider>
  );
};
