// Screenshot web stranice u headless Chrome-u koji već imamo (Remotion) — bez dodatnih paketa.
// node webshot.mjs '<json>'  →  stdout: {"ok":true,"rect":{x,y,w,h}|null,"title":"…","url":"…","w":…,"h":…} | {"ok":false,"error":"…"}
// Opcije: chrome, url, out, mobile (bool), find (tekst), selector (css), svg (bool: url je lokalni .html sa slikom, providna pozadina)
import {spawn} from 'node:child_process';
import {writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const o = JSON.parse(process.argv[2]);
if (typeof WebSocket === 'undefined') { process.stdout.write(JSON.stringify({ok: false, error: `Node ${process.version} is too old (need 22+) — run setup again`}) + '\n'); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (x) => { process.stdout.write(JSON.stringify(x) + '\n'); };
const port = 9400 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(tmpdir(), 'ccc-shot-'));
const UA_DESK = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const UA_MOB = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

const proc = spawn(o.chrome, ['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', '--hide-scrollbars',
  '--mute-audio', '--disable-gpu', `--user-data-dir=${prof}`, 'about:blank'], {stdio: 'ignore'});
const done = (x, code = 0) => { out(x); try { proc.kill(); } catch {} try { rmSync(prof, {recursive: true, force: true}); } catch {} process.exit(code); };
setTimeout(() => done({ok: false, error: 'timeout (the page took too long)'}, 1), 45000);

let list;
for (let i = 0; i < 80 && !list; i++) {
  try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(150); }
}
if (!list) done({ok: false, error: 'browser did not start'}, 1);
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let docStatus = null;
let id = 0; const pend = new Map(); const waiters = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
  else if (m.method === 'Network.responseReceived' && m.params.type === 'Document' && docStatus === null) docStatus = m.params.response.status;
  if (m.method) waiters.filter((w) => w.m === m.method).forEach((w) => { waiters.splice(waiters.indexOf(w), 1); w.res(m.params); });
});
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, {res, rej}); ws.send(JSON.stringify({id: i, method, params})); });
const once = (m, ms = 20000) => Promise.race([new Promise((res) => waiters.push({m, res})), sleep(ms)]);
const js = async (expr) => (await send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true})).result.value;

const mob = Boolean(o.mobile);
const W = mob ? 390 : 1280, H = mob ? 844 : 800, DSF = mob ? 3 : 2;
await send('Page.enable');
await send('Network.enable');
await send('Network.setUserAgentOverride', {userAgent: mob ? UA_MOB : UA_DESK, acceptLanguage: 'en-US,en'});
await send('Emulation.setDeviceMetricsOverride', {width: W, height: H, deviceScaleFactor: DSF, mobile: mob});
if (o.svg || o.crop) await send('Emulation.setDefaultBackgroundColorOverride', {color: {r: 0, g: 0, b: 0, a: 0}});
const loaded = once('Page.loadEventFired', 25000);
const nav = await send('Page.navigate', {url: o.url});
if (nav.errorText) done({ok: false, error: `can't open the page (${nav.errorText})`}, 1);
await loaded;
await sleep(o.svg ? 300 : 1800);

