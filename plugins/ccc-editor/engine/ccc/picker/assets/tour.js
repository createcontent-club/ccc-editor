/* CCC vodič kroz stranicu (PLAN §14, faza 3): istakne jedan deo stranice, ispod/iznad kratko objašnjenje,
   "1 of 4", Back / Next / Skip. Sam se pokrene samo prvi put (editor pamti u <HOME>/ui-state.json, jer je port
   stranice svaki put drugi); kasnije dugme "How does this work?". Tastatura: Esc preskače, ← → koraci.
   Tekst za klijenta je na engleskom i bez znaka em dash. */
(function () {
  const CSS = `
  .tour-block { position: fixed; inset: 0; z-index: 1000; }
  .tour-hole { position: fixed; z-index: 1001; border-radius: 16px; pointer-events: none;
    box-shadow: 0 0 0 3px #3D8BFF, 0 0 30px rgba(0,102,255,.55), 0 0 0 200vmax rgba(0,0,0,.68); will-change: left, top, width, height; }
  .tour-tip { position: fixed; z-index: 1002; width: min(360px, calc(100vw - 32px)); background: #0B0F18; border: 1px solid rgba(0,102,255,.45);
    border-radius: 16px; padding: 18px 20px 16px; color: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.6); opacity: 0; transform: translateY(6px); transition: opacity .2s ease, transform .2s ease;
    font: 400 14.5px/1.5 "InterUI", system-ui, sans-serif; }
  .tour-tip.on { opacity: 1; transform: none; }
  .tour-tip .step { color: #3D8BFF; font: 800 11.5px/1 "Montserrat", "InterUI", sans-serif; letter-spacing: .14em; text-transform: uppercase; }
  .tour-tip h3 { margin: 8px 0 6px; font: 800 18px/1.25 "Montserrat", "InterUI", sans-serif; }
  .tour-tip p { margin: 0 0 14px; color: #C9D2E4; }
  .tour-tip .row { display: flex; align-items: center; gap: 10px; }
  .tour-tip .sp { flex: 1; }
  .tour-tip button { border-radius: 10px; padding: 9px 16px; font: 700 14px/1 "Montserrat", "InterUI", sans-serif; cursor: pointer; transform: none; }
  .tour-tip .skip { background: none; border: 0; color: #8C95A8; padding: 9px 4px; box-shadow: none; text-decoration: underline; text-underline-offset: 3px; }
  .tour-tip .back { background: transparent; border: 1px solid rgba(255,255,255,.18); color: #DCE6FA; box-shadow: none; }
  .tour-tip .next { background: #0066FF; border: 0; color: #fff; box-shadow: 0 0 18px rgba(0,102,255,.5); }
  .tour-tip button:focus-visible { outline: 3px solid #3D8BFF; outline-offset: 2px; }
  .tour-tip button:hover { transform: none; }
  @media (prefers-reduced-motion: reduce) { .tour-tip { transition: none; transform: none; } }`;
  let st = null;
  const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function el(step) { const e = typeof step.el === "function" ? step.el() : document.querySelector(step.el); return e && e.getClientRects().length ? e : null; }

  /* Kretanje (CCC 15.11.: okvir je skakao po ekranu): ranije CSS tranzicija + ponovno postavljanje na svaki scroll
     dogadjaj tokom glatkog skrola + dvostruko postavljanje -> okvir je jurio metu u cik-cak. Sada jedna rAF petlja:
     okvir ide JEDNOM glatkom putanjom od starog mesta do mete (meta se cita uzivo, pa skrol ne pravi trzaje),
     posle toga se drzi mete; objasnjenje se sakrije dok se okvir krece i pojavi tek kad se sve smiri. */
  const PAD = 8, DUR = 460;
  const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function targetRect() {
    const t = el(st.steps[st.i]), vw = innerWidth, vh = innerHeight;
    const r = t ? t.getBoundingClientRect() : { left: vw / 2, top: vh / 2, width: 0, height: 0 };
    return { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
  }
  function drawHole(r) {
    st.cur = r;
    const s = st.hole.style;
    s.left = `${r.x}px`; s.top = `${r.y}px`; s.width = `${r.w}px`; s.height = `${r.h}px`;
  }
  function placeTip(r, keepSide) {
    const vw = innerWidth, vh = innerHeight, tw = st.tip.offsetWidth, th = st.tip.offsetHeight;
    const below = r.y + r.h + 14, above = r.y - 14 - th;
    let side = keepSide && st.side ? st.side : (below + th <= vh - 12 ? "below" : above >= 12 ? "above" : r.x - tw - 14 >= 16 ? "left" : "over");
    if (side === "below" && below + th > vh - 12 && above >= 12) side = "above";
    if (side === "above" && above < 12 && below + th <= vh - 12) side = "below";
    st.side = side;
    const top = side === "below" ? below : side === "above" ? above : Math.max(12, Math.min(vh - th - 12, side === "left" ? r.y + r.h / 2 - th / 2 : r.y + 20));
    const left = side === "left" ? r.x - tw - 14 : Math.max(16, Math.min(vw - tw - 16, r.x + r.w / 2 - tw / 2));
    st.tip.style.top = `${Math.round(top)}px`; st.tip.style.left = `${Math.round(left)}px`;
  }
  function frame(now) {
    if (!st) return;
    const goal = targetRect();
    if (st.from) {
      const k = reduced() ? 1 : Math.min(1, (now - st.t0) / DUR), e = easeIO(k), f = st.from;
      drawHole({ x: f.x + (goal.x - f.x) * e, y: f.y + (goal.y - f.y) * e, w: f.w + (goal.w - f.w) * e, h: f.h + (goal.h - f.h) * e });
      if (k >= 1) st.from = null;
    } else drawHole(goal);
    // smireno = putanja gotova i meta se ne pomera 3 kadra zaredom (glatki skrol zavrsen)
    const same = st.last && Math.abs(st.last.x - goal.x) < 0.5 && Math.abs(st.last.y - goal.y) < 0.5 && Math.abs(st.last.h - goal.h) < 0.5;
    st.still = same ? st.still + 1 : 0;
    st.last = goal;
    if (!st.from && (st.tipOn || st.still >= 3 || now - st.t0 > 1400)) {
      placeTip(st.cur, st.tipOn);
      if (!st.tipOn) { st.tipOn = true; st.tip.classList.add("on"); st.tip.querySelector(".next").focus({ preventScroll: true }); }
    }
    st.raf = requestAnimationFrame(frame);
  }

  function show(i) {
    st.i = i;
    const step = st.steps[i], n = st.steps.length;
    st.tip.classList.remove("on"); st.tipOn = false; st.side = null;
    st.tip.innerHTML = `<div class="step">${i + 1} of ${n}</div><h3 id="tour-title">${esc(step.title)}</h3><p>${esc(step.text)}</p>
      <div class="row"><button type="button" class="skip">${i === n - 1 ? "" : "Skip tour"}</button><span class="sp"></span>
      ${i > 0 ? '<button type="button" class="back">Back</button>' : ""}<button type="button" class="next">${i === n - 1 ? "Got it" : "Next"}</button></div>`;
    const skip = st.tip.querySelector(".skip");
    if (i === n - 1) skip.style.visibility = "hidden";
    skip.onclick = () => finish();
    st.tip.querySelector(".next").onclick = () => (i === n - 1 ? finish() : show(i + 1));
    const back = st.tip.querySelector(".back");
    if (back) back.onclick = () => show(i - 1);
    // skrol samo kad meta (sa mestom za objasnjenje) nije vec lepo na ekranu: manje kretanja = mirniji vodic
    const target = el(step);
    if (target) {
      const r = target.getBoundingClientRect(), vh = innerHeight, room = st.tip.offsetHeight + 40;
      const beside = r.left - st.tip.offsetWidth - 30 >= 16;  // visoka meta (telefon): objašnjenje stane levo
      const fits = r.top >= 0 && r.bottom <= vh && (r.top >= room || vh - r.bottom >= room || beside);
      if (!fits) {
        const tall = r.height > vh - room - 32;  // ne staje sa objašnjenjem: objašnjenje iznad, meta ispod njega
        const want = tall ? Math.min(room + 8, vh * 0.45) : (vh - r.height) / 2;
        scrollTo({ top: Math.max(0, scrollY + r.top - want), behavior: reduced() ? "auto" : "smooth" });
      }
    }
    st.from = st.cur ? { ...st.cur } : null;  // prvi korak: okvir odmah na meti
    st.t0 = performance.now(); st.still = 0; st.last = null;
    if (!st.raf) st.raf = requestAnimationFrame(frame);
  }

  function finish() {
    if (!st) return;
    const { key, block, hole, tip, onKey, back, raf } = st;
    cancelAnimationFrame(raf);
    [block, hole, tip].forEach(x => x.remove());
    removeEventListener("keydown", onKey, true);
    st = null;
    try { fetch("/api/ui", { method: "POST", body: JSON.stringify({ key, value: true }) }); } catch (e) {}
    if (back) try { back.focus(); } catch (e) {}
  }

  function start(key, steps, opts = {}) {
    steps = steps.filter(s => el(s));
    if (!steps.length || st) return;
    if (!document.getElementById("tour-css")) { const s = document.createElement("style"); s.id = "tour-css"; s.textContent = CSS; document.head.appendChild(s); }
    const block = document.createElement("div"); block.className = "tour-block";
    const hole = document.createElement("div"); hole.className = "tour-hole";
    const tip = document.createElement("div"); tip.className = "tour-tip";
    tip.setAttribute("role", "dialog"); tip.setAttribute("aria-modal", "true"); tip.setAttribute("aria-labelledby", "tour-title");
    document.body.append(block, hole, tip);
    const onKey = (e) => {
      if (!st) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); st.i < st.steps.length - 1 ? show(st.i + 1) : finish(); }
      else if (e.key === "ArrowLeft" && st.i > 0) { e.preventDefault(); show(st.i - 1); }
      else if (e.key === "Tab") {  // fokus ostaje u vodiču
        const f = [...tip.querySelectorAll("button")].filter(b => b.style.visibility !== "hidden");
        const k = f.indexOf(document.activeElement);
        e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    st = { key, steps, i: 0, block, hole, tip, onKey, back: opts.returnFocus || null };
    addEventListener("keydown", onKey, true);  // skrol i promena velicine: rAF petlja sama prati metu
    show(0);
  }

  // Sam se pokrene prvi put; podaci sa servera (ne iz pregledača). Greška → bez vodiča, stranica radi normalno.
  async function auto(key, steps, delay = 700) {
    try {
      const r = await fetch("/api/ui");
      const seen = r.ok ? await r.json() : { [key]: true };
      if (!seen[key]) setTimeout(() => start(key, steps), delay);
    } catch (e) {}
  }

  window.CCCTour = { start, auto, finish };
})();
