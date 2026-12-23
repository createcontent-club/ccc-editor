"""Faza 5 (PLAN §29.14): planer bira tehniku iz onoga što se izgovara.

Tri dela, svi iz 20 referentnih reelova (references/analysis/_SINTEZA.md):
  1. OKIDAČI: fraza u govoru → tehnika koju reference tu koriste ("our clients" → smena profila, "seven-figure" →
     Stripe uplate, "N steps" → pločice…). Javlja se samo kad je na tom mestu govornik sam ili šablonska kartica,
     a ne pravi materijal (principles.md 88).
  2. CILJNI BROJEVI: promene na 5 s (2 do 4, cilj ~3), govornik sam (medijana ≤ 2.5 s) — mereno na planu.
  3. TIP VIDEA: framework, lista funkcija, AI skill, priča/argument → obrazac toka (principles.md 89).
Plus paket vizuala klijenta: logoi i klijentovi avatari iz ranijih videa se koriste ponovo (principles.md 90).
Brojevi u dokazima su uvek istiniti: tehnika se predlaže samo kad prava vrednost postoji (fajl, link, izgovoreno).
"""
from __future__ import annotations

import datetime
import json
import re
import shutil
import statistics

from .project import HOME

# (id, regex na tekst sa razmacima, vrste koje to već pokrivaju, predlog) — redosled = prioritet
TRIGGERS: list[tuple[str, str, tuple[str, ...], str]] = [
    ("novac", r"\b(six|seven|eight|multi)[- ]figures?\b|\$?\d[\d,.]*\s?k\s+(a|per)\s+month\b|\bbecame?\s+(paying\s+)?clients?\b",
     ("payments", "balance", "stat", "screenshot", "app", "news"),
     "prave uplate (`payments`, Stripe stek, stagger na reč) ili `balance`; samo sa pravim iznosima"),
    ("klijenti", r"\b(our|my)\s+clients?\b|\bclients?\s+(grew|got|went)\b",
     ("profiles", "igheader", "reels", "app", "photo", "image", "video"),
     "brza smena pravih profila klijenata (`profiles`, 0.35 do 0.7 s po profilu) ili `igheader` sa brojačem"),
    ("pratioci", r"\b\d[\d,.]*\s?(k|m|million|thousand)?\s+followers\b",
     ("igheader", "follow", "profiles", "stat", "screenshot", "app", "news"),
     "`igheader` sa brojačem pratilaca (cifra u zelenoj pilulici dok broji) ili pravi profil/članak"),
    ("pregledi", r"\b\d[\d,.]*\s?(k|m|million|billion|thousand)?\s+views\b|\b(\d+x|\w+ times)\s+more\s+views\b",
     ("reels", "stat", "chart", "trend", "screenshot", "outliers", "app", "news", "image", "video"),
     "red pravih reelova sa view bedžom (`reels`) ili brojač koji staje na izgovorenom broju"),
    ("outlier", r"\boutliers?\b|\bviral\s+(ideas?|videos?)\b|\bwent\s+viral\b",
     ("outliers", "reels", "screenshot", "app"),
     "`outliers`: grid pravih objava, jedna sa bedžom \"4x\" izlazi napred"),
    ("koraci", r"\b(two|three|four|five|six|seven|[2-9])\s+(\w+\s+)?(steps?|things|ways|tips|rules|mistakes|features|pillars|lessons|reasons|builds|tools)\b|\bframework\b",
     ("steps", "checklist", "flow", "pillars", "app"),
     "najava okvira: pločice sa ikonicama koje otkrivaju temu (`steps` sa ikonicama, sve na broj), pa isti okvir posle svake stavke"),
    ("ai", r"\b(claude|chatgpt|gpt|gemini|cursor|perplexity|copilot|grok)\s+(can|could|just|now|built|wrote|made)\b",
     ("logo", "app", "pill", "scene", "screenshot", "video", "flow"),
     "logo alata preko pravog rezultata (`badge` na fotografiji/klipu) ili `app` tog alata koji radi ono što se kaže"),
    # CCC 27.11. (forbes 0:55: "searching the website at Forbes" je dobio samo logo): pretraga se ODIGRA
    ("pretraga", r"\blook\s+(you|it|them|\w+)\s+up\b|\bgoogl(e|ed|ing)\b|\bsearch(ed|es|ing)?\b",
     ("search", "app"), "pretraga se odigra na rekreiranom Google-u: `app google` sa `screen: \"home\"` (polje, upit se "
     "kuca, predlozi; `suggest` [{text, pick, at}]) ili stranica sa rezultatima (principles.md 106)"),
    ("uloga", r"\b(an?\s+(video\s+)?editor|hire\s+an?|a\s+setter|an?\s+assistant)\b",
     ("hire", "app", "photo"), "kartica uloge (`hire`: naziv, uslovi, dugme Hire)"),
    ("pojam", r"\bwhich\s+(is|means)\b|\bmeans\s+that\b|\bis\s+called\b",
     ("define", "news", "screenshot", "app"), "definicija kao rečnik (`define`) za novi pojam"),
    ("doseg", r"\balgorithm\b|\bonly\s+\d+\s+(out\s+)?of\b",
     ("audience", "filter", "chart", "app"), "piramida publike (`audience`) ili `filter` koji propušta samo deo"),
    ("ponuda", r"\b(free|private)\s+(masterclass|guide|report|template|course|training|checklist)\b|\bfull\s+system\b",
     ("resource", "photo", "image", "app", "comment"), "ponuda kao pravi resurs (`resource`, otkriven ili zamućen)"),
    ("poredjenje", r"\bmost\s+(people|coaches|creators|brands|agencies)\b.{0,60}\b(we|i)\b|\binstead\s+of\b|\bversus\b|\bvs\.?\b",
     ("versus", "faceoff", "pillars", "compare", "igheader", "reels", "payments", "balance", "profiles", "app"),
     "zamena u istom okviru na reč druge strane (`\"swap\": true`) ili obe strane zajedno (`versus`/`faceoff`)"),
    ("ko", r"\bmy\s+name\s+is\b|\bi'?m\s+the\s+(co-?)?founder\b|\bi\s+run\s+an?\b",
     ("igheader", "pill", "lowerthird", "photo", "app"), "callout \"ko govori\" (`igheader` ili `pill` sa imenom i ulogom)"),
    ("rezultat", r"\bthe\s+result\b|\bready\s+to\s+post\b|\bhere'?s\s+what\s+(it|they)\s+(made|built|did)\b",
     ("montage", "video", "spotlight", "image", "app", "reels"), "brza montaža pravih rezultata (`montage`, 0.2 do 0.6 s po kadru)"),
]
WEAK = ("talk", "key", "headline", "steps", "flow", "checklist", "stat", "notify", "versus", "pillars", "chart", "week",
        "logo", "search")
