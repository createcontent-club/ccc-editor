import React from 'react';
import {SECONDS} from './voice';
import {FLOOR_Y, POSE, Person, Stage, Thread, floor, lineAt, prog} from 'ccc-explainer-simple';

export const Video: React.FC = () => (
  <Stage>
    {(t) => (
      <>
        <Thread pts={lineAt(t, () => floor(FLOOR_Y), [])} accent={prog(t, SECONDS / 2, 0.5)} />
        <Person id="ci" t={t} x={540} y={FLOOR_Y} s={1.1} pose={POSE.proud} level={prog(t, 0.2, 0.5)} />
      </>
    )}
  </Stage>
);
