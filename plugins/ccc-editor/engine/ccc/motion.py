"""Pokret u gotovom videu (PLAN §30.1): ono što se na dva mirna kadra ne vidi.

Meri se final.mp4, moment po moment, samo deo ekrana gde je vizual (bez titla i govornika):
  - prazan ulaz: posle reza na ekranu još nema ničega (principles.md 55, 58)
  - treptaj: nešto što je već na ekranu izbledi pa se vrati (44: ono što je na ekranu se ne resetuje)
  - stoji: ništa se ne menja predugo (63)
  - trese se: spor zum ili pomeranje ide u skokovima umesto glatko (118)
Nalazi su za pogled (traka pokreta), nikad ne zaustavljaju izvoz.
"""
from __future__ import annotations

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor

import numpy as np

W, H = 216, 384          # mera slike za analizu
FPS = 30
BLOCK = 12
VIDEO_EXT = (".mp4", ".mov", ".webm", ".m4v")
BLANK_MAX = 0.14         # s: hard cut sme da ima najviše ~4 frejma ulaza
BLANK_SHARE = 0.15       # deo konačnog sadržaja ispod kog je pozornica "prazna"
GAP = 6                  # frejmova pre i posle: treptaj je kraći od 2×GAP (0.4 s); duže = namerna promena
EXIT = 0.3               # s: izlaz momenta (fade pred rez) nije treptaj
BLINK_MIN = 0.04         # deo sadržaja momenta koji mora da trepne
BLINK_DROP = 0.62        # kontrast padne ispod ovog dela pa se vrati
STATIC_MAX = 2.6         # s bez ijedne vidljive promene
SHAKE_WIN = 0.5          # s: dužina jednog merenja kamere
SHAKE_MAX = 0.2          # px: koliko korak kamere sme da odstupi od glatkog (glatko ~0.01; skokovi po celim pikselima 0.3-0.9)


def rendered_items(job, p: dict, items: list[dict]) -> list[dict]:
    """Momenti sa vremenima iz RENDERA. Dynamic pomera promenu scene na jump cut, pa vreme iz plana kasni i do 0.4 s:
    kadar "pred kraj" je zbog toga pokazivao sledeću scenu."""
    f = job.dir / "render-props.json"
    try:
        top = (json.loads(f.read_text()).get("top") or {}).get("items") or []
    except (OSError, ValueError):
        return items
    vis = [it for it in items if it.get("kind") != "talk"]
    if len(top) != len(vis) or any(a.get("kind") != b.get("kind") for a, b in zip(top, vis)):
        return items
    it2 = iter(top)
    out = [dict(it) if it.get("kind") == "talk" else {**it, **{k: float(t[k]) for k in ("start", "end")}}
           for it in items for t in [None if it.get("kind") == "talk" else next(it2)]]
    for i, it in enumerate(out):  # talk popunjava prostor između suseda
        if it.get("kind") == "talk":
            if i:
                it["start"] = out[i - 1]["end"]
            if i + 1 < len(out) and out[i + 1].get("kind") != "talk":
                it["end"] = out[i + 1]["start"]
    return out


def has_video(node) -> bool:
    if isinstance(node, dict):
        return any(has_video(v) for v in node.values())
    if isinstance(node, list):
        return any(has_video(v) for v in node)
    return isinstance(node, str) and node.lower().endswith(VIDEO_EXT)


def region(p: dict, it: dict) -> tuple[int, int] | None:
    """(vrh, dno) dela ekrana sa vizualom, y na 1920; None = vizual je preko govornika (scena 1), ne može da se meri."""
    from .project import SPLIT_LINE
    if (p.get("layout") or {}).get("type") != "dynamic":
        return 0, SPLIT_LINE - 60
    sc = it.get("scene")
    return {2: (0, 900), 3: (480, 1380), 4: (0, 1920)}.get(sc)


def _frames(video, start: float, dur: float, y0: int, y1: int) -> np.ndarray:
    h = max(BLOCK, (y1 - y0) * H // 1920 // BLOCK * BLOCK)
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0.0, start):.3f}", "-i", str(video), "-t", f"{dur:.3f}", "-vf",
                        f"crop=iw:ih*{(y1 - y0) / 1920:.5f}:0:ih*{y0 / 1920:.5f},fps={FPS},scale={W}:{h}:flags=area,format=gray",
                        "-f", "rawvideo", "-"], capture_output=True)
    n = len(r.stdout) // (W * h)
    return np.frombuffer(r.stdout[:n * W * h], np.uint8).reshape(n, h, W)