// Čišćenje: SVI fiksirani/lepljivi slojevi (zaglavlja, cookie/consent prozori, "heads up" kutije, chat dugmad),
// dijalozi, i reklamna mesta (prazni sivi pravougaonici i baneri) — na snimku ostaje samo sadržaj stranice.
const CLEAN = `(() => {
  if (!window.__cccClean) {
    window.__cccClean = () => {
      for (const dl of document.querySelectorAll('dialog')) { try { dl.close(); } catch (e) {} dl.remove(); }  // modalni <dialog> (siva ::backdrop)
      const AD = /(^|[-_ ])(ad|ads|adv|advert|advertisement|adslot|ad-slot|adunit|ad-unit|ad-container|dfp|gpt|sponsor|sponsored|promo-banner|taboola|outbrain|leaderboard|billboard|skyscraper)([-_ ]|$)/i;
      const OVER = /ab-in-app-message|ab-iam|braze|intercom|drift-|transcend|osano|truste|cookiebot|usercentrics|cookie|consent|gdpr|privacy-banner|modal|popup|pop-up|overlay|newsletter|subscribe-wall|paywall|toast|onetrust|didomi|sp_message|cmp|interstitial|heads-?up|notice-bar/i;
      // cela stranica, ne samo <body>: consent menadžeri (Transcend, OneTrust…) se kače pored body-ja, često u zatvorenom shadow DOM-u
      for (const e of [...document.querySelectorAll('*')]) {
        if (!e.isConnected || e === document.documentElement || e === document.head || e === document.body || e.closest('head')) continue;
        const st = getComputedStyle(e);
        const cls = (typeof e.className === 'string' ? e.className : '') + ' ' + (e.id || '');
        if (st.position === 'fixed' || st.position === 'sticky') { e.remove(); continue; }
    if (e.tagName === 'IFRAME' && +st.zIndex >= 1000) { e.remove(); continue; }
        if (e.getAttribute('role') === 'dialog' || e.getAttribute('aria-modal') === 'true') { e.remove(); continue; }
        if (OVER.test(cls) && (st.position === 'absolute' || +st.zIndex > 10)) { e.remove(); continue; }
        // prozor za newsletter/pretplatu koji lebdi preko sadržaja (visok z-index, apsolutno pozicioniran)
        if ((st.position === 'absolute') && +st.zIndex >= 100 && /subscribe|sign up|newsletter|join now/i.test(e.textContent || '') &&
            (e.textContent || '').length < 1500) { e.remove(); continue; }
        if (AD.test(cls) || (e.tagName === 'IFRAME' && /doubleclick|googlesyndication|adservice|amazon-adsystem|taboola|outbrain/i.test(e.src || '')) ||
            e.tagName === 'INS' && /adsbygoogle/.test(cls)) { e.style.setProperty('display', 'none', 'important'); }
      }
      // web komponente (shadow DOM) sa pristankom/kolačićima — npr. "Just a heads up" kutija
      for (const e of [...document.querySelectorAll('*')]) {
        if (!e.isConnected || !e.shadowRoot) continue;
        const t = (e.shadowRoot.textContent || '').toLowerCase();
        if (t.length < 3000 && /cookie|consent|privacy|third-party|heads up|accept all|do not sell/.test(t)) e.remove();
      }
      // reklamni baneri (leaderboard 728×90, billboard 970×250…) — široka niska slika/iframe
      for (const m of [...document.querySelectorAll('img, iframe')]) {
        const r = m.getBoundingClientRect();
        if (r.width >= 600 && r.width <= 1010 && r.height >= 60 && r.height <= 260 && r.width / r.height >= 3.5) {
          (m.closest('a, div, aside, section') || m).style.setProperty('display', 'none', 'important');
        }
      }
      document.documentElement.style.overflow = 'auto'; document.body.style.overflow = 'auto';
    };
    // sve što stigne POSLE čišćenja (Braze/Intercom poruke, newsletter prozori, sive pozadine) — ukloni čim se pojavi
    let pend = 0;
    new MutationObserver(() => { if (!pend) pend = setTimeout(() => { pend = 0; window.__cccClean(); }, 60); })
      .observe(document.documentElement, {childList: true, subtree: true});
  }
  window.__cccClean();
})()`;

