"""Split Screen — priča pre šablona (PLAN.md §13).

Svaki video se planira iz SVOJE priče: glavna tema, konkretna pominjanja (osoba, firma, događaj) i uloga svakog
dela. Ovaj modul proverava gotov plan i vraća upozorenja ("!" linije koje Claude mora da reši):

  • pominje se nešto konkretno za šta postoji pravi materijal, a gore je šablon (ikonice, naslov…)
  • glavna tema videa (research.json → subject) se pominje, a ne vidi se njen pravi materijal
  • isti šablon se ponavlja (dva zaredom, više od 2 po videu, isti raspored flow-a)
  • scena samo najavljuje tekst koji sledeća scena ponovo prikazuje (spoji ih)
  • struktura liči na neki raniji video na ovom računaru (istorija u <HOME>/history/structures.json —
    služi SAMO da se izbegne ponavljanje, nikad kao šablon)
"""
from __future__ import annotations

import datetime
import difflib
import json
import re
from pathlib import Path

from .project import HOME

# Šabloni (animacije bez pravog materijala). Pravi materijal: image, video, photo, screenshot, logo, news, post.
TEMPLATES = {"stat", "week", "steps", "flow", "versus", "chart", "checklist", "chat", "filter", "headline", "resource",
             "notify", "key", "comment", "search"}
REAL = {"image", "video", "photo", "screenshot", "logo", "news", "post", "mediatext", "posts", "spotlight", "faceoff", "pillars", "scene"}
MAX_SAME = 2          # isti šablon najviše 2 puta po videu
SIMILAR = 0.6         # sličnost sa ranijim videom od koje se upozorava
HISTORY = HOME / "history" / "structures.json"


def _files(node) -> set[str]:
    out: set[str] = set()
    if isinstance(node, dict):
        for k, v in node.items():
            if k in ("file", "logo", "image", "avatar") and isinstance(v, str) and "." in v:
                out.add(v)
            out |= _files(v)
    elif isinstance(node, list):
        for v in node:
            out |= _files(v)
    return out


def _texts(node) -> list[str]:
    out: list[str] = []
    if isinstance(node, str):
        out.append(node)
    elif isinstance(node, dict):
        for k, v in node.items():
            if k in ("file", "logo", "image", "avatar", "src", "icon", "platform", "tone", "layout"):
                continue
            out += _texts(v)
    elif isinstance(node, list):
        for v in node:
            out += _texts(v)
    return out


def _words(s: str) -> list[str]:
    s = re.sub(r"(?<=\d),(?=\d{3})", "", s)  # "$38,000" i "$38000" su ista cifra
    return [w for w in re.findall(r"[^\W_]+|[$%]+", s.lower()) if len(w) > 2 or w[0].isdigit() or w[0] == "$"]


def _mentions(kept: list[dict], phrases: list[str]) -> set[str]:
    """Sva pominjanja fraza ("glass box", "Kevin") u zadržanom tekstu → id-jevi prve reči svakog pominjanja."""
    norm = [re.sub(r"[^\w$]+|_", "", w["text"].lower()) for w in kept]
    out: set[str] = set()
    for ph in phrases:
        toks = [re.sub(r"[^\w$]+|_", "", x) for x in str(ph).lower().split()]
        toks = [x for x in toks if x]
        if not toks:
            continue
        for i in range(len(norm) - len(toks) + 1):
            if all(norm[i + j].startswith(toks[j]) if j == len(toks) - 1 else norm[i + j] == toks[j] for j in range(len(toks))):
                out.add(kept[i]["id"])
    return out


def research(job) -> dict:
    f = job.dir / "research.json"
    try:
        r = json.loads(f.read_text()) if f.exists() else {}
    except json.JSONDecodeError:
        return {}
    if not isinstance(r, dict):
        return {}
    # forbes 26.11.: "subject" zapisan kao tekst (ne objekat) je rušio proveru priče → tekst = ime teme
    if isinstance(r.get("subject"), str):
        r["subject"] = {"name": r["subject"], "type": "topic", "match": []}
    r["entities"] = [e for e in (r.get("entities") or []) if isinstance(e, dict)]
    return r


def signature(items: list[dict]) -> list[str]:
    """Struktura videa: vrste momenata redom (flow sa rasporedom) — za poređenje sa ranijim videima."""
    return [it["kind"] + (f":{(it.get('data') or {}).get('layout') or 'row'}" if it["kind"] == "flow" else "") for it in items]


