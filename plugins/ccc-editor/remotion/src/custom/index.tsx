import React from 'react';
import {scenes} from 'ccc-job-scenes';
import {DirCtx, SafeCtx, StartCtx} from './kit';

/** Scene pisane za jedan video: `kind: "custom"`, `data: {scene, cues: {ime: {at: "w12"}}}` (atT, dir i safe upiše engine).
 *  Kod scena je u work/<ime>/scenes/ (engine/ccc/scenes.py ga objavi ovde i proba svaku pre rendera). */
class Guard extends React.Component<{name: string; children: React.ReactNode}, {err: Error | null}> {
  state = {err: null as Error | null};
  static getDerivedStateFromError(err: Error) { return {err}; }
  render() {
    // ime scene u poruci: engine zna koju da zameni šablonom i renderuje ponovo (video uvek izlazi)
    if (this.state.err) throw new Error(`CCC_SCENE_ERROR <${this.props.name}> ${this.state.err.message}`);
    return this.props.children;
  }
}

export const CustomStage: React.FC<{it: {start: number; end: number; data: Record<string, any>}; t: number; W: number; H: number; acc: string}> = ({it, t, W, H, acc}) => {
  const d = it.data, S = scenes[d.scene];
  if (!S) throw new Error(`CCC_SCENE_ERROR <${d.scene}> scena ne postoji`);
  const cue = (n: string, fb = 0) => (typeof d.cues?.[n]?.atT === 'number' ? d.cues[n].atT : fb);
  return (
    <StartCtx.Provider value={it.start}><DirCtx.Provider value={`jobs/${d.dir ?? d.set}/custom`}><SafeCtx.Provider value={d.safe ?? {l: 120, r: 960, t: 250, b: H > 1000 ? 1500 : 864}}>
      <div data-ccc-scene={d.scene} style={{position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', isolation: 'isolate'}}>
        <Guard name={d.scene}><S t={t - it.start} dur={it.end - it.start} cue={cue} W={W} H={H} acc={acc} dir={d.dir ?? d.set} data={d} /></Guard></div>
    </SafeCtx.Provider></DirCtx.Provider></StartCtx.Provider>
  );
};

/** Pretapanje između dve susedne scene (stil Classic, `blend` s iz engine-a): prethodna stoji ispod dok nova ne pokrije kadar. */
export const CustomPair: React.FC<{it: any; items: any[]; t: number; W: number; H: number; acc: string; blend?: number}> = ({it, items, t, W, H, acc, blend = 0}) => {
  const age = t - it.start, prev = blend && age < blend && !it.data.cut ? items[items.indexOf(it) - 1] : null;
  if (!prev || prev.kind !== 'custom' || (prev.scene ?? 0) !== (it.scene ?? 0) || Math.abs(prev.end - it.start) > 0.06) return <CustomStage it={it} t={t} W={W} H={H} acc={acc} />;
  const p = Math.max(0, age) / blend;
  return <><CustomStage it={prev} t={t} W={W} H={H} acc={acc} /><div style={{position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: p * p * (3 - 2 * p)}}><CustomStage it={it} t={t} W={W} H={H} acc={acc} /></div></>;
};