if (!o.svg) {
  // Cookie/consent baneri: klik na "Accept/Agree/OK…", pa uklanjanje preostalih fiksnih slojeva i lepljivih zaglavlja.
  // QA 0.8.0, P0 (bezbednost): klik je ranije išao na PRVO vidljivo "continue/ok…" dugme bilo gde na stranici —
  // na testu je poslao formular ("Continue to checkout" → porudžbina). Sada: samo dugme UNUTAR consent banera
  // (cookie/consent/cmp… u id/klasi/aria oznaci pretka, ili dijalog koji pominje kolačiće), cela fraza, nikad submit
  // dugme formulara ni link koji vodi na drugu stranu; ako se adresa ipak promeni → prekid.
  const before = await js(`location.href`);
  await js(`(() => {
    const re = /^\\s*(accept( all)?( cookies)?|allow( all)?( cookies)?|i agree|agree( and close)?|got it|ok(ay)?|yes,? i agree|prihvat(i|am)?( sve)?|slažem se|alle akzeptieren|akzeptieren|tout accepter|accepter|aceptar( todo)?|accetta( tutto)?)\\s*[.!]?\\s*$/i;
    const CONSENT = /cookie|consent|cmp|gdpr|onetrust|didomi|quantcast|usercentrics|truste|cookiebot|osano|sp_message|fc-consent|privacy-banner|notice/i;
    const all = (root) => { const out = [...root.querySelectorAll('*')]; for (const e of [...out]) if (e.shadowRoot) out.push(...all(e.shadowRoot)); return out; };
    const inConsent = (e) => {
      for (let n = e, d = 0; n && d < 12; n = n.parentElement || (n.getRootNode && n.getRootNode().host), d++) {
        const tag = (n.id || '') + ' ' + (typeof n.className === 'string' ? n.className : '') + ' ' + (n.getAttribute && (n.getAttribute('aria-label') || '') || '');
        if (CONSENT.test(tag)) return true;
        const role = n.getAttribute && n.getAttribute('role');
        if ((role === 'dialog' || role === 'alertdialog' || n.tagName === 'DIALOG') && /cookie|consent|privacy/i.test(n.textContent || '')) return true;
      }
      return false;
    };
    const safe = (e) => {
      if (e.matches('input[type=submit], button[type=submit]') && e.closest('form')) return false;
      if (e.tagName === 'BUTTON' && !e.getAttribute('type') && e.closest('form')) return false;  // podrazumevano = submit
      if (e.tagName === 'A') { const h = e.getAttribute('href') || ''; if (h && h !== '#' && !h.startsWith('javascript:')) return false; }
      return true;
    };
    const els = all(document).filter((e) => e.matches('button, a, [role=button], input[type=button], input[type=submit]'));
    const b = els.find((e) => { const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && re.test((e.innerText || e.value || '').trim()) && inConsent(e) && safe(e); });
    if (b) b.click();
  })()`);
  await sleep(700);
  const after = await js(`location.href`);
  if (after !== before) done({ok: false, error: `stranica je promenila adresu posle klika na baner (${after}) — snimak nije napravljen`}, 1);
  await js(CLEAN);
}

