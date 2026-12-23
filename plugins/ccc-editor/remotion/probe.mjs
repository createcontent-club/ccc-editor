// Geometrijska proba (engine/ccc/geometry.py): jedan bundle, pa probni render zadatih frejmova (mala razmera);
// kompozicija sa `probe: true` piše mere u konzolu (CCC_GEOM …), ovde se skupljaju u JSON.
// node probe.mjs <props.json> <out.json> <frame> [<frame> …]
// Revizija 24.11.: JEDAN pregledač za sve frejmove (ranije nov Chrome po frejmu), čišćenje i na prekid (SIGINT/SIGTERM),
// Windows: folderi kao junction (symlink traži Developer Mode), fajlovi se kopiraju.
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [propsPath, outPath, ...frames] = process.argv.slice(2);
const inputProps = {...JSON.parse(fs.readFileSync(propsPath, 'utf8')), probe: true, probeClips: Boolean(process.env.CCC_PROBE_IMAGES),
  probeSpeaker: Boolean(process.env.CCC_PROBE_SPEAKER)};
const win = process.platform === 'win32';

// public/ se NE kopira (sadrži snimke svih projekata, ~10 GB): privremeni folder sa linkovima na njegove delove
// (22.11.: kopije su napunile sistemski disk). Bundle, linkovi i kadrovi se brišu na kraju, posle greške i na prekid.
const pub = fs.mkdtempSync(path.join(os.tmpdir(), 'ccc-probe-public-'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ccc-probe-'));
let serveUrl = null;
let browser = null;
const cleanup = () => {
  for (const d of [serveUrl, pub, tmp]) {
    try {
      if (d && fs.existsSync(d)) fs.rmSync(d, {recursive: true, force: true});
    } catch {
      // brisanje privremenog foldera nije kritično
    }
  }
};
process.on('exit', cleanup);
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    cleanup();
    process.exit(130);
  });
}

for (const e of fs.readdirSync(path.join(here, 'public'))) {
  if (e.startsWith('._')) continue;
  const src = path.join(here, 'public', e), dst = path.join(pub, e);
  if (win && !fs.statSync(src).isDirectory()) fs.copyFileSync(src, dst);
  else fs.symlinkSync(src, dst, win ? 'junction' : undefined);
}

try {
  serveUrl = await bundle({entryPoint: path.join(here, 'src', 'index.ts'), publicDir: pub, onSymlinkDetected: () => {},
    webpackOverride: (c) => ({...c, resolve: {...c.resolve, alias: {...c.resolve?.alias,
      'ccc-kit': path.join(here, 'src', 'custom', 'all.tsx'),
  'ccc-explainer-simple': path.join(here, 'src', 'explainer', 'simple', 'index.ts'),
  'ccc-explainer-detailed': path.join(here, 'src', 'explainer', 'detailed', 'index.ts'),
      'ccc-job-scenes': process.env.CCC_SCENES || path.join(here, 'src', 'custom', 'none.tsx')}}})});
  const composition = await selectComposition({serveUrl, id: 'CccEdit', inputProps});
  browser = await openBrowser('chrome');
  // CCC_PROBE_IMAGES=<folder>: isti kadrovi i kao slike (ccc scenes --check), u većoj razmeri
  const keep = process.env.CCC_PROBE_IMAGES || null;
  if (keep) fs.mkdirSync(keep, {recursive: true});
  const out = new Array(frames.length);
  const one = async (i) => {
    const f = Number(frames[i]);
    let got = null;
    try {
      await renderStill({
        serveUrl, composition, inputProps, frame: Math.min(f, composition.durationInFrames - 1), scale: keep ? Number(process.env.CCC_PROBE_SCALE || 0.4) : 0.25,
        ...(keep ? {imageFormat: 'jpeg', jpegQuality: 88} : {}),
        output: path.join(keep || tmp, `f${f}.${keep ? 'jpg' : 'png'}`), timeoutInMilliseconds: 90000, puppeteerInstance: browser,
        onBrowserLog: (log) => {
          if (log.text.startsWith('CCC_GEOM ')) got = JSON.parse(log.text.slice(9));
        },
      });
      out[i] = got ?? {frame: f, error: 'proba nije poslala mere'};
    } catch (err) {
      // jedan kadar koji pukne (greška u sceni pisanoj za video) ne ruši merenje ostalih
      out[i] = {frame: f, error: String(err?.message ?? err).slice(0, 600)};
    }
    process.stdout.write('.');
  };
  let next = 0;
  await Promise.all(Array.from({length: Math.min(4, frames.length)}, async () => {
    while (next < frames.length) await one(next++);
  }));
  fs.writeFileSync(outPath, JSON.stringify({fps: composition.fps, frames: out}));
  console.log(`\nCCC_PROBE_DONE ${out.length}`);
} finally {
  if (browser) await browser.close({silent: true}).catch(() => {});
}
