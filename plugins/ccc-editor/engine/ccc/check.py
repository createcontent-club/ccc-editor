"""Automatska provera isečenog videa pre predaje (kriterijumi faze 1).

Sve se meri GLASOM (Voice: Silero + jak zvuk + suglasnici) — istom definicijom kojom se seče.
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

import numpy as np

from .energy import HOP, Voice
from .media import decode_mono


def _frame(path: Path, t: float, zoom: tuple[float, float, float] | None = None,
           crop: tuple[int, int] | None = None) -> np.ndarray:
    vf = "scale=96:170"
    if crop:  # (y, visina) na 1080×1920 — Split Screen: deo kadra sa govornikom
        vf = f"scale=1080:1920,crop=1080:{crop[1]}:0:{crop[0]},scale=96:{max(2, round(170 * crop[1] / 1920))}"
    if zoom:  # isti zum kao u Remotion-u: skala s oko tačke (ox, oy) na 1080×1920 (+ isti deo kadra kao crop)
        s, ox, oy = zoom
        vf = (f"scale=1080:1920,crop={1080 / s:.2f}:{1920 / s:.2f}:{ox - ox / s:.2f}:{oy - oy / s:.2f},"
              + (f"scale=1080:1920,crop=1080:{crop[1]}:0:{crop[0]},scale=96:{max(2, round(170 * crop[1] / 1920))}"
                 if crop else "scale=96:170"))
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", str(path), "-frames:v", "1",
                          "-vf", vf, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.uint8).astype(np.float32)


def _runs(mask: np.ndarray, value: bool) -> list[tuple[int, int]]:
    out, k, n = [], 0, len(mask)
    while k < n:
        if mask[k] == value:
            j = k
            while j < n and mask[j] == value:
                j += 1
            out.append((k, j))
            k = j
        else:
            k += 1
    return out


# Svaka provera ima klasu (PLAN §23.3, princip: raspored nikad ne šalje klijenta podršci):
#   auto    raspored/kamera: alat to rešava sam; Claude pokrene ispravku, a ako opet padne, rezervni korak. NIKAD podrška.
#   claude  Claude ispravlja (rez, titl, svoj plan); ista linija pala 2× posle ispravke → podrška (osim svog plana).
#   client  odluka klijenta: Claude ga pita sa ponuđenim opcijama.
#   support kvar alata (zvuk, sinhronizacija, render): build još jednom; u 3. krugu se video ipak izvozi (CCC 28.11.).
#   info    samo informacija (uvek ✅).
# (klasa, ispravka, rezervni korak). Tekst je za Claude-a (engleski); release preflight traži klasu za svaki _add.
CHECKS = {
    "glas-isecen": ("claude", "a removal cut real speech: `ccc transcript <name>`, then `ccc keep` the affected words", None),
    "glas-tisina": ("claude", "`ccc listen` around the word: not spoken → `ccc remove <name> wID off-script`; spoken → `ccc verify <name>`", None),
    "pocetak": ("claude", "`ccc verify <name>` (re-times the first words to the voice), fix its ! lines", None),
    "kraj": ("claude", "`ccc verify <name>` (re-times the last words to the voice), fix its ! lines", None),
    "rupe": ("claude", "`ccc verify <name>`, fix its ! lines (a pause or a leftover take stayed in)", None),
    "uzdasi": ("claude", "for each spot, with its two original times: `ccc listen <name> <a> <b>`. No word there → `ccc cutout <name> <a> <b> breath`. A quiet word (\"a\", \"to\") → it is not a breath: `ccc word <name> wID --at <a> <b>`. Then `ccc verify <name>`", None),
    "glas-bez-titla": ("claude", "`ccc verify <name>` (re-times the words to the voice), fix its ! lines", None),
    "poslednji-titl": ("claude", "`ccc verify <name>` (re-times the words to the voice), fix its ! lines", None),
    "boja-naglaska": ("client", "the color is too dark to read: suggest a lighter shade or one from the palette, then `ccc choices <name> color=…`", None),
    "hook-boja": ("client", "the hook color has too little contrast: suggest another brand shade, then `ccc choices <name> color=…`", None),
    "hook": ("auto", "place the hook again: `ccc hook <name> '<same text>'`",
             "line says NEMA MESTA (too long): Stacked with your own | → save the text without |; otherwise ask the client to "
             "shorten it. Any other overlap: `ccc hook <name> '<same text>' --position below` and tell the client in one line"),
    "split-teme": ("client", "the face itself does not fit the bottom half (very close to the lens): offer Basic Edit of this video "
                   "(`ccc choices <name> format=basic` + its options) or a take filmed a little further away", None),
    "gornja-polovina": ("claude", "your own plan: fix the moments the line names (`ccc visuals …`); never the support line", None),
    "dinamika": ("claude", "your own plan: fix the moments the line names (`ccc visuals …`; scenes in formats/dynamic.md, template moments in templates.md section 4)", None),
    "asseti-web": ("claude", "swap the named web visuals in the plan (no source record, or the client turned real visuals off)", None),
    "fajlovi": ("info", "", None),
    "kamera": ("auto", "place the hook again for the zoom: `ccc hook <name> '<same text>'`",
               "still failing: `ccc hook <name> '<same text>' --position below` and tell the client in one line. Never turn the zoom off for this"),
    "skokovi": ("auto", "rebuild the camera: `ccc camera <name>`",
                "still failing: `ccc choices <name> camera=static` and tell the client in one line that cuts stay without zoom in this video"),
    "zvuk": ("support", "`ccc audio <name>`, then build once more", None),
    "klikovi": ("support", "build once more", None),
    "sync": ("support", "build once more", None),
    "frejmovi": ("support", "build once more", None),
    "fps": ("support", "an engine problem, not a choice: build once more", None),
    "trajanje": ("support", "an engine problem, not a choice: build once more", None),
}


def _add(res: list, cid: str, pair: tuple) -> None:
    res.append((bool(pair[0]), pair[1], cid))


def report(res: list) -> bool:
    """Ispis provere: ✅ / ❌ [klasa] linija + šta uraditi. → True ako je sve prošlo."""
    for ok, msg, cid in res:
        if ok:
            print(f"  ✅ {msg}")
            continue
        cls, fix, fallback = CHECKS[cid]
        print(f"  ❌ [{cls}] {msg}")
        if fix:
            print(f"      → fix: {fix}")
        if fallback:
            print(f"      → if this line fails again: {fallback}")
    return all(ok for ok, _, _ in res)


def run_checks(job, p: dict, rendered: Path | None) -> list[tuple[bool, str, str]]:
    res: list[tuple[bool, str]] = []
    segs, fps, cfg = p["segments"], p["fps"], p["cut"]
    frame = 1 / fps
    src_v = Voice(decode_mono(job.dir / "source-audio.wav"))
    out_v = Voice(decode_mono(job.public / "voice.wav"), floor=src_v.floor)

    def kept(t: float) -> bool:
        return any(g["srcStart"] <= t <= g["srcEnd"] for g in segs)

    # 1. Glas zadržanih reči nije isečen, i nijedna zadržana reč nije ostala bez glasa.
    removed = {w for r in p["removed"] for w in r["words"]}
    clipped, silent = [], []
    # Izolovano ostrvo glasa kraće od MIN_PIECE (klik usana) rez namerno ne zadržava — nije isečen slog.
    from .cut import MIN_PIECE
    blips = [(s, e) for s, e in src_v.runs if e - s < MIN_PIECE]

    def blip(k: int) -> bool:
        t = k * HOP + HOP / 2
        return any(s <= t < e for s, e in blips)

    # Progutana kratka pomoćna reč u brzom govoru ("gets th' column", forbes 26.11.) nema svoj glas za detektor,
    # a nije isečena: prolazi kad su obe susedne zadržane reči glasne.
    SWALLOW = {"the", "a", "an", "to", "of", "and", "in", "on", "at", "for", "it", "is", "as", "or", "i"}
    kept_w = [w for w in p["words"] if w["id"] not in removed and w.get("text")]

    def has_voice(w):
        return any(src_v.speech(k) and not blip(k) for k in range(int(w["start"] / HOP), int(w["end"] / HOP) + 1))

    for j, w in enumerate(kept_w):
        ks = range(int(w["start"] / HOP), int(w["end"] / HOP) + 1)
        voiced = [k for k in ks if src_v.speech(k) and not blip(k)]
        if not voiced:
            nb = kept_w[j - 1:j] + kept_w[j + 1:j + 2]
            if re.sub(r"[^a-z]", "", w["text"].lower()) in SWALLOW and len(nb) == 2 and all(has_voice(x) for x in nb) \
                    and w["end"] - w["start"] <= 0.25:
                continue
            silent.append(f"{w['id']} '{w['text']}'")
        elif any(not kept(k * HOP + HOP / 2) for k in voiced):
            k = next(k for k in voiced if not kept(k * HOP + HOP / 2))
            clipped.append(f"{w['id']} '{w['text']}' @{k * HOP:.2f}s")
    _add(res, "glas-isecen", (not clipped, f"isečen glas u zadržanim rečima: {len(clipped)}"
                + (f" → {', '.join(clipped[:5])}" if clipped else "")))
    _add(res, "glas-tisina", (not silent, f"zadržane reči bez detektovanog glasa (moguće isečene): {len(silent)}"
                + (f" → {', '.join(silent[:6])}" if silent else "")))

    # 2. Početak i kraj: video kreće na prvom slogu i završava se na poslednjem.
    vm = out_v.mask
    first = int(np.argmax(vm)) * HOP
    # Silero na samom početku fajla nema kontekst i kasni (~40–70 ms na mekom "Th"): meri se na IZVORU — koliko
    # posle početka prvog segmenta kreće prvi glas (test test: lažno "70 ms" dok je izvor kretao na 10 ms).
    s0 = segs[0]["srcStart"]
    k0 = int(s0 / HOP)
    while k0 * HOP < segs[0]["srcEnd"] and not src_v.speech(k0):
        k0 += 1
    first = min(first, max(0.0, k0 * HOP - s0))
    last_end = (len(vm) - int(np.argmax(vm[::-1]))) * HOP
    total = sum(g["vFrames"] for g in segs) / fps
    tail = total - last_end
    _add(res, "pocetak", (first <= frame, f"početak: glas kreće na {first * 1000:.0f} ms (≤ 1 frejm = {frame * 1000:.0f} ms)"))
    _add(res, "kraj", (tail <= frame, f"kraj: posle poslednjeg sloga {max(0, tail) * 1000:.0f} ms (≤ 1 frejm)"))

    # 3. Rupe bez glasa u gotovom zvuku (pauze, uzdasi) — dozvoljeno najviše ~1 frejm.
    gaps = [(a * HOP, (b - a) * HOP) for a, b in _runs(vm, False) if a > 0 and b < len(vm)]
    limit = cfg["max_gap"] + cfg["pre"] + cfg["post"] + HOP
    long_gaps = [(t, d) for t, d in gaps if d > limit]
    def out_to_src(t: float) -> float:
        acc = 0.0
        for s in segs:
            ln = s["srcEnd"] - s["srcStart"]
            if t < acc + ln:
                return s["srcStart"] + t - acc
            acc += ln
        return segs[-1]["srcEnd"]

    kept_words = [w for w in p["words"] if w["id"] not in removed]
    # Rupa u kojoj IZVOR ima glas (kratak suglasnik zadržan u reči — 'd' u "doesn't") nije pauza: Silero ga na
    # isečenom zvuku često ne prepozna jer je kraći od svog prozora (test test).
    def src_voiced(t: float, d: float) -> bool:
        k = t
        while k < t + d:
            if src_v.speech(int(out_to_src(k) / HOP)):
                return True
            k += HOP
        return False
    long_gaps = [(t, d) for t, d in long_gaps if not src_voiced(t, d)]

    def in_word(t: float, d: float) -> bool:  # zatvaranje suglasnika ("bu-t", "re-cursive") nije uzdah
        a, b = out_to_src(t), out_to_src(t + d - 1e-3)
        return b - a < d + 1e-3 and any(w["start"] <= a and b <= w["end"] for w in kept_words)

    # Uzdah = bar 50 ms zvuka iznad +8 dB (u odnosu na pod izvora) u rupi bez glasa, između reči.
    # Gotov zvuk je pojačan (kompresor + -14 LUFS), pa se nivo vraća na skalu izvora — inače bi tiha
    # soba u pauzi (pacing) izgledala kao dah.
    gain = max(0.0, float(np.median(out_v.rel[out_v.mask]) - np.median(src_v.rel[src_v.mask]))) \
        if out_v.mask.any() and src_v.mask.any() else 0.0
    def bump(t: float, d: float) -> int:
        """Frejmovi iznad +8 dB koji NISU rep prethodne reči (zvuk koji samo opada) ni početak sledeće (zvuk koji
        samo raste ka reči — 'F' u "Fourth"): dah je zaseban talas između njih (test: rupa od 60 ms
        između "it." i "Fourth" je ranije bila "uzdah")."""
        r = out_v.rel[int(t / HOP):int((t + d) / HOP)] - gain
        a, b = 0, len(r)
        # Samo zvuk koji STVARNO opada/raste (> 0.5 dB po frejmu) — ravan dah odmah posle reči nije rep.
        while a + 1 < b and r[a + 1] < r[a] - 0.5:
            a += 1
        while b - 1 > a and r[b - 2] < r[b - 1] - 0.5:
            b -= 1
        return int((r[a:b] > 8).sum()) if b - a > 1 else 0
    def plosive(t: float, d: float) -> bool:
        """Prasak na početku reči ("P" u "Push", "T", "K") posle tišine: kratak talas na KRAJU rupe, već unutar sledeće reči."""
        r = out_v.rel[int(t / HOP):int((t + d) / HOP)] - gain
        loud = [i for i in range(len(r)) if r[i] > 8]
        if not loud or (len(r) - loud[0]) * HOP > 0.13:
            return False
        a, b = out_to_src(t + loud[0] * HOP), out_to_src(t + d - 1e-3)
        return any(w["start"] - 0.02 <= a and b <= w["end"] and w["text"].lstrip("\"'¿¡(")[:1].lower() in "ptkbdgcq" for w in kept_words)
    breaths = [(t, d) for t, d in gaps if bump(t, d) >= 5 and not in_word(t, d) and not plosive(t, d)]
    g = np.array([d for _, d in gaps]) * fps if gaps else np.array([0.0])
    _add(res, "rupe", (not long_gaps, f"rupe bez glasa > {limit * 1000:.0f} ms: {len(long_gaps)}"
                + (" → " + ", ".join(f"{t:.2f}s ({d * 1000:.0f} ms)" for t, d in long_gaps[:6]) if long_gaps else "")
                + f" · sve rupe: prosek {g.mean():.2f}, max {g.max():.2f} frejma"))
    def spot(t: float, d: float) -> str:
        """Gde je dah u SNIMKU, od-do (proba klijenta 23.12.: samo "10.35s" → tri rendera dok ga nije našao).
        Rupa je bez glasa, pa se seče cela, uz 10 ms rezerve sa obe strane; preko reza se uzima glasnija strana."""
        n = max(1, int(d / HOP))
        src = [out_to_src(t + k * HOP) for k in range(n)]
        parts, cur = [], [0]
        for k in range(1, n):
            if abs(src[k] - src[k - 1] - HOP) < 1e-3:
                cur.append(k)
            else:
                parts.append(cur); cur = [k]
        parts.append(cur)
        i0 = int(t / HOP)
        best = max(parts, key=lambda c: float(sum(max(0.0, out_v.rel[i0 + k] - gain - 8) for k in c if i0 + k < len(out_v.rel))))
        a, b = src[best[0]] + 0.01, src[best[-1]] + HOP - 0.01
        return f"{t:.2f}s = original {a:.2f} {b:.2f}" if b - a >= 0.03 else f"{t:.2f}s"
    _add(res, "uzdasi", (not breaths, f"uzdasi/dah u gotovom zvuku: {len(breaths)}"
                + (" → " + ", ".join(spot(t, d) for t, d in breaths[:6]) if breaths else "")))

    # 3b. Titlovi: nijedan trenutak glasa bez titla, poslednji titl traje do kraja videa.
    caps = p.get("captions") or []
    from .render import captions_from
    cap_from = captions_from(p)  # Split Screen: dok traje hook, titl namerno nije na ekranu
    if caps:
        uncovered = []
        for k0, k1 in _runs(vm, True):
            for k in range(k0, k1):
                t = k * HOP + HOP / 2
                if t < cap_from:
                    continue
                if not any(c["start"] <= t < c["end"] for c in caps):
                    uncovered.append(t)
        spans = []
        for t in uncovered:
            if spans and t - spans[-1][1] <= 0.02:
                spans[-1][1] = t
            else:
                spans.append([t, t])
        spans = [(a, b) for a, b in spans if b - a >= 0.02]
        _add(res, "glas-bez-titla", (not spans, f"glas bez titla: {len(spans)}"
                    + (" → " + ", ".join(f"{a:.2f}–{b:.2f}s" for a, b in spans[:6]) if spans else "")))
        gap_end = total - caps[-1]["end"]
        _add(res, "poslednji-titl", (abs(gap_end) < frame / 2, f"poslednji titl traje do kraja videa (razlika {gap_end * 1000:.0f} ms)"))

    # 3b2. Boja naglaska (Karaoke) mora biti dovoljno svetla da se aktivna reč čita.
    if p.get("caption_style") == "karaoke":
        from .captions import DEFAULT_ACCENT, MIN_ACCENT_LUMINANCE, luminance
        acc = p.get("caption_accent") or DEFAULT_ACCENT
        lum = luminance(acc)
        # tamna boja brenda više ne zaustavlja video: titl je sam posvetli (Captions.tsx legible, 22.12.)
        _add(res, "boja-naglaska", (True, f"boja naglaska {acc}: osvetljenost {lum:.2f}"
                    + ("" if lum >= MIN_ACCENT_LUMINANCE else " (tamna: na titlu se sama posvetli)")))

    # 3c. Hook: staje u kadar i UI zone, ne preklapa se sa titlom i ne prekriva lice.
    hook = p.get("hook")
    lay0 = p.get("layout") or {}
    if hook:
        from .captions import half_h
        from .hook import SAFE_BOTTOM, SAFE_TOP, box_widths
        widest = max(box_widths(hook))
        from .captions import to_output_y
        f0 = p.get("face", {})
        dyn = lay0.get("type") == "dynamic"
        s0 = 2 if dyn and hook.get("placement") == "line" else 1  # Dynamic: scena otvaranja (hook na liniji = scena 2)
        face = {k: round(to_output_y(p, f0[k], s0)) for k in ("head_top", "chin") if k in f0}  # na ekranu
        cap_top, cap_bottom = p["captionY"] - half_h(p), p["captionY"] + half_h(p)
        clear_caption = (hook["y"] >= cap_bottom or hook["bottom"] <= cap_top
                         or cap_from >= hook["end"])  # Split: titl kreće tek posle hooka
        if lay0.get("type") == "split" or s0 == 2:
            clear_face = hook["y"] >= face.get("chin", 0) or hook["bottom"] <= face.get("head_top", 0)
        else:  # Basic: pravi obris kose; dno hooka sme najviše do gornje trećine kose (camera.head_limits)
            from .camera import head_limits
            from .hook import place_until
            clear_face = hook["y"] >= face.get("chin", 0) or hook["bottom"] <= head_limits(p, place_until(hook))[1] + 0.5
        widest *= hook.get("scale", 1.0)
        in_frame = widest <= 960 and hook["y"] >= SAFE_TOP and hook["bottom"] <= SAFE_BOTTOM
        cap_ok = hook["text"][:1] == hook["text"][:1].upper()
        if hook.get("bg"):
            from .hook import LARGE_TEXT_CONTRAST, contrast
            cr = contrast(hook["bg"], hook["fg"])
            _add(res, "hook-boja", (cr >= LARGE_TEXT_CONTRAST, f"hook boja: boks {hook['bg']} / tekst {hook['fg']}, "
                                                   f"kontrast {cr:.1f}:1 (≥ {LARGE_TEXT_CONTRAST} WCAG, krupan tekst)"))
        _add(res, "hook", (clear_caption and clear_face and in_frame and cap_ok,
                    f"hook {hook.get('style', 'box')} ({hook.get('position')}): y {hook['y']}–{hook['bottom']}, titl {cap_top}–{cap_bottom}, "
                    f"lice {face.get('head_top')}–{face.get('chin')}, najširi boks {widest:.0f} px, "
                    f"veliko početno slovo: {'da' if cap_ok else 'NE'}, do {hook['end']:.2f}s"
                    + (f" (ceo video, mesto po prvih {hook['place_until']:.2f}s)" if hook.get("duration") == "full" else "")))

    # 3c2. Split Screen: govornik u donjoj polovini, teme ispod linije (titl/hook), lice ceo u kadru.
    lay = p.get("layout") or {}
    dyn_spans = []
    if lay.get("type") == "dynamic" and (p.get("visuals") or {}).get("items"):
        from .dynamic import spans as dyn_spans_of
        dyn_spans = dyn_spans_of(p)
    if (lay.get("type") == "split" or any(x["scene"] == 2 for x in dyn_spans)) and p.get("face"):
        from .captions import to_output_y
        top, chin = to_output_y(p, p["face"]["head_top"], 2), to_output_y(p, p["face"]["chin"], 2)
        brows = to_output_y(p, p["face"]["chin"] - p["face"].get("face_h", 280), 2)
        # Uslov: lice (od obrva) ispod linije i brada u kadru. Kosa pod linijom je samo upozorenje: titl/hook na
        # liniji tada prekriva vrh kose, kao i u Basic-u (PLAN §23.3). Ranije je ovo slalo klijenta na novi snimak.
        ok = brows >= lay["line"] + 60 and chin <= 1920 - 120
        if ok and top < lay["line"] + 40:
            print(f"  ! split: vrh kose {top:.0f} je iznad linije+40 ({lay['line'] + 40}) → titl/hook prekrivaju vrh kose (dozvoljeno)")
        _add(res, "split-teme", (ok, f"split: linija {lay['line']}, isečak od y {lay.get('cropY')}, obrve {brows:.0f} (≥ {lay['line'] + 60}), "
                        f"teme {top:.0f}, brada {chin:.0f} (≤ 1800)"))

    # 3c3. Split Screen, gornja polovina: plan pokriva ceo video, momenti nisu prekratki, fajlovi postoje.
    if lay.get("type") in ("split", "dynamic"):
        from .visuals import timeline, validate_plan, warnings
        items, problems = timeline(p)
        if lay.get("type") == "dynamic":  # pravila formata (dynamic.py): must = pad provere, ostalo upozorenje
            from .dynamic import problems as dyn_problems
            dp = dyn_problems(p, items) if items else []
            for sev, msg in dp:
                if sev != "must":
                    print(f"  · [{sev}] {msg}")
            must = [m for s_, m in dp if s_ == "must"]
            sc = {k: round(sum(x["end"] - x["start"] for x in dyn_spans if x["scene"] == k), 1) for k in (1, 2, 3, 4)}
            _add(res, "dinamika", (not must, f"dynamic: scene (s) {sc} · {len(dyn_spans)} promena"
                                   + ("" if not must else " → " + "; ".join(must[:3]))))
        problems = validate_plan(p.get("visuals") or {}, job) + problems if p.get("visuals") else ["nema plana"]
        cover = bool(items) and items[0]["start"] == 0 and abs(items[-1]["end"] - total) < frame
        _add(res, "gornja-polovina", (not problems and cover,
                    f"gornja polovina: {len(items)} momenata, pokriveno 0–{items[-1]['end'] if items else 0:.2f}s od {total:.2f}s"
                    + ("" if not problems else " → " + "; ".join(problems[:4]))))
        from .story import story_warnings
        from .visuals import severity, story_severity
        opening = items[0] if items and items[0]["kind"] == "talk" else None  # Dynamic: video počinje govornikom
        items = [it for it in items if it["kind"] != "talk"]  # Dynamic: "talk" = samo govornik, nije vizual
        for w in warnings(items):
            print(f"  · [{severity(w)}] {w}")
        from .planner import report as plan_report  # faza 5: tip videa, ciljni brojevi, okidači
        for sev, msg in plan_report(p, timeline(p)[0]):
            print(f"  · [{sev}] {msg}")
        story_w = story_warnings(job, p, items, opening) if items else []
        for w in story_w:
            print(f"  · [{story_severity(w)}] {w}")
        blocked = [w for w in story_w if story_severity(w) == "must"]
        if blocked:  # isečen fokus screenshot-a: provera pada, ništa se ne izvozi (principles.md 51)
            _add(res, "gornja-polovina", (False, "gornja polovina: " + "; ".join(blocked[:2])))
        # Klijentovi fajlovi: svaki je iskorišćen ili prijavljen (skill kaže klijentu koji nije i zašto).
        from .assets import nfc, originals, prepare
        from .web import _from_link, sources
        allf = [nfc(f.name) for f in originals(job)]
        web = [n for n in allf if n.startswith("web-")]
        names = [n for n in allf if not n.startswith("web-")]
        used = set(re.findall(r'"(?:file|logo|image)": "([^"]+)"', json.dumps([x.get("data") or {} for x in items], ensure_ascii=False)))
        used = {nfc(u) for u in used}
        if any(x["kind"] == "custom" for x in items):  # scene pisane za video zovu fajl po imenu iz scene_assets.files
            src_txt = "\n".join(f.read_text(encoding="utf-8", errors="ignore") for f in (job.dir / "scenes").glob("[!.]*.tsx"))
            used |= {n for n in allf if (q := re.sub(r"[^a-z0-9]+", "-", n.rsplit(".", 1)[0].lower()).strip("-")[:60]) and re.search(rf"['\"]{re.escape(q)}\.", src_txt)}
        if web:  # pravi asseti sa interneta: svaki iskorišćen mora imati zapis porekla (izvor za izveštaj klijentu)
            src = sources(job)
            no_src = [n for n in web if n in used and n not in src]
            ch = p.get("choices") or {}
            # klijent isključio prave vizuale → sme samo ono što je došlo iz njegovih linkova
            off = [n for n in web if n in used and ch.get("web") is False and not (src.get(n) or {}).get("client_link")
                   and not _from_link(job, (src.get(n) or {}).get("url") or "")]
            _add(res, "asseti-web", (not no_src and not off, f"asseti sa interneta: iskorišćeno {len([n for n in web if n in used])}/{len(web)}"
                                    + (f" · bez zapisa porekla: {', '.join(no_src)}" if no_src else "")
                                    + (f" · klijent je isključio prave vizuale, a iskorišćeno: {', '.join(off)}" if off else "")))
        if names:
            man = prepare(job)
            unused = [n for n in names if n not in used]
            bad = [n for n in names if man.get(n, {}).get("kind") == "error"]
            _add(res, "fajlovi", (True, f"fajlovi klijenta: iskorišćeno {len(names) - len(unused)}/{len(names)}"
                              + (f" · neiskorišćeni (reci klijentu zašto): {', '.join(unused)}" if unused else "")
                              + (f" · ne mogu da se koriste: {', '.join(bad)}" if bad else "")))

    # 3d. Kamera: brada ne ulazi u titl (po kadru, pri najvećem zumu), teme ne dolazi do hooka iznad glave.
    #     Zum se sam prilagođava titlu (camera._fit), pa dodir znači samo da se govornik u tom kadru nagnuo:
    #     to je upozorenje. I titl preko usta (jak nagib napred, zum tu ne pomaže) je upozorenje za Claude-a
    #     (pogleda kadar), ne pad izvoza: raspored nikad ne šalje klijenta podršci (PLAN §23).
    if p.get("camera") and p.get("face"):
        from .camera import chin_touches, max_chin_after_zoom
        from .captions import half_h
        cap_top = p["captionY"] - half_h(p)
        touch, mouth = chin_touches(p, cap_top)
        ok = True
        if touch or mouth:
            print(f"  ! kamera: brada dodiruje titl u {len(touch)} kadr., titl preko usta u {len(mouth)} kadr. "
                  f"(govornik se nagne) → pogledaj ccc stills <ime> " + " ".join(f"{c['t0']:.1f}" for c in (mouth or touch)[:3]
                                                                                 if "t0" in c))
        msg = (f"kamera: brada pri najvećem zumu {max_chin_after_zoom(p):.0f}, vrh titla {cap_top}"
               + (f" · dodir u {len(touch)} kadr. (govornik se nagne, dozvoljeno)" if touch else "")
               + (f" · titl preko usta u {len(mouth)} kadr. (upozorenje)" if mouth else ""))
        if hook and hook.get("position", "").startswith("iznad glave"):
            from .camera import head_limits
            from .hook import place_until
            clear, allowed = head_limits(p, place_until(hook))  # hook ceo video: mesto po prvim sekundama (CCC 30.11.)
            ok = ok and hook["bottom"] <= allowed + 0.5
            msg += (f", hook dno {hook['bottom']} ≤ {allowed:.0f} (vrh kose {clear:.0f}"
                    + (", pravi obris" if "hair_top" in p["face"] else ", procena") + ")")
        _add(res, "kamera", (ok, msg))
        from .camera import hidden_jumps
        missed = hidden_jumps(job, p)
        fps_ = p["fps"]
        starts, f_ = {}, 0
        for i_, g_ in enumerate(segs):
            starts[i_] = f_ / fps_
            f_ += g_["vFrames"]
        if dyn_spans:  # Dynamic: zum postoji samo u sceni 1; skok na promeni scene sakriva hard cut
            def _scene(t):
                return next((x["scene"] for x in dyn_spans if x["start"] - 1e-3 <= t < x["end"]), 1)
            cuts = {round(x["start"], 2) for x in dyn_spans}
            missed = [m for m in missed if _scene(starts[m["seg"]]) == 1 and round(starts[m["seg"]], 2) not in cuts]
        _add(res, "skokovi", (not missed, f"vidljivi skokovi bez promene kadra: {len(missed)}"
                    + (" → " + ", ".join(f"{starts[m['seg']]:.1f}s (skok {m['jump']})" for m in missed[:6]) if missed else "")))

    # 3e. Audio fix: glasnoća za IG/TikTok/Shorts, vrh, klipovanje.
    if p.get("audio"):
        from .audio import TARGET_LUFS, TARGET_TP, loudness
        # glasnoća onoga što ide u video: miks sa efektima kad postoji (rez, dah i klikovi se proveravaju na čistom glasu)
        shipped = job.public / "mix.wav" if p.get("sfx") and (job.public / "mix.wav").exists() else job.public / "voice.wav"
        lm = loudness(shipped)
        pcm_ = subprocess.run(["ffmpeg", "-v", "error", "-i", str(shipped), "-f", "f32le", "-"],
                              capture_output=True, check=True).stdout
        clipped = int((np.abs(np.frombuffer(pcm_, np.float32)) >= 0.999).sum())
        ok = abs(lm["lufs"] - TARGET_LUFS) <= 0.5 and lm["tp"] <= TARGET_TP + 0.05 and clipped == 0
        _add(res, "zvuk", (ok, f"zvuk: {lm['lufs']} LUFS (cilj {TARGET_LUFS} ±0.5), vrh {lm['tp']} dBTP (≤ {TARGET_TP}), "
                        f"klipovanih uzoraka {clipped}"))

    # 4. Klikovi na rezovima.
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(job.public / "voice.wav"), "-ac", "1", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, dtype=np.float32)
    d = np.abs(np.diff(x))
    typical = float(np.percentile(d, 99.9))
    at, worst = 0.0, 0.0
    for s in segs[:-1]:
        at += s["srcEnd"] - s["srcStart"]
        i = int(at * 48000)
        worst = max(worst, float(d[max(0, i - 48):i + 48].max()))
    _add(res, "klikovi", (worst <= typical, f"klikovi na rezovima: najveći skok {worst:.4f} (govor p99.9 = {typical:.4f})"))

    # 5. Sinhronizacija: na početku svakog segmenta slika i zvuk se razlikuju ≤ pola frejma.
    acc, prev_f, worst_sync = 0.0, 0, 0.0
    for s in segs:
        audio_src_at_cut = s["srcStart"] + (prev_f / fps - acc)  # izvorno vreme zvuka kad krene slika segmenta
        worst_sync = max(worst_sync, abs(s["vFrom"] / fps - audio_src_at_cut))
        acc += s["srcEnd"] - s["srcStart"]
        prev_f += s["vFrames"]
    # …i stvarno: koliko gotov glas kasni za izvorom (račun je bio tačan, a glas je do 23.12. kasnio 30–40 ms zbog filtera).
    from .audio import delay
    from .media import decode_mono as _mono
    raw, cutv, at_s, lags = _mono(job.dir / "source-audio.wav"), _mono(job.public / "voice.wav"), 0.0, []
    for s in segs:
        d_s = s["srcEnd"] - s["srcStart"]
        if d_s >= 1.0:
            lags.append(delay(raw[int(s["srcStart"] * 16000):int(s["srcEnd"] * 16000)], cutv[int(at_s * 16000):int((at_s + d_s) * 16000)]))
        at_s += d_s
    late = float(np.median(lags)) if lags else 0.0
    _add(res, "sync", (abs(late) <= frame / 2, f"glas je na svom mestu: pomeraj {late * 1000:.0f} ms (≤ pola frejma)"))
    _add(res, "sync", (worst_sync <= frame / 2 + 1e-3 and abs(total - p["stats"]["voice"]) < 1e-3,
                f"sinhronizacija: najveće odstupanje slike od zvuka {worst_sync * 1000:.0f} ms (≤ {frame * 500:.0f} ms), "
                f"slika {total:.3f}s / zvuk {p['stats']['voice']:.3f}s"))

    # 6. Pravi frejmovi na pravom mestu (render vs. izvor, sredina 3 segmenta).
    drawn = (p.get("layout") or {}).get("type") == "explainer"  # Visual Explainer: slika je crtež, nema izvora za poređenje
    if rendered and rendered.exists():
        src = job.public / "video.mp4"
        diffs, out_f = [], 0
        # Uzorci posle kraja hooka: kutije hooka same pređu prag razlike, pa je kod kratkih videa sa hookom provera
        # padala bez greške (QA 0.8.0, P0). Kandidati = segmenti koji počinju posle hooka, raspoređeni kroz video.
        hook_end = float((p.get("hook") or {}).get("end") or 0.0)
        hook_band = None
        if (p.get("hook") or {}).get("duration") == "full":
            # hook stoji ceo video: poredi se deo kadra bez trake hooka (ispod titla → iznad hooka; iznad glave → ispod)
            hk = p["hook"]
            hook_band = (0, max(2, int(hk["y"]) - 20)) if hk["y"] > 960 else (int(hk["bottom"]) + 20, 1900 - int(hk["bottom"]))
            hook_end = float(hk.get("place_until") or 0.0)
        starts, ff = [], 0
        for s_ in segs:
            starts.append(ff / fps)
            ff += s_["vFrames"]
        cand = [] if drawn else [k for k, s_ in enumerate(segs) if s_["vFrames"] >= 2 and starts[k] >= hook_end + 0.1]
        picks = {cand[len(cand) // 4], cand[len(cand) // 2], cand[-1]} if cand else set()
        for k, s in enumerate(segs):
            if k in picks and s["vFrames"] >= 2:
                mid = s["vFrames"] // 2
                cue = next((c for c in p.get("camera") or [] if c["seg"] == k), None)
                zoom = None
                if cue:
                    sc = cue["from"] + (cue["to"] - cue["from"]) * mid / max(1, s["vFrames"])
                    zoom = (sc, cue["ox"], cue["oy"])
                lay = p.get("layout") or {}
                sc_ = next((x["scene"] for x in dyn_spans if x["start"] - 1e-3 <= (out_f + mid) / fps < x["end"]), 1) \
                    if dyn_spans else None
                if sc_ in (3, 4):  # Dynamic scene 3/4: govornika nema na ekranu
                    out_f += s["vFrames"]
                    continue
                if sc_ == 2:
                    zoom = None
                if lay.get("type") == "split" or sc_ == 2:  # donja polovina gotovog videa = isečak izvora od cropY
                    h = 1920 - lay["line"]
                    out_c, src_c = (lay["line"], h), (lay.get("cropY", 0), h)
                elif sc_ == 1:  # Dynamic scena 1: samo deo iznad senke kartice i titla (kartica sme da pokrije telo)
                    from .captions import half_h as _hh
                    from .dynamic import card_box
                    h = int(min(p["captionY"] - _hh(p), card_box(p)[0] - 200))
                    out_c = src_c = (0, h)
                else:
                    out_c = src_c = hook_band
                # ffmpeg -ss uzima prvi kadar sa pts ≥ t: četvrtina kadra PRE traženog je jednoznačna i za izvor i za
                # izvoz na duplom fps-u; sredina kadra je tamo tačno na granici pa je provera poredila susedne kadrove.
                diffs.append(float(np.abs(_frame(rendered, (out_f + mid - 0.25) / fps, crop=out_c)
                                          - _frame(src, (s["vFrom"] + mid - 0.25) / fps, zoom, crop=src_c)).mean()))
            out_f += s["vFrames"]
        if diffs:
            _add(res, "frejmovi", (max(diffs) < 8, f"frejmovi odgovaraju izvoru: razlika {', '.join(f'{v:.1f}' for v in diffs)} (< 8)"))
        elif not drawn:
            _add(res, "frejmovi", (True, "frejmovi odgovaraju izvoru: video je kraći od hooka — nema kadra za poređenje"))

        # 7. Izvozni fajl se pušta normalno svuda: ≤ 60 fps i trajanje = trajanje zvuka.
        # (test: Split Screen 2× od snimka od 60 fps = izvoz od 120 fps → telefoni/QuickTime ga puštaju
        # usporeno, pa je 2-minutni video izgledao kao 6 minuta. Nijedna provera to nije uhvatila.)
        from .media import probe
        info = probe(rendered)
        _add(res, "fps", (info["fps"] <= 60.5 and not info["vfr"],
                    f"fps izvoza: {info['fps']:g} (≤ 60, stalan{'' if not info['vfr'] else ' — NIJE stalan'})"))
        _add(res, "trajanje", (abs(info["duration"] - p["stats"]["voice"]) <= 0.1,
                    f"trajanje izvoza: {info['duration']:.2f}s / zvuk {p['stats']['voice']:.2f}s (razlika ≤ 0.1s)"))
    return res