let rect = null;
// Nalaženje fraze (recenzija test-video-petar v1, principles.md 51): ranije je uzimao element sa NAJKRAĆIM tekstom koji
// sadrži frazu — na androidheadlines.com to je bio lepljivi naslov u zaglavlju (1 red, 1490×73) koji CLEAN posle ukloni,
// pa je kamera ostala na celoj tamnoj stranici, a pravi naslov (h1, 3 reda) nije istaknut. Sada: samo vidljivi elementi
// u toku stranice (bez fixed/sticky pretka), prednost naslovima (h1–h3) i krupnijem fontu, a pravougaonik se meri
// POSLE poslednjeg čišćenja stranice.
const FINDER = `(() => {
  const sel = ${JSON.stringify(o.selector || '')}, needle = ${JSON.stringify((o.find || '').toLowerCase().replace(/\s+/g, ' ').trim())};
  if (sel) return document.querySelector(sel);
  if (!needle) return null;
  const pinned = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n);
    if (cs.position === 'fixed' || cs.position === 'sticky' || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.1) return true; } return false; };
  const seen = new Set(), cands = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const p = w.currentNode.parentElement;
    if (!p) continue;
    for (let e = p, d = 0; e && e !== document.body && d < 4; e = e.parentElement, d++) {
      if (seen.has(e)) break;
      seen.add(e);
      const t = (e.innerText || '').toLowerCase().replace(/\\s+/g, ' ');
      if (!t.includes(needle)) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || pinned(e)) break;
      const fs = parseFloat(getComputedStyle(e).fontSize) || 16;
      const head = /^H[1-3]$/.test(e.tagName) || e.getAttribute('role') === 'heading' ? 1 : 0;
      cands.push({e, len: t.length, fs, head});
      break;
    }
  }
  if (!cands.length) return null;
  const tight = Math.min(...cands.map((c) => c.len));
  const near = cands.filter((c) => c.len <= Math.max(tight * 1.6, ${JSON.stringify((o.find || '').length)} + 40));
  near.sort((a, b) => (b.head - a.head) || (b.fs - a.fs) || (a.len - b.len));
  // koliko puta se fraza javlja (PLAN §29.34: "Rare Beauty" na stranici biblioteke reklama je izabrao tuđu reklamu)
  window.__cccMatches = cands.length;
  return near[0].e;
})()`;
// Element viši od ekrana (ceo članak u jednom bloku, globaltimes.cn): fokus su redovi oko same fraze — pravougaonik
// fraze (Range), raširen na širinu bloka i po jedan red gore/dole; stranica se skroluje da fraza bude u sredini.
const PHRASE = `((el, scroll) => {
  const needle = ${JSON.stringify((o.find || '').toLowerCase().replace(/\s+/g, ' ').trim())};
  if (!needle || !el) return null;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, t = (n.nodeValue || '').toLowerCase().replace(/\\s+/g, ' '), i = t.indexOf(needle);
    if (i < 0) continue;
    const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, Math.min(n.nodeValue.length, i + needle.length));
    let b = rg.getBoundingClientRect();
    if (scroll) { window.scrollBy(0, b.top + b.height / 2 - innerHeight / 2); b = rg.getBoundingClientRect(); }
    const eb = el.getBoundingClientRect(), lh = parseFloat(getComputedStyle(n.parentElement).lineHeight) || b.height * 1.4;
    const top = Math.max(0, b.top - lh), bottom = Math.min(innerHeight, b.bottom + lh);
    return {x: Math.max(0, eb.x), y: top, w: Math.min(eb.width, innerWidth), h: bottom - top, cut: false};
  }
  return null;
})`;
const MEASURE = `(() => {
  let el = window.__cccFound;
  if (!el || !el.isConnected) { el = ${FINDER}; window.__cccFound = el; }
  if (!el) return null;
  if (el.getBoundingClientRect().height > innerHeight * 0.6) { const q = ${PHRASE}(el, false); if (q) return q; }
  // Fokus grli sam TEKST, ne ceo element (naslov u kontejneru pune širine: fokus 2000 px širok → kamera nije mogla da
  // priđe i naslov je ostao sitan; test, Ramp — marketingbrew / musebyclios)
  let r = el.getBoundingClientRect();
  if (!${JSON.stringify(Boolean(o.selector))}) {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const t = rg.getBoundingClientRect();
    if (t.width > 20 && t.height > 10 && t.width < r.width - 4) r = t;
  }
  const cut = r.x < -2 || r.y < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2;
  return {x: Math.max(0, r.x), y: Math.max(0, r.y), w: Math.min(r.width, innerWidth), h: Math.min(r.height, innerHeight), cut};
})()`;
if (o.find || o.selector) {
  rect = await js(`(() => { const el = ${FINDER}; window.__cccFound = el; if (!el) return null; el.scrollIntoView({block: 'center'});
    if (el.getBoundingClientRect().height > innerHeight * 0.6) ${PHRASE}(el, true);
    return true; })()`);
  if (rect) {
    await sleep(900);
    rect = await js(MEASURE);
  }
}

