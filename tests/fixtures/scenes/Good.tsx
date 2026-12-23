import React from 'react';
import {Face, Fit, abs, ui} from 'ccc-kit';
import type {SceneProps} from 'ccc-kit';

/** CI: a small scene with a kit photo, text and movement on a word. */
export const Good: React.FC<SceneProps> = ({t, dur, W, H, acc, cue}) => {
  const p = Math.min(1, Math.max(0, (t - cue('hit')) / 0.4));
  return (
    <div style={{position: 'absolute', width: W, height: H, background: '#EEF1F6'}}>
      <Fit box={[0, 0, 840, 460]} t={t} dur={dur}>
        <div style={{...abs(0, 0, 840, 460), borderRadius: 40, background: '#fff'}}>
          <div style={abs(50, 130, 200, 200)}><Face i={3} s={200} /></div>
          <div style={{...abs(300, 140, 500, 80), ...ui(64, 600), color: '#10131A'}}>New edit</div>
          <div style={{...abs(300, 260, 160 + 260 * p, 20), borderRadius: 10, background: acc}} />
        </div>
      </Fit>
    </div>
  );
};
