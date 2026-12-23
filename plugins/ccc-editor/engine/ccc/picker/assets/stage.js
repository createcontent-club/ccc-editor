/* Živi pregled (PLAN §30.17): primer videa bez teksta + klijentov hook i titlovi nacrtani preko njega.
   Koordinate su 1080 × 1920, kao u videu. Izgled prati remotion/src/components/TextCard.tsx, Hook.tsx i Captions.tsx,
   a prelom, veličine i boje stižu iz engine/ccc/hook.py (/api/hook-looks). Kad se menja tamo, menja se i ovde. */
window.CCCStage = (function () {
  const PAPER = "background:#FBF9F4;box-shadow:0 18px 44px rgba(20,16,8,.22),0 3px 8px rgba(20,16,8,.12);";
  const WHITE = "background:#fff;box-shadow:0 18px 44px rgba(6,12,28,.24),0 2px 6px rgba(6,12,28,.10);";
  const GLASS = "background:rgba(16,18,24,.70);backdrop-filter:blur(30px) saturate(1.15);-webkit-backdrop-filter:blur(30px) saturate(1.15);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14),0 18px 44px rgba(0,0,0,.28);";
  const HOOKS = {
    paper: { surf: PAPER, font: "Instrument Serif", w: 400, size: 104, lh: 98, ls: -.022, px: 38, r: 14, ink: "#14120E", dim: .5 },
    noir: { surf: GLASS, font: "Instrument Serif", w: 400, size: 104, lh: 96, ls: -.022, px: 42, r: 22, ink: "#fff", dim: .55, italic: 1 },
    glass: { surf: GLASS, font: "InterUI", own: 1, w: 650, size: 80, lh: 88, ls: -.035, px: 42, r: 40, ink: "#fff", dim: .55 },
    card: { surf: WHITE, font: "Geist", own: 1, w: 640, size: 80, lh: 88, ls: -.045, px: 42, r: 36, ink: "#0B0D12", dim: .48 },
  };
  const CAPS = {
    paper: { surf: PAPER, font: "Instrument Sans", ls: -.03, pad: 28, r: 14, h: 92, ink: "#14120E", dim: .36 },
    glass: { surf: GLASS, font: "InterUI", ls: -.03, pad: 32, r: 48, h: 96, ink: "#fff", dim: .4 },
    card: { surf: WHITE, font: "Geist", ls: -.04, pad: 30, r: 26, h: 94, ink: "#0B0D12", dim: .32 },
  };
  const HALF = { default: 39, box: 56, paper: 46, glass: 48, card: 47 };
  const GAP = 36, SAFE_TOP = 220;
  const esc = CCC.esc, clamp = (v) => Math.min(1, Math.max(0, v)), mix = (a, b, p) => a + (b - a) * p, out = (p) => 1 - Math.pow(1 - p, 4);
  let fonts = {}, joinId = 0;

  // Klijentovi fontovi: isti fajlovi koje koristi render.
  function loadFonts(all) {
    const add = (fam, file, d) => {
      const f = new FontFace(fam, `url(/fonts/${encodeURIComponent(file)})`, d);
      const go = (left) => f.load().then(x => document.fonts.add(x)).catch(() => { if (left) setTimeout(() => go(left - 1), 400 * (4 - left)); });
      go(3);
    };
    [["Instrument Serif", "InstrumentSerif-Regular.ttf", "400"], ["Instrument Serif Italic", "InstrumentSerif-Italic.ttf", "400"],
     ["Geist", "Geist-Variable.ttf", "100 900"], ["Instrument Sans", "InstrumentSans-Variable.ttf", "400 700"]].forEach(([f, x, w]) => add(f, x, { weight: w }));
    Object.entries(all || {}).forEach(([id, f]) => {
      fonts[id] = f.spec;
      (f.spec?.faces || []).forEach(x => add(`F_${id}_${x.family.includes("Hook") ? "hook" : "cap"}`, x.file, { weight: x.weight, ...(x.stretch ? { stretch: x.stretch } : {}) }));
    });
  }
  const fam = (id, role) => `F_${id}_${role}`;
  const track = (id, role) => (fonts[id]?.tracking || {})[role] || 0;
  const axes = (id, w) => { const a = fonts[id]?.hookAxes; return a ? `font-variation-settings:'wght' ${w},'wdth' ${a.wdth},'opsz' ${a.opsz};` : ""; };

  // Tamna boja brenda se na titlu posvetli (Captions.tsx: legible).
  function legible(hex) {
    let c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const lum = (q) => q.map(v => { const x = v / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
    for (let i = 0; i < 20 && lum(c) < .34; i++) c = c.map(v => v + (255 - v) * .08);
    return `rgb(${c.map(Math.round).join(",")})`;
  }

  /* Hook: vraća {el, tick(t)}; `o` = jedan stil iz /api/hook-looks. top = gornja ivica u 1080 × 1920. */
  function hook(style, o, font, top) {
    const el = document.createElement("div");
    el.style.cssText = `position:absolute;left:0;top:${top}px;width:1080px;height:${o.height}px;text-align:center;white-space:nowrap`;
    const L = HOOKS[style];
    if (L) {
      const own = L.own && font !== "ccc", ff = own ? fam(font, "hook") : L.font, ls = own ? track(font, "hook") : L.ls;
      const [k0, k1] = o.key || [-1, -2];
      let n = -1;
      const rows = o.lines.map(l => `<div style="height:${L.lh}px;line-height:${L.lh}px">` + l.split(" ").map((w, i, all) => {
        n++;
        const key = n >= k0 && n <= k1, joined = key && i < all.length - 1 && n + 1 <= k1;
        const mark = key && o.marker ? `<i class="mk" style="position:absolute;left:-7px;right:${joined ? -.25 * L.size : -7}px;top:20%;bottom:10%;border-radius:5px;background:${o.marker};opacity:${o.markerAlpha};transform-origin:0 50%"></i>` : "";
        return `<span style="display:inline-block;position:relative">${mark}<span class="hw" style="position:relative;display:inline-block;${key && o.keyInk ? `color:${o.keyInk};` : ""}${key && L.italic ? "font-family:'Instrument Serif Italic';" : ""}">${esc(w)}</span></span>`;
      }).join(" ") + "</div>").join("");
      el.innerHTML = `<div style="display:inline-block;padding:${o.padY}px ${L.px}px;border-radius:${L.r}px;${L.surf}font:${L.w} ${L.size}px '${ff}',sans-serif;letter-spacing:${ls}em;color:${L.ink}">${rows}</div>`;
      const ws = [...el.querySelectorAll(".hw")], ms = [...el.querySelectorAll(".mk")];
      const tick = (t) => {
        ws.forEach((w, i) => { w.style.opacity = mix(L.dim, 1, out(clamp((t - (o.wt?.[i] || 0) + .03) / .26))).toFixed(3); });
        ms.forEach((m, i) => { m.style.transform = `scaleX(${out(clamp((t - (o.wt?.[k0 + i] || 0)) / .34)).toFixed(3)})`; });
      };
      tick(9);
      return { el, tick };
    }
    if (style === "serif") {
      el.innerHTML = o.lines.map((l, i) => `<div style="position:absolute;left:0;right:0;top:${i * o.pitch}px;font:400 96px/104px 'Instrument Serif',serif;letter-spacing:-.02em;color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.55),0 2px 6px rgba(0,0,0,.45)">${esc(l)}</div>`).join("");
    } else if (style === "stack") {
      let y = 0;
      el.innerHTML = o.lines.map((l, i) => {
        const s = i ? [o.bg, o.fg, 14, 22] : ["#fff", "#000", 18, 34], h = o.heights[i], top0 = y; y += h;
        return `<div style="position:absolute;left:0;right:0;top:${top0}px"><span style="display:inline-block;height:${h}px;padding:0 ${s[3]}px;border-radius:${s[2]}px;background:${s[0]};color:${s[1]};box-shadow:0 8px 22px rgba(0,0,0,.2);font:700 ${o.sizes[i]}px/${h}px '${fam(font, "cap")}',sans-serif;letter-spacing:${track(font, "stack")}em">${esc(l)}</span></div>`;
      }).join("");
    } else {
      const block = style === "color", bg = block ? o.bg : "#fff", fg = block ? o.fg : "#000", w = block ? 800 : 700;
      const box = `display:inline-block;height:129px;padding:0 30px;border-radius:${block ? 10 : 15}px;font:${w} 81px/129px '${fam(font, "hook")}',sans-serif;letter-spacing:${track(font, "hook")}em;${axes(font, w)}`;
      const rows = (css) => o.lines.map((l, i) => `<div style="position:absolute;left:0;right:0;top:${i * o.pitch}px"><span style="${box}${css}">${esc(l)}</span></div>`).join("");
      const id = `join${++joinId}`;  // redovi se stope u jedan oblik sa mekim unutrašnjim uglovima
      el.innerHTML = `<svg width="0" height="0" style="position:absolute"><filter id="${id}" x="-5%" y="-15%" width="110%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="7"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"/></filter></svg>
        <div style="position:absolute;inset:0;filter:url(#${id}) drop-shadow(0 8px 20px rgba(0,0,0,.2))">${rows(`background:${bg};color:transparent`)}</div>${rows(`color:${fg}`)}`;
    }
    return { el, tick() {} };
  }
  /* Gornja ivica hooka: ispod titla, iznad glave ili na liniji podele (isti račun kao hook.py). */
  function hookTop(style, o, place, capStyle, info) {
    if (place === "line") return style === "stack" && o.lines.length === 2 ? 960 - o.heights[0] : 960 - o.height / 2;
    if (place === "above") return Math.max(SAFE_TOP, info.headTop - GAP - o.height);
    return info.capY + (HALF[capStyle] || HALF.default) + GAP;
  }

  /* Jedan titl: {el, tick(t)}. c = {s, e, k, w: [[reč, početak]…], box}. */
  function caption(style, c, y, font, color, hookStyle) {
    const el = document.createElement("div");
    const K0 = CAPS[style];
    if (K0) {
      const alt = style === "glass" && hookStyle === "noir" && font === "ccc" ? { font: "Instrument Sans", r: 22, h: 94, pad: 30 } : {};
      const K = { ...K0, ...alt }, own = font !== "ccc", ff = own ? fam(font, "cap") : K.font, ls = own ? track(font, "caption") : K.ls;
      el.style.cssText = `position:absolute;left:0;right:0;top:${y - K.h / 2}px;text-align:center;white-space:nowrap`;
      el.innerHTML = `<div style="display:inline-flex;gap:13.3px;height:${K.h}px;padding:0 ${K.pad}px;border-radius:${Math.min(K.r, K.h / 2)}px;${K.surf}font:600 58px/${K.h}px '${ff}',sans-serif;letter-spacing:${ls}em;color:${K.ink}">${c.w.map(w => `<span>${esc(w[0])}</span>`).join("")}</div>`;
      const ws = [...el.querySelectorAll("span")];
      return { el, tick: (t) => ws.forEach((x, i) => { x.style.opacity = mix(K.dim, 1, out(clamp((t - c.w[i][1] + .02) / .2))).toFixed(3); }) };
    }
    const box = style === "box", boxed = c.box && !box;
    el.style.cssText = `position:absolute;left:0;right:0;top:${y}px;transform:translateY(-50%);text-align:center;white-space:nowrap`;
    const shade = box ? "" : "text-shadow:0 4px 12px rgba(0,0,0,.5),0 1px 3px rgba(0,0,0,.35);";
    const wrap = box || boxed ? "background:rgba(14,14,16,.76);border-radius:22px;padding:16px 28px 18px;" : "";
    const ink = legible(color);
    el.innerHTML = `<div style="display:inline-block;${wrap}${shade}font:600 64px/1 '${fam(font, "cap")}',sans-serif;letter-spacing:${track(font, "caption")}em;color:#fff">` +
      c.w.map((w, i) => `<span style="display:inline-block;${style === "karaoke" ? "margin:0 .15em;" : ""}${style === "minimal" ? `font-weight:${i === c.k ? 700 : 300};` : ""}">${esc(w[0])}</span>`).join(style === "karaoke" ? "" : " ") + "</div>";
    const inner = el.firstElementChild, ws = [...el.querySelectorAll("span")];
    return { el, tick: (t) => {
      if (style === "karaoke") {
        let a = 0; c.w.forEach((w, i) => { if (t >= w[1] - .02) a = i; });
        ws.forEach((x, i) => { x.style.color = i === a ? ink : "#fff"; x.style.transform = `scale(${i === a ? 1 + .05 * Math.max(.4, 1 - Math.abs((t - c.w[i][1]) * 8 - 1)) : 1})`; });
      } else if (box) ws.forEach((x, i) => { x.style.opacity = mix(.34, 1, clamp((t - c.w[i][1]) / .12)).toFixed(3); });
      else {
        const e = out(clamp((t - c.s) / .2));
        inner.style.opacity = (.3 + .7 * e).toFixed(3);
        inner.style.filter = e < .97 ? `blur(${(7 * (1 - e)).toFixed(1)}px)` : "";
      }
    } };
  }

  /* Telefon sa primerom. set({...}) menja bilo šta; crta se u rAF petlji po vremenu videa. */
  function Phone(root, info) {
    root.innerHTML = `<div class="stage"><video muted playsinline loop preload="auto" aria-hidden="true"></video><div class="ov"></div></div>`;
    const stage = root.querySelector(".stage"), v = root.querySelector("video"), ov = root.querySelector(".ov");
    stage.style.cssText = "position:absolute;left:0;top:0;width:1080px;height:1920px;transform-origin:0 0";
    v.style.cssText = "position:absolute;left:0;top:0;width:1080px;height:1920px;object-fit:cover";
    ov.style.cssText = "position:absolute;inset:0";
    const S = { key: null, loop: null, playing: !CCC.reduced() };
    let H = null, C = null, cur = null, dirty = true;
    CCC.retryVideo(v);
    const size = () => { stage.style.transform = `scale(${root.clientWidth / 1080})`; };
    new ResizeObserver(size).observe(root); size();
    v.addEventListener("canplay", () => { if (S.playing) v.play().catch(() => {}); });
    const I = () => info[S.key];
    function set(p) {
      const swap = p.key && p.key !== S.key, at = p.at;
      Object.assign(S, p); delete S.at;
      if (swap) { v.poster = `/assets/stage/${S.key}.jpg`; v.src = `/assets/stage/${S.key}.mp4`; if (S.playing) v.play().catch(() => {}); else v.currentTime = 2.6; }
      if (at != null) try { v.currentTime = at; } catch (e) {}
      dirty = true;
    }
    function draw() {
      const i = I();
      if (!i) return;
      let t = v.currentTime || 0;
      const [a, b] = S.loop || [0, i.dur];
      if (S.playing && (t >= Math.min(b, i.dur) - .03 || t < a - .15)) { try { v.currentTime = a; } catch (e) {} t = a; }
      const on = S.hookOn && S.look, full = S.duration === "full" && i.place === "below", place = i.place === "line" ? "line" : S.position;
      if (dirty) {
        ov.innerHTML = ""; H = C = cur = null; dirty = false;
        if (on) { H = hook(S.hookStyle, S.look, S.font, hookTop(S.hookStyle, S.look, place, S.capStyle, i)); ov.appendChild(H.el); }
      }
      const live = on && (full || t < i.hookEnd - .01);
      if (H) { H.el.style.display = live ? "" : "none"; if (live) H.tick(t); }
      const from = on && i.place === "line" ? i.hookEnd - .01 : 0;
      const c = t < from ? null : i.captions.find(x => t >= x.s - .01 && t < x.e - .01) || null;
      if (c !== cur) {
        if (C) C.el.remove();
        cur = c; C = null;
        if (c && S.capStyle) { C = caption(S.capStyle, c, c.y ?? i.capY, S.font, S.color, on ? S.hookStyle : null); ov.appendChild(C.el); }
      }
      if (C) C.tick(t);
      let z = "";
      if (i.camera && S.zoom) {
        const q = i.camera.filter(x => t >= x[0] - .01).pop() || i.camera[0], n = i.camera[i.camera.indexOf(q) + 1];
        const s = mix(q[1], q[2], clamp((t - q[0]) / ((n ? n[0] : i.dur) - q[0])));
        z = `scale(${s.toFixed(4)})`; v.style.transformOrigin = `${q[3]}px ${q[4]}px`;
      }
      v.style.transform = z;
      if (S.onTime) S.onTime(t, i.dur);
    }
    (function run() { if (root.isConnected) draw(); requestAnimationFrame(run); })();
    return { set, toggle() { S.playing = !S.playing; S.playing ? v.play().catch(() => {}) : v.pause(); return S.playing; },
      restart() { v.currentTime = (S.loop || [0])[0]; if (S.playing) v.play().catch(() => {}); } };
  }

  /* Pločica: isečak kadra (sredina na y) sa hookom ili titlom u razmeri. */
  function Tile(root, bg, y, zoom = 1) {
    root.innerHTML = `<div class="st"></div>`;
    const st = root.firstElementChild;
    st.style.cssText = `position:absolute;left:50%;top:50%;width:1080px;height:1920px;transform-origin:0 0;background:url("${bg}") center/cover`;
    const size = () => { const k = root.clientWidth / 1080 * zoom; if (k) st.style.transform = `scale(${k}) translate(-540px,-${root._y ?? y}px)`; };
    new ResizeObserver(size).observe(root); size();
    return { put(el, y1) { [...st.children].forEach(x => x.remove()); st.appendChild(el); if (y1 != null) { root._y = y1; size(); } } };
  }
  return { loadFonts, hook, hookTop, caption, Phone, Tile, fam, track, axes, legible, HOOKS, CAPS };
})();
