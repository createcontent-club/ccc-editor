import React from 'react';
import {continueRender, delayRender, useCurrentFrame} from 'remotion';

/**
 * Geometrijska proba (PLAN §29, principles.md 65, 66, 71): u probnom renderu (`probe: true` u props) meri sve što je
 * nacrtano na ekranu i šalje mere engine-u kroz konzolu pregledača (linija `CCC_GEOM {...}`); engine/ccc/geometry.py
 * iz toga pravi nalaze. Kompozicija se ne menja: proba samo čita DOM posle rasporeda.
 *
 * Slojevi se prepoznaju po `data-ccc` omotačima: footage (snimak), bg (naša pozadina), caption (titl), hook; sve ostalo
 * je vizual. Mere su u koordinatama kompozicije (1080×1920).
 */
export const Tag: React.FC<{k: 'footage' | 'bg' | 'caption' | 'hook'; children: React.ReactNode}> = ({k, children}) => (
  <div data-ccc={k} style={{position: 'absolute', inset: 0}}>{children}</div>
);

type Box = {l: number; t: number; r: number; b: number};

const parseLen = (s: string) => {
  const m = s.match(/-?\d+(\.\d+)?px/g) ?? [];
  return m.map((x) => parseFloat(x));
};

/** Boja senke nije siva/crna (sjaj u boji brenda, IG gradijent…) */
const isColored = (s: string) => {
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return false;
  const [r, g, b] = [+m[1], +m[2], +m[3]];
  return Math.max(r, g, b) - Math.min(r, g, b) > 40;
};

/** Koliko efekat (box-shadow, drop-shadow, blur) izlazi van okvira elementa, po stranama. */
const bleedOf = (cs: CSSStyleDeclaration) => {
  const out = {l: 0, t: 0, r: 0, b: 0, strong: false};
  let colored = false;
  const add = (dx: number, dy: number, blur: number, spread: number, alpha: number) => {
    const e = blur + spread;
    out.l = Math.max(out.l, e - dx); out.r = Math.max(out.r, e + dx);
    out.t = Math.max(out.t, e - dy); out.b = Math.max(out.b, e + dy);
    // vidljiv efekat: obojen sjaj, ili tamna senka dovoljno jaka da se vidi njena ivica (crna ≤ 0.3 se ne primećuje)
    if (blur + spread >= 8 && (alpha >= 0.35 || (colored && alpha >= 0.2))) out.strong = true;
  };
  if (cs.boxShadow && cs.boxShadow !== 'none') {
    for (const part of cs.boxShadow.split(/,(?![^(]*\))/)) {
      if (/inset/.test(part)) continue;
      const [dx = 0, dy = 0, blur = 0, spread = 0] = parseLen(part);
      const a = part.match(/rgba?\([^)]*?,\s*([\d.]+)\)/);
      colored = isColored(part);
      add(dx, dy, blur, spread, a ? parseFloat(a[1]) : 1);
    }
  }
  if (cs.filter && cs.filter !== 'none') {
    for (const m of cs.filter.matchAll(/drop-shadow\(([^)]*\)[^)]*|[^)]*)\)/g)) {
      const [dx = 0, dy = 0, blur = 0] = parseLen(m[1]);
      const a = m[1].match(/rgba?\([^)]*?,\s*([\d.]+)\)/);
      colored = isColored(m[1]);
      add(dx, dy, blur, 0, a ? parseFloat(a[1]) : 1);
    }
  }
  return out;
};

const visiblePaint = (el: Element, cs: CSSStyleDeclaration) => {
  const tag = el.tagName;
  if (tag === 'IMG' || tag === 'svg' || tag === 'CANVAS') return true;
  const bg = cs.backgroundColor;
  if (bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg)) return true;
  if (cs.backgroundImage && cs.backgroundImage !== 'none') return true;
  if (cs.boxShadow && cs.boxShadow !== 'none') return true;
  return false;
};

