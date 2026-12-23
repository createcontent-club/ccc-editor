// Visual Explainer: ceo kadar je crtež (bez snimka). Video.tsx piše dizajner za svaki video (work/<ime>/scenes);
// dok ga nema ili kad ne radi, crta se Fallback, pa klijent uvek dobija video. Zvuk pušta CccEdit.
import React, {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import {scenes} from 'ccc-job-scenes';
import {brandTheme as simpleTheme} from './simple/theme';
import {brandTheme as detailedTheme} from './detailed/theme';
import {VoiceCtx} from './voice';
import {FallbackDetailed} from './FallbackDetailed';
import {FallbackSimple} from './FallbackSimple';
import {GalleryDetailed} from './detailed/Gallery';
import {GallerySimple} from './simple/Gallery';

export type ExplainerWord = {id: string; text: string; start: number; end: number; emphasis?: boolean};
export type ExplainerPage = {lines: ExplainerWord[][]; start: number; end: number};
export type ExplainerSpec = {
  style: 'simple' | 'detailed'; mode: 'light' | 'dark'; accent: string; seconds: number; pages: ExplainerPage[];
  font: {family: string; faces: {file: string; weight: string}[]}; ending: {kind: 'follow' | 'comment' | 'link' | 'none'; word: string};
  fallback?: boolean; gallery?: boolean;
};

class Guard extends React.Component<{children: React.ReactNode}, {err: Error | null}> {
  state = {err: null as Error | null};
  static getDerivedStateFromError(err: Error) { return {err}; }
  render() {
    if (this.state.err) throw new Error(`CCC_SCENE_ERROR <Video> ${this.state.err.message}`);
    return this.props.children;
  }
}

const useFont = (f: ExplainerSpec['font']) => {
  const [handle] = useState(() => delayRender('explainer font'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // fajl koji nedostaje ne sme da zaustavi video: tekst tada ide rezervnim fontom
    Promise.all(f.faces.map(async (x) => {
      const face = new FontFace(f.family, `url('${staticFile(x.file)}')`, {weight: x.weight});
      await face.load();
      document.fonts.add(face);
    }).map((q) => q.catch((e) => console.warn(`font ${f.family}: ${e}`)))).then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  return ready;
};

export const ExplainerBody: React.FC<{spec: ExplainerSpec}> = ({spec}) => {
  const ready = useFont(spec.font);
  if (!ready) return null;
  const b = {mode: spec.mode, accent: spec.accent, font: spec.font.family};
  const theme = spec.style === 'simple' ? simpleTheme(b) : detailedTheme(b);
  const Own = spec.fallback ? null : (scenes as Record<string, React.ComponentType>).Video;
  const Spare = spec.style === 'simple' ? FallbackSimple : FallbackDetailed;
  const Demo = spec.style === 'simple' ? GallerySimple : GalleryDetailed;
  return (
    <VoiceCtx.Provider value={{theme, pages: spec.pages, seconds: spec.seconds}}>
      <div data-ccc-scene="Video" style={{position: 'absolute', inset: 0, overflow: 'hidden', isolation: 'isolate'}}>
        {spec.gallery ? <Demo /> : Own ? <Guard><Own /></Guard> : <Spare pages={spec.pages} seconds={spec.seconds} ending={spec.ending} />}
      </div>
    </VoiceCtx.Provider>
  );
};
