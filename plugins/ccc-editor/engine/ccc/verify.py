"""Slušanje gotovog reza (aazar-trial-1, 13. nov 2026).

Transkript sirovog snimka nije isto što i gotov zvuk: Whisper zna da "proguta" ponovljeni pokušaj (u transkriptu
jedan "Same format", a u zvuku ih je dva), da da pogrešna vremena (reč "počne" 4 s pre nego što je izgovorena), a
ručno izbacivanje retake-a može da obriše SVE verzije neke rečenice. Zato posle reza:

  1. ponovo transkribujemo GOTOV zvuk (public/voice.wav) i poravnamo ga sa zadržanim rečima;
  2. ponovljena fraza koja se čuje, a nije u zadržanom tekstu = zaostali pokušaj → upozorenje sa izvornim vremenom;
  3. zadržane reči koje se ne čuju = možda isečen govor → upozorenje;
  4. zadržane reči dobijaju vremena iz gotovog zvuka (titlovi idu tačno sa glasom), uvek unutar svog segmenta;
  5. retake izbačen bez zadržane kopije (obe verzije "Fourth problem" obrisane) → upozorenje.
"""
from __future__ import annotations

import difflib
import os
import re

from .media import decode_mono
from .project import MODELS


NUM_WORDS = {"zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
             "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "thirty", "forty",
             "fifty", "sixty", "seventy", "eighty", "ninety", "hundred", "thousand", "million", "billion", "dollars", "dollar",
             "percent", "and", "a", "k", "bucks", "point"}


def _n(t: str) -> str:
    return re.sub(r"[^\w]|_", "", t.lower())  # slova svih jezika (è, perché)


def _seg_of(segs: list[tuple[float, float]], t: float) -> tuple[int, float]:
    """Vreme u gotovom zvuku → (indeks segmenta, izvorno vreme)."""
    acc = 0.0
    for i, (a, b) in enumerate(segs):
        if t < acc + (b - a):
            return i, a + (t - acc)
        acc += b - a
    return len(segs) - 1, segs[-1][1]


def kept_words(p: dict) -> list[dict]:
    rm = {w for r in p.get("removed", []) for w in r["words"]}
    # i reči izbačene ODLUKOM (remove), i kad im vreme upada u segment: umetnute reči sa decimalnom oznakom (w661.1…)
    # su često nultog trajanja usred zadržanog glasa (PLAN §29.34: "Chill and ask." izbačeno, a verify ga je tražio)
    try:
        from .cut import resolve
        rm |= set(resolve(p["words"], p.get("utterances", []), p.get("decisions", [])))
    except Exception:  # verify nikad ne pada zbog ovoga
        pass
    segs = [(s["srcStart"], s["srcEnd"]) for s in p["segments"]]
    # reč sakrivena sa `ccc word wID ""` (duh iz transkripta) se ne očekuje u zvuku
    return [w for w in p["words"] if w["id"] not in rm and _n(w.get("text", ""))
            and any(a < w["end"] and b > w["start"] for a, b in segs)]