# `app` moment je verna rekreacija pravog alata (principles.md 45): za video o tom alatu to JE pravi materijal i nosi
# njegov znak (Claude zvezdica, OpenAI cvet, Notion N, Sheets ikonica) — kao logo.
APP_NAMES = {"claude": ("claude", "anthropic", "cowork"), "chatgpt": ("chatgpt", "openai", "gpt"),
             "notion": ("notion",), "sheets": ("google sheets", "sheets", "spreadsheet"),
             "instagram": ("instagram", "insta", "reels", "dm"), "gmail": ("gmail", "email", "inbox"),
             "n8n": ("n8n", "automation", "workflow"), "zapier": ("zapier", "zap", "automation"), "make": ("make.com", "make", "automation"),
             "iphone": ("iphone", "notification", "stripe", "shopify"),
             "gemini": ("gemini", "google ai", "bard"), "perplexity": ("perplexity",), "midjourney": ("midjourney",),
             "slack": ("slack",), "calendar": ("calendar", "calendly", "booked", "call"), "stripe": ("stripe",),
             "shopify": ("shopify",), "google": ("google", "search", "seo"),
             "terminal": ("claude code", "terminal", "cli"), "cursor": ("cursor",), "vscode": ("vs code", "vscode", "copilot"),
             "canva": ("canva",), "capcut": ("capcut",), "ads": ("meta ads", "ads manager", "facebook ads", "ad"),
             "ytstudio": ("youtube",), "tiktok": ("tiktok",),
             "copilot": ("copilot", "microsoft"), "grok": ("grok", "xai"), "deepseek": ("deepseek",), "metaai": ("meta ai",),
             "lechat": ("le chat", "mistral"), "outlook": ("outlook",), "hubspot": ("hubspot", "crm"), "linear": ("linear",),
             "gumroad": ("gumroad",), "kajabi": ("kajabi",), "paypal": ("paypal",), "analytics": ("google analytics", "analytics"),
             "beehiiv": ("beehiiv", "newsletter")}


def _app_of(e: dict, it: dict) -> bool:
    """Da li `app` moment prikazuje alat o kom je entitet (po imenu ili match frazama)."""
    if it.get("kind") != "app":
        return False
    d = it.get("data") or {}
    if d.get("app") == "custom":  # bilo koji alat: ime iz brand.name
        nm = str((d.get("brand") or {}).get("name") or "").lower()
        names = (nm,) if nm else ()
    else:
        names = APP_NAMES.get(str(d.get("app")), ())
    hay = " ".join([str(e.get("name") or "")] + [str(m) for m in e.get("match") or []]).lower()
    return any(n in hay for n in names)


ICON_HERO_MAX = 2    # PLAN §27 V1: ikonica kao glavni vizual scene, najviše po videu
SPLIT_TEMPLATE_MAX = 3   # Split v2: najviše ovoliko šablonskih kartica gore (sistem vizual se broji jednom)
REAL_UI_MIN = 0.6    # PLAN §27 V1: udeo momenata sa pravim materijalom ili pravim UI-jem (i za savetodavne videe)


def icon_hero(it: dict) -> bool:
    """Moment kome je ikonica (ne prava stvar) glavni vizual: key sa ikonicom, flow/notify/scene samo od ikonica, filter.
    Kartica uz lice (Dynamic scena 1) se ne broji."""
    if it.get("scene") == 1:
        return False
    k, d = it["kind"], it.get("data") or {}
    if k == "key":
        return bool(d.get("icon")) and not _files(d)
    if k == "flow":
        nodes = d.get("nodes") or []
        return bool(nodes) and not any(isinstance(n, dict) and n.get("file") for n in nodes)
    if k == "notify":
        its = d.get("items") or []
        return bool(its) and not any(isinstance(n, dict) and n.get("file") for n in its)
    if k == "scene":
        acts = d.get("actors") or []
        return bool(acts) and not any(isinstance(a, dict) and a.get("file") for a in acts)
    return k == "filter"


_NUM = (r"(?:\d[\d.,]*\s*[km]?|zero|one|two|three|four|five|six|seven|eight|nine|ten|\w*(?:hundred|thousand|million)|"
        r"\w*(?:cento|mila|mille|milion[ei])|uno|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)")
_FROM_TO = re.compile(rf"\b(?:from|da)\s+(?:\w+\s+)?{_NUM}\b.{{0,40}}?\b(?:to|a|ad)\s+(?:\w+\s+)?{_NUM}\b", re.I)


def counter_from(p: dict, items: list[dict]) -> list[str]:
    """Izgovoreno "from 2K to 50K" / "da duemila a cinquantamila", a brojač kreće od nule (it-synth 0:22, 22.12.2026)."""
    out = []
    for it in items:
        fo = (it.get("data") or {}).get("followers")
        if it["kind"] != "igheader" or not isinstance(fo, dict) or fo.get("from"):
            continue
        said = " ".join(c.get("text", "") for c in p.get("captions") or []
                        if c["start"] < it["end"] + 1.5 and c["end"] > it["start"] - 0.5)
        if _FROM_TO.search(said):
            out.append(f"moment 'igheader' od {it['start']:.2f}s: govori se od jednog broja do drugog, a brojač kreće od 0; "
                       'dodaj početak: `followers: {"from": "2K", "value": "50K", "at": …}`')
    return out


