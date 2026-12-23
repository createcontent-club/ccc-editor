// Rezerva za Simple: jedna osoba na liniji koja objašnjava, menja poze na svaku stranicu titla, na kraju poziv na akciju.
import React from 'react';
import type {ExplainerSpec} from './Body';
import {E, flat, hit, LineKey, lineAt, prog, track, vtrack, VKey} from './simple/core';
import {flip, Person, POSE as P} from './simple/Person';
import {Disc} from './simple/parts';
import {Pill} from './simple/scenes';
import {floor, pillTop, sag} from './simple/sets';
import {FLOOR_Y as FL, Stage, Thread} from './simple/Stage';

const TURN = [P.talkR, P.proud, flip(P.talkR), P.giveR, P.shrug, flip(P.giveR), P.talkBoth, P.thumbR];
const Y = 760;

export const FallbackSimple: React.FC<Pick<ExplainerSpec, 'pages' | 'seconds' | 'ending'>> = ({pages, seconds, ending}) => {
  const last = pages[pages.length - 1]?.start ?? seconds;
  const cta = ending.kind === 'none' ? seconds + 9 : Math.min(last, seconds - 1.4);
  const pose: VKey[] = pages.filter((p) => p.start < cta).map((p, i) => [Math.max(0, p.start - 0.1), TURN[i % TURN.length], 0.55, E.settle]);
  const L = (at: number, dur: number, to: LineKey['to']): LineKey => ({at, dur, to, spread: 0});
  const line: LineKey[] = [
    ...pages.filter((_, i) => i % 4 === 3).filter((p) => p.start < cta - 1).flatMap((p) => [L(p.start - 0.1, 0.8, () => sag(FL, 46)), L(p.start + 1.1, 0.8, () => floor(FL))]),
    ...(cta < seconds ? [L(cta - 0.45, 0.3, () => flat(pillTop(800, 180, Y), Y)), L(cta - 0.15, 0.6, () => pillTop(800, 180, Y))] : []),
  ].sort((a, b) => a.at - b.at);
  const word = ending.word || 'Follow';
  return (
    <Stage>
      {(t) => {
        const up = 1 - prog(t, cta - 0.6, 0.35, E.in);
        const pill = prog(t, cta + 0.3, 0.4);
        return (
          <>
            <Thread pts={lineAt(t, () => floor(FL), line)} accent={prog(t, cta, 0.5)} mirrorY={t > cta + 0.3 ? Y : undefined} />
            <Person id="solo" t={t} x={540} y={FL} s={1.15} pose={vtrack(t, P.stand, pose)} level={track(t, 0, [[0.3, 1, 0.9]])} rise={up} />
            {pages.flatMap((p) => p.lines.flat().filter((w) => w.emphasis).slice(0, 1)).filter((w) => w.start < cta - 0.8).map((w) => {
              const o = hit(t, w.start - 0.05, 0.3, 0.9);
              return o > 0.01 ? <Disc key={w.id} x={820} y={620} r={54 * (0.6 + 0.4 * o)} o={o} glow={o} /> : null;
            })}
            {t > cta ? <Pill kind={ending.kind === 'comment' ? 'field' : 'button'} word={word} y={Y} w={800} h={180} show={pill} lit={ending.kind === 'comment' ? 0 : prog(t, cta + 0.7, 0.3)} typed={prog(t, cta + 0.5, 0.6, E.lin)} /> : null}
          </>
        );
      }}
    </Stage>
  );
};