def listen(job, p: dict, retime: bool = True) -> list[str]:
    """Transkribuj gotov zvuk, nađi zaostale ponovljene fraze i nečujne reči; opciono pomeri vremena reči."""
    from faster_whisper import WhisperModel

    segs = [(s["srcStart"], s["srcEnd"]) for s in p["segments"]]
    kept = kept_words(p)
    if not kept or not segs:
        return []
    audio = decode_mono(job.public / "voice.wav")
    model = WhisperModel(str(MODELS / "whisper" / "large-v3-turbo"), device="cpu", compute_type="int8",
                         cpu_threads=os.cpu_count() or 4)
    names = " ".join(dict.fromkeys(w["text"] for w in kept if w["text"][:1].isupper()))[:200]
    lang = p.get("language") or "en"
    SR = 16000
    total = len(audio) / SR

    # Koliko reči treba da se čuje u delu gotovog zvuka (zadržane reči → vreme u gotovom zvuku). Whisper ume da
    # proglasi ceo deo "tišinom" i preskoči ga (test: prolaz preko celog zvuka je preskočio prvih ~22 s, jedan prozor je
    # vratio skoro ništa) → reči tu ispadnu "nečujne" u svim prolazima. Takav deo se sluša ponovo bez preskakanja.
    offs, acc = [], 0.0
    for a_, b_ in segs:
        offs.append((a_, b_, acc))
        acc += b_ - a_
    kept_out = []
    for w in kept:
        for a_, b_, o_ in offs:
            if a_ - 0.02 <= w["start"] < b_:
                kept_out.append(o_ + max(0.0, w["start"] - a_))
                break

    def expected(a, b):
        return sum(1 for x in kept_out if a <= x < b)

    def run(clip, t0, relaxed: bool = False):
        extra = dict(no_speech_threshold=None, log_prob_threshold=None, compression_ratio_threshold=None,
                     temperature=0.0) if relaxed else {}
        out, _ = model.transcribe(clip, language=lang, word_timestamps=True, vad_filter=False,
                                  condition_on_previous_text=False, initial_prompt=names or None, **extra)
        return [(w.word.strip(), t0 + w.start, t0 + w.end) for sg in out for w in sg.words or [] if w.word.strip()]

    def windows(offset: float, win: float = 12.0, step: float = 10.0):
        """Kratki prozori: preko dužeg zvuka Whisper sam "spoji" ponovljenu frazu u jednu — baš ono što tražimo."""
        heard, t = [], 0.0 if offset == 0 else offset - step
        while t < total:
            a = max(0.0, t)
            # poslednji prozor nikad kraći od celog prozora (sobczak 27.11.: kratak isečak od ~2 s na kraju snimka →
            # Whisper "čuje" "in my" dvaput, lažno ponavljanje): isečak počinje ranije, a broje se samo reči iz [lo, hi)
            ca = min(a, max(0.0, total - win))
            clip = audio[int(ca * SR):int(min(total, t + win) * SR)]
            ws = run(clip, ca)
            exp = expected(ca, min(total, t + win))
            if exp >= 6 and len(ws) < 0.6 * exp:  # prozor je "preskočen" → ponovo, bez preskakanja tišine
                ws2 = run(clip, ca, relaxed=True)
                if len(ws2) > len(ws):
                    ws = ws2
            lo = a + (0.0 if a == 0 else (win - step) / 2)
            hi = t + win - (0.0 if t + win >= total else (win - step) / 2)
            heard += [x for x in ws if lo <= (x[1] + x[2]) / 2 < hi]
            t += step
        return heard

    # Tri slušanja: ceo zvuk (stabilna vremena) + dva niza kratkih prozora pomerena za pola koraka (Whisper u kratkom
    # prozoru čuje ponovljenu frazu koju preko dužeg zvuka "spoji" — aazar-trial-1). Ponavljanje važi ako ga čuje
    # BILO KOJE slušanje; reč "se ne čuje" samo ako je ne čuje NIJEDNO (granice prozora ne prave lažne uzbune).
    def fill(heard):
        """Delovi od 6 s u kojima je slušanje čulo manje od pola očekivanih reči → taj deo (±1 s) ponovo, bez
        preskakanja tišine, i ubaci umesto onoga što je bilo čuto tu."""
        B0, b = 6.0, 0.0
        bad: list[list[float]] = []
        while b < total:
            exp = expected(b, b + B0)
            got = sum(1 for x in heard if b <= (x[1] + x[2]) / 2 < b + B0)
            if exp >= 4 and got < 0.5 * exp:
                if bad and abs(bad[-1][1] - b) < 1e-6:
                    bad[-1][1] = b + B0
                else:
                    bad.append([b, b + B0])
            b += B0
        for a, e in bad:
            a0, e0 = max(0.0, a - 1.0), min(total, e + 1.0)
            new = [x for x in run(audio[int(a0 * SR):int(e0 * SR)], a0, relaxed=True) if a <= (x[1] + x[2]) / 2 < e]
            if len(new) > sum(1 for x in heard if a <= (x[1] + x[2]) / 2 < e):
                heard = [x for x in heard if not a <= (x[1] + x[2]) / 2 < e] + new
        return sorted(heard, key=lambda x: x[1])

    passes = [fill(run(audio, 0.0)), fill(windows(0.0)), fill(windows(5.0))]
    A = [_n(w["text"]) for w in kept]
    problems: list[str] = []
    repeats: dict[int, str] = {}
    singles: dict[int, set[int]] = {}
    singles_txt: dict[int, str] = {}
    unheard: list[set[int]] = []
    moved = 0
    # reči koje Whisper u slušanju deli na dva dela: "talked-about" → "talked" + "about", "$1,400" → "$1" + ",400"
    # (actor-dyn 24.11.: lažno "ponovljeno $1 ,400" na namernom ponavljanju broja)
    joined = {_n(w["text"]) for w in kept if re.search(r"\w-\w|\d[,.]\d", w["text"])}

    def merge_hyphens(heard):  # "talked-about" u tekstu = "talked" + "about" u slušanju → jedna reč
        # i obrnuto: u tekstu "glass box", a čuje se "glass-box" (test: lažno "box idea themselves se ne čuju")
        split = []
        for t, a, b in heard:
            parts = [x for x in re.split(r"-", t) if x]
            if len(parts) > 1 and _n(t) not in joined:
                step = (b - a) / len(parts)
                split += [(x, a + i * step, a + (i + 1) * step) for i, x in enumerate(parts)]
            else:
                split.append((t, a, b))
        heard = split
        out, k = [], 0
        while k < len(heard):
            if k + 1 < len(heard) and _n(heard[k][0]) + _n(heard[k + 1][0]) in joined:
                out.append((heard[k][0] + "-" + heard[k + 1][0], heard[k][1], heard[k + 1][2]))
                k += 2
            else:
                out.append(heard[k])
                k += 1
        return out
    passes = [merge_hyphens(h) for h in passes]
    for pi, heard in enumerate(passes):
        B = [_n(t) for t, _, _ in heard]
        miss: set[int] = set()
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
            if op == "equal" and retime and pi == 0:
                for k in range(i2 - i1):
                    w = kept[i1 + k]
                    _, s, e = heard[j1 + k]
                    ie, ne = _seg_of(segs, max(s + 0.03, e - 0.015))
                    is_, ns = _seg_of(segs, s + 0.015)
                    if is_ != ie:  # Whisper je početak reči razvukao preko reza → reč počinje sa svojim segmentom
                        ns = segs[ie][0]
                    a, b = segs[ie]
                    ns, ne = max(ns, a + 0.012), min(ne, b - 0.012)
                    if ne - ns >= 0.05 and (abs(ns - w["start"]) > 0.08 or abs(ne - w["end"]) > 0.08):
                        w["start"], w["end"] = round(ns, 3), round(ne, 3)
                        moved += 1
            elif op == "replace" and any(re.search(r"\d", x) for x in A[i1:i2]) and all(x in NUM_WORDS or re.fullmatch(r"\d+", x) for x in B[j1:j2] if x):
                pass  # broj iz teksta izgovoren rečima ("$1,400" = "fourteen hundred dollars", actor-dyn 24.11.): nije ponavljanje
            elif op == "insert" or (op == "replace" and j2 - j1 > i2 - i1):
                extra = B[j1:j2]
                # čuje se nešto čega nema u tekstu: ako ponavlja reči odmah pre/posle → zaostali pokušaj
                around = B[max(0, j1 - 6):j1] + B[j2:j2 + 6]
                rep = [x for x in extra if x and x in around]
                _, src = _seg_of(segs, heard[j1][1] + 0.02)
                key = round(src)
                # Whisper uz listu imena kao nagoveštaj ume da napiše ceo deo u Title Case (Svaka Reč Velikim Slovom) i da
                # ga na granici prozora ponovi (test-video-1: lažno "ponovljeno" na 33 s). Takav deo se računa kao ČUJEN
                # (za nečujne reči), ali nije dokaz zaostalog pokušaja. (Prva verzija ga je izbacivala → rupe → lažno
                # "se ne čuju", test.)
                orig = [t for t, _, _ in heard[j1:j2]]
                caps = [x[:1].isupper() for x in orig[1:] if x[:1].isalpha()]
                title_case = len(caps) >= 6 and sum(caps) / len(caps) >= 0.8
                if title_case:
                    pass
                elif len(rep) >= 2 or (len(extra) >= 2 and " ".join(extra) in " ".join(around)):
                    if not any(abs(key - k2) <= 1 for k2 in repeats):
                        repeats[key] = " ".join(t for t, _, _ in heard[j1:j2])
                elif len(extra) == 1 and len(extra[0]) > 3 and extra[0] in (B[j1 - 1] if j1 else "", B[j2] if j2 < len(B) else ""):
                    # jedna ponovljena reč ("Selena's Selena's"): važi tek kad je čuju bar 2 slušanja (Whisper ume
                    # da "udvoji" reč na tvrdom rezu)
                    singles.setdefault(key, set()).add(pi)
                    singles_txt[key] = heard[j1][0]
            if op == "delete":
                miss |= set(range(i1, i2))
            elif op == "replace":
                # "replace" = deo se razlikuje (Whisper je nešto pomešao ili ponovio na granici prozora): nečujna je samo
                # reč koje NEMA ni u tom čutom delu (test: "box idea themselves" se čulo, a sve je bilo označeno)
                got = set(B[j1:j2])
                miss |= {i for i in range(i1, i2) if A[i] not in got}
        unheard.append(miss)
    for key, ps in singles.items():
        near = [k for k in singles if abs(k - key) <= 1]
        if len(set().union(*(singles[k] for k in near))) >= 2 and not any(abs(key - k2) <= 1 for k2 in repeats):
            repeats[key] = f"{singles_txt[key]} {singles_txt[key]}"
    for key in sorted(repeats):
        problems.append(f"slušanje reza: na ~{key}s (izvorno) čuje se ponovljeno \"{repeats[key]}\" — zaostao pokušaj? "
                        "Izbaci ga (prazan deo u utterances ili ccc remove) i ponovo preslušaj")
    never = sorted(set.intersection(*unheard)) if unheard else []
    runs: list[list[int]] = []
    for i in never:
        if runs and i == runs[-1][-1] + 1:
            runs[-1].append(i)
        else:
            runs.append([i])
    for r in runs:
        if len(r) >= 2:
            txt = " ".join(kept[i]["text"] for i in r)
            problems.append(f"slušanje reza: zadržane reči {kept[r[0]]['id']}–{kept[r[-1]]['id']} \"{txt[:60]}\" se ne "
                            f"čuju u gotovom zvuku — isečen govor ili pogrešno vreme; ccc listen oko {kept[r[0]]['start']:.1f}s")
    if moved:
        problems.append(f"(info) slušanje reza: {moved} reči dobilo tačnija vremena iz gotovog zvuka")
    return problems


