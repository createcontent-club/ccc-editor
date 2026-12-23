// Rezerva za Detailed: glas kao kartica i spisak ključnih reči koje se otkucavaju kad se izgovore, na kraju poziv na akciju.
import React from 'react';
import {Mic} from 'lucide-react';
import type {ExplainerSpec, ExplainerWord} from './Body';
import {Scene, Stage} from './detailed/base';
import {E, on, prog} from './detailed/core';
import {Card, Pill, Wave} from './detailed/parts';
import {Field} from './detailed/scenes';

export const FallbackDetailed: React.FC<Pick<ExplainerSpec, 'pages' | 'seconds' | 'ending'>> = ({pages, seconds, ending}) => {
  const last = pages[pages.length - 1]?.start ?? seconds;
  const end = ending.kind === 'none' ? seconds : Math.min(last, seconds - 1.4);
  const n = Math.max(1, Math.min(5, Math.round(end / 9)));
  const marks = Array.from({length: n}, (_, i) => pages.find((p) => p.start >= (i * end) / n)?.start ?? (i * end) / n);
  const keys = (a: number, b: number): ExplainerWord[] => pages.filter((p) => p.start >= a - 0.01 && p.start < b)
    .map((p) => p.lines.flat().find((w) => w.emphasis) ?? [...p.lines.flat()].sort((x, y) => y.text.length - x.text.length)[0]).filter(Boolean).slice(0, 3);
  return (
    <Stage chapters={[0, ...marks.slice(1)]}>
      {marks.map((a, i) => {
        const b = marks[i + 1] ?? end;
        return (
          <Scene key={a} from={i ? a - 0.1 : 0} to={i + 1 < marks.length || end < seconds ? b - 0.2 : seconds} instant={!i}>
            {(t) => (
              <Card x={90} y={650} w={900} h={770} title="Voiceover" icon={Mic}>
                <Wave x={44} y={250} w={800} h={170} t={t} p={1} played={prog(t, a, Math.max(1, b - a), E.lin)} />
                {keys(a, b).map((w, k) => <Pill key={w.id} x={450} y={430 + k * 116} p={on(t, w.start - 0.05)} text={w.text.replace(/[.,!?;:]+$/, '')} />)}
              </Card>
            )}
          </Scene>
        );
      })}
      {end < seconds ? (
        <Scene from={end - 0.1} to={seconds}>
          {(t) => ending.kind === 'follow' ? <Pill x={540} y={1035} p={on(t, end)} text={ending.word || 'Follow'} tone="accent" />
            : <Field y={957} kind={ending.kind === 'link' ? 'link' : 'comment'} text={ending.word} typed={prog(t, end + 0.2, 0.7, E.lin)} word={ending.kind === 'comment'} sent={prog(t, end + 1, 0.3)} />}
        </Scene>
      ) : null}
    </Stage>
  );
};
