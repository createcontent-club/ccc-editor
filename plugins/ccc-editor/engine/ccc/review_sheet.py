"""Pregled kadrova pre izvoza (principles.md 51, PLAN §30.1).

Automatske provere gledaju tajming, zvuk i fajlove, ali ne i SMISAO. Zato build posle provera ne izvozi odmah: pravi
stranice koje Claude mora da pogleda pre `ccc export`:
  - review/page-N.jpg    dva kadra po momentu (posle ulaza, konačni kadar), dovoljno krupno da se čita svaki tekst
  - review/motion-N.jpg  trake pokreta: ulaz svake vrste scene i svako mesto koje je merač označio (motion.py)
Do 0.26 je sve išlo u jednu sliku (1720×12826 kod 36 momenata): model je dobije smanjenu, pa je kadar bio širok ~85 px
i greške se nisu videle. Zato nijedna stranica nije veća od MAX_W × MAX_H.
"""
from __future__ import annotations

import subprocess
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from .project import REMOTION

MAX_W, MAX_H = 1960, 1900
PAD, BAR = 8, 30
COLS = 4                 # dva momenta u redu
STRIP = 8                # kadrova u jednoj traci pokreta
STRIP_ROWS = 12          # najviše traka po videu (označena mesta imaju prednost)
ENTER_AT = (-0.07, 0.03, 0.1, 0.2, 0.35, 0.5, 0.75, 1.1)


def _font(px: int):
    f = REMOTION / "public" / "fonts" / "Inter-Bold.ttf"
    try:
        return ImageFont.truetype(str(f), px)
    except OSError:
        return ImageFont.load_default()


def view(p: dict, it: dict) -> tuple[int, int]:
    """Deo kadra koji nosi moment (y na 1920): bez praznog hoda, da vizual bude što krupniji. Titl je uvek unutra."""
    lay = (p.get("layout") or {}).get("type")
    if lay == "split":
        return 0, 1080
    if lay == "dynamic":
        return {1: (200, 1720), 2: (0, 1080), 3: (400, 1620)}.get(it.get("scene"), (0, 1920))
    return 0, 1920


def _grab(video: Path, t: float, y: tuple[int, int], w: int) -> Image.Image:
    h = round(w * (y[1] - y[0]) / 1080 / 2) * 2
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0.0, t):.3f}", "-i", str(video), "-frames:v", "1", "-vf",
                        f"crop=iw:ih*{(y[1] - y[0]) / 1920:.5f}:0:ih*{y[0] / 1920:.5f},scale={w}:{h}",
                        "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True)
    try:
        return Image.open(BytesIO(r.stdout)).convert("RGB")
    except OSError:  # trenutak posle poslednjeg frejma: prazna ćelija, pregled se ne ruši
        return Image.new("RGB", (w, h), (120, 120, 120))


def _pages(rows: list[tuple[int, list[tuple]]], cols: int, out_dir: Path, stem: str, video: Path) -> list[Path]:
    """rows: (visina kadra, [(natpis, t, isečak)]) → stranice; red se nikad ne deli."""
    w = (MAX_W - PAD * (cols + 1)) // cols
    font = _font(19 if cols <= COLS else 15)
    with ThreadPoolExecutor(6) as ex:
        ims = list(ex.map(lambda c: _grab(video, c[1], c[2], w), [c for _, r in rows for c in r]))
    pages, cur, used, k = [], [], PAD, 0
    for h, r in rows:
        if cur and used + h + BAR + PAD > MAX_H:
            pages.append((used, cur))
            cur, used = [], PAD
        cur.append((used, h, r, ims[k:k + len(r)]))
        used += h + BAR + PAD
        k += len(r)
    if cur:
        pages.append((used, cur))
    out = []
    for n, (height, rs) in enumerate(pages, 1):
        im = Image.new("RGB", (MAX_W, height), "white")
        dr = ImageDraw.Draw(im)
        for y, _, r, cells in rs:
            for i, (c, pic) in enumerate(zip(r, cells)):
                x = PAD + i * (w + PAD)
                dr.rectangle((x, y, x + w, y + BAR), fill=(20, 20, 24))
                dr.text((x + 8, y + BAR / 2), c[0], fill="white", font=font, anchor="lm")
                im.paste(pic, (x, y + BAR))
        f = out_dir / f"{stem}-{n}.jpg"
        im.save(f, quality=90)
        out.append(f)
    return out