def story_warnings(job, p: dict, items: list[dict], first: dict | None = None) -> list[str]:
    """`first` = moment otvaranja kad nije items[0] (Dynamic: video počinje govornikom, `talk`, a items su samo vizuali)."""
    from .visuals import _out_time
    out: list[str] = []
    if not items:
        return out
    t_of = {}
    removed = {w for r in p.get("removed", []) for w in r["words"]}  # isečene reči (retake, pauza…) se ne računaju
    for w in p["words"]:
        if w["id"] in removed:
            continue
        t = _out_time(p, w["start"])
        if t is not None:
            t_of[w["id"]] = t
    out += counter_from(p, items)
    r = research(job)
    try:  # screenshot-ovi po zapisu porekla (`ccc shot` ih sada zove "web-<sajt>-…", ne samo "web-shot-…")
        from .web import sources as _s0
        _shots = {n for n, x in _s0(job).items() if x.get("kind") == "screenshot"}
    except Exception:  # noqa: BLE001
        _shots = set()

    def in_item(wid: str) -> int | None:
        t = t_of.get(wid)
        if t is None:
            return None
        for i, it in enumerate(items):
            # reč na samoj granici (moment počinje NA njoj, zaokruživanje ±50 ms) pripada momentu koji tu počinje
            if it["start"] - 0.06 <= t < it["end"] - 0.06 or (i == len(items) - 1 and t >= it["start"] - 0.06):
                return i
        return None

    # 1) konkretna pominjanja → pravi materijal, ne šablon
    subj = r.get("subject") or {}
    ents = list(r.get("entities") or [])
    if subj.get("name"):
        ents = [{**subj, "_subject": True}] + ents
    kept = [w for w in p["words"] if w["id"] in t_of]
    for e in ents:
        assets = {a for a in (e.get("assets") or []) if isinstance(a, str)}
        words = set(e.get("words") or []) | _mentions(kept, e.get("match") or [])
        hit = sorted({i for w in words if (i := in_item(w)) is not None})
        if not assets:
            # alat prikazan kroz UI kit (app moment tog alata) JESTE pravi materijal (video-86f7e4 / ai-skills test: Notion)
            if any(_app_of(e, items[i]) for i in hit):
                continue
            if hit and e.get("type") in ("person", "event", "product", "character") and \
                    e.get("status") not in ("not found", "asked client", "client file"):
                out.append(f"'{e.get('name')}' ({e.get('type')}) se pominje (moment {hit[0] + 1}), a nema materijala "
                           f"(status: {e.get('status') or '—'}) — osobe, likovi i događaji se uvek traže; "
                           "šablon samo kad stvarno ne postoji (status \"not found\")")
            continue
        for i in hit:
            it = items[i]
            # nativni Instagram UI (komentar/DM) ne nosi logo — ključna reč u komentaru je tekst platforme
            if it["kind"] in ("comment", "chat") and (it.get("data") or {}).get("platform") == "instagram":
                continue
            if _app_of(e, it):
                continue
            if it["kind"] in TEMPLATES and not (_files(it.get("data")) & assets):
                what = "GLAVNA TEMA videa" if e.get("_subject") else f"'{e.get('name')}'"
                out.append(f"moment {i + 1} ({it['kind']}, {it['start']:.1f}s) pominje {what}, a postoji pravi materijal "
                           f"({', '.join(sorted(assets))}) — pokaži njega umesto šablona")
    if subj.get("name") and not subj.get("assets") and subj.get("status") not in ("asked client", "client file"):
        out.append(f"glavna tema '{subj['name']}' nema pravi materijal — nađi snimak/fotografiju; ako postoji samo na "
                   "Instagramu/TikToku i ne može da se preuzme, zamoli klijenta da ga ubaci (status: \"asked client\")")

    # 1b) hook (principles.md 30–34, recenzija test v1): otvaranje = KO/ŠTA je tema, prepoznatljivo od prvog
    # frejma; poređenje ("X vs Y", dve strane sa slikama) = obe strane u kadru istovremeno (faceoff).
    HOOK_S = 12.0
    open_given = first is not None
    first = first if open_given else items[0]

    def pics(e: dict) -> set[str]:  # lica / proizvodi / snimci — ne logo i ne stranica
        return {a for a in (e.get("assets") or []) if isinstance(a, str) and not a.startswith(("web-logo-", "web-shot-")) and a not in _shots}

    early = [w for w in kept if t_of[w["id"]] < HOOK_S]
    seen = [e for e in ents if pics(e) and _mentions(early, e.get("match") or [])]
    shown = _files(first.get("data"))
    if seen and (first["kind"] not in REAL or first["kind"] == "logo") and not any(shown & pics(e) for e in seen) \
            and not any(_app_of(e, first) for e in seen):
        out.append(f"hook (moment 1, {first['kind']}): prva tvrdnja pominje {', '.join(repr(e.get('name')) for e in seen)}, "
                   "a otvaranje ne pokazuje pravu sliku/snimak toga — hook je KO/ŠTA je tema, prepoznatljivo od prvog "
                   "frejma (principles.md 30; sam logo nije dovoljan, 34)")
    early_txt = " ".join(re.sub(r"[^a-z]+", "", w["text"].lower()) for w in early)
    sides = [e for e in seen if e.get("type") in ("person", "character", "brand", "product") and not e.get("_subject")]
    if len(sides) >= 2 and first["kind"] != "faceoff":
        from .lang import cur as _cur
        vs = " (rečeno je i \"vs\")" if _cur().versus.search(early_txt) else ""
        out.append(f"hook (moment 1, {first['kind']}): prva tvrdnja poredi dve strane ({', '.join(repr(e.get('name')) for e in sides[:2])}){vs} — "
                   "obe moraju biti u kadru ISTOVREMENO od prvog frejma, pa se animira ono o čemu se priča "
                   "(`faceoff`, principles.md 31); hook traje do kraja prve tvrdnje kao jedan moment (32)")

    # 1c) jedan prikaz najduže ~5 s (principles.md 37): ideja i likovi mogu da ostanu, način prikaza se menja.
    # Pravi snimak (video/spotlight sa klipom) sme do ~8 s — kreće se sam.
    def _beats(n, acc):
        if isinstance(n, dict):
            if isinstance(n.get("atT"), (int, float)):
                acc.append(float(n["atT"]))
            for v in n.values():
                _beats(v, acc)
        elif isinstance(n, list):
            for v in n:
                _beats(v, acc)
        return acc

    for i, it in enumerate(items):
        dur = it["end"] - it["start"]
        clip = it["kind"] == "video" or str((it.get("data") or {}).get("file", "")).lower().endswith((".mp4", ".mov", ".webm"))
        lim = 8.0 if clip else 5.0
        ts = sorted({0.0, dur, *[t for t in _beats(it.get("data"), []) if 0 <= t <= dur]})
        gap = max(b - a for a, b in zip(ts, ts[1:])) if len(ts) > 1 else dur
        if gap > lim + 0.05:
            out.append(f"moment {i + 1} ({it['kind']}, {it['start']:.1f}s, {dur:.1f}s): {gap:.1f}s bez ičeg novog — prikaz se "
                       f"menja najkasnije posle {lim:.0f} s (principles.md 37): iste osobe/ideja mogu da ostanu, ali "
                       "informacija stiže drugačije (nova vrednost, nov oblik, nov kadar)")

    # 1d) nikad dva vizuelno slična oblika zaredom (principles.md 41): lista pa lista, broj pa broj, tekst pa tekst
    FAMILY = {"checklist": "lista", "notify": "lista", "steps": "lista", "posts": "lista",
              "stat": "broj", "chart": "broj", "week": "broj", "pillars": "broj",
              "headline": "tekst", "key": "tekst"}
    for i in range(1, len(items)):
        a, b = FAMILY.get(items[i - 1]["kind"]), FAMILY.get(items[i]["kind"])
        # Dynamic: promena scene ili govornik između njih (talk) već menja izgled
        same_look = items[i - 1].get("scene") == items[i].get("scene") and abs(items[i]["start"] - items[i - 1]["end"]) < 0.05
        if a and a == b and same_look and items[i - 1]["kind"] != items[i]["kind"] and "steps" not in (items[i - 1]["kind"], items[i]["kind"]):
            out.append(f"momenti {i} i {i + 1} ({items[i - 1]['kind']} → {items[i]['kind']}) izgledaju isto ({a} pa {a}) — "
                       "gledalac to čita kao istu scenu i skroluje dalje (principles.md 41); jedan od njih drugačije, "
                       "najbolje pravim materijalom ili `scene`")

    # 2) raznovrsnost unutar videa. Callback (identična kartica koja se vraća kad se ideja ponovi, `"callback": true` u
    # planu) ne broji se kao ponavljanje (principles.md 79, odluka d12; reference: 17 od 20 reelova).
    kinds = [(it["kind"] + "#callback") if it.get("callback") else it["kind"] for it in items]
    # framework (steps) se namerno vraća za svaki korak — njega vodi provera pokrivenosti (3b c), ne ograničenje ponavljanja
    def touch(a: int, b: int) -> bool:  # stvarno jedan za drugim (Dynamic: govornik `talk` između ih razdvaja)
        return abs(items[b]["start"] - items[a]["end"]) < 0.05
    for i in range(1, len(items)):
        if kinds[i] == kinds[i - 1] and kinds[i] in TEMPLATES and kinds[i] != "steps" and touch(i - 1, i):
            out.append(f"momenti {i} i {i + 1} su oba '{kinds[i]}' zaredom — drugi oblik za jedan od njih")
    for k in sorted(set(kinds) & TEMPLATES - {"steps"}):
        n = kinds.count(k)
        lays_k = [(it.get("data") or {}).get("layout") or "row" for it in items if it["kind"] == k]
        if k == "flow" and n <= 3 and len(set(lays_k)) == n:  # flow u 3 različita oblika (hub, kolona, petlja) nije monotono
            continue
        if n > MAX_SAME:
            out.append(f"'{k}' je {n}× u videu (najviše {MAX_SAME}) — video postaje monoton; zameni deo drugim oblikom "
                       f"ili pravim materijalom")
    mt = [i for i, k in enumerate(kinds) if k == "mediatext"]
    if len(mt) > 4:
        out.append(f"'mediatext' je {len(mt)}× u videu (najviše 4) — deo prikaži drugačije (pun snimak/slika, kartica osobe, broj u natpisu)")
    for a_, b_ in zip(mt, mt[1:]):
        if b_ == a_ + 1 and touch(a_, b_):
            out.append(f"momenti {a_ + 1} i {b_ + 1} su oba 'mediatext' zaredom — drugi oblik za jedan od njih")
        elif (items[a_].get("data") or {}).get("side", "left") == (items[b_].get("data") or {}).get("side", "left"):
            out.append(f"'mediatext' u momentima {a_ + 1} i {b_ + 1} je na istoj strani — promeni side (left/right) da se ne ponavlja")
    shown: dict[str, list[int]] = {}
    for i, it in enumerate(items):
        for f in _files(it.get("data")):
            if not f.startswith("web-logo") and "logo" not in f:  # logo se sme ponoviti (doslednost brenda)
                shown.setdefault(f, []).append(i + 1)
    for f, where in shown.items():
        if len(where) > 2:
            out.append(f"'{f}' je na ekranu u {len(where)} momenta ({', '.join(map(str, where))}) — najviše 2 (namerni povratak); za ostale nađi drugi materijal")
    lays = [(i, (it.get("data") or {}).get("layout") or "row") for i, it in enumerate(items) if it["kind"] == "flow"]
    for (i, a), (j, b) in zip(lays, lays[1:]):
        if a == b:
            out.append(f"flow u momentima {i + 1} i {j + 1} ima isti raspored '{a}' — promeni layout (row/column/quad)")

    # 3) najava teksta koji sledeća scena opet prikazuje → spoji
    for i in range(len(items) - 1):
        a, b = items[i], items[i + 1]
        if a["kind"] not in ("headline", "key"):
            continue
        wa = set(_words(" ".join(_texts(a.get("data")))))
        wb = set(_words(" ".join(_texts(b.get("data")))))
        if len(wa) >= 2 and len(wa & wb) / len(wa) >= 0.6:
            out.append(f"moment {i + 1} ({a['kind']}) samo najavljuje tekst koji moment {i + 2} ({b['kind']}) opet "
                       "prikazuje — spoji ih (npr. natpis od početka, vrednost na reč)")

    # 3b) recenzija test-video-3 v1 → pravila za svaki video (skills/ccc-edit/principles.md)
    said_in = []  # izgovorene reči po momentu
    for it in items:
        said_in.append([w for w in kept if it["start"] - 0.01 <= t_of[w["id"]] < it["end"]])
    # (a) alat/platforma/brend pomenut u hooku → njegov logo jasno vidljiv u hook animaciji
    brandish = ("brand", "product", "tool", "app", "platform", "company", "website")
    told: set[frozenset] = set()
    for e in ents:
        logos = {a for a in (e.get("assets") or []) if isinstance(a, str) and "logo" in a}
        if not logos or (e.get("type") not in brandish and not e.get("_subject")) or frozenset(logos) in told:
            continue
        told.add(frozenset(logos))
        hook_hit = [w for w in _mentions(kept, e.get("match") or []) if in_item(w) == 0]
        if open_given:  # Dynamic: hook = reči dok traje moment otvaranja
            hook_hit = [w for w in _mentions(kept, e.get("match") or []) if t_of.get(w if isinstance(w, str) else w["id"], 1e9) < first["end"]]
        if hook_hit and not (_files(first.get("data")) & logos) and not _app_of(e, first):
            out.append(f"hook (moment 1) pominje '{e.get('name')}', a njegov logo nije u hook animaciji — alat/platforma "
                       f"iz hooka mora biti jasno vidljiv ceo ({', '.join(sorted(logos))})")
    # (b) screenshot samo kad je stranica TO o čemu se govori — ne kao ukras ni "dokaz da postoji"
    try:
        from .web import sources
        shots = {n for n, s in sources(job).items() if s.get("kind") == "screenshot"}
    except Exception:  # noqa: BLE001 — bez zapisa porekla nema ni screenshot-ova
        shots = set()
    # hook se nikad ne gradi na screenshot-u (previše statičan, recenzija v2 s01) — pokret: pravi snimak ili custom animacija
    if items and (first["kind"] in ("screenshot", "news") or (_files(first.get("data")) & shots)
                  or (first["kind"] == "post" and (first.get("data") or {}).get("file"))):
        out.append(f"hook (moment 1, {first['kind']}) je screenshot/statična stranica — hook mora imati pokret: pravi "
                   "snimak teme ili custom animacija koja dramatizuje rečenicu (logo alata unutra)")
    try:
        from .web import sources as _src
        _all_src = _src(job)
    except Exception:  # noqa: BLE001
        _all_src = {}
    for i, it in enumerate(items):
        d = it.get("data") or {}
        used = _files(d) & shots
        if not used:
            continue
        # principles.md 51: vidljiv mora biti TAČNO bitan tekst — fokus koji ne staje u kadar se ne isporučuje
        if it["kind"] == "screenshot" and (_all_src.get(str(d.get("file"))) or {}).get("partial"):
            out.append(f"moment {i + 1} (screenshot): fokus screenshot-a je isečen (fraza veća od ekrana) — snimi ponovo sa "
                       "frazom koja staje (naslov, jedna rečenica), pa pogledaj kadar (principles.md 51)")
        live_page = it["kind"] in ("app", "payments", "igheader", "reels", "follow", "balance", "profiles", "outliers", "calendar") and d.get("app") == "web"  # živa stranica JE ta stranica (kursor, marker, skrol)
        if it["kind"] != "screenshot" and not live_page:
            out.append(f"moment {i + 1} ({it['kind']}) koristi screenshot stranice ({', '.join(sorted(used))}) kao sliku uz tekst — "
                       "screenshot ne daje kontekst kad nije TO o čemu se govori; prikaži ideju (logo + animacija)")
            continue
        page = set(_words(" ".join(str(m.get("text", "")) for m in d.get("marks") or [])))
        said = set(_words(" ".join(w["text"] for w in said_in[i])))
        if page and len(page & said) / len(page) < 0.34:
            out.append(f"moment {i + 1} (screenshot): istaknut tekst na stranici ('{' / '.join(m.get('text', '') for m in d.get('marks') or [])}') "
                       "nije ono što se govori — screenshot samo kad govornik priča o toj stranici/vesti/objavi; "
                       "inače rekreiraj ono što kaže (custom animacija)")
    # (c) framework: ako video ima korake (steps), isti okvir pokriva SVAKI korak (i uvod/kraj ako postoje)
    groups: dict[tuple, list[int]] = {}
    for i, it in enumerate(items):
        if it["kind"] == "steps":
            d = it.get("data") or {}
            # samo tekst stavke — {"text", "at"} ne sme da doda id reči kao još jedan "korak" (bag: video-86f7e4)
            key = tuple(str(x.get("text", "")) if isinstance(x, dict) else str(x) for x in (d.get("items") or []))
            groups.setdefault(key, []).append(int(d.get("active") or 0))
    for key, acts in groups.items():
        n = len(key)
        miss = [str(a + 1) for a in range(n) if a not in acts]
        if miss and len(acts) >= 1:
            out.append(f"framework '{' / '.join(key)}' pokriva {n - len(miss)} od {n} koraka — isti okvir se koristi za "
                       f"SVAKI korak kroz ceo video (nedostaju koraci {', '.join(miss)})")
    # (d) CTA "comment <reč>" → nativni Instagram komentar sa ključnom reči, krupno (comment + typing);
    # i otvoreno pitanje gledaocima ("tell me…", "let me know…", "drop a comment") → nativni komentar (principles.md 53)
    from . import lang as _lang
    L = _lang.cur()
    norm = [re.sub(r"[^\w]|[\d_]", "", w["text"].lower()) for w in kept]
    for j, w in enumerate(kept):
        if norm[j] in L.comment_words:
            i = in_item(w["id"])
            if i is not None and items[i]["kind"] != "comment":
                out.append(f"moment {i + 1} ({items[i]['kind']}): CTA 'comment …' na {t_of[w['id']]:.1f}s — prikaži nativni "
                           "Instagram komentar sa ključnom reči (kind comment, platform instagram, typing: true)")
            break
    asks = L.asks
    for j, w in enumerate(kept):
        if any(tuple(norm[j:j + len(a)]) == a for a in asks) and t_of[w["id"]] > (items[-1]["end"] - 8.0):
            i = in_item(w["id"])
            if i is not None and items[i]["kind"] != "comment":
                out.append(f"moment {i + 1} ({items[i]['kind']}): poziv gledaocima da odgovore ('{w['text']} …' na "
                           f"{t_of[w['id']]:.1f}s) — prikaži nativni Instagram komentar, krupno (principles.md 53)")
            break
    # (d2) kratka prelazna rečenica ne dobija svoj vizual (principles.md 50): moment < 2 s koji nije nastavak
    for i, it in enumerate(items[:-1]):
        ln = it["end"] - it["start"]
        d = it.get("data") or {}
        # hook (prvih 12 s) je namerno brz, a preokret (`fx`) je udarac, ne prelaz (test-r2: "she doesn't exist")
        if ln < 2.0 and it["kind"] != "comment" and not (it["kind"] in ("app", "payments", "igheader", "reels", "follow", "balance", "profiles", "outliers", "calendar") and d.get("cont")) \
                and it["start"] >= HOOK_S and not d.get("fx"):
            out.append(f"moment {i + 1} ({it['kind']}, {it['start']:.1f}s) traje {ln:.1f}s — kratka prelazna rečenica nema "
                       "svoj vizual: spoji je sa prethodnim momentom ili je nastavi (`cont`) (principles.md 50)")

    # 3b2) PLAN §27, V1 (CCC 22.11.: "videi liče jedni na druge"): konkretizuj pre šablona (principles.md 64).
    #  (f) ikonica sme da bude detalj, ne glavni vizual scene: najviše ICON_HERO_MAX takvih momenata po videu
    #      (kartica uz lice u Dynamic sceni 1 se ne broji: tamo je govornik glavni vizual);
    #  (g) i savetodavni video ("tips", framework) ima bar 60% pravog materijala ili pravog UI-ja.
    heroes = [i + 1 for i, it in enumerate(items) if icon_hero(it)]
    if len(heroes) > ICON_HERO_MAX:
        out.append(f"ikonica je glavni vizual u {len(heroes)} momenata ({', '.join(map(str, heroes))}; najviše {ICON_HERO_MAX}) — "
                   "konkretizuj (principles.md 64): gde se ovo vidi na telefonu, u alatu ili u stvarnom svetu? pravi UI "
                   "(app: instagram stories/story/reel/dm/inbox/insights, iphone, gmail, stripe…), pravi materijal ili "
                   "`scene` sa pravim stvarima; ikonica samo kao detalj unutar toga")
    if len(items) >= 5:
        ui_real = [i for i, it in enumerate(items) if (it["kind"] in REAL and _files(it.get("data"))) or it["kind"] in ("app", "payments", "igheader", "reels", "follow", "balance", "profiles", "outliers", "calendar")
                   or (it["kind"] == "scene" and _files(it.get("data")))]
        share_all = len(ui_real) / len(items)
        if share_all < REAL_UI_MIN:
            out.append(f"pravi materijal ili pravi UI je u {len(ui_real)}/{len(items)} momenata ({share_all:.0%}, cilj ≥ "
                       f"{REAL_UI_MIN:.0%}) — i savet/framework se konkretizuje (principles.md 64): rezultat, poruka, "
                       "objava, uvid ili alat u kom se to dešava, a ne kartica sa tekstom")

    # 3b3) Split v2 (reference R19, R20: 0 šablonskih kartica gore): gornja polovina je pravi UI ili pravi materijal;
    #      šablon (tekst/ikonice) najviše SPLIT_TEMPLATE_MAX puta. Sistem vizual koji se vraća sa novim stanjem (isti
    #      framework, callback) broji se jednom (principles.md 86).
    if (p.get("layout") or {}).get("type") == "split" and len(items) >= 5:
        from .visuals import TEMPLATE_KINDS
        seen_sys, tmpl = set(), []
        for i, it in enumerate(items):
            if it["kind"] not in TEMPLATE_KINDS or it["kind"] in ("comment", "resource") or _files(it.get("data")):
                continue
            d = it.get("data") or {}
            key = (it["kind"], str(d.get("title") or "")) if it["kind"] in ("steps", "checklist", "week", "calendar") else None
            if it.get("callback") or (key and key in seen_sys):
                continue
            if key:
                seen_sys.add(key)
            tmpl.append(i + 1)
        if len(tmpl) > SPLIT_TEMPLATE_MAX:
            out.append(f"Split: šablonske kartice gore u {len(tmpl)} momenata ({', '.join(map(str, tmpl))}; najviše "
                       f"{SPLIT_TEMPLATE_MAX}) — reference (R19, R20) gore drže pravi ekran alata ili pravi materijal, a jedan "
                       "sistem vizual (kalendar, dashboard, profil, framework) se vraća sa novim stanjem (principles.md 86)")

    # 3c) recenzija test v1 → pravila za svaki video (skills/ccc-edit/principles.md 15–21)
    # (e) video o konkretnoj osobi/proizvodu/događaju: gornja polovina je PRVENSTVENO pravi materijal
    concrete = bool(subj.get("name")) or any(e.get("type") in ("person", "character", "product", "event") for e in ents)
    if concrete and len(items) >= 6:
        real = [i for i, it in enumerate(items) if (it["kind"] in REAL and _files(it.get("data")))
                or it["kind"] in ("app", "payments", "igheader", "reels", "follow", "balance", "profiles", "outliers", "calendar")]  # verna rekreacija alata = pravi materijal (principles.md 45)
        share = len(real) / len(items)
        if share < 0.5:
            out.append(f"video je o nečem konkretnom ('{subj.get('name') or ents[0].get('name')}'), a pravi materijal je u samo "
                       f"{len(real)}/{len(items)} momenata ({share:.0%}) — cilj je bar polovina: nađi još fotografija/snimaka "
                       "za trenutke koji se opisuju (šablon samo za apstraktno)")
        if subj.get("type") in ("person", "character"):
            subj_files = {a for a in (subj.get("assets") or []) if isinstance(a, str)}
            seen = [i + 1 for i, it in enumerate(items) if _files(it.get("data")) & subj_files]
            distinct = {f for it in items for f in _files(it.get("data")) & subj_files}
            if len(distinct) < 4:
                out.append(f"glavna tema je osoba/lik '{subj['name']}', a vidi se samo {len(distinct)} različitih slika "
                           f"(momenti {', '.join(map(str, seen)) or '—'}) — nađi bar 4 različite slike/snimka koja odgovaraju "
                           "onome što se tada opisuje (svakodnevica, uloga, reklama…)")
    # (f) konkretna brojka/tvrdnja o temi → DOKAZ (izvor sa markerom na toj cifri), nikad custom grafika
    if concrete:
        for i, it in enumerate(items):
            if it["kind"] not in ("stat", "notify", "chart", "week", "checklist", "versus", "headline"):
                continue
            nums = [t for t in _texts(it.get("data")) if re.search(r"\d", t)]
            said_nums = [w["text"] for w in said_in[i] if re.search(r"\d", w["text"])]
            if nums and said_nums:
                out.append(f"moment {i + 1} ({it['kind']}): konkretna brojka ('{nums[0]}') o temi videa kao custom grafika — "
                           "tvrdnje i brojke se dokazuju: screenshot izvora sa markerom (--mark) na toj cifri, ili prava objava/profil")
    # (g) screenshot sa širokim/dugim istaknutim delom → izgovorena cifra/fraza mora imati marker u boji brenda
    try:
        from .web import sources as _src
        wsrc = _src(job)
    except Exception:  # noqa: BLE001
        wsrc = {}
    for i, it in enumerate(items):
        live_page = it["kind"] in ("app", "payments", "igheader", "reels", "follow", "balance", "profiles", "outliers", "calendar") and d.get("app") == "web"  # živa stranica JE ta stranica (kursor, marker, skrol)
        if it["kind"] != "screenshot" and not live_page:
            continue
        d = it.get("data") or {}
        s_ = wsrc.get(str(d.get("file"))) or {}
        rect, W_ = s_.get("rect") or {}, s_.get("w") or 0
        long_part = rect and W_ and (rect.get("w", 0) / W_ > 0.4 or rect.get("h", 0) > 110)
        if long_part and not [m for m in d.get("marks") or [] if not m.get("blur")]:
            out.append(f"moment {i + 1} (screenshot): istaknut je veći deo teksta bez markera — označi tačno ono što se tada "
                       "izgovara (cifra, ime) markerom u boji brenda: ccc shot … --mark \"<tekst>\" + marks u planu")
    # (h) CTA: vizual komentara ulazi kad se izgovori "comment", ne ranije (prethodna scena nosi ponudu)
    for w in kept:
        if re.sub(r"[^a-z]", "", w["text"].lower()) == "comment":
            i = in_item(w["id"])
            if i is not None and items[i]["kind"] == "comment" and t_of[w["id"]] - items[i]["start"] > 0.6:
                out.append(f"moment {i + 1} (comment) počinje {t_of[w['id']] - items[i]['start']:.1f}s pre reči 'comment' — "
                           "CTA ulazi tačno na reč; ponuda pre nje dobija svoj dinamičan vizual")
            break

    # Scene pisane za video: saveti iznad važe za šablone (koji šablon, koliko materijala, isti redosled vrsta)
    if sum(1 for it in items if it.get("kind") == "custom") * 2 > len(items):
        out = []

    # 4) svaki moment ima razlog
    no_why = [str(i + 1) for i, it in enumerate(items) if not str(it.get("why") or "").strip()]
    if no_why:
        out.append(f"momenti bez \"why\" (zašto baš taj vizual za tu rečenicu): {', '.join(no_why)}")

    # 5) sličnost sa ranijim videima na ovom računaru (samo da se izbegne ponavljanje)
    sig = signature(items)
    for h in _history():
        if h.get("name") == job.name or len(sig) < 6:
            continue
        ratio = difflib.SequenceMatcher(None, sig, h.get("seq") or []).ratio()
        if set(sig) != {"custom"} and (ratio >= SIMILAR or sig[:4] == (h.get("seq") or [])[:4]):
            out.append(f"struktura liči na raniji video '{h['name']}' ({ratio:.0%} isti redosled vizuala"
                       + (", isti početak" if sig[:4] == (h.get('seq') or [])[:4] else "")
                       + ") — svaki video ima svoju priču: promeni raspored i oblike")
            break
    return out


def _history() -> list[dict]:
    try:
        return json.loads(HISTORY.read_text()) if HISTORY.exists() else []
    except (OSError, json.JSONDecodeError):
        return []


def remember(job, items: list[dict]) -> None:
    """Posle izvoza: zapamti strukturu ovog videa (samo za upozorenje o ponavljanju; najviše 30 videa)."""
    if not items:
        return
    hist = [h for h in _history() if h.get("name") != job.name]
    hist.append({"name": job.name, "date": datetime.date.today().isoformat(), "seq": signature(items)})
    try:
        HISTORY.parent.mkdir(parents=True, exist_ok=True)
        HISTORY.write_text(json.dumps(hist[-30:], indent=1))
    except OSError:
        pass
