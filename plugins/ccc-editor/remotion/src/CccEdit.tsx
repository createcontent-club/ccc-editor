import {CustomPair} from './custom';
import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Vid} from './components/Vid';
import type {CameraCue, EditProps, Segment} from './types';
import {Captions} from './components/Captions';
import {isCardCaption, isCardHook, joinOf} from './components/TextCard';
import {Hook} from './components/Hook';
import {DynamicBody, SplitTop} from './Dynamic';
import type {DynSpec} from './Dynamic';
import {DEFAULT_FONT, FontCtx, useCccFonts} from './style';
import {GeomProbe, Tag} from './components/GeomProbe';
import {setLang} from './i18n';
import {ExplainerBody} from './explainer/Body';

export const segmentFrames = (s: Segment, fps: number) => s.vFrames ?? Math.round((s.srcEnd - s.srcStart) * fps);
const segmentFrom = (s: Segment, fps: number) => s.vFrom ?? Math.round(s.srcStart * fps);

/** Zum jednog segmenta oko lica: skala ide od cue.from do cue.to (spor push-in), ≥ 1 → bez crnih ivica. */
const Shot: React.FC<{cue?: CameraCue; dur: number; children: React.ReactNode}> = ({cue, dur, children}) => {
  const f = useCurrentFrame();
  if (!cue) return <AbsoluteFill>{children}</AbsoluteFill>;
  const scale = interpolate(f, [0, Math.max(1, dur)], [cue.from, cue.to], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{transform: `scale(${scale})`, transformOrigin: `${cue.ox}px ${cue.oy}px`}}>
      {children}
    </AbsoluteFill>
  );
};

/** Nedestruktivni rez: zadržani segmenti originala poređani jedan za drugim. */
export const Footage: React.FC<{video: string; segments: Segment[]; muted: boolean; camera?: CameraCue[]; srcFps: number}> = ({
  video,
  segments,
  muted,
  camera,
  srcFps,
}) => {
  const {fps} = useVideoConfig();
  const mult = Math.max(1, Math.round(fps / srcFps)); // fpsMult: frejmovi izvora → frejmovi kompozicije
  let at = 0;
  return (
    <Tag k="footage">
      {segments.map((s, i) => {
        const dur = segmentFrames(s, srcFps) * mult;
        if (dur <= 0) return null; // isečak zvuka kraći od pola frejma — nema sopstveni frejm
        const el = (
          <Sequence key={`${s.srcStart}-${s.srcEnd}`} from={at} durationInFrames={dur} name={`seg ${s.srcStart.toFixed(2)}–${s.srcEnd.toFixed(2)}s`}>
            <Shot cue={camera?.find((c) => c.seg === i)} dur={dur}>
              <Vid src={staticFile(video)} trimBefore={segmentFrom(s, srcFps) * mult} muted={muted} />
            </Shot>
          </Sequence>
        );
        at += dur;
        return el;
      })}
    </Tag>
  );
};

const SplitTopNow: React.FC<{spec: any; line: number}> = ({spec, line}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps, items = (spec?.items ?? []) as any[];
  // scena pisana za ovaj video (src/custom) crta celu gornju polovinu; na samom rezu važi najbliža, do dva kadra
  const at = (m: number) => items.find((x) => t >= x.start - m / fps && t < x.end - 0.5 / fps + (m > 0.5 ? m / fps : 0));
  const cur = at(0.5) ?? at(2);
  if (cur?.kind === 'custom') {
    return <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: line, overflow: 'hidden'}}><CustomPair it={cur} items={items} blend={spec.blend} t={t} W={1080} H={line} acc={spec.accent} /></div>;
  }
  return <SplitTop spec={items.some((x) => x.kind === 'custom') ? {...spec, items: items.filter((x) => x.kind !== 'custom')} : spec} line={line} t={t} shade="env" />;
};

