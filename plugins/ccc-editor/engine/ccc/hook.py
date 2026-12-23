"""Text hook — tekst unosi klijent PRE editovanja, stil bira u upitniku.

Zajednička pravila (svi stilovi): prvo slovo veliko, nestaje na kraju prve rečenice (1.6 do 4 s, principles.md 72), na rezu kad je blizu; pozicija je izbor
klijenta — ispod titla (podrazumevano) ili iznad glave — uz prelaz na drugu ako izabrana nema mesta;
predugačak hook se prijavljuje.
Stilovi (izgled je u remotion/src/components/Hook.tsx):
  box   — Stil 1, po referenci (references/hook/): TikTok Sans 700/95 81 px, crn tekst na belim boksovima,
          prelom kao TikTok editor (pohlepno do ~834 px teksta).
  serif — Stil 2 "Editorial Serif": Instrument Serif 96 px, beli sa mekom senkom, bez boksa,
          balansiran prelom (redovi približno iste dužine).
  color — Stil 3 "Color Block": mere kao Stil 1, ali boks u boji brenda, tekst Extra Bold 800,
          oštrije ivice; boja teksta (crna/bela) se bira po većem kontrastu sa bojom brenda.
  stack — Stil 4 "Stacked" (po slici klijenta): dva oblika jedan na drugom — gornji beli boks sa krupnim
          crnim tekstom, donji manji boks u boji brenda odmah ispod, priljubljen (bez razmaka i bez preklapanja); isti font i debljina
          (Inter Bold) u oba; tekst se deli crtom "|" ili automatski; svaki deo u jednom redu.
  paper, noir, glass, card — hook na kartici (22.12.): papir + marker (Instrument Serif), tamno staklo + kurziv
          (Instrument Serif), tamno staklo (Inter), bela kartica + fraza u boji brenda (Geist). Ceo hook je na ekranu od
          prvog kadra, reči dobijaju punu boju redom (`wt`), glavna fraza je istaknuta (`key`); na liniji podele se
          kartica skupi u podlogu prvog titla (TextCard.tsx). Klijentov font (nije CCC) menja font glass/card hooka.
"""
from __future__ import annotations

import re

from PIL import ImageFont

from . import fonts as F
from .captions import half_h
from .project import FONTS as _FONTS

FONTS = _FONTS
STYLES = {
    # box/color/stack: font i tracking iz izabranog seta (engine/ccc/fonts.py); serif uvek svoj.
    "box": {"weight": 700, "px": 81, "max_w": 834, "line_h": 129, "pitch": 84, "pad_x": 30, "balanced": False},
    "color": {"weight": 800, "px": 81, "max_w": 834, "line_h": 129, "pitch": 84, "pad_x": 30, "balanced": False},
    "stack": {"weight": 700, "px": 96, "max_w": 900, "line_h": 131, "pitch": 0, "pad_x": 34, "balanced": False},
    "serif": {"font": "InstrumentSerif-Regular.ttf", "axes": None, "px": 96, "tracking": -0.02,
              "max_w": 900, "line_h": 104, "pitch": 100, "pad_x": 0, "balanced": True},
    # kartice: line_h = red + 2 × unutrašnji razmak, pa je visina kartice (n-1)·pitch + line_h (iste mere u TextCard.tsx)
    "paper": {"font": "InstrumentSerif-Regular.ttf", "axes": None, "px": 104, "tracking": -0.022,
              "max_w": 860, "line_h": 122, "pitch": 98, "pad_x": 38, "balanced": True},
    "noir": {"font": "InstrumentSerif-Regular.ttf", "axes": None, "px": 104, "tracking": -0.022,
             "max_w": 860, "line_h": 124, "pitch": 96, "pad_x": 42, "balanced": True},
    "glass": {"own": "InterUI-Variable.ttf", "own_tracking": -0.035, "weight": 650, "px": 80,
              "max_w": 850, "line_h": 128, "pitch": 88, "pad_x": 42, "balanced": True},
    "card": {"own": "Geist-Variable.ttf", "own_tracking": -0.045, "weight": 640, "px": 80,
             "max_w": 850, "line_h": 128, "pitch": 88, "pad_x": 42, "balanced": True},
}
CARDS = ("paper", "noir", "glass", "card")
GLUE = "\x01"  # privremeni znak: reči glavne fraze se ne razdvajaju pri prelomu
BRAND = ("color", "stack", "paper", "card")  # stilovi hooka koji koriste boju brenda
GAP = 36                         # razmak hook ↔ titl / hook ↔ teme
HOOK_SMALL = 0.85                # hook iznad glave bez mesta u punoj veličini se smanjuje (Remotion: hook.scale)
SAFE_TOP, SAFE_BOTTOM = 220, 1540  # IG/TikTok UI zone (px na 1920)
END_DEFAULT = 3.44               # referenca: hook nestaje naglo na 3.44 s (kad prva rečenica ne da kraj)
END_WINDOW = (3.0, 4.0)          # …ako u ovom prozoru postoji rez, hook nestaje baš na njemu
END_MIN, END_MAX = 1.6, 4.0      # principles.md 72: hook traje koliko prva rečenica / tvrdnja (reference: medijana 2.8 s)
END_SNAP = 0.4                   # kraj hooka se lepi za jump cut ovoliko blizu (promena kadra u istom frejmu)