if (!o.svg) {  // SVG logo: stranica je naša (samo slika); čišćenje je široku sliku brisalo kao "baner" (figure.ai 24.11.)
  await js(CLEAN);  // iskačući prozori koji su stigli kasnije (newsletter posle par sekundi…)
  await sleep(1500);
  await js(CLEAN);
}
await sleep(250);
if (rect) {  // izmeri ponovo posle čišćenja: uklonjen sloj/zaglavlje pomera stranicu
  const again = await js(MEASURE);
  if (again && again.w) rect = again;
}
// Oznake se mere POSLE poslednjeg čišćenja (ai-actor-0-r2: uklonjen sloj je pomerio stranicu, pa je marker "200 million
// views" pao na "been removed" red iznad).
// Oznake (`marks`): tačan pravougaonik svake izgovorene fraze (ime, cifra) — za isticanje markerom na reč.
let marks = [];
if (o.marks && o.marks.length && !o.svg) {
  marks = await js(`(() => {
    const out = [];
    const want = ${JSON.stringify(o.marks || [])};
    const main = window.__cccFound || null;  // element nađen sa --find/--selector
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const all = []; while (walker.nextNode()) all.push(walker.currentNode);
    // Rečenica oko oznake (Petar 24.11., humanoid-dyn 00:21, principles.md 96): redovi od prvog do poslednjeg reda
    // rečenice, preko cele širine kolone pasusa — taj deo ostaje pun, ostatak stranice izbledi na ~20 %.
    const sentence = (node, idx, len) => {
      let blk = node.parentElement;
      while (blk && blk !== document.body && !/^(block|list-item|table-cell|flex|grid)$/.test(getComputedStyle(blk).display)) blk = blk.parentElement;
      if (!blk) return null;
      const tw = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT), segs = []; let txt = '';
      while (tw.nextNode()) { const t = tw.currentNode; segs.push({t, o: txt.length}); txt += t.nodeValue || ''; }
      const me = segs.find((x) => x.t === node); if (!me) return null;
      const g0 = me.o + idx, g1 = g0 + len;
      let a = 0; for (let k = g0 - 1; k > 0; k--) if (/[.!?]/.test(txt[k]) && /\\s/.test(txt[k + 1] || '')) { a = k + 1; break; }
      while (a < g0 && /\\s/.test(txt[a])) a++;
      let z = txt.length; for (let k = g1; k < txt.length; k++) if (/[.!?]/.test(txt[k]) && (k + 1 >= txt.length || /\\s/.test(txt[k + 1]))) { z = k + 1; break; }
      const at = (g) => { let s = segs[0]; for (const x of segs) if (x.o <= g) s = x; return [s.t, Math.min(g - s.o, (s.t.nodeValue || '').length)]; };
      const rg = document.createRange(); rg.setStart(...at(a)); rg.setEnd(...at(z));
      const rows = [];
      for (const q of rg.getClientRects()) {
        if (q.width < 2 || q.height < 4) continue;
        const row = rows.find((r) => Math.abs(r.y + r.h / 2 - (q.y + q.height / 2)) < q.height * 0.5);
        if (row) { const b2 = Math.max(row.y + row.h, q.y + q.height); row.y = Math.min(row.y, q.y); row.h = b2 - row.y; }
        else rows.push({y: q.y, h: q.height});
      }
      if (!rows.length) return null;
      rows.sort((p, q) => p.y - q.y);
      // duga rečenica (> 4 reda, ramp-dyn 24.11.: 9 redova) bi u stilu čitanja bila sitna: samo redovi sa oznakom ± 1 red
      if (rows.length > 4) {
        const mr = document.createRange(); mr.setStart(...at(g0)); mr.setEnd(...at(g1));
        const mb = mr.getBoundingClientRect();
        const hit = rows.map((r, i) => (r.y + r.h > mb.top + 1 && r.y < mb.bottom - 1 ? i : -1)).filter((i) => i >= 0);
        if (hit.length) rows.splice(0, rows.length, ...rows.slice(Math.max(0, hit[0] - 1), Math.min(rows.length, hit[hit.length - 1] + 2)));
      }
      const cs = getComputedStyle(blk), eb = blk.getBoundingClientRect();
      const x = eb.x + (parseFloat(cs.paddingLeft) || 0), w = eb.width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      return {x, y: rows[0].y, w, h: rows[rows.length - 1].y + rows[rows.length - 1].h - rows[0].y, rows: rows.length,
        lh: Math.min(...rows.map((r) => r.h))};
    };
    const nodes = main ? [...all.filter((n) => main.contains(n)), ...all.filter((n) => !main.contains(n))] : all;
    for (const m of want) {
      const needle = m.toLowerCase();
      let hit = null;
      for (const n of nodes) {
        const t = (n.nodeValue || '').toLowerCase(); const i = t.indexOf(needle);
        if (i < 0) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + m.length);
        const b = r.getBoundingClientRect();
        if (b.width && b.height && b.top >= 0 && b.bottom <= innerHeight) {
          const lines = [...r.getClientRects()].filter((q) => q.width > 2).map((q) => ({x: q.x, y: q.y, w: q.width, h: q.height}));
          hit = {x: b.x, y: b.y, w: b.width, h: b.height, lines, block: sentence(n, i, m.length)}; break;
        }
      }
      out.push({text: m, rect: hit});
    }
    return out;
  })()`);
}