def cache_key(p: dict) -> str:
    """Otisak reza: isti segmenti i isti zadržani tekst = isti gotov zvuk → slušanje ne mora ponovo (svaki build
    posle izmene titla/hooka/boje je ranije ponovo slušao ceo video, ~1.5× trajanja videa)."""
    import hashlib
    import json
    seg = [(s["srcStart"], s["srcEnd"]) for s in p.get("segments", [])]
    txt = [w["text"] for w in kept_words(p)]
    return hashlib.sha1(json.dumps([seg, txt, bool(p.get("audio"))]).encode()).hexdigest()[:16]


def lost_retakes(p: dict) -> list[str]:
    """Retake izbačen ručno, a nijedna njegova verzija nije zadržana (npr. obe "Fourth problem" obrisane)."""
    from .cut import resolve
    removed = resolve(p["words"], p["utterances"], p.get("decisions", []))
    kept = [w for w in p["words"] if w["id"] not in removed]
    idx = {w["id"]: i for i, w in enumerate(p["words"])}
    out = []
    FILL = {"okay", "ok", "yeah", "thank", "you", "um", "uh", "hmm", "so", "and", "the", "a", "here", "we", "go"}
    for d in p.get("decisions", []):
        if d.get("action") != "remove" or d.get("reason") != "retake":
            continue
        # samo reči koje su i POSLE svih odluka izbačene (kasniji `keep` vraća jednu verziju)
        span = [w for w in p["words"][idx[d["from"]]: idx[d["to"]] + 1] if w["id"] in removed]
        toks = [_n(w["text"]) for w in span if _n(w["text"]) and _n(w["text"]) not in FILL]
        if len(toks) < 3:
            continue
        t0, t1 = span[0]["start"], span[-1]["end"]
        near = [_n(w["text"]) for w in kept if t0 - 30 <= w["start"] <= t1 + 90 and _n(w["text"]) not in FILL]
        # retake je ista misao ponovo (često malo drugačijim rečima): najsličniji zadržani odlomak iste dužine
        L = min(len(toks), 12)
        probe = toks[:L]
        best = 0.0
        for i in range(max(1, len(near) - L + 1)):
            for ln in (L - 2, L, L + 2):
                win = near[i:i + max(1, ln)]
                best = max(best, difflib.SequenceMatcher(None, probe, win).ratio())
        if best < 0.4:
            txt = " ".join(w["text"] for w in span)
            out.append(f"retake {d['from']}–{d['to']} \"{txt[:70]}\" je izbačen, a nijedna njegova verzija nije zadržana "
                       f"u blizini (najsličnije {best:.0%}) — da li je to stvarno ponovljeno? Zadrži poslednju potpunu "
                       "verziju (ccc keep)")
    return out