STOP = {"a", "an", "the", "and", "or", "but", "to", "of", "in", "on", "for", "with", "is", "it", "this", "that", "you", "your",
        "i", "my", "we", "how", "what", "why", "just", "now", "can", "do", "be", "are", "was", "will", "get", "from", "at"}


def text_warnings(p: dict, text: str) -> list[str]:
    """Hook i ono što se govori (PLAN §29.33, §29.35): (1) hook doslovno ponavlja prvu rečenicu → isti tekst dvaput na
    ekranu (hook + titl ispod); (2) nijedna sadržajna reč hooka se ne čuje u videu → hook verovatno ne pripada videu."""
    import difflib
    from .lang import words_of as norm, pack
    STOP = pack(p.get("language")).hook_stop  # noqa: N806  (reči bez sadržaja na jeziku videa)
    hw = norm(text.replace("|", " "))
    if not hw or not p.get("words"):
        return []
    from .cut import resolve
    try:
        removed = resolve(p["words"], p.get("utterances", []), p.get("decisions", []))
    except Exception:  # noqa: BLE001
        removed = {}
    kept = [w for w in p["words"] if w["id"] not in removed and str(w.get("text", "")).strip()]
    first = norm(" ".join(w["text"] for w in kept[:max(len(hw) + 3, 8)]))[:len(hw) + 2]
    out = []
    if len(hw) >= 3 and difflib.SequenceMatcher(None, hw, first[:len(hw)]).ratio() >= 0.8:
        out.append("hook je skoro isti kao prva izgovorena rečenica, pa bi isti tekst stajao dvaput (hook i titl ispod njega): "
                   "napiši hook drugim rečima (obećanje, rezultat, pitanje)")
    spoken = set(norm(" ".join(w["text"] for w in kept)))
    content = [x for x in hw if x not in STOP and len(x) > 2]
    stems = {w[:-1] for w in spoken if len(w) > 4} if p.get("language", "en") != "en" else set()  # errore/errori
    if content and not any(x in spoken or x.rstrip("s") in spoken or x + "s" in spoken
                           or (len(x) > 4 and x[:-1] in stems) for x in content):
        out.append("nijedna reč hook-a se ne čuje u videu: proveri da hook odgovara temi snimka (klijent je mogao da ostavi primer)")
    return out