TRIGGER_MAX = 6          # najviše ovoliko predloga po videu (ostali su isti obrasci)

EVENTS_5S = (2.0, 4.0)   # promene na 5 s (reference: medijana ~3; Split reelovi manje rezova, isto događaja u kadru)
TALK_MEDIAN = 2.5        # s: govornik sam, tipično (reference 0.7 do 2.5 s; do 5 s samo na mišljenju)


def _kept(p: dict) -> list[tuple[str, str, float]]:
    """(id, tekst, vreme u gotovom videu) reči koje su ostale, redom (iz reza, radi i pre prvog build-a)."""
    from .visuals import kept_words
    return kept_words(p)


def _files(n) -> bool:
    if isinstance(n, dict):
        return any(isinstance(v, str) and k == "file" for k, v in n.items()) or any(_files(v) for v in n.values())
    if isinstance(n, list):
        return any(_files(v) for v in n)
    return False


def triggers(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    kw = _kept(p)
    if not kw or not items:
        return []
    pos = {wid: k for k, (wid, _, _) in enumerate(kw)}
    starts = sorted((pos[it["from"]], n) for n, it in enumerate(items) if it["from"] in pos)
    # tekst sa mapom znak → indeks reči
    buf, idx = "", []
    for k, (_, t, _) in enumerate(kw):
        s = t.strip().lower() + " "
        buf += s
        idx += [k] * len(s)
    lay = (p.get("layout") or {}).get("type")
    out, used = [], set()
    for tid, rx, ok, sug in TRIGGERS:
        for m in re.finditer(rx, buf):
            k = idx[m.start()]
            cur = max((n for a, n in starts if a <= k), default=None)
            if cur is None or (tid, cur) in used:
                continue
            it = items[cur]
            if it["kind"] not in WEAK or it["kind"] in ok:
                continue  # pravi materijal ili već odgovarajuća vrsta: okidač je pokriven
            used.add((tid, cur))
            where = (" (Dynamic: kartica scene 1 ili scena 4)" if lay == "dynamic" else " (gornja polovina)" if lay == "split" else "")
            out.append(("aim", f"okidač '{m.group(0).strip()}' ({kw[k][0]}, {kw[k][2]:.1f}s) je na '{it['kind']}': u referencama "
                               f"ovde ide {sug}{where} (principles.md 88; samo sa pravim vrednostima)"))
            break
    return out[:TRIGGER_MAX]


def targets(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Ciljni brojevi iz referenci, mereno na planu: promene na 5 s i govornik sam."""
    if not items:
        return []
    total = items[-1]["end"]
    ev = set()
    for it in items:
        ev.add(round(it["start"], 1))

        def walk(n, base=it["start"]):
            if isinstance(n, dict):
                if isinstance(n.get("atT"), (int, float)):
                    ev.add(round(base + n["atT"], 1))
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(it.get("data") or {})
    rate = len(ev) / max(1.0, total / 5)
    talks, run = [], None
    for it in items + [{"kind": "_", "start": total, "end": total}]:
        if it["kind"] == "talk":
            run = it["start"] if run is None else run
        elif run is not None:
            talks.append(it["start"] - run)
            run = None
    med = statistics.median(talks) if talks else 0.0
    line = f"ciljni brojevi: promene na 5 s {rate:.1f} (cilj {EVENTS_5S[0]:.0f} do {EVENTS_5S[1]:.0f}, ~3)"
    if talks:
        line += f" · govornik sam medijana {med:.1f} s (cilj ≤ {TALK_MEDIAN} s)"
    out = [("info", line)]
    if sum(it["kind"] == "custom" for it in items) * 2 > len(items):
        return []  # scene pisane za video nose taktove u kodu; pokret meri motion.py na gotovom videu
    if rate < EVENTS_5S[0]:
        out.append(("aim", f"promena na 5 s {rate:.1f} < {EVENTS_5S[0]:.0f}: video stoji; takt na svaku konkretnu imenicu "
                           "(vrednost, oznaka, sledeći deo) ili zamena u istom okviru (principles.md 37, 88)"))
    elif rate > EVENTS_5S[1] + 1:
        out.append(("aim", f"promena na 5 s {rate:.1f}: previše za čitanje; spoji taktove koji ne nose novu informaciju"))
    if talks and med > TALK_MEDIAN + 1.0:
        out.append(("aim", f"govornik sam traje tipično {med:.1f} s (cilj ≤ {TALK_MEDIAN} s; do 5 s samo na mišljenju i pouci): "
                           "kartica ispod titla na rečenici koja nosi konkretnu stvar"))
    return out


PATTERNS = {
    "framework": "najava okvira (pločice sa ikonicama, sve na broj) → za SVAKU stavku isti obrazac: naslov koraka, "
                 "govornik + dokaz na imenicu, jedan pun ekran 1 do 2.8 s, govornik sam ~1 s → isti okvir sa sledećom "
                 "aktivnom stavkom → callback hook vizuala na rezultat → CTA polje",
    "lista funkcija": "za svaku funkciju: pilula sa imenom funkcije, pa njen pravi UI na istom mestu (scena 4 / gore) "
                      "→ jedan konkretan primer → sledeća pilula; na kraju sve funkcije zajedno",
    "ai skill": "hook \"<ALAT> CAN …\" + logo alata preko pravog rezultata → bol kao poruka druge osobe → čip skila → "
                "pravi ekran alata: komanda + prilog na reč, zum na polje → rezultat sa selekcijom → brza montaža "
                "rezultata → callback čipa na \"access\" → \"comment SKILL\"",
    "priča": "hook na subjektu (pravi primer od frejma 0) → ko/šta (prava slika, ime) → brojevi sa izvorom (marker) → "
             "obrt na \"but\" (samo lice) → posledica → pouka (govornik) → CTA",
}


def video_type(p: dict) -> str:
    kw = _kept(p)
    text = " ".join(t.strip().lower() for _, t, _ in kw)
    head = " ".join(t.strip().lower() for _, t, _ in kw[:40])
    L = _L()
    if re.search(L.vt_features[0], text) and len(re.findall(L.vt_features[1], text)) >= 2:
        return "lista funkcija"
    if re.search(L.vt_framework[0], text) or len(re.findall(L.vt_framework[1], text)) >= 2:
        return "framework"
    if re.search(r"\b(claude|chatgpt|gpt|gemini|cursor|perplexity|copilot)\b", head) and re.search(L.vt_ai, head):
        return "ai skill"
    return "priča"


# reči koje nisu ime iako su velikim slovom usred rečenice
from . import lang as _lang
NOT_NAMES = _lang.EN.not_names  # stara imena = engleski paket; aktivni jezik: _L()
from .lang import cur as _L  # reči po jeziku videa (lang.py, 3.12.); imena ispod = engleski paket
ASSET_PREFIX = re.compile(r"^web-(logo|photo|clip|shot|post|video|image)-|^web-|^client-")
FOLLOW_CTA = _lang.EN.follow_cta


def _asset_names(p: dict) -> dict[str, str]:
    """Reč (ime) → fajl: iz imena preuzetih fajlova (web-logo-ramp.png → ramp, web-photo-brian.jpg → brian)."""
    try:
        f = HOME / "work" / p["name"] / "assets" / "_sources.json"
        src = json.loads(f.read_text()) if f.exists() else {}
    except Exception:  # noqa: BLE001
        return {}
    if (p.get("choices") or {}).get("web") is False:  # klijent isključio prave vizuale: samo fajlovi iz njegovih linkova
        src = {n: m for n, m in src.items() if (m or {}).get("client_link")}
    out = {}
    # logo i fotografija pre klipa/stranice (kartica ispod titla je logo ili foto)
    rank = lambda nm: 0 if "-logo-" in nm or nm.startswith("web-logo") else 1 if "photo" in nm else 2
    for name, meta in sorted(src.items(), key=lambda kv: rank(kv[0])):
        stem = ASSET_PREFIX.sub("", re.sub(r"\.[a-z0-9]+$", "", name.lower()))
        for tok in re.split(r"[-_]+", stem):
            if len(tok) >= 3 and not tok.isdigit() and tok not in {"the", "and", "com", "www", "photo", "logo", "clip", "shot"}:
                out.setdefault(tok, name)
    return out


def concrete(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Konkretno se pokazuje i u talk sceni (CCC 24.11., test 00:11, principles.md 98): firma/osoba/događaj koji
    se izgovori dok je na ekranu samo govornik → kartica scene 1 ispod titla (logo, foto). must kad za to ime već postoji
    preuzet fajl; aim za ostala imena (velikim slovom usred rečenice)."""
    kw = _kept(p)
    if not kw:
        return []
    names = _asset_names(p)
    out = []
    for it in items:
        if it["kind"] != "talk":
            continue
        span = [(k, w) for k, w in enumerate(kw) if it["start"] - 0.01 <= w[2] < it["end"]]
        hit, proper = None, None
        for k, (wid, t, tm) in span:
            n = re.sub(r"[^\w']|_", "", t.lower()).removesuffix("'s")
            if n in names and not hit:
                hit = (t.strip(".,!?"), names[n], tm)
            prev = kw[k - 1][1] if k else "."
            if (not proper and t[:1].isupper() and n not in _L().not_names and not re.search(r"[.!?…]$", prev.strip()) and len(n) > 2):
                proper = (t.strip(".,!?"), tm)
        if hit:
            out.append(("must", f"'talk' od {it['start']:.2f}s: govornik kaže '{hit[0]}' ({hit[2]:.1f}s), a za to već postoji {hit[1]} — "
                                "konkretno (firma, osoba, događaj) se pokazuje i dok je samo govornik: kartica ispod titla "
                                "(logo, foto) na tu reč (principles.md 98)"))
        elif proper:
            out.append(("aim", f"'talk' od {it['start']:.2f}s: '{proper[0]}' ({proper[1]:.1f}s) zvuči kao ime (firma, osoba, mesto) — "
                               "ako ima pravu sliku ili logo, pokaži ga ispod titla (principles.md 98)"))
    return out


def ctas(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Follow CTA = native animacija dugmeta Follow (CCC 24.11., test 1:23, principles.md 99)."""
    kw = _kept(p)
    out = []
    for it in items:
        txt_ = " ".join(t.lower() for _, t, tm in kw if it["start"] - 0.01 <= tm < it["end"])
        if _L().follow_cta.search(txt_) and it["kind"] == "custom":  # scena pisana za video crta svoje dugme (Ramp, 22.12.)
            out.append(("info", f"scena od {it['start']:.2f}s govori Follow: na stranici pregleda proveri da se dugme pritisne i "
                                "pređe u Following (principles.md 99)"))
        elif _L().follow_cta.search(txt_) and it["kind"] != "follow":
            out.append(("must", f"'{it['kind']}' od {it['start']:.2f}s: Follow CTA se uvek pokazuje kao native animacija dugmeta "
                                "Follow (kind `follow`, bez profilne; tap → Following) (principles.md 99)"))
    return out


SEARCH_ACT = _lang.EN.search_act


def searches(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Pretraga se odigra (CCC 27.11., forbes 0:55, principles.md 106): kad govornik opisuje da nešto traži (search the
    website, google it, look it up), moment je rekreirana Google pretraga (upit se kuca), ne logo ili kartica."""
    kw = _kept(p)
    out = []
    for it in items:
        txt_ = " ".join(t.lower() for _, t, tm in kw if it["start"] - 0.01 <= tm < it["end"])
        m = _L().search_act.search(txt_)
        d = it.get("data") or {}
        if m and not (it["kind"] == "search" or (it["kind"] == "app" and d.get("app") in ("google", "web", "chatgpt", "perplexity", "gemini", "claude"))):
            out.append(("aim", f"'{it['kind']}' od {it['start']:.2f}s: govornik kaže '{m.group(0)}' — pretraga se odigra: `app google` "
                               "sa `screen: \"home\"` (polje, upit se kuca, `suggest` sa izabranim predlogom) (principles.md 106)"))
    return out


# ------------------------------------------------------------------ hook (CCC 27.11., forbes v3 00:00, principles.md 110)
HOOK_SPLIT = _lang.EN.hook_split
HOOK_FILLER = _lang.EN.hook_filler
NUM_WORDS = _lang.EN.num_words
STATIC_OPEN = {"logo", "stat", "headline", "pill", "key", "define", "news", "photo", "image", "quote"}


def _hook_end(p: dict, kw: list) -> float:
    h = p.get("hook") or {}
    if isinstance(h.get("end"), (int, float)) and h["end"] > 0:
        return float(h["end"])
    for _, t, tm in kw:  # prva rečenica (principles.md 72)
        if re.search(r"[.!?]$", t.strip()):
            return tm + 0.4
    return 3.5


def hook_phrases(p: dict) -> list[dict]:
    """Izgovoreni hook podeljen na fraze (interpunkcija, veznici), svaka sa ključnom reči: broj > ime > najduža reč."""
    kw = _kept(p)
    end = _hook_end(p, kw)
    words = [(wid, t, tm) for wid, t, tm in kw if tm < end - 0.05]
    out, cur = [], []
    for wid, t, tm in words:
        bare = re.sub(r"[^\w']|_", "", t.lower())
        if cur and bare in _L().hook_split and len(cur) >= 2:
            out.append(cur)
            cur = []
        cur.append((wid, t, tm))
        if re.search(r"[,.!?;:]$", t.strip()):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    res = []
    for ph in out:
        def score(x):
            wid, t, tm = x
            bare = re.sub(r"[^\w']|_", "", t)
            if any(ch.isdigit() for ch in bare) or bare.lower() in _L().num_words:
                return 3
            if bare[:1].isupper() and x is not ph[0] and bare.lower() not in _L().hook_filler:
                return 2
            return 1 if bare.lower() not in _L().hook_filler and len(bare) > 3 else 0
        key = max(ph, key=lambda x: (score(x), len(x[1])))
        res.append({"text": " ".join(t for _, t, _ in ph), "start": ph[0][2], "end": ph[-1][2] + 0.35,
                    "key": key[1].strip(".,!?"), "key_id": key[0], "key_t": key[2]})
    return res


def hook_analysis(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Posebna analiza hooka (principles.md 110): izgovoreni hook se deli na fraze, a vizual pod hookom se menja na
    svaku (ključna reč fraze = takt: deo ulazi, zamena u istom okviru, broj se vrti). Jedan element koji samo uđe i stoji
    ceo hook = [must]."""
    if not items:
        return []
    phs = hook_phrases(p)
    if not phs:
        return []
    end = phs[-1]["end"]
    beats = []
    for it in items:
        if it["start"] >= end:
            break
        if it["kind"] == "talk":
            continue
        if it["start"] > 0.05:
            beats.append(it["start"])

        if it["kind"] == "custom":  # scena pisana za video: takt je svaka reč na koju se poziva (cue('w10'))
            try:
                src = (HOME / "work" / str(p.get("name")) / "scenes" / f"{(it.get('data') or {}).get('scene')}.tsx").read_text(encoding="utf-8")
                beats += [t for wid, _, t in _kept(p) if re.search(rf"\b{wid}\b", src)]
            except OSError:
                pass

        def walk(n):
            if isinstance(n, dict):
                if isinstance(n.get("atT"), (int, float)):
                    beats.append(it["start"] + n["atT"])
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(it.get("data") or {})
    beats = sorted(b for b in beats if b < end)
    beats0 = [0.0] + beats  # prva fraza: vizual je tu od frejma 0 (principles.md 55)
    out = [("info", "hook analiza: " + " | ".join(f"\"{ph['text']}\" → ključ '{ph['key']}' ({ph['key_t']:.1f}s)"
                                                    + (" ✓" if any(ph["start"] - 0.3 <= b <= ph["end"] for b in (beats0 if i == 0 else beats)) else " ✗")
                                                    for i, ph in enumerate(phs)))]
    first = items[0]
    if first["kind"] in STATIC_OPEN and len(phs) >= 2 and not any(b > 0.6 for b in beats):
        out.append(("must", f"hook: '{first['kind']}' samo uđe i stoji ceo hook ({end:.1f}s) — vizual pod hookom prati izgovoreno: "
                            "na ključnu reč svake fraze nešto se desi (deo ulazi, zamena u istom okviru `swap`, broj se vrti, "
                            "UI radi) (principles.md 110)"))
    for ph in phs[1:] if len(phs) > 1 else []:
        if not any(ph["start"] - 0.3 <= b <= ph["end"] for b in beats):
            out.append(("must", f"hook: fraza \"{ph['text']}\" nema svoj takt — na '{ph['key']}' ({ph['key_t']:.1f}s, {ph['key_id']}) "
                                "vizual mora da pokaže to što se kaže (principles.md 110)"))
    return out


# ------------------------------------------------------------------ UI pre teksta (CCC 27.11., forbes v3 1:12, principles.md 111)
UI_NOUNS = [
    (r"\bapplications?\b|\bapplicants?\b|\bpitch(es)?\b|\bemails?\b|\binbox\b", "`app gmail`: sanduče u koje prijave/mejlovi stižu na reč, broj se vrti (`count` {start, to, at})"),
    (r"\bdms?\b|\bmessages?\b", "`app instagram` `screen: \"dm\"`/`\"inbox\"` ili `chat`"),
    (r"\bcomments?\b", "`comment` ili `app instagram` sa komentarima"),
    (r"\bfollowers?\b|\bsubscribers?\b", "`igheader`/`profiles` sa brojem koji se vrti"),
    (r"\b(orders?|sales|payments?|revenue|customers?|signups?|sign-ups?)\b", "`payments` / `app stripe` ili `shopify` (uplate stižu)"),
    (r"\bviews\b|\blikes\b", "`reels` (red pravih objava sa brojem pregleda)"),
    (r"\bnotifications?\b", "`app iphone` obaveštenja"),
]
TEXT_KINDS = {"stat", "headline", "key", "pill", "define", "checklist"}


def ui_over_text(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Konkretna stvar koja živi u nekom UI-ju (prijave, mejlovi, poruke, uplate, pratioci) se prikazuje u tom UI-ju, ne
    kao statičan tekst (stat/headline/kartica)."""
    kw = _kept(p)
    out = []
    for it in items:
        if it["kind"] not in TEXT_KINDS:
            continue
        said = " ".join(t.lower() for _, t, tm in kw if it["start"] - 0.01 <= tm < it["end"])
        shown = json.dumps(it.get("data") or {}).lower()
        for rx, sug in UI_NOUNS:
            m = re.search(rx, said) or re.search(rx, shown)
            if m:
                out.append(("must", f"'{it['kind']}' od {it['start']:.2f}s: '{m.group(0)}' je stvar koja živi u UI-ju — prikaži je tamo, "
                                    f"ne kao tekst: {sug} (principles.md 111)"))
                break
    return out


def icon_links(items: list[dict]) -> list[tuple[str, str]]:
    """Nikad samo ikonice koje se spajaju (CCC 24.11., test 1:20, principles.md 100)."""
    out = []
    for it in items:
        if it["kind"] != "flow":
            continue
        nodes = [n for n in (it.get("data") or {}).get("nodes") or [] if isinstance(n, dict)]
        icons = [n for n in nodes if not n.get("file")]
        if nodes and len(icons) * 2 >= len(nodes):
            out.append(("must", f"'flow' od {it['start']:.2f}s: {len(icons)} od {len(nodes)} čvorova su ikonice — ikonice koje se spajaju "
                                "nisu prikaz; pravi materijal: `climb` (stepenice od pravih slika), `montage`, pravi UI, ili čvorovi "
                                "sa pravim slikama/logoima (principles.md 100)"))
    return out


def report(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Sve iz planera za ispis uz plan (visuals --set) i u proveri build-a."""
    if not items:
        return []
    vt = video_type(p)
    # redosled scena po tipu videa važi samo za plan od šablona: scene pisane za video prate svoju ideju (principles.md 89)
    own = sum(it["kind"] == "custom" for it in items) * 2 > len(items)
    out = [] if own else [("info", f"tip videa: {vt} → obrazac (principles.md 89): {PATTERNS[vt]}")]
    out += targets(p, items)
    out += triggers(p, items)
    out += hook_analysis(p, items) + concrete(p, items) + ctas(p, items) + searches(p, items) + ui_over_text(p, items) + icon_links(items)
    pk = package_hints(p)
    if pk:
        out.append(("info", "paket klijenta (principles.md 90): " + pk))
    return out


# ------------------------------------------------------------------ paket vizuala klijenta
PACKAGE = HOME / "history" / "package.json"
PACKAGE_MAX = 80


def _package() -> list[dict]:
    try:
        return json.loads(PACKAGE.read_text()) if PACKAGE.exists() else []
    except (OSError, json.JSONDecodeError):
        return []


def remember_package(job, items: list[dict]) -> int:
    """Posle izvoza: logoi i klijentovi avatari iz plana → paket (isti klijent, sledeći videi ih koriste ponovo)."""
    from .web import adir, sources
    srcs = sources(job)
    found: dict[str, dict] = {}

    def own(f: str, kind: str) -> bool:
        # klijentov avatar: CTA (comment/follow) je uvek klijentov; igheader/profil može biti TUĐI profil (test:
        # Kylie Jenner sa interneta je ušla u paket kao "klijentov avatar") → tu samo klijentovi fajlovi, ne web-*
        return kind in ("comment", "follow") or not f.startswith("web-")

    def walk(n, kind):
        if isinstance(n, dict):
            f = n.get("file")
            if isinstance(f, str) and f.startswith("web-logo-"):
                found[f] = {"file": f, "kind": "logo"}
            elif isinstance(f, str) and kind in ("comment", "follow", "igheader") and "avatar" in json.dumps(n) and own(f, kind):
                found[f] = {"file": f, "kind": "avatar"}
            av = n.get("avatar")
            if isinstance(av, dict) and isinstance(av.get("file"), str) and own(av["file"], kind):
                found[av["file"]] = {"file": av["file"], "kind": "avatar"}
            for v in n.values():
                walk(v, kind)
        elif isinstance(n, list):
            for v in n:
                walk(v, kind)
    for it in items:
        walk(it.get("data") or {}, it["kind"])
    if not found:
        return 0
    pk = [x for x in _package() if x.get("file") not in found]
    for f, x in found.items():
        path = adir(job) / f
        if not path.exists():
            continue
        brand = re.sub(r"^web-logo-|\.\w+$", "", f).replace("-", " ") if x["kind"] == "logo" else ""
        pk.append({**x, "brand": brand, "path": str(path), "from": job.name, "source": srcs.get(f, {}),
                   "date": datetime.date.today().isoformat()})
    try:
        PACKAGE.parent.mkdir(parents=True, exist_ok=True)
        PACKAGE.write_text(json.dumps(pk[-PACKAGE_MAX:], indent=1, ensure_ascii=False))
    except OSError:
        return 0
    return len(found)


def package_hints(p: dict) -> str:
    """Brendovi iz paketa koje ovaj video pominje (logo već postoji — ne preuzimati ponovo)."""
    pk = _package()
    if not pk:
        return ""
    if (p.get("choices") or {}).get("web") is False:  # logoi iz paketa su sa interneta: klijent ih je isključio
        pk = [x for x in pk if x.get("kind") != "logo"]
    text = " " + " ".join(t.strip().lower() for _, t, _ in _kept(p)) + " "
    hits = sorted({x["brand"] for x in pk if x.get("kind") == "logo" and x.get("brand") and f" {x['brand'].lower()}" in text})
    # stari paketi su mogli da upišu tuđu sliku sa interneta kao avatar (igheader tuđeg profila): samo klijentovi fajlovi
    av = [x for x in pk if x.get("kind") == "avatar" and not str(x.get("file", "")).startswith("web-")]
    parts = []
    if hits:
        parts.append("logoi već postoje za " + ", ".join(hits) + " (`ccc package <ime> --use <fajl>`)")
    if av:
        parts.append(f"klijentov avatar ({av[-1]['file']}) za `comment`/`follow`/`igheader`")
    return "; ".join(parts)


def package_list() -> str:
    # tuđe slike sa interneta nikad kao klijentov avatar (vidi remember_package)
    pk = [x for x in _package() if not (x.get("kind") == "avatar" and str(x.get("file", "")).startswith("web-"))]
    if not pk:
        return "Paket klijenta je prazan (puni se posle svakog izvoza: logoi i avatari iz plana)."
    return "\n".join(f"{x['kind']:6s} {x['file']}  · {x.get('brand') or ''}  · iz {x.get('from')} ({x.get('date')})" for x in pk)


def package_use(job, files: list[str]) -> list[str]:
    """Kopira fajlove iz paketa u assets ovog projekta, sa istim zapisom porekla (_sources.json)."""
    from .web import adir, sources, sources_file
    pk = {x["file"]: x for x in _package()}
    srcs = sources(job)
    done = []
    for f in files:
        x = pk.get(f)
        if not x or not x.get("path"):
            raise SystemExit(f"'{f}' nije u paketu (ccc package <ime> pokazuje šta postoji)")
        src = __import__("pathlib").Path(x["path"])
        if not src.exists():
            raise SystemExit(f"'{f}': originalni fajl više ne postoji ({src})")
        adir(job).mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, adir(job) / f)
        if x.get("source"):
            srcs[f] = {**x["source"], "package": x.get("from")}
        done.append(f)
    sources_file(job).write_text(json.dumps(srcs, indent=1, ensure_ascii=False))
    return done
