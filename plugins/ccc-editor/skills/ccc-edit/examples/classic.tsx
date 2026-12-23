/**
 * CLASSIC, three scenes from a finished video (top half, 1080 x 960). Read for craft: how a picture carries a sentence,
 * how light and a slow camera do the work. The pictures belong to that video.
 */
import React from 'react';
import {CURVE, Focus, Lines, Name, Page, Pic, Plain, fade, k, lit, marker} from 'ccc-kit';
import type {SceneProps} from 'ccc-kit';

const FORMS = {f: 'web-photo-two-forms.jpg', size: [1920, 1080] as [number, number]};
const NEWS = {f: 'web-news-page.jpg', size: [1170, 2532] as [number, number]};
const HOME = {f: 'web-photo-home.jpg', size: [1920, 1080] as [number, number]};
const FIELD = {f: 'web-photo-field.jpg', size: [2560, 1707] as [number, number]};

/** "Inside it's a humanoid on wheels, and when it goes outside it turns into a dog." One photo holds both: light on the wheels, then the camera travels to the other half. */
export const OnePhoto: React.FC<SceneProps> = ({t, dur, cue}) => {
  const dog = cue('w20') - 0.1, wheels = k(t, cue('w13') - 0.15, 0.7, CURVE.soft) * (1 - k(t, dog - 0.5, 0.6, CURVE.soft));
  return (
    <Pic {...FORMS} t={t} dur={dur} drift={0.03} view={[[0, 0.235, 0.42, 1.18], [cue('w11') - 0.2, 0.235, 0.72, 1.3, 1.5], [dog, 0.775, 0.5, 1.14, 1.5]]}>
      <Focus box={[190, 780, 420, 320]} p={wheels} dark={0.5} />
    </Pic>
  );
};

/** "It can climb stairs and walk over grass and gravel." The sentence of the real page, each word marked when it is spoken. */
export const Ground: React.FC<SceneProps> = ({t, dur, cue, acc}) => (
  <>
    <Plain color="#E4E3DF" />
    <Page {...NEWS} t={t} dur={dur} page="#FAFAFA" view={[[0, 1290], [cue('w80') - 0.05, 1500, 1.2]]}>
      <Lines t={t} c={marker(acc)} page="#FAFAFA" dimAt={0.3} lines={[
        {box: [151, 1330, 131, 63], at: cue('w73') - 0.1, len: 0.35},
        {box: [630, 1234, 124, 63], at: cue('w77') - 0.1, len: 0.35},
        {box: [781, 1234, 145, 63], at: cue('w79') - 0.1, len: 0.35},
      ]} />
    </Page>
  </>
);

/** "One robot for indoors and a separate one for outdoors." Both are there from the start, the one being named is lit. */
export const Pair: React.FC<SceneProps> = ({t, dur, cue}) => {
  const a = k(t, cue('w109') - 0.1, 0.5, CURVE.soft), b = k(t, cue('w114') - 0.1, 0.5, CURVE.soft);
  return (
    <>
      <Plain tone="dark" />
      <div style={lit(1 - b, 0.34)}><Pic {...HOME} t={t} dur={dur} w={537} view={[[0, 0.55, 0.45, 1]]} /></div>
      <div style={lit(Math.max(1 - a, b), 0.34)}><Pic {...FIELD} t={t} dur={dur} x={543} w={537} view={[[0, 0.28, 0.55, 1]]} /></div>
      <Name p={fade(t, cue('w109'))} x={120} y={796}>Indoors</Name>
      <Name p={fade(t, cue('w114'))} x={663} y={796}>Outdoors</Name>
    </>
  );
};