def first_claim_end(p: dict) -> float | None:
    """Kraj prve rečenice (ili tvrdnje do zareza) u vremenu gotovog videa, iz titlova (principles.md 72).
    Rečenica: poslednja reč sa . ? ! u [END_MIN, END_MAX]; inače granica zareza u [END_WINDOW]; inače None."""
    words = {w["id"]: (w.get("text") or "") for w in p.get("words") or []}
    caps = p.get("captions") or []
    ends: list[tuple[float, str]] = []
    for c in caps:
        for i, wid in enumerate(c.get("words") or []):
            t = words.get(wid, "").strip()
            if not t or t[-1] not in ".?!,;:":
                continue
            wt = c.get("wt") or []
            # kraj reči: početak sledeće reči u titlu, ili kraj titla
            e = wt[i + 1]["start"] if i + 1 < len(wt) else c["end"]
            ends.append((float(e), t[-1]))
    for e, ch in ends:
        # rečenica koja se završi tik pre END_MIN (do 0.15 s) je i dalje prva tvrdnja: hook traje END_MIN. Ranije je
        # 10 ms razlike posle novog slušanja (1.60 → 1.59 s) prebacivalo kraj hooka na 3.44 s i plan je pao (28.11.)
        if ch in ".?!" and END_MIN - 0.15 <= e <= END_MAX:
            return max(e, END_MIN)
        if ch in ".?!" and e > END_MAX:
            break
    clause = [e for e, ch in ends if END_WINDOW[0] <= e <= END_WINDOW[1]]
    return max(clause) if clause else None


def _font(st: dict, fid: str | None = None) -> tuple[ImageFont.FreeTypeFont, float]:
    """(font, tracking u em) za stil hooka u izabranom setu fontova."""
    if "font" in st:  # Editorial Serif — uvek svoj font
        return ImageFont.truetype(str(FONTS / st["font"]), st["px"]), st["tracking"]
    if "own" in st and (fid or F.DEFAULT) == F.DEFAULT:  # kartica nosi svoj font dok klijent ne izabere drugi
        return F.load_file(st["own"], st["weight"], st["px"]), st["own_tracking"]
    return F.load(fid or F.DEFAULT, "hook", st["weight"], st["px"]), F.tracking(fid, "hook")


def _width(font: tuple, st: dict, text: str) -> float:
    f, tr = font
    text = text.replace(GLUE, " ")
    return f.getlength(text) + tr * st["px"] * max(0, len(text) - 1)


def wrap(text: str, st: dict, fid: str | None = None) -> list[str]:
    """Pohlepni prelom (TikTok); za balansirane stilove isti broj redova, ali ujednačene dužine."""
    font, lines, cur = _font(st, fid), [], ""
    words = text.split()
    for word in words:
        cand = f"{cur} {word}".strip()
        if cur and _width(font, st, cand) > st["max_w"]:
            lines.append(cur)
            cur = word
        else:
            cur = cand
    if cur:
        lines.append(cur)
    if not st["balanced"] or len(lines) < 2:
        return lines
    # Balans: isti broj redova, minimalna dužina najdužeg reda (DP po granicama reči).
    n, k = len(words), len(lines)
    w = lambda i, j: _width(font, st, " ".join(words[i:j]))
    best = {(0, 0): (0.0, [])}
    for r in range(1, k + 1):
        for j in range(r, n + 1):
            opts = [(max(best[(i, r - 1)][0], w(i, j)), best[(i, r - 1)][1] + [j])
                    for i in range(r - 1, j) if (i, r - 1) in best]
            if opts:
                best[(j, r)] = min(opts)
    cuts = [0] + best[(n, k)][1]
    return [" ".join(words[a:b]) for a, b in zip(cuts, cuts[1:])]


def box_widths(hook: dict) -> list[float]:
    """Širina svakog reda na ekranu (tekst + boks), za proveru da staje u kadar."""
    if hook.get("style") == "stack":
        return _stack_layout(hook["text"], hook.get("font"))["widths"]
    st = STYLES[hook.get("style", "box")]
    font = _font(st, hook.get("font"))
    return [_width(font, st, l) + 2 * st["pad_x"] for l in hook["lines"]]


def sentence_case(text: str) -> str:
    """Hook uvek počinje velikim slovom (ostatak ostaje kako ga je klijent napisao). Hook koji počinje brojem ili
    iznosom ostaje kako je ("3 errori…", "$10k in…"), ranije je postajao "3 Errori" (it-synth 3.12.)."""
    for i, ch in enumerate(text):
        if ch.isalpha():
            return text[:i] + ch.upper() + text[i + 1:]
        if ch.isdigit() or ch in "$€£%#":
            return text
    return text


