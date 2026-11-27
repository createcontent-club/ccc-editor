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
const inputProps = {...JSON.parse(fs.readFileSync(propsPath, 'utf8')), probe: true};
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
  serveUrl = await bundle({entryPoint: path.join(here, 'src', 'index.ts'), publicDir: pub, onSymlinkDetected: () => {}});
  const composition = await selectComposition({serveUrl, id: 'CccEdit', inputProps});
  browser = await openBrowser('chrome');
  const out = [];
  for (const f of frames.map(Number)) {
    let got = null;
    await renderStill({
      serveUrl, composition, inputProps, frame: Math.min(f, composition.durationInFrames - 1), scale: 0.25,
      output: path.join(tmp, `f${f}.png`), timeoutInMilliseconds: 90000, puppeteerInstance: browser,
      onBrowserLog: (log) => {
        if (log.text.startsWith('CCC_GEOM ')) got = JSON.parse(log.text.slice(9));
      },
    });
    out.push(got ?? {frame: f, error: 'proba nije poslala mere'});
    process.stdout.write(`.`);
  }
  fs.writeFileSync(outPath, JSON.stringify({fps: composition.fps, frames: out}));
  console.log(`\nCCC_PROBE_DONE ${out.length}`);
} finally {
  if (browser) await browser.close({silent: true}).catch(() => {});
}
