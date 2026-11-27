import React, {createContext, useContext} from 'react';
import {OffthreadVideo, getInputProps} from 'remotion';

/** Skrivena kopija momenta za merenje konačnog izgleda (TopHalf CenterFit): snimak se ne dekodira, ostaje okvir iste
 *  veličine. Tako se i momenti sa snimkom (faceoff, mediatext, video) mere u konačnom izgledu, ne frejm po frejm
 *  (Petar 27.11., aazar-trial-2 00:55: tekst koji se pojavi ispod je pomerao celu grupu naviše). */
export const MeasureCtx = createContext(false);

/**
 * Video za kompoziciju. U geometrijskoj probi (`probe: true`, engine/ccc/geometry.py) umesto snimka stoji prazan blok
 * iste veličine: proba meri samo raspored elemenata, a dekodiranje snimka na svakom frejmu je trošilo ~2 s po frejmu
 * (revizija 24.11.: ~90 s za video od 60 s). Raspored ostaje identičan.
 */
export const Vid: React.FC<React.ComponentProps<typeof OffthreadVideo>> = (props) => {
  const measuring = useContext(MeasureCtx);
  if (measuring || (getInputProps() as {probe?: boolean}).probe) {
    return <div data-probe-video style={{width: '100%', height: '100%', background: '#202020', ...(props.style ?? {})}} />;
  }
  return <OffthreadVideo {...props} />;
};
