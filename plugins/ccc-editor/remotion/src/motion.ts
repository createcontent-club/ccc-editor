import {Easing, interpolate} from 'remotion';
import LAYOUT from './layout.json';

/**
 * Sistem pokreta (principles.md 70, dopunjen 75 posle referenci): jedna pravila za SVE šablone (Split, Dynamic).
 *  - ulaz kartica: bloom (`bloomStyle`): odmah cela, beli sjaj se smiri za ~0.1 do 0.3 s; bez glitch-a (odluka d08)
 *  - redovi u listama aplikacija: prvo mesto (`reflow`), pa ulaz (`enterK`)
 *  - redosled: kako se čita (gore → dole, levo → desno); takt na izgovorenu reč ima prednost
 *  - više stvari bez posebne reči: jedna za drugom na `stagger`
 *  - ono što je već na ekranu se ne pomera, osim da napravi mesto (`reflow`)
 *  - izlaz bloka: fade + blur + blago smanjenje za `exit` s (TopHalf); između scena hard cut; naglasak na reč: `pop`
 */
export const MOTION = {enter: 0.75, dy: 24, stagger: 0.12, reflow: 0.3, pop: 0.25, exit: 0.22};
/** easeOutQuint: mekši početak od expo krive, 95% puta za ~0.35 s pri dužini 0.75 */
export const ENTER_CURVE = Easing.bezier(0.22, 1, 0.36, 1);

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 0 → 1 ulaz elementa koji počinje u `at` (sekunde). */
export const enterK = (t: number, at: number, len = MOTION.enter) =>
  interpolate(t - at, [0, len], [0, 1], {...clamp, easing: ENTER_CURVE});

/** Pomeranje da se napravi mesto (reflow), 0 → 1. */
export const reflowK = (t: number, at: number) =>
  interpolate(t - at, [0, MOTION.reflow], [0, 1], {...clamp, easing: Easing.bezier(0.4, 0, 0.2, 1)});

/** Naglasak na reč: 1 → 1.06 → 1 za `pop` sekundi. */
export const wordPop = (t: number, at: number, amount = 0.06) => {
  const x = (t - at) / MOTION.pop;
  return x <= 0 || x >= 1 ? 1 : 1 + amount * Math.sin(Math.PI * x);
};

/** Vreme ulaza i-tog dela bez sopstvene reči: odmah jedan za drugim. */
export const staggerAt = (start: number, i: number) => start + i * MOTION.stagger;

/** Bloom ulaz (principles.md 75, reference: 14 od 20 reelova): element je odmah u punoj veličini, prvi frejmovi
 *  preeksponirani sa mekim belim sjajem koji se smiri za ~0.1 do 0.3 s; bez klizanja i bez glitch-a. */
export const bloomStyle = (k: number): {opacity: number; transform: string; filter?: string} => {
  const g = 1 - Math.min(1, Math.max(0, k));
  return {
    opacity: Math.min(1, k * 5),
    transform: `scale(${0.985 + 0.015 * Math.min(1, k)})`,
    filter: g > 0.01 ? `brightness(${1 + 0.8 * g}) drop-shadow(0 0 ${30 * g}px rgba(255,255,255,${0.55 * g}))` : undefined,
  };
};

/** Brojač (Petar 27.11., aazar-trial-2 00:16 i 00:18): cifre se menjaju od PRVOG frejma i staju tačno posle
 *  `counter` s (src/layout.json); zvuk brojača (engine/ccc/sfx.py) traje isto toliko, od istog trenutka. Jedan izvor
 *  istine za sliku i zvuk: nema zvuka bez vidljivog vrćenja, ni vrćenja koje počne posle zvuka. */
export const COUNTER_LEN: number = (LAYOUT as any).counter ?? 1.0;
export const counterK = (t: number, at: number) =>
  interpolate(t - at, [0, COUNTER_LEN], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