def _contrast(fr: np.ndarray) -> np.ndarray:
    """Vidljiv sadržaj po blokovima (ivice slova, kartica, ikona); blaga mreža pozadine ispada."""
    f = fr.astype(np.int16)
    g = np.zeros(fr.shape, np.float32)
    g[:, :, 1:] += np.abs(np.diff(f, axis=2))
    g[:, 1:, :] += np.abs(np.diff(f, axis=1))
    g[g < 10] = 0
    n, h, w = g.shape
    return g.reshape(n, h // BLOCK, BLOCK, w // BLOCK, BLOCK).mean(axis=(2, 4))


def measure(fr: np.ndarray, video: bool = False) -> dict:
    """blank: s praznog ulaza · blinks: [(s od početka, udeo sadržaja)] · still: (od, do) najduže stajanje."""
    out = {"blank": 0.0, "blinks": [], "still": None}
    if len(fr) < 6:
        return out
    c = _contrast(fr)
    tot = c.sum(axis=(1, 2))
    ref = float(np.median(tot[len(tot) // 2:]))
    if ref > 0:
        k = 0
        while k < len(tot) and tot[k] < BLANK_SHARE * ref:
            k += 1
        out["blank"] = k / FPS
    if video:
        return out
    # treptaj: blok izgubi kontrast pa se vrati ISTA slika (pomeranje redova i zum daju drugu sliku i ne računaju se);
    # poslednjih EXIT s je izlaz momenta
    n, h, ww = fr.shape
    small = fr.reshape(n, h // BLOCK, BLOCK, ww // BLOCK, BLOCK)
    hits = np.zeros(n)
    for i in range(GAP, n - max(GAP, int(EXIT * FPS))):
        a, b = c[i - GAP], c[i + GAP]
        base = np.minimum(a, b)
        same = np.abs(small[i - GAP].astype(np.int16) - small[i + GAP]).mean(axis=(1, 3)) < 7
        hits[i] = (base * ((base > 4) & same & (c[i] < BLINK_DROP * base))).sum() / max(ref, 1e-6)
    i = 0
    while i < n:
        if hits[i] > BLINK_MIN:
            j = i
            while j + 1 < n and hits[j + 1:j + 5].max(initial=0) > BLINK_MIN:
                j += 1
            pk = i + int(hits[i:j + 1].argmax())
            out["blinks"].append((round(pk / FPS, 2), round(float(hits[pk]), 2)))
            i = j
        i += 1
    # stajanje: nijedan blok se ne menja vidljivo
    d = np.abs(np.diff(fr.astype(np.int16), axis=0)).astype(np.float32)
    n, h, ww = d.shape
    mv = d.reshape(n, h // BLOCK, BLOCK, ww // BLOCK, BLOCK).mean(axis=(2, 4)).max(axis=(1, 2)) > 2.0
    best, s = (0, 0), 0
    for i in range(len(mv) + 1):
        if i == len(mv) or mv[i]:
            if i - s > best[1] - best[0]:
                best = (s, i)
            s = i + 1
    if (best[1] - best[0]) / FPS > STATIC_MAX:
        out["still"] = (round(best[0] / FPS, 2), round(best[1] / FPS, 2))
    return out


def camera_steps(fr: np.ndarray) -> np.ndarray:
    """Korak kamere između susednih kadrova u px: (x, y, zum na ivici). Sleduje tačke slike, pa vidi i deseti deo piksela."""
    import cv2
    n, h, w = fr.shape
    out = np.zeros((max(0, n - 1), 3))
    for i in range(n - 1):
        a = cv2.goodFeaturesToTrack(fr[i], 160, 0.01, 18)
        if a is None or len(a) < 20:
            continue
        b, ok, _ = cv2.calcOpticalFlowPyrLK(fr[i], fr[i + 1], a, None, winSize=(21, 21), maxLevel=2, criteria=(3, 40, 0.003))
        ok = ok[:, 0] == 1
        a, b = a[ok, 0], b[ok, 0]
        mv = np.abs(b - a).max(axis=1) > 0.004
        if mv.sum() < 15:
            continue
        m, _ = cv2.estimateAffinePartial2D(a[mv], b[mv], ransacReprojThreshold=0.6)
        if m is None:
            out[i] = 99.0
            continue
        c = np.array([w / 2, h / 2])
        d = m[:, :2] @ c + m[:, 2] - c
        out[i] = d[0], d[1], (np.hypot(m[0, 0], m[1, 0]) - 1) * w / 2
    return out


def shaky(steps: np.ndarray) -> float:
    """Odstupanje koraka od glatkog (px); 0 = miruje, glatko ili prebrzo da bi se skok video (ulaz, rez)."""
    n = 15
    vals = []
    for i in range(0, len(steps) - n + 1, 5):
        w = steps[i:i + n]
        if np.abs(w).max() > 3.5:
            continue
        t = np.arange(n) - n // 2
        one = []
        for k in range(3):  # kriva (njihanje, usporavanje) je glatka; jedan jedini skok je nov sadržaj, ne trešenje
            y, q = w[:, k], t
            for _ in range(2):
                r = np.abs(y - np.polyval(np.polyfit(q, y, 2), q))
                if len(y) == n:
                    y, q = np.delete(y, r.argmax()), np.delete(q, r.argmax())
            one.append(float((y - np.polyval(np.polyfit(q, y, 2), q)).std()))
        vals.append(max(one))
    return float(np.median(vals)) if vals else 0.0


def _shake(video, s: float, e: float, y0: int, y1: int) -> tuple[float, float]:
    """(najveće trešenje u px, sekunda od početka momenta): meri se po pola sekunde u sredini i pred kraj."""
    h = (y1 - y0) // 2 * 2
    best = (0.0, 0.0)
    for at in sorted({max(0.1, (e - s) * 0.45 - SHAKE_WIN / 2), max(0.1, (e - s) * 0.8 - SHAKE_WIN / 2)}):
        if at + SHAKE_WIN > e - s:
            continue
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{s + at:.3f}", "-i", str(video), "-t", f"{SHAKE_WIN}", "-vf",
                            f"crop=1080:{h}:0:{y0},format=gray", "-f", "rawvideo", "-"], capture_output=True)
        n = len(r.stdout) // (1080 * h)
        if n >= 16:
            v = shaky(camera_steps(np.frombuffer(r.stdout[:n * 1080 * h], np.uint8).reshape(n, h, 1080)))
            best = max(best, (v, at))
    return best


def _live(job, it: dict) -> bool:
    """Scena u kojoj se vidi snimak: pokret ljudi i kamere snimka nije trešenje."""
    d = it.get("data") or {}
    if has_video(d):
        return True
    f = job.dir / "scenes" / f"{d.get('scene')}.tsx"
    return f.exists() and any(x in f.read_text() for x in ("<Clip", "<Talker", "<Vid"))


def run(job, p: dict, items: list[dict]) -> dict[int, dict]:
    """{n: mera} za momente sa nalazom (n = redni broj od 1). Greška u merenju nikad ne ruši build."""
    video = job.dir / "final.mp4"

    def one(x):
        n, it = x
        reg = region(p, it)
        s, e = float(it["start"]), float(it["end"])
        if reg is None or e - s < 0.3:
            return n, None
        try:
            m = measure(_frames(video, s + 0.01, e - s - 0.02, *reg), has_video(it.get("data")))
        except (OSError, ValueError):
            return n, None
        try:
            if not _live(job, it):
                v, at = _shake(video, s, e, *reg)
                if v > SHAKE_MAX:
                    m["shake"] = (round(at, 2), round(v, 2))
        except Exception:  # noqa: BLE001: cv2 fali ili ne može da izmeri: bez nalaza
            pass
        if m["blank"] <= BLANK_MAX:
            m["blank"] = 0.0
        return n, (m if m["blank"] or m["blinks"] or m["still"] or m.get("shake") else None)

    with ThreadPoolExecutor(4) as ex:
        return {n: m for n, m in ex.map(one, enumerate(items, 1)) if m}


def lines(it: dict, m: dict) -> list[str]:
    s, out = float(it["start"]), []
    if m["blank"]:
        out.append(f"{s:.2f}s: posle reza {m['blank']:.2f} s nema skoro ničega na ekranu (prvi frejm mora biti pun)")
    for t, _ in m["blinks"]:
        out.append(f"{s + t:.2f}s: nešto što je već na ekranu izbledi pa se vrati (treptaj)")
    if m.get("shake"):
        t, v = m["shake"]
        out.append(f"{s + t:.2f}s: slika se trese dok se kamera kreće (skokovi od oko {v:.1f} px): pokret ide samo kroz transform "
                   "(Crop `at`, Photo `push`, glide, scale), nikad kroz left, top, width ili height")
    if m["still"]:
        a, b = m["still"]
        out.append(f"{s + a:.2f}–{s + b:.2f}s: {b - a:.1f} s se ništa ne menja (dodaj takt na izgovorenu reč)")
    return out