def contrast(a: str, b: str) -> float:
    """WCAG odnos kontrasta dve boje (1–21)."""
    from .captions import luminance
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


LARGE_TEXT_CONTRAST = 3.0  # WCAG AA za krupan/debeo tekst (hook je uvek krupan)


def key_phrase(words: list[str], stop, key: str | None = None) -> list[int] | None:
    """[prva, poslednja] reč glavne fraze hooka (marker, kurziv ili boja). `key` = tekst koji je zadao Claude ili klijent;
    inače najviše dve susedne sadržajne reči, uz prednost broju ili iznosu. None = nema šta da se istakne."""
    from .lang import words_of
    norm = [" ".join(words_of(w)) for w in words]
    if key:
        k = [" ".join(words_of(w)) for w in key.split()]
        for i in range(len(norm) - len(k) + 1):
            if k and norm[i:i + len(k)] == k:
                return [i, i + len(k) - 1]
    good = [bool(n) and (n not in stop) and (len(n) > 2 or any(c.isdigit() for c in w)) for n, w in zip(norm, words)]
    best, score = None, 0.0
    for i in range(len(words)):
        for j in (i, i + 1):
            if j >= len(words) or not all(good[i:j + 1]) or (j > i and words[i][-1] in ",.?!:;"):
                continue
            part = words[i:j + 1]
            s = 4 * len(part) + 0.5 * sum(map(len, part)) + 6 * any(c.isdigit() for w in part for c in w)
            if i and norm[i - 1] in ("to", "come", "per"):
                s -= 3  # "how to write …": glagol nije poenta, poenta je ishod (22.12.)
            if s > score or (s == score and i > best[0]):  # nerešeno → kasnija reč: obećanje stoji na kraju
                best, score = [i, j], s
    return best if best and best[1] - best[0] + 1 < len(words) else None


def reveal(p: dict, words: list[str], end: float) -> list[float]:
    """Kad koja reč hooka dobija punu boju: hook koji ponavlja govor prati izgovorene reči, a hook drugim rečima se puni
    ravnomerno, tako da je ceo pun najkasnije na polovini trajanja (ima vremena da se pročita)."""
    from .lang import words_of
    said = [(" ".join(words_of(w.get("text", ""))), float(w["start"])) for c in p.get("captions") or []
            for w in c.get("wt") or [] if float(w["start"]) < end - 0.05]
    at: list[float | None] = []
    j = 0
    for w in words:
        n = " ".join(words_of(w))
        hit = next((k for k in range(j, min(len(said), j + 4)) if said[k][0] == n and n), None)
        at.append(said[hit][1] if hit is not None else None)
        j = hit + 1 if hit is not None else j
    n = len(words)
    if n and sum(a is not None for a in at) >= 0.7 * n:
        prev = 0.0
        for i in range(n):
            nxt = next((a for a in at[i:] if a is not None), min(end - 0.2, prev + 0.2))
            at[i] = prev = max(prev, at[i] if at[i] is not None else min(nxt, prev + 0.15))
        return [round(float(a), 3) for a in at]
    step = min(0.17, max(0.05, (min(end, 4.0) * 0.5 - 0.1) / max(1, n)))
    return [round(0.08 + i * step, 3) for i in range(n)]


def _mix(hex_: str, k: float) -> str:
    return "#" + "".join(f"{round(int(hex_[i:i + 2], 16) * k):02X}" for i in (1, 3, 5))


def card_colors(style: str, brand: str) -> dict:
    """Boja brenda na kartici: papir = marker ispod fraze, bela kartica = fraza u boji. Svetla boja (žuta) se kao slovo
    na belom ne čita, pa i tada postaje marker; srednja se malo potamni (nijansa ostaje)."""
    from .captions import luminance
    if style == "paper":
        return {"brand": brand, "marker": brand, "markerAlpha": 0.8 if luminance(brand) > 0.55 else 0.42}
    if style == "card":
        for i in range(9):
            c = _mix(brand, 0.96 ** i)
            if contrast(c, "#FFFFFF") >= LARGE_TEXT_CONTRAST:
                return {"brand": brand, "keyInk": c}
        return {"brand": brand, "marker": brand, "markerAlpha": 0.8}
    return {}


