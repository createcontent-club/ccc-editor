"""Render kroz Remotion: project.json → render-props.json → MP4."""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

from .fonts import spec as font_spec
from .visuals import render_spec as top_spec
from .project import REMOTION, Job, remotion_cli


FLASH = 0.22  # titl kome posle hooka ostane manje od ovoga samo bi bljesnuo


def hook_until(p: dict) -> float:
    """Kraj hooka za render: gde titlovi čekaju hook, ostatak titla kraći od FLASH pokriva hook (split-editorial
    22.12.: titl je virio 0,04 s posle hooka, pa je kartica trepnula umesto da pređe u sledeći titl)."""
    end = float(p["hook"]["end"])
    for c in p.get("captions") or []:
        if c["start"] < end - 0.001 and 0 < c["end"] - end <= FLASH:
            return round(float(c["end"]), 3)
    return end


def hook_cut(p: dict, top: dict | None, end: float) -> float | None:
    """Dynamic: hook na liniji podele, a scena se oko njegovog kraja menja u onu bez linije (govornik, pun ekran) → hook ode
    tačno na tom rezu. Inače bledi preko lica i preklapa se sa titlom (primer za meni 22.12., 3,25 s)."""
    if not top or (p.get("layout") or {}).get("type") != "dynamic" or (p.get("hook") or {}).get("placement") != "line":
        return None
    for a, b in zip(top.get("scenes") or [], (top.get("scenes") or [])[1:]):
        if str(a["scene"]) == "2" and str(b["scene"]) != "2" and abs(b["start"] - end) <= 0.35:
            return round(float(b["start"]), 3)
    return None


def captions_from(p: dict) -> float:
    """Split Screen: titlovi stoje na mestu hooka, pa kreću tek kad hook nestane (bez hooka: od starta)."""
    kind = (p.get("layout") or {}).get("type")
    if p.get("hook") and (kind == "split" or (kind == "dynamic" and p["hook"].get("placement") == "line")):
        return hook_until(p)  # Dynamic: samo kad otvara scena 2 (hook na liniji)
    return 0.0


MAX_FPS = 60.5  # izvoz nikad iznad 60 fps (Instagram/TikTok/telefoni)