let clip;
if (o.crop && rect && rect.w) {
  // samo element na providnoj podlozi: stranica oko njega (beli body, kontejneri) postaje providna
  await js(`(() => { const sel = ${JSON.stringify(o.selector || '')}; const el = sel && document.querySelector(sel);
    const keep = new Set(); for (let e = el; e; e = e.parentElement) keep.add(e);
    for (const e of keep) if (e !== el) e.style.setProperty('background', 'transparent', 'important');
    document.documentElement.style.setProperty('background', 'transparent', 'important'); })()`);  // samo traženi element (npr. objava), sa malo vazduha
  const pad = 12;
  clip = {x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), width: rect.w + pad * 2, height: rect.h + pad * 2, scale: 1};
}
if (o.svg) {
  // slika mora da se učita pre merenja (figure.ai logo 24.11.: SVG bez učitavanja → širina 0 → "Cannot take screenshot")
  for (let k = 0; k < 30; k++) {
    if (await js(`(() => { const i = document.querySelector('img'); return !i || (i.complete && i.getBoundingClientRect().width > 0); })()`)) break;
    await sleep(100);
  }
  const r = await js(`(() => { const r = document.querySelector('img,svg').getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; })()`);
  clip = {...r, scale: 1};
}
const shot = await send('Page.captureScreenshot', {format: 'png', clip, captureBeyondViewport: false});
writeFileSync(o.out, Buffer.from(shot.data, 'base64'));
const title = await js('document.title');
// Zid umesto sadržaja: HTTP greška, bot/captcha provera, prijava ili paywall — Claude to mora da zna (ne koristi se).
const wall = o.svg ? null : await js(`(() => {
  const t = (document.body ? document.body.innerText : '').replace(/\\s+/g, ' ').slice(0, 4000).toLowerCase();
  const title = document.title.toLowerCase(), host = location.hostname.replace(/^www\\./, '');
  const has = (re) => re.test(t) || re.test(title);
  if (has(/just a moment|verify you are human|you are human|verification required|slide right to (secure|verify|complete)|press (and|&) hold|checking your browser|are you a robot|captcha|unusual traffic|access denied|request blocked|attention required|enable javascript and cookies|pardon our interruption|not a robot|bot detection/)) return 'bot check';
  if (has(/\\b404\\b|page not found|not found|doesn.t exist|no longer available|page isn.t available|this page could not be found/) && t.length < 3000) return 'page not found';
  if (has(/subscribe to (continue|read)|subscribers only|to continue reading|already a subscriber|create a free account to continue|this content is for subscribers/)) return 'paywall';
  if (has(/see photos, videos and more from|never miss a post from|(log in|sign in|sign up) to (see|view|continue|see more)|join now to see|you must log in|log in or sign up/)) return 'login wall';
  if (t.length < 200 && (title === host || title === '' )) return 'empty or blocked page';
  return null;
})()`);
const href = await js('location.href');
const matches = o.find && !o.selector ? ((await js('window.__cccMatches || 0')) || 0) : 0;
const s = (v) => (rect ? Math.round(v * DSF) : null);
const cropped = Boolean(clip && o.crop);
done({ok: true, title, url: href, w: clip ? Math.round(clip.width * (o.svg ? 1 : DSF)) : W * DSF, h: clip ? Math.round(clip.height * (o.svg ? 1 : DSF)) : H * DSF,
  status: docStatus, wall: docStatus >= 400 ? (docStatus === 404 || docStatus === 410 ? 'page not found' : `HTTP ${docStatus}`) : wall,
  rect: rect && !cropped ? {x: s(rect.x), y: s(rect.y), w: s(rect.w), h: s(rect.h)} : null, found: Boolean(rect) || !(o.find || o.selector),
  partial: Boolean(rect && rect.w && (rect.cut)), matches,
  marks: marks.map((m) => ({text: m.text, rect: m.rect && !cropped ? {x: Math.round(m.rect.x * DSF), y: Math.round(m.rect.y * DSF),
    w: Math.round(m.rect.w * DSF), h: Math.round(m.rect.h * DSF)} : null,
    lines: m.rect && !cropped ? (m.rect.lines || []).map((q) => ({x: Math.round(q.x * DSF), y: Math.round(q.y * DSF), w: Math.round(q.w * DSF), h: Math.round(q.h * DSF)})) : [],
    block: m.rect && m.rect.block && !cropped ? {x: Math.round(m.rect.block.x * DSF), y: Math.round(m.rect.block.y * DSF), w: Math.round(m.rect.block.w * DSF),
      h: Math.round(m.rect.block.h * DSF), rows: m.rect.block.rows, lh: Math.round(m.rect.block.lh * DSF)} : null}))});