def rebuild(p: dict, placement: str | None = None) -> dict:
    """Hook ponovo posle promene titlova, lica ili kamere: isti tekst, stil, boja, trajanje i glavna fraza."""
    h = p["hook"]
    return build(p, h["text"], h.get("style", "box"), h.get("brand") or h.get("bg"), placement or h.get("placement", "below"),
                 h.get("duration", "start"), h.get("keyText"))


def text_on(bg: str) -> str:
    """Beo tekst kad god ima bar 3:1 sa bojom (crvena, narandžasta, tamne boje — kao u praksi),
    inače crn (žuta, zelena, svetloplava)."""
    return "#FFFFFF" if contrast(bg, "#FFFFFF") >= LARGE_TEXT_CONTRAST else "#000000"


# Stil 4 "Stacked": veličine (px na 1080) i oblik.
STACK = {"weight": 700, "max_w": 900,  # font i tracking: izabrani set (F.load(…, "caption", 700, px))
         "top": {"px": 96, "min_px": 64, "h_ratio": 1.36, "pad_x": 34, "radius": 18},
         "sub": {"px": 52, "min_px": 38, "h_ratio": 1.5, "pad_x": 22, "radius": 14},
         "overlap": 0}  # oblici se dodiruju, bez preklapanja (odluka 11. nov 2026)
SPLIT_BEFORE = {"in", "with", "for", "to", "and", "so", "because", "without", "when", "if", "while", "but",
                "or", "from", "by", "using", "like", "before", "after", "until", "(start", "("}


def split_stack(text: str) -> list[str]:
    """Tekst za dva oblika: klijentova crta '|' ili prirodno mesto (ispred predloga/veznika, ~40–65% reči)."""
    if "|" in text:  # prvi NE-prazan deo gore, sve ostalo dole ("| tekst" ili "a | b | c" ne prave prazan oblik)
        parts = [s.strip() for s in text.split("|") if s.strip()]
        return [parts[0], " ".join(parts[1:])] if len(parts) > 1 else parts[:1] or [text.replace("|", "").strip()]
    words = text.split()
    if len(words) < 4:
        return [text]
    n = len(words)
    cands = [i for i in range(max(2, round(n * 0.4)), min(n - 1, round(n * 0.65)) + 1)
             if words[i].lower() in SPLIT_BEFORE or words[i - 1].endswith((",", ":", "—"))]
    i = min(cands, key=lambda i: abs(i - n / 2)) if cands else round(n / 2)
    return [" ".join(words[:i]).rstrip(",:—"), " ".join(words[i:])]


def _fit_px(part: str, spec: dict, fid: str | None = None) -> tuple[int, float]:
    """Najveća veličina (≤ px, ≥ min_px) na kojoj deo staje u jedan red."""
    tr = F.tracking(fid, "stack")
    for px in range(spec["px"], spec["min_px"] - 1, -2):
        f = F.load(fid or F.DEFAULT, "caption", STACK["weight"], px)
        w = f.getlength(part) + tr * px * max(0, len(part) - 1) + 2 * spec["pad_x"]
        if w <= STACK["max_w"]:
            return px, w
    return spec["min_px"], w


def _fit_split(text: str, fid: str | None) -> str:
    """Bez klijentove crte '|': od prirodnih mesta za prelom bira prvo na kom OBA dela staju u jedan red
    (test test: prelom posle "fortune" je bio predugačak, a "charges | a fortune…" staje)."""
    if "|" in text:
        return text
    words = text.split()
    n = len(words)
    if n < 4:
        return text
    first = split_stack(text)
    cands = [" ".join(first)] if len(first) == 2 else []
    dangling = {"a", "an", "the", "to", "of", "for", "and", "or", "in", "on", "with", "my", "your", "her", "his", "their"}
    order = sorted((i for i in range(2, n - 1) if words[i - 1].lower() not in dangling), key=lambda i: (not (words[i].lower() in SPLIT_BEFORE or words[i - 1].endswith((",", ":", "—"))),
                                                   abs(i - n / 2)))
    cands += [" ".join(words[:i]).rstrip(",:—") + " | " + " ".join(words[i:]) for i in order]
    for c in cands:
        c2 = c if "|" in c else c.replace(first[0], first[0] + " |", 1)
        parts = [x.strip() for x in c2.split("|", 1)]
        if all(_fit_px(pt if j else sentence_case(pt), [STACK["top"], STACK["sub"]][j], fid)[1] <= STACK["max_w"]
               for j, pt in enumerate(parts)):
            return c2
    return text