def fps_mult(p: dict) -> int:
    """Koliko puta više frejmova od izvora renderujemo: Split Screen 2× (25 → 50, 30 → 60), ali nikad preko 60 fps."""
    if (p.get("layout") or {}).get("type") not in ("split", "dynamic", "explainer"):
        return 1
    return max(1, min(2, int(MAX_FPS // float(p["fps"]))))


def render_props(job: Job, p: dict) -> Path:
    from .scenes import activate
    activate(job, p)  # scene pisane za ovaj video (work/<ime>/scenes) → bundler
    from .explainer import is_explainer, spec as explainer_spec
    exp = is_explainer(p)
    top, start = (None, 0.0) if exp else (top_spec(job, p), captions_from(p))
    cut = hook_cut(p, top, start or p["hook"]["end"]) if p.get("hook") else None
    props = {
        "video": p["media"]["video"],
        # zvučni efekti (sfx.py): mix.wav = glas + efekti na -14 LUFS; bez njih čist glas
        "audio": (p.get("sfx") or {}).get("file") or p["media"]["voice"],
        "fps": p["fps"],
        "segments": p["segments"],
        "captions": [] if exp else p.get("captions", []),  # Visual Explainer crta titl u svom stilu
        **({"explainer": explainer_spec(job, p)} if exp else {}),
        "captionY": p.get("captionY", 1180),
        "captionStyle": p.get("caption_style") or "clean",
        "captionAccent": p.get("caption_accent") or "#FFE600",
        # Uvek eksplicitno: Remotion inače popuni nedostajuća polja podrazumevanim (probnim) vrednostima.
        "hook": {**p["hook"], "end": cut or start or p["hook"]["end"], **({"cut": True} if cut else {})} if p.get("hook") and not exp else None,
        "camera": p.get("camera") or [],
        "font": font_spec(p.get("font")),  # set fontova za titlove + hook (engine/ccc/fonts.py)
        "layout": p.get("layout"),          # None = ceo kadar; {"type": "split", "line", "cropY"} = Split Screen
        "captionsFrom": cut or start,
        "top": top,            # Split Screen: momenti gornje polovine
        # Split Screen: render u 2× fps (npr. 25 → 50) — animacije gornje polovine su glatke; snimak se ne menja.
        # Nikad iznad MAX_FPS: snimak od 60 fps je dao izvoz od 120 fps (test) — telefoni i QuickTime
        # ne stignu da ga dekodiraju u realnom vremenu, pa video izgleda usporeno i "traje" minutima.
        "fpsMult": fps_mult(p),
        "lang": p.get("language") or "en",  # oznake šablona na jeziku govora (remotion/src/i18n.ts)
    }
    path = job.dir / "render-props.json"
    path.write_text(json.dumps(props, ensure_ascii=False))
    return path


def render(job: Job, p: dict, preview: bool) -> tuple[Path, float]:
    """Render; scena pisana za video koja pukne usred rendera menja se svojom rezervom i render kreće ponovo (najviše 4 puta)."""
    from .scenes import apply, on_render_error
    for left in (3, 2, 1, 0):
        try:
            return _render(job, p, preview)
        except RenderFailed as err:
            if (p.get("layout") or {}).get("type") == "explainer" and not p.get("explainer_fallback"):
                from .scenes import errors_in
                why = next(iter(errors_in(err.full).values()), str(err).splitlines()[-1][:200])
                p["explainer_fallback"] = why  # klijent uvek dobija video: rezervni crtež, pa popravka
                job.save(p)
                print(f"! rezerva: Video.tsx je pukao u renderu ({why}); crta se ugrađen crtež")
                continue
            lines = on_render_error(job, p, err.full) if left else []
            if not lines:
                raise SystemExit(str(err))
            apply(job, p, lines)
    raise AssertionError


class RenderFailed(Exception):
    full = ""


def _render(job: Job, p: dict, preview: bool) -> tuple[Path, float]:
    props = render_props(job, p)
    out = job.dir / ("preview.mp4" if preview else "final.mp4")
    # Render ide u .part.mp4 pa se preimenuje: prekinut render (zatvoren laptop, Ctrl+C) nikad ne ostavlja pola
    # fajla pod pravim imenom, a prethodni dobar final.mp4 ostaje dok novi nije ceo (QA 0.8.0, P1-20).
    part = out.with_name(out.stem + ".part.mp4")
    part.unlink(missing_ok=True)
    args = remotion_cli("render", "CccEdit", str(part), f"--props={props}")
    if preview:
        args += ["--scale=0.5", "--crf=26"]
    # Brzina (test 15.11., 500 frejmova Split Screen-a): snimak govornika preko @remotion/media (CccEdit.tsx) + crtanje
    # na GPU-u (--gl=angle) = 12.2 s umesto 23 s. GPU samo na Mac-u (Windows/CI bez GPU-a nisu provereni); ako render
    # sa GPU-om ikad padne, ponovi bez njega. CCC_GL=<vrednost> ili CCC_GL=off menja izbor (dijagnostika).
    gl = os.environ.get("CCC_GL") or ("angle" if sys.platform == "darwin" else "")
    gl_args = [f"--gl={gl}"] if gl and gl != "off" else []
    t0 = time.time()
    r = subprocess.run(args + gl_args, cwd=REMOTION, capture_output=True, text=True)
    if (r.returncode != 0 or not part.exists()) and gl_args and "CCC_SCENE_ERROR" not in r.stdout + r.stderr:
        part.unlink(missing_ok=True)
        r = subprocess.run(args, cwd=REMOTION, capture_output=True, text=True)
    if r.returncode != 0 or not part.exists():
        part.unlink(missing_ok=True)
        tail = "\n".join((r.stderr or r.stdout).strip().splitlines()[-25:])
        err = RenderFailed(f"CCC_RENDER_FAILED: Remotion render nije uspeo:\n{tail}")
        err.full = r.stdout + "\n" + r.stderr
        raise err
    part.replace(out)
    return out, time.time() - t0
