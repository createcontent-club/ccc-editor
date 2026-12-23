import React, {createContext, useContext} from 'react';
import {OffthreadVideo, getInputProps} from 'remotion';

/** Skrivena kopija momenta za merenje konačnog izgleda (TopHalf CenterFit): snimak se ne dekodira, ostaje okvir iste
 *  veličine. Tako se i momenti sa snimkom (faceoff, mediatext, video) mere u konačnom izgledu, ne frejm po frejm
 *  (CCC 27.11., test 00:55: tekst koji se pojavi ispod je pomerao celu grupu naviše). */
export const MeasureCtx = createContext(false);

/**
 * Video za kompoziciju. U geometrijskoj probi (`probe: true`, engine/ccc/geometry.py) umesto snimka stoji prazan blok
 * iste veličine: proba meri samo raspored elemenata, a dekodiranje snimka na svakom frejmu je trošilo ~2 s po frejmu
 * (revizija 24.11.: ~90 s za video od 60 s). Raspored ostaje identičan.
 */
export const Vid: React.FC<React.ComponentProps<typeof OffthreadVideo> & {clip?: boolean}> = ({clip, ...props}) => {
  const measuring = useContext(MeasureCtx);
  // `ccc stills` (probeSpeaker): kadar kao u gotovom videu, sa govornikom; tim kadrovima se proveravaju lice, hook i titl
  const {probe, probeClips, probeSpeaker} = getInputProps() as {probe?: boolean; probeClips?: boolean; probeSpeaker?: boolean};
  // probne SLIKE scena (ccc scenes --check): klip iz materijala se vidi, inače dizajner ne može da proveri izrez
  if (measuring || (probe && !probeSpeaker && !(clip && probeClips))) {
    return <div data-probe-video style={{width: '100%', height: '100%', background: '#202020', ...(props.style ?? {})}} />;
  }
  return <OffthreadVideo {...props} />;
};