def _stack_layout(text: str, fid: str | None = None) -> dict:
    # Prvi deo uvek velikim slovom; drugi ostaje kako je napisan (nastavak rečenice: "in your industry").
    parts = split_stack(_fit_split(text, fid))
    parts = [sentence_case(parts[0])] + parts[1:]
    specs = [STACK["top"], STACK["sub"]][: len(parts)]
    sizes, widths, heights = [], [], []
    for part, spec in zip(parts, specs):
        px, w = _fit_px(part, spec, fid)
        sizes.append(px)
        widths.append(w)
        heights.append(round(px * spec["h_ratio"]))
    height = sum(heights) - (STACK["overlap"] if len(parts) == 2 else 0)
    return {"lines": parts, "sizes": sizes, "heights": heights, "widths": [round(w) for w in widths],
            "height": height, "too_wide": any(w > STACK["max_w"] for w in widths)}


def make_room(p: dict, bottom: float) -> None:
    """Hook na liniji podele sa tri reda silazi niže od uobičajenog razmaka iznad glave: govornik se spusti u svojoj polovini,
    dok brada ostaje u kadru (AI glumica, 22.12.: hook do 1119, teme 1070)."""
    lay, face = p.get("layout") or {}, p.get("face") or {}
    if lay.get("splitVideo") or "cropY" not in lay or face.get("head_top") is None or face.get("chin") is None:
        return
    line = lay.get("line", 960)
    want = face["head_top"] + line - (bottom + 10)      # isečak pri kome je teme 10 px ispod hooka
    low = face["chin"] + line - 1798                    # brada najniže 1798 na ekranu
    lay["cropY"] = int(max(0, low, min(lay["cropY"], round(want)))) if low <= lay["cropY"] else lay["cropY"]


def build(p: dict, text: str, style: str = "box", color: str | None = None, placement: str = "below",
          duration: str = "start", key: str | None = None) -> dict:
    st = STYLES[style]
    fid = p.get("font") if p.get("font") in F.SETS else F.DEFAULT
    fps = p["fps"]
    cuts, f = [], 0
    for g in p["segments"][:-1]:
        f += g["vFrames"]
        cuts.append(f / fps)
    claim = first_claim_end(p)
    if claim is not None:
        # kraj prve rečenice; jump cut u blizini → hook nestaje na rezu (promena kadriranja u istom frejmu)
        near = [c for c in cuts if abs(c - claim) <= END_SNAP and END_MIN <= c <= END_MAX + END_SNAP]
        end = min(near, key=lambda c: abs(c - claim)) if near else round(claim * fps) / fps
    else:
        in_window = [c for c in cuts if END_WINDOW[0] <= c <= END_WINDOW[1]]
        end = min(in_window, key=lambda c: abs(c - END_DEFAULT)) if in_window else round(END_DEFAULT * fps) / fps
    hook = _build(p, text, style, color, placement, st, fid, end, key)
    if duration == "full":
        # Hook kroz ceo video (CCC 30.11.): mesto se računa kao i do sada, po kadrovima dok bi standardni hook
        # trajao (`place_until`); kasnije glava na zumu sme da zakači hook. Remotion ga drži do poslednjeg kadra.
        hook["place_until"] = hook["end"]
        hook["end"] = round(sum(g["vFrames"] for g in p["segments"]) / fps, 4)
    hook["duration"] = "full" if duration == "full" else "start"
    if style in CARDS:
        from .captions import DEFAULT_ACCENT
        from .lang import pack
        words = " ".join(hook["lines"]).split()
        hook.update(key=key_phrase(words, pack(p.get("language")).hook_stop, key), padY=(st["line_h"] - st["pitch"]) // 2,
                    wt=reveal(p, words, place_until(hook)),
                    **card_colors(style, color or p.get("caption_accent") or DEFAULT_ACCENT))
        if key:
            hook["keyText"] = key
    return hook