def make_pages(job, p: dict, items: list[dict], motion: dict[int, dict] | None = None, turns: list[float] | None = None) -> dict:
    """{"pages": [...], "motion": [...]}: stranice kadrova i trake pokreta. items imaju vremena iz rendera.
    turns = počeci najvećih promena (Visual Explainer: jedan crtež, bez scena): po jedna traka od 0,9 s za svaku."""
    video, out_dir = job.dir / "final.mp4", job.dir / "review"
    out_dir.mkdir(exist_ok=True)
    for f in [*out_dir.glob("page-*.jpg"), *out_dir.glob("motion-*.jpg"), out_dir / "sheet.jpg"]:
        f.unlink(missing_ok=True)  # stranice prethodnog rendera se ne smeju pomešati sa novim
    w = (MAX_W - PAD * (COLS + 1)) // COLS
    cells = []
    for n, it in enumerate(items, 1):
        s, e, y = float(it["start"]), float(it["end"]), view(p, it)
        a, b = it.get("shots") or (s + (e - s) * 0.55, max(s + 0.1, e - 0.15))
        sc = f"S{it['scene']} " if it.get("scene") else ""
        cells.append([(f"{n}{tag} · {sc}{it['kind']} · {t:.2f}s", t, y) for tag, t in (("a", a), ("b", b))])
    rows = []
    for i in range(0, len(cells), COLS // 2):
        r = [c for m in cells[i:i + COLS // 2] for c in m]
        rows.append((max(round(w * (c[2][1] - c[2][0]) / 1080 / 2) * 2 for c in r), r))
    out = {"pages": _pages(rows, COLS, out_dir, "page", video), "motion": []}

    flagged, enters, seen, own = [], [], set(), 0
    for n, it in enumerate(items, 1):
        if it["kind"] in ("hook", "section") or (it["kind"] == "explainer" and turns is not None):
            continue
        s, e, y = float(it["start"]), float(it["end"]), view(p, it)
        m = (motion or {}).get(n) or {}
        for t, _ in sorted(m.get("blinks") or [], key=lambda b: -b[1])[:1]:  # najjači; ostali su u critic.md
            flagged.append([(f"{n} treptaj {s + t + d:.2f}s", s + t + d, y) for d in (-.3, -.2, -.1, 0, .1, .2, .3, .4)])
        if it["kind"] == "custom":  # svaka je drugačija: 8 kadrova kroz CELU scenu, ne samo ulaz prve
            enters.append([(f"{n} {(it.get('data') or {}).get('scene', '')} {t:.2f}s", t, y)
                           for t in (s + 0.05 + (e - s - 0.13) * i / (STRIP - 1) for i in range(STRIP))])
            own += 1
            continue
        key = (it["kind"], it.get("scene"), (it.get("data") or {}).get("app"), (it.get("data") or {}).get("screen"))
        if m.get("blank") or key not in seen:
            row = [(f"{n} ulaz {s + d:.2f}s", min(s + d, e - 0.05), y) for d in ENTER_AT]
            (flagged if m.get("blank") else enters).append(row)
        seen.add(key)
    y = view(p, items[0]) if items else (0, 1920)
    for t in turns or []:
        enters.append([(f"{t + .9 * i / (STRIP - 1):.2f}s", t + .9 * i / (STRIP - 1), y) for i in range(STRIP)])
        own += 1
    strips = (flagged + enters)[:STRIP_ROWS + own]
    if strips:
        sw = (MAX_W - PAD * (STRIP + 1)) // STRIP
        out["motion"] = _pages([(round(sw * (r[0][2][1] - r[0][2][0]) / 1080 / 2) * 2, r) for r in strips],
                               STRIP, out_dir, "motion", video)
    return out


def basic_items(p: dict, total: float) -> list[dict]:
    """Basic nema vizuelne momente: pregled je hook + delovi od ~8 s (najduži titl i najjači zum u svakom) + kraj."""
    hook, caps, cam = p.get("hook") or {}, p.get("captions") or [], p.get("camera") or []
    out = []
    he = min(float(hook.get("end") or 0.0), total)
    if hook.get("text"):
        short = min(he, 4.0)
        out.append({"kind": "hook", "start": 0.0, "end": he, "shots": (0.0, short * 0.6)})
    n = max(1, min(7, round(total / 8)))
    for i in range(n):
        s, e = total * i / n, total * (i + 1) / n
        seen = out[0]["shots"][1] + 0.5 if out and i == 0 else 0.0  # hook kadar se ne ponavlja u prvom delu
        mine = [c for c in caps if max(s, seen) <= (c["start"] + c["end"]) / 2 < e]
        longest = max(mine, key=lambda c: len(c["text"]), default=None)
        zs = [c for c in cam if s <= float(c.get("t0") or 0) < e - 0.4]
        zoom = max(zs, key=lambda c: max(c["from"], c["to"]), default=None)
        a = (longest["start"] + longest["end"]) / 2 if longest else (s + e) / 2
        b = total - 0.1 if i == n - 1 else float(zoom["t0"]) + 0.3 if zoom else (s + e) / 2
        if i < n - 1 and abs(a - b) < 1.0:  # isti trenutak dvaput ne kaže ništa novo
            b = s + (e - s) * (0.85 if a < (s + e) / 2 else 0.2)
        out.append({"kind": "section", "start": s, "end": e, "shots": (min(a, b), max(a, b))})
    return out
