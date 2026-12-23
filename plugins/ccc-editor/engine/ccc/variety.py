"""Raspored kroz ceo video: koliko je scena "predmet koji lebdi na mekoj podlozi", i da li takve idu jedna za drugom.

Mera je slika, ne kod: ako su leva, desna i gornja ivica kadra bez ikakvog detalja, a sadržaj stoji u sredini, scena je lebdeća
kartica. Jedna takva je u redu; ceo video takvih izgleda kao šablon (AI glumica, prvi krug: 20 od 24 scene).
"""
from __future__ import annotations

from pathlib import Path

LOOSE_MAX = 4      # toliko lebdećih scena sme da ima ceo video
SOFT = 1.6         # prosečna promena između susednih piksela (0 do 255) ispod koje je ivica samo podloga


def edge_detail(path: Path, tall: int) -> tuple[float, float, float]:
    """Detalj na levoj, desnoj i gornjoj ivici kadra (slika 432 px široka, `tall` = visina scene u pikselima videa)."""
    import numpy as np
    from PIL import Image
    im = Image.open(path).convert("L")
    k = im.width / 1080
    a = np.asarray(im.crop((0, 0, im.width, int(min(tall, 1920) * k))), dtype=np.float32)
    w, h = a.shape[1], a.shape[0]
    e = int(w * 0.075)
    low = int(h * 0.88)  # ispod je titl
    # razlika na 3 px: papir i zrno skoro nestaju, ivica predmeta ostaje
    def d(b):
        gx = np.abs(b[:, 3:] - b[:, :-3]).mean() if b.shape[1] > 3 else 0.0
        gy = np.abs(b[3:, :] - b[:-3, :]).mean() if b.shape[0] > 3 else 0.0
        return float(gx + gy)
    return d(a[int(h * 0.1):low, :e]), d(a[int(h * 0.1):low, w - e:]), d(a[: int(h * 0.1), :])


def floating(path: Path, tall: int) -> bool:
    return max(edge_detail(path, tall)) < SOFT


def notes(scenes: list[tuple[str, Path, int]]) -> list[str]:
    """`scenes` = (ime, slika poslednjeg kadra, visina) redom kroz video."""
    loose = [n for n, f, tall in scenes if f.exists() and floating(f, tall)]
    if len(loose) <= LOOSE_MAX:
        return []
    return [f"raspored se ponavlja: {len(loose)} od {len(scenes)} scena je predmet koji lebdi na mekoj podlozi (najviše {LOOSE_MAX}): "
            + ", ".join(loose) + ". Pusti sliku ili površinu aplikacije do ivica kadra (design.md, Across the video)"]