def place_until(hook: dict) -> float:
    """Do kada važe provere mesta hooka (glava, zum): standardni kraj, i kad hook stoji ceo video."""
    return float(hook.get("place_until", hook.get("end") or 0.0))


def break_lines(text: str, style: str, fid: str | None, lang: str | None, key: str | None = None) -> list[str]:
    """Redovi hooka; na kartici glavna fraza ostaje u jednom redu kad to ne traži red više."""
    st = STYLES[style]
    lines = wrap(text, st, fid)
    if style in CARDS:
        from .lang import pack
        ws = text.split()
        k = key_phrase(ws, pack(lang).hook_stop, key)
        if k and k[1] > k[0]:
            glued = " ".join(ws[:k[0]] + [GLUE.join(ws[k[0]:k[1] + 1])] + ws[k[1] + 1:])
            alt = wrap(glued, st, fid)
            if len(alt) == len(lines) and all(_width(_font(st, fid), st, x) <= st["max_w"] for x in alt):
                lines = [x.replace(GLUE, " ") for x in alt]
    return lines


def looks(text: str, fid: str | None = None, color: str | None = None, lang: str | None = None, key: str | None = None) -> dict:
    """Isti hook u svim stilovima za živi pregled u Style Menu-ju (picker.py): redovi, veličine, boje i glavna fraza iz
    istog koda kojim se pravi video, pa pregled ne može da pokaže drugačiji prelom. Mesto na ekranu računa stranica."""
    from .captions import DEFAULT_ACCENT
    from .lang import pack
    fid = fid if fid in F.SETS else F.DEFAULT
    brand = color or DEFAULT_ACCENT
    raw = sentence_case(re.sub(r"\s+", " ", text).strip())
    flat = re.sub(r"\s+", " ", re.sub(r"\s*\|\s*", " ", raw)).strip()
    out: dict = {}
    if not flat:
        return out
    for style, st in STYLES.items():
        if style == "stack":
            lay = _stack_layout(raw, fid)
            o = {"lines": lay["lines"], "sizes": lay["sizes"], "heights": lay["heights"], "height": lay["height"],
                 "long": lay["too_wide"], "bg": brand, "fg": text_on(brand)}
        else:
            lines = break_lines(flat, style, fid, lang, key)
            wide = max(_width(_font(st, fid), st, x) for x in lines) > st["max_w"] + 1
            o = {"lines": lines, "pitch": st["pitch"], "height": (len(lines) - 1) * st["pitch"] + st["line_h"], "long": wide or len(lines) > 4}
            if style == "color":
                o.update(bg=brand, fg=text_on(brand))
            if style in CARDS:
                words = " ".join(lines).split()
                o.update(key=key_phrase(words, pack(lang).hook_stop, key), padY=(st["line_h"] - st["pitch"]) // 2,
                         wt=reveal({}, words, END_DEFAULT), **card_colors(style, brand))
        out[style] = o
    return out


