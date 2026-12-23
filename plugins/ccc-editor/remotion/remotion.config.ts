import path from 'node:path';
import {Config} from '@remotion/cli/config';

// Izlaz spreman za IG / TikTok / Shorts: H.264, yuv420p.
Config.setVideoImageFormat('jpeg');
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
Config.setOverwriteOutput(true);
// Prvo pokretanje Chrome-a na macOS-u (Gatekeeper provera) i spor eksterni disk
// mogu da probiju podrazumevanih 30 s za učitavanje fontova/videa.
Config.setDelayRenderTimeoutInMilliseconds(90_000);

// Scene pisane za jedan video (engine/ccc/scenes.py): CCC_SCENES = index.tsx objavljenog projekta; bez njega prazan skup.
// Isto pravilo je u probe.mjs.
Config.overrideWebpackConfig((c) => ({...c, resolve: {...c.resolve, alias: {...(c.resolve?.alias as object),
  'ccc-kit': path.join(process.cwd(), 'src', 'custom', 'all.tsx'),
  'ccc-explainer-simple': path.join(process.cwd(), 'src', 'explainer', 'simple', 'index.ts'),
  'ccc-explainer-detailed': path.join(process.cwd(), 'src', 'explainer', 'detailed', 'index.ts'),
  'ccc-job-scenes': process.env.CCC_SCENES || path.join(process.cwd(), 'src', 'custom', 'none.tsx')}}}));