def unheard_speech(job, p: dict) -> list[str]:
    """Glas između dve susedne zadržane reči koji nije nijedna reč (Petar 27.11., aazar-trial-2 0:51: "Kylie leads, Kylie
    leads with": Whisper je čuo jedno "Kylie leads", a u razmaku od 0.5 s između "Kylie" i "leads" je stajalo prvo
    "leads" pa drugo "Kylie" → u videu "Kylie leads Kylie leads"). Razmak ≥ 0.3 s u istom segmentu sa ≥ 0.25 s glasa
    (≥ 25 dB iznad najtiše tačke razmaka) = verovatno ponovljen pokušaj koji transkript nema → `ccc listen`."""
    from .energy import HOP, Energy
    from .media import decode_mono
    src = job.dir / "source-audio.wav"
    if not src.exists():
        return []
    db = Energy(decode_mono(src)).db
    segs = [(s["srcStart"], s["srcEnd"]) for s in p["segments"]]
    kw = sorted(kept_words(p), key=lambda w: w["start"])
    out = []
    for a, b in zip(kw, kw[1:]):
        g0, g1 = a["end"], b["start"]
        if g1 - g0 < 0.3:
            continue
        # razmak je u rezu (segmenti spojeni preko rupa ≤ 50 ms: Whisper granica često padne baš na sitan rez)
        inside = sorted((max(s, g0), min(e, g1)) for s, e in segs if s < g1 and e > g0)
        cov = sum(e - s for s, e in inside)
        if cov < (g1 - g0) - 0.06:
            continue
        seg = db[int(g0 / HOP):int(g1 / HOP)]
        if len(seg) < 5:
            continue
        voiced = float((seg > seg.min() + 25).sum()) * HOP
        # prag 0.28 s: razvučena reč sa lošim vremenom ("Learn…" 0.25 s, sobczak 85.5) nije pokušaj; ponovljene reči
        # jesu ("leads, Kylie" 0.32 s, "more" 0.39 s, aazar-trial-2). Glas se nastavlja na reč, pa pad ne pomaže.
        if voiced >= 0.28:
            out.append(f"između {a['id']} \"{a['text']}\" i {b['id']} \"{b['text']}\" ({g0:.2f}–{g1:.2f} s izvora) je {voiced:.2f} s "
                       f"glasa koji nije nijedna reč, a ostaje u rezu: verovatno ponovljen pokušaj koji transkript nema. "
                       f"Proveri: ccc listen {p['name']} {g0 - 0.6:.2f} {g1 + 0.6:.2f}")
    return out