def _build(p, text, style, color, placement, st, fid, end, key=None) -> dict:
    from .camera import head_limits, keep_head_clear

    text = sentence_case(text.strip())
    # "|" je samo znak za prelom u Stacked stilu; u ostalim stilovima bi se video na ekranu ("How to grow | without")
    # — npr. kad klijent sa Stacked pređe na Box (QA 0.8.0). Novi redovi i višestruki razmaci → jedan razmak.
    if style != "stack":
        text = re.sub(r"\s*\|\s*", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    extra = {}
    if style == "stack":
        lay = _stack_layout(text, fid)
        lines, height = lay["lines"], lay["height"]
        extra = {"sizes": lay["sizes"], "heights": lay["heights"], "overlap": STACK["overlap"]}
    else:
        lines = break_lines(text, style, fid, p.get("language"), key)
        height = (len(lines) - 1) * st["pitch"] + st["line_h"]
    # Hook i titlovi su na ekranu ISTOVREMENO. Pozicija 1 (podrazumevana): ispod titla, ako staje
    # iznad donje UI zone. Pozicija 2: iznad glave (ispod gornje UI zone). Inače: ispod titla.
    if placement == "line":  # Split Screen: centar hooka na liniji podele; titlovi tu kreću posle hooka
        line = (p.get("layout") or {}).get("line", 960)
        y = line - height / 2
        if style == "stack" and len(lines) == 2:
            # Stacked: spoj gornjeg i donjeg reda tačno na liniji podele (CCC 22.11., test s01), ne centar bloka
            y = line - (extra["heights"][0] - extra["overlap"] / 2)
        make_room(p, y + height)
        where = "na liniji podele"
        if y < SAFE_TOP or y + height > SAFE_BOTTOM:
            where = "NEMA MESTA — hook je predugačak"
        return _finish(p, text, style, fid, placement, color, lines, extra, st, end, y, height, where,
                       lay if style == "stack" else None)
    below = p["captionY"] + half_h(p) + GAP
    # Iznad glave (PLAN §23.2): pun hook potpuno iznad kose → pun hook do vrha UI zone, sme preko gornje trećine kose
    # → hook na 85% → nema mesta. Kosa = pravi obris (MODNet), pri zumu, samo kadrovi dok hook traje.
    def ladder(clear: float, allowed: float):
        for k in (1.0, HOOK_SMALL):
            hk = height * k
            y_up = max(SAFE_TOP, clear - GAP - hk)
            if y_up + hk <= allowed:
                return (y_up, k, "iznad glave" + ("" if y_up + hk <= clear - GAP else " (malo preko kose)")
                        + ("" if k == 1.0 else f" (hook {round(k * 100)}%, tesno iznad glave)"))
        return None
    up = ladder(*head_limits(p, end))
    if up is None and p.get("camera") and (placement == "above" or below + height > SAFE_BOTTOM):
        # Mesta ima bez zuma, a zum u prvim sekundama podiže glavu u hook: zum tih kadrova se prilagodi hooku.
        up0 = ladder(*head_limits({**p, "camera": []}, end))
        if up0 and keep_head_clear(p, up0[0] + height * up0[1], end):
            up = ladder(*head_limits(p, end))
    # Klijent bira poziciju ("below" = ispod titla, "above" = iznad glave). Ako izabrana nema mesta,
    # koristi se druga i to se prijavljuje (skill obaveštava klijenta). Nikad preko UI zone ni lica.
    fits = {"below": below + height <= SAFE_BOTTOM, "above": up is not None}
    spot = {"below": (below, 1.0, "ispod titla"), "above": up or (SAFE_TOP, 1.0, "iznad glave")}
    other = "above" if placement == "below" else "below"
    k = 1.0
    if fits[placement]:
        y, k, where = spot[placement]
    elif fits[other]:
        y, k, w2 = spot[other]
        where = f"{w2} (izabrano {spot[placement][2]}, ali tamo nema mesta)"
    else:  # predugačak hook — skill traži od klijenta kraći tekst
        y, where = below, "NEMA MESTA — hook je predugačak"
    if k != 1.0:
        extra["scale"] = k
    return _finish(p, text, style, fid, placement, color, lines, extra, st, end, y, height * k, where,
                   lay if style == "stack" else None)


def _finish(p, text, style, fid, placement, color, lines, extra, st, end, y, height, where, lay) -> dict:
    colors = {}
    if style in ("color", "stack"):
        from .captions import DEFAULT_ACCENT
        bg = color or p.get("caption_accent") or DEFAULT_ACCENT  # podrazumevano: ista boja brenda kao titlovi
        colors = {"bg": bg, "fg": text_on(bg)}
    if lay is not None and lay["too_wide"]:
        where = "NEMA MESTA — deo hooka je predugačak za jedan red"
    return {"text": text, "style": style, "font": fid, "placement": placement, **colors, **extra, "lines": lines, "y": round(y),
            "pitch": st["pitch"],
            "start": 0.0, "end": round(end, 4), "bottom": round(y + height), "position": where,
            "fits": not where.startswith("NEMA")}