/** Slojevi (dole → gore): snimak (sa zumom) → hook → titlovi; tekst se ne zumira. */
export const CccEdit: React.FC<EditProps> = ({video, audio, segments, captions, hook, captionY, captionStyle, captionAccent, camera, font, layout, captionsFrom, top, fps, probe, lang, explainer}) => {
  setLang(lang); // pre dece: šabloni čitaju jezik dok se crtaju (i18n.ts)
  const spec = font ?? DEFAULT_FONT;
  const fontsReady = useCccFonts(spec, isCardHook(hook?.style) || isCardCaption(captionStyle));
  const join = joinOf(hook, captions, captionY, captionStyle, captionsFrom ?? 0); // hook prelazi u prvi titl
  const hookEl = hook ? <Tag k="hook"><Hook hook={hook} fontsReady={fontsReady} srcFps={fps} join={join} captionStyle={captionStyle} /></Tag> : null;
  return (
    <FontCtx.Provider value={spec}>
    <AbsoluteFill style={{background: '#000'}} data-ccc-root="">
      {explainer ? (
        // Visual Explainer: ceo kadar je crtež, snimak se ne prikazuje; titlovi su deo stila
        <ExplainerBody spec={explainer} />
      ) : layout?.type === 'dynamic' && top ? (
        // Dynamic Edit: tri scene, hard cut; zum samo u sceni 1 (Dynamic.tsx)
        <DynamicBody spec={top as DynSpec} cropY={layout.cropY ?? 0}
          caps={fontsReady ? {captions: captions.filter((c) => c.y != null && c.y < 0), y: captionY, style: captionStyle ?? 'clean', accent: captionAccent,
            from: captionsFrom ?? 0, srcFps: fps, hook} : undefined}
          footage={(zoom, split) => <Footage video={split && layout.splitVideo ? layout.splitVideo : video} segments={segments} muted={Boolean(audio)}
            camera={zoom ? camera : undefined} srcFps={fps} />} />
      ) : layout?.type === 'split' ? (
        <>
          {/* Gornja polovina: momenti iz plana (engine/ccc/visuals.py), Dark/Light; isti sistem kao Dynamic scena 2
              (PLAN §29.3): UI kao cela kartica, okolina u boji UI-ja bez okvira, ništa isečeno. */}
          <SplitTopNow spec={top} line={layout.line} />
          {/* Donja polovina: isečak izvornog kadra (cropY → linija), bez zuma. */}
          <div style={{position: 'absolute', left: 0, top: layout.line, width: 1080, height: 1920 - layout.line, overflow: 'hidden'}}>
            <div style={{position: 'absolute', left: 0, top: -(layout.cropY ?? 0), width: 1080, height: 1920}}>
              <Footage video={video} segments={segments} muted={Boolean(audio)} camera={undefined} srcFps={fps} />
            </div>
          </div>
        </>
      ) : (
        <Footage video={video} segments={segments} muted={Boolean(audio)} camera={camera} srcFps={fps} />
      )}
      {/* Zvuk je već isečen u engine-u, sa mikro-fade-om na rezovima (bez klikova). */}
      {audio ? <Audio src={staticFile(audio)} /> : null}
      {hook && !join ? hookEl : null}
      {/* Hook i titlovi su na ekranu istovremeno; engine postavlja hook ispod titla ili iznad glave. */}
      {fontsReady && !explainer ? <Tag k="caption"><Captions captions={captions} y={captionY} style={captionStyle ?? 'clean'} accent={captionAccent} from={captionsFrom ?? 0} srcFps={fps} hook={hook} /></Tag> : null}
      {/* kartica koja prelazi u titl: njen tekst nestaje IZNAD podloge titla */}
      {hook && join ? hookEl : null}
      {/* geometrijska proba (engine/ccc/geometry.py): samo u probnom renderu */}
      {probe && fontsReady ? <GeomProbe /> : null}
    </AbsoluteFill>
    </FontCtx.Provider>
  );
};