const collect = () => {
  const root = document.querySelector('[data-ccc-root]') as HTMLElement | null;
  if (!root) return null;
  const R = root.getBoundingClientRect();
  const k = 1080 / R.width;
  const toBox = (r: DOMRect): Box => ({l: (r.left - R.left) * k, t: (r.top - R.top) * k, r: (r.right - R.left) * k, b: (r.bottom - R.top) * k});
  const screen: Box = {l: 0, t: 0, r: 1080, b: 1920};
  const inter = (a: Box, b: Box): Box => ({l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b)});
  const layerOf = (el: Element) => (el.closest('[data-ccc]') as HTMLElement | null)?.dataset.ccc ?? 'visual';
  /** Presek svih predaka koji seku sadržaj (overflow, clip-path inset) i ekrana. */
  const clipOf = (el: Element): {box: Box; by: string} => {
    let box = screen, by = 'screen';
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
      const cs = getComputedStyle(p);
      const clips = cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
      const cp = cs.clipPath && cs.clipPath !== 'none' ? cs.clipPath : '';
      if (!clips && !cp) continue;
      let pb = toBox(p.getBoundingClientRect());
      if (cp.startsWith('inset(')) {
        const sc = p.getBoundingClientRect().width * k / Math.max(1, p.offsetWidth);
        const v = parseLen(cp.replace(/round.*$/, ''));
        const [t = 0, r = t, b = t, l = r] = v;
        pb = {l: pb.l + l * sc, t: pb.t + t * sc, r: pb.r - r * sc, b: pb.b - b * sc};
      } else if (!clips) continue;
      const nb = inter(box, pb);
      if (nb.l > box.l + 0.5 || nb.t > box.t + 0.5 || nb.r < box.r - 0.5 || nb.b < box.b - 0.5) by = cp ? 'clip-path' : 'overflow';
      box = nb;
    }
    return {box, by};
  };
  // snimak koji je u DOM-u POSLE vizuala ga pokriva (Split, Dynamic scena 2: govornik ispod linije)
  const foot = Array.from(root.querySelectorAll('[data-ccc="footage"]')).map((f) => ({f, box: inter(toBox(f.getBoundingClientRect()), clipOf(f).box)}));
  const occOf = (el: Node) => {
    const o = foot.find((x) => (el.compareDocumentPosition(x.f) & Node.DOCUMENT_POSITION_FOLLOWING) && !x.f.contains(el));
    return o ? o.box : null;
  };
  // utapanje oko dela u fokusu (AppUI focusFade): sve ispred njega u DOM-u, van rupe, je nevidljivo kad je dovoljno jako
  const fades = Array.from(root.querySelectorAll('[data-ccc-fade]')).map((f) => ({f, a: parseFloat((f as HTMLElement).dataset.cccFade ?? '0'),
    box: toBox(f.getBoundingClientRect()), cover: (f as HTMLElement).dataset.cccCover === '1', dim: (f as HTMLElement).dataset.cccDim === '1'}))
    .filter((x) => x.a >= (x.dim ? 0.3 : 0.5));
  // utišan ostatak (principles.md 96, 104): ono van rupe je namerno izbledelo i sme preko ivica — ne meri se;
  // deo u rupi (fokus) se meri normalno
  const dims = fades.filter((x) => x.dim);
  const fadedOut = (el: Node, b: Box) => dims.some((x) => (el.compareDocumentPosition(x.f) & Node.DOCUMENT_POSITION_FOLLOWING)
    && !(b.l >= x.box.l - 2 && b.r <= x.box.r + 2 && b.t >= x.box.t - 2 && b.b <= x.box.b + 2));
  const NONE: Box = {l: 0, t: 0, r: 0, b: 0};
  const holeOf = (el: Node, clip: Box): Box => {
    let c = clip;
    // cover: u rupi je kartica nacrtana preko prozora, pa je sve ispred sloja (prozor) skriveno
    // utišan ostatak: deo u rupi meri se prema rupi, pa senka koja izlazi iz rupe (tvrda ivica) je "isečena senka" (107)
    for (const x of fades) if (el.compareDocumentPosition(x.f) & Node.DOCUMENT_POSITION_FOLLOWING) c = x.cover && !x.dim ? NONE : inter(c, x.box);
    return c;
  };
  const els: any[] = [];
  const texts: any[] = [];
  const all = root.querySelectorAll('*');
  all.forEach((el) => {
    const layer = layerOf(el);
    if (layer === 'footage' || layer === 'bg') return;
    const he = el as HTMLElement;
    if (typeof (he as any).checkVisibility === 'function' && !(he as any).checkVisibility({opacityProperty: true, visibilityProperty: true})) return;
    const cs = getComputedStyle(el);
    const b = toBox(el.getBoundingClientRect());
    const w = b.r - b.l, h = b.b - b.t;
    if (w < 2 || h < 2) return;
    // tekst: pravi redovi teksta (Range), ne okvir elementa
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType !== 3 || !(n.textContent ?? '').trim()) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      const rs = Array.from(rg.getClientRects()).map(toBox).filter((x) => x.r - x.l > 1);
      if (!rs.length) continue;
      const tb = rs.reduce((a, x) => ({l: Math.min(a.l, x.l), t: Math.min(a.t, x.t), r: Math.max(a.r, x.r), b: Math.max(a.b, x.b)}));
      if (fadedOut(n, tb)) continue;
      const ell = cs.textOverflow === 'ellipsis' || (cs as any).webkitLineClamp !== 'none' && (cs as any).webkitLineClamp !== undefined && (cs as any).webkitLineClamp !== '';
      const c = clipOf(n.parentElement as Element);
      const hc = holeOf(n, c.box);
      texts.push({layer, text: (n.textContent ?? '').trim().slice(0, 40), box: tb, clip: hc, by: hc === c.box ? c.by : 'fokus', ellipsis: ell, occ: occOf(n), edge: !!el.closest('[data-ccc-bleed]')});
    }
    if ((el as HTMLElement).dataset?.cccFade !== undefined) return;  // sam sloj utapanja nije element
    if (!visiblePaint(el, cs)) return;
    if (fadedOut(el, b)) return;
    // podloga iste boje kao roditelj, bez senke i ivice: njena ivica se ne vidi (sadržajni panel prozora), nije oblik
    const par = el.parentElement ? getComputedStyle(el.parentElement).backgroundColor : '';
    const flat = cs.backgroundImage === 'none' && (cs.boxShadow === 'none' || !cs.boxShadow) && cs.borderTopWidth === '0px';
    if (flat && el.tagName === 'DIV' && cs.backgroundColor === par && !(el.textContent ?? '').trim()) return;
    // ukrasi preko cele širine (senka scene, okolina) nisu element
    if (w >= 1070 && el.tagName !== 'IMG' && !(el.textContent ?? '').trim()) return;
    const c0 = clipOf(el);
    const hc = holeOf(el, c0.box);
    const c = {box: hc, by: hc === c0.box ? c0.by : 'fokus'};
    // senka je u lokalnim px elementa: pomnoži uvećanjem (transform scale predaka)
    const sc = he.offsetWidth ? (b.r - b.l) / he.offsetWidth : 1;
    const bl = bleedOf(cs);
    els.push({layer, tag: el.tagName, box: b, clip: c.box, by: c.by, occ: occOf(el), edge: !!el.closest('[data-ccc-bleed]'),
      mark: (cs.mixBlendMode === 'multiply' || cs.mixBlendMode === 'darken') && w < 1070, // marker na pravoj stranici: obeleženo se čita i kad stranica ide do ivice
      bleed: {l: bl.l * sc, t: bl.t * sc, r: bl.r * sc, b: bl.b * sc, strong: bl.strong}});
  });
  // istaknuta rečenica (stil čitanja, principles.md 96): mora biti cela u sigurnoj zoni i u sredini
  const focus = Array.from(root.querySelectorAll('[data-ccc-focus]')).filter((f) => parseFloat(getComputedStyle(f).opacity) > 0.5)
    .map((f) => toBox(f.getBoundingClientRect()));
  return {els, texts, focus};
};

export const GeomProbe: React.FC = () => {
  const frame = useCurrentFrame();
  const [h] = React.useState(() => delayRender('ccc geometry probe'));
  React.useEffect(() => {
    // dva frejma pregledača: raspored i fontovi su gotovi
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        const g = collect();
        console.log('CCC_GEOM ' + JSON.stringify({frame, ...g}));
      } catch (e) {
        console.log('CCC_GEOM ' + JSON.stringify({frame, error: String(e)}));
      }
      continueRender(h);
    }));
  }, [frame, h]);
  return null;
};
