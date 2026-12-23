"""Split Screen — gornja polovina: vremenska linija "momenata" (PLAN.md §11).

Plan pravi Claude (skill) iz transkripta i klijentovih fajlova i upisuje ga sa `ccc visuals <ime> --set plan.json`:

    {"items": [
      {"from": "w9",  "kind": "key",   "data": {"icon": "clock", "line1": "3–4 hours a week", "line2": "on content. Max."}},
      {"from": "w189", "kind": "steps", "data": {"items": ["Top-of-funnel content", "Keyword CTA", "AI comment check"], "active": 1}},
      {"from": "w315", "kind": "image", "data": {"file": "audit.png"}}
    ]}

Svaki moment je vezan za REČ (`from`) — počinje kad krene ta reč, traje do sledećeg momenta (poslednji do kraja).
Zato preživi promenu pacinga i izbacivanje delova. Prvi moment uvek kreće od 0 (gornja polovina nikad prazna).
Stil (dark / light) bira klijent (`top_style`); akcenat = boja brenda, font = izabrani font.
"""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

# Vrste momenata. Delovi unutar momenta mogu imati "at": "<id reči>" — pojavljuju se TAČNO kad se ta reč izgovori
# (engine pretvara u "atT" = sekunde od početka momenta). Bez "at" delovi se ravnomerno pojavljuju.
KINDS = {
    "custom": {"required": ["scene"], "optional": ["set", "cues", "sfx"]},  # scena pisana za ovaj video: work/<ime>/scenes/<Scene>.tsx (scenes.py)
    "talk": {"required": [], "optional": []},  # Dynamic Edit: scena 1 bez kartice (samo govornik); nema ga u Split-u
    "stat": {"required": ["value"], "optional": ["label", "sub", "at", "ring", "of", "tone", "source", "file"]},  # file = lice/logo kome broj pripada
    "week": {"required": ["value"], "optional": ["label", "per", "days", "sub", "at"]},
    "steps": {"required": ["items"], "optional": ["active", "title", "total", "icon"]},  # items: tekst ili {"text","at"}; active -1 = uvod (framework), n = svi otkriveni
    "flow": {"required": ["nodes"], "optional": ["title", "hero", "layout", "loop", "center"]},  # nodes: {"icon"|"file","label","at"}; layout: row|column|quad|hub; loop/center samo uz quad
    "versus": {"required": ["left", "right"], "optional": ["title"]},           # {"label","sub","at"}
    "chart": {"required": ["bars"], "optional": ["label", "value", "at", "y", "x", "note", "tone", "source"]},  # bars: brojevi
    "checklist": {"required": ["items"], "optional": ["title"]},               # items: tekst ili {"text","at"}
    "chat": {"required": ["messages"], "optional": ["title", "platform"]},     # {"from": "them"|"you","text","at"}
    "filter": {"required": ["label"], "optional": ["total", "keep", "at", "sub", "icon"]},
    "headline": {"required": ["words"], "optional": ["accent", "sub", "tone"]},  # words: fraze ili {"text","at"}
    "notify": {"required": ["items"], "optional": []},                         # {"icon" | "file", "title","body","at","time"}
    "key": {"required": ["line1"], "optional": ["icon", "line2", "layout"]},  # layout: stack (podrazumevano) | row (ikonica levo)
    "search": {"required": ["logo"], "optional": ["query", "meter", "placeholder"]},  # logo {"file"}, query {"text","at"}, meter {"value","label","used","at","tone"}
    "resource": {"required": ["title"], "optional": ["sub", "badge", "badgeAt", "icon", "rows", "kicker", "at"]},  # CTA resurs (izveštaj/vodič) kao predmet
    "comment": {"required": ["text"], "optional": ["user", "reply", "at", "platform", "author", "typing", "look", "avatar"]},  # look: field (CTA polje, podrazumevano) | card  # typing: CTA — ključna reč se kuca u Instagram polje
    # KIT DOKAZA (faza 2, principles.md 74, 80): mali pravi dokazi, staju i ispod titla (Dynamic scena 1). Brojevi istiniti.
    "reels": {"required": ["items"], "optional": ["layout"]},   # items [{file, views ("190K" ili [{value, at}, {value, at}]), label, at}] 1–6; layout row|grid
    "igheader": {"required": ["handle"], "optional": ["avatar", "followers", "posts", "following", "verified", "at"]},  # avatar {"file"}; followers "438K" ili {value, at, from}: `from` = izgovoreni početak ("from 2K to 50K")
    "payments": {"required": ["items"], "optional": []},       # items [{amount: "$15,470", status, at}] 1–4 (Stripe, detalji zamućeni)
    "follow": {"required": [], "optional": ["name", "avatar", "avatars", "domain", "handle", "verified", "at", "platform", "sub"]},  # avatar(s) {"file"}; at = reč "follow"; BEZ name = native dugme Follow (CTA, principles.md 99), platform instagram|tiktok
    # drugi talas kita (PLAN §29.9)
    "balance": {"required": ["value"], "optional": ["label", "avatar", "name", "at", "from"]},  # "$140,000" broji na reč; label "Balance · Last Month"
    "profiles": {"required": ["items"], "optional": ["mode"]},  # items [{handle, avatar, followers, at}] 2–6; mode cuts (jedan po jedan) | list
    "outliers": {"required": ["outliers"], "optional": ["items"]},  # items [{file, views}] ≤ 9 (mreža 3×3); outliers [{index, label "4x", at}]
    "calendar": {"required": ["slots"], "optional": ["days"]},  # slots [{day "Mon", start "11am", end "1pm", title, empty, tone, color, at}]
    "define": {"required": ["term", "text"], "optional": ["highlight"]},  # rečnik: pojam + definicija, highlight [{text, at}] plavo
    "audience": {"required": ["total"], "optional": ["lit", "media"]},  # piramida ljudi (3–36); lit [{n, tone good|bad, only, at}]; media {"file"}
    "hire": {"required": ["role"], "optional": ["sub", "avatar", "button", "at"]},  # kartica uloge sa dugmetom "Hire" (at = reč)
    "pill": {"required": ["text"], "optional": ["icon", "look", "at"]},  # naziv funkcije kao u aplikaciji | look: status (status alata)
    "logo": {"required": [], "optional": ["file", "name", "sub", "logos", "title", "at"]},      # pravi logo(i) sa interneta
    "screenshot": {"required": ["file"], "optional": ["focus", "highlight", "device", "zoomAt", "url", "marks", "stamp", "tour"]},  # tour: virtuelna kamera [{mark|rect|all, at}]  # marks: [{"text","at","redact"}] iz ccc shot --mark; stamp {text, at, tone}
    "news": {"required": ["headline", "outlet"], "optional": ["logo", "image", "date", "highlight", "at", "layout"]},
    "photo": {"required": ["file"], "optional": ["name", "sub", "at", "focus"]},   # prava fotografija (osoba/proizvod/mesto)
    "post": {"required": ["platform", "text"], "optional": ["name", "handle", "avatar", "time", "title", "community",
                                                             "headline", "verified", "likes", "comments", "reposts",
                                                             "views", "highlight", "file", "at"]},
    "image": {"required": ["file"], "optional": ["note", "caption"]},   # caption: tekst ili {"text","at"}
    "mediatext": {"required": ["file", "lines"], "optional": ["title", "side", "start", "more"]},
    # Dve strane koje se porede, OBE u kadru od početka (recenzija test v1, s01–s03):
    # sides: [{file, name, logo: {file}, values: [{text, at, tone, label}]}] × 2 — vrednosti ulaze na reč i smenjuju se.
    "faceoff": {"required": ["sides"], "optional": []},
    # PRIČA I LJUDI faza 1 (14. nov 2026): sve činjenice iz izvora; slike lica centrirane automatski
    "timeline": {"required": ["events"], "optional": ["title"]},  # events [{year|date, label, file, at, tone}] 2–5
    "quote": {"required": ["text"], "optional": ["file", "name", "sub", "highlight", "source", "at"]},  # tačan citat, highlight [{text, at}]
    "network": {"required": ["people"], "optional": ["links", "title"]},  # people [{file, name, role, at, tone}] 2–4; links [{between: [0, 1], label, at, tone}]
    "dossier": {"required": ["name"], "optional": ["file", "facts", "kicker", "start"]},  # facts [{label, value, at, tone}] ≤ 4
    "lowerthird": {"required": ["file", "name"], "optional": ["sub", "place", "tag", "at", "start"]},  # snimak/foto + TV natpis
    "compare": {"required": ["before", "after"], "optional": ["title"]},  # before/after {file, label, at}: brisanje na after.at
    # PRIČA I LJUDI faza 2: mapa, breaking news, grafik sa događajima, rang lista sa licima
    "map": {"required": ["pins"], "optional": ["lines", "focus", "zoom", "title"]},  # pins [{lat, lon, label, sub, file, at, tone}] ≤ 8; lines [{between, at, tone}]
    "breaking": {"required": ["headline"], "optional": ["file", "label", "ticker", "channel", "live", "at", "start"]},  # tačan naslov vesti preko snimka
    "trend": {"required": ["points"], "optional": ["events", "label", "x", "tone", "source"]},  # points [{value, label}] iz izvora; events [{index, label, at, tone}] ≤ 3
    "ranking": {"required": ["items"], "optional": ["title", "countdown", "source"]},  # items [{file, name, value, at, tone}] 3–5
    # faza 3: datum kao prelaz (kalendar se okreće), zacrnjenje i pečat na screenshotu (marks.redact, stamp)
    "date": {"required": ["dates"], "optional": ["sub"]},  # dates [{text, at, tone}] 1–3 ("March 2024"), sub {text, at}
    # Stubići sa licem/logom na vrhu svakog (recenzija test v3, s02/s27): bars: [{file, name, logo}] × 2–3,
    # sets: [{label, at, values: [n…], display: ["$4.2M"…], tones: [...], note: {text, at, tone}}] — skup se smenjuje na reč.
    "pillars": {"required": ["bars", "sets"], "optional": []},
    # Full-screen custom animacija (principles.md 36): actors [{id, file|icon|text, x, y, size, aspect, at}] + beats [{at, do, target…}].
    "scene": {"required": ["actors"], "optional": ["beats"]},  # slika/snimak + rečenice {"text","at"}; more: [{"file","at"}] — još slika u istom okviru
    # Verna rekreacija alata (principles.md 45–47): app claude|chatgpt|notion|sheets + događaji na reč — menu {items,
    # highlight {text, at}, badge, at, close}, input {text, at}, send {at}, reply, rec {at}, voice {at, label}, notes [{text, at}],
    # card {title, at, steps [{text, at, tone}], run {at}, center, cont, status}, tabs [{label, at, tone, page, active}],
    # cursor [{to, at, click}], zoom [{to, at, scale}], cont (nastavak prethodnog app momenta, bez ulaza).
    "app": {"required": ["app"], "optional": ["theme", "title", "greeting", "placeholder", "model", "user", "workspace", "pages",
                                               "icon", "blocks", "cells", "input", "send", "reply", "menu", "cursor", "rec", "voice",
                                               "notes", "card", "tabs", "zoom", "cont", "dim",
                                               # faza 1 UI kita (14. nov 2026): instagram / iphone / gmail / n8n·zapier·make / web
                                               "screen", "handle", "name", "bio", "avatar", "verified", "posts", "followers",
                                               "following", "grid", "follow", "button", "own", "story", "category", "link",
                                               "metric", "chart", "rows", "period", "dates", "threads", "requests",
                                               # faza V2 (22. nov 2026): instagram stories / story / reel / dm
                                               "stories", "spotlight", "post", "postName", "postAvatar", "media", "segments",
                                               "current", "sticker", "viewers", "replays", "sheet", "keyword", "messages",
                                               "status", "views", "likesText", "shares",
                                               "notifications", "date", "time", "wallpaper", "emails", "count", "compose",
                                               "nodes", "run", "file", "url", "marks", "scroll",
                                               # faza 2: gemini / perplexity / midjourney / slack / calendar / stripe·shopify / google
                                               "sources", "images", "generate", "upscale", "channel", "channels", "messages",
                                               "events", "month", "label", "counter", "payments", "overview", "results", "query", "suggest",
                                               # faza 3: terminal / cursor·vscode / canva / capcut / ads / ytstudio / tiktok
                                               "lines", "code", "add", "files", "project", "elements", "background", "variants",
                                               "cuts", "captions", "caption", "media", "length", "campaigns", "metrics", "videos",
                                               "likes", "like", "commentCount", "comments", "saves", "shares", "sound",
                                               # faza B: custom (bilo koji alat)
                                               "brand", "type", "columns"]},
    "posts": {"required": ["items"], "optional": []},
    "climb": {"required": ["steps"], "optional": ["base", "top"]},  # stepenice od pravih slika: base {file, label}, steps [{file, label, at}] 2–3, top {text, at} (principles.md 100)
    "montage": {"required": ["items"], "optional": ["title", "per"]},  # brza montaža pravih rezultata: 3–8 slika/klipova, 0.2–0.6 s po kadru (reference E.9)
    "spotlight": {"required": ["file"], "optional": ["title", "logo", "start", "fx"]},  # fx: {"type": "vanish", "at"} — slika zaigra i izbledi (preokret "ne postoji")  # hook: tema velika + naslov + logo na reč   # 2–3 objave jedna preko druge: post podaci ili {"file","at"}
    "video": {"required": ["file"], "optional": ["note", "caption", "start"]},   # start = s u klipu odakle kreće
}
ICONS = ["clock", "calendar", "chart", "trending", "money", "users", "user", "message", "mail", "target", "zap",
         "rocket", "check", "x", "eye", "search", "star", "heart", "bot", "phone", "camera", "video", "lock",
         "gift", "lightbulb", "megaphone", "filter", "link", "sparkles", "trophy", "instagram", "send", "file",
         "bell", "handshake", "inbox", "play", "comment", "crown", "flame", "ban", "hourglass", "shield", "folder", "question"]
IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp"}
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm"}
TEMPLATE_KINDS = ("steps", "flow", "versus", "chart", "checklist", "chat", "filter", "headline", "notify", "key", "stat", "week", "search", "logo", "comment", "resource", "pillars", "trend", "ranking", "date")  # šabloni bez sopstvenog snimka
MIN_LEN, MAX_LEN = 0.8, 4.0   # s — kraći se odbija (principles.md 74, d22: tipično 0.8 s); duži dobija upozorenje
STYLES = ["dark", "light"]


def assets_dir(job) -> Path:
    """Klijentovi fajlovi za gornju polovinu (dashboard drop zona ih kopira ovde)."""
    return job.dir / "assets"


def _out_time(p: dict, t: float) -> float | None:
    """Izvorno vreme → vreme u gotovom videu (None ako je deo izbačen)."""
    acc = 0.0
    for s in p["segments"]:
        if s["srcStart"] - 1e-3 <= t <= s["srcEnd"] + 1e-3:
            return acc + max(0.0, t - s["srcStart"])
        if t < s["srcStart"]:  # reč počinje u rupi pre segmenta (npr. dah ispred) → početak segmenta
            return acc
        acc += s["srcEnd"] - s["srcStart"]
    return None


def kept_words(p: dict) -> list[tuple[str, str, float]]:
    """(id, tekst, vreme u gotovom videu) zadržanih reči, redom — iz transkripta i reza, NE iz titlova: titlovi nastaju
    tek u build-u, pa su planer i Dynamic provere na prvom planu novog projekta bile slepe (revizija 24.11.)."""
    removed = {w for r in p.get("removed", []) for w in r["words"]}
    out = []
    for w in p.get("words") or []:
        if w["id"] in removed or not p.get("segments"):
            continue
        t = _out_time(p, w["start"])
        if t is not None:
            out.append((w["id"], w.get("text", ""), round(t, 3)))
    return out


def total(p: dict) -> float:
    return sum(s["vFrames"] for s in p["segments"]) / p["fps"]


def timeline(p: dict) -> tuple[list[dict], list[str]]:
    """Plan → momenti sa start/end u gotovom videu + lista problema (prazno = sve u redu)."""
    plan = p.get("visuals") or {}
    items, problems = plan.get("items") or [], []
    words = {w["id"]: w for w in p["words"]}
    removed = {w for r in p.get("removed", []) for w in r["words"]}
    end_all = total(p)
    order = [w["id"] for w in p["words"]]

    def next_kept(wid: str) -> str | None:
        """Izbačena reč (npr. klijent posle isporuke traži da se deo iseče) → prva sledeća zadržana."""
        for w in order[order.index(wid):]:
            if w not in removed:
                return w
        return None

    out, notes = [], []
    for i, it in enumerate(items):
        wid = it.get("from")
        if wid not in words:
            problems.append(f"moment {i + 1}: nepoznata reč {wid}")
            continue
        if wid in removed:
            nw = next_kept(wid)
            if nw is None or (i + 1 < len(items) and items[i + 1].get("from") in words
                              and order.index(nw) >= order.index(items[i + 1]["from"])):
                notes.append(f"moment {i + 1} ('{it['kind']}') je ispao — njegov deo je isečen iz videa")
                continue
            notes.append(f"moment {i + 1} ('{it['kind']}'): reč {wid} je isečena → kreće od {nw} '{words[nw]['text']}'")
            wid = nw
        t = _out_time(p, words[wid]["start"])
        if t is None:
            problems.append(f"moment {i + 1}: reč {wid} nije u videu")
            continue
        out.append({**it, "from": wid, "data": json.loads(json.dumps(it.get("data") or {})),
                    "start": 0.0 if not out else round(t, 3)})
    out.sort(key=lambda x: x["start"])
    for i, it in enumerate(out):
        it["end"] = out[i + 1]["start"] if i + 1 < len(out) else round(end_all, 3)
        ln = it["end"] - it["start"]
        if ln < MIN_LEN:
            problems.append(f"moment '{it['kind']}' od {it['start']:.2f}s traje {ln:.2f}s (< {MIN_LEN}s) — spoji ga sa susednim")

        def beats(node, where):  # "at" (reč) → "atT" (s od početka momenta), rekurzivno
            if isinstance(node, dict):
                if "at" in node:
                    w = node["at"]
                    if w in removed and next_kept(w):  # takt na isečenoj reči → sledeća zadržana
                        w = next_kept(w)
                    bt = _out_time(p, words[w]["start"]) if w in words and w not in removed else None
                    if bt is None:
                        problems.append(f"moment '{it['kind']}' od {it['start']:.2f}s: {where}.at = {w} nije zadržana reč")
                    elif not (it["start"] - 0.05 <= bt < it["end"]):
                        problems.append(f"moment '{it['kind']}' od {it['start']:.2f}s: {where}.at = {w} ({bt:.2f}s) je van momenta "
                                        f"({it['start']:.2f}–{it['end']:.2f}s)")
                    else:
                        node["atT"] = round(max(0.0, bt - it["start"]), 3)
                        miss = _beat_mismatch(node, w, order, words) if it["kind"] in BEAT_LABEL_KINDS else None
                        if miss:
                            notes.append(f"moment '{it['kind']}' od {it['start']:.2f}s: {where} '{miss[0]}' se pojavljuje na "
                                         f"'{miss[1]}', a ta reč se ne čuje tu — 'at' mora biti reč koju deo prikazuje "
                                         f"(principles.md 101)")
                for k, v in node.items():
                    beats(v, f"{where}.{k}")
            elif isinstance(node, list):
                for j, v in enumerate(node):
                    beats(v, f"{where}[{j}]")
        beats(it["data"], "data")
        even = _even_reveals(it, order, words)
        if even:
            notes.append(even)
    if out:
        out[0]["notes"] = notes
    if not out and end_all > 0:
        problems.append("gornja polovina nema nijedan moment")
    return out, problems


from . import lang as _lang
FILLER = _lang.EN.visual_filler  # aktivni jezik: _lang.cur().visual_filler


BEAT_LABEL_KINDS = {"steps", "checklist", "headline", "flow", "versus", "climb"}  # natpisi koji ponavljaju izgovoreno (ne poruke/obaveštenja)


LIST_GAP = 0.55   # s: najmanji razmak između otvaranja dva reda liste (CCC 27.11., forbes 00:50)
EVEN_KINDS = {"checklist", "steps", "flow", "climb", "ranking", "pillars"}


def _even_reveals(it: dict, order: list, words: dict) -> str | None:
    """Lista se otvara ravnomernim ritmom (principles.md 105): redovi koje govornik NE imenuje (ilustracija: "look at all
    the categories") se raspoređuju ravnomerno od prvog do poslednjeg takta; imenovani ostaju na svojoj reči, samo se
    razdvoje na bar LIST_GAP (forbes 00:50: prva dva reda su se otvorila 0.2 s jedan za drugim, treći tek posle 1 s)."""
    if it["kind"] not in EVEN_KINDS:
        return None
    rows = [x for x in (it.get("data") or {}).get("items") or [] if isinstance(x, dict) and isinstance(x.get("atT"), (int, float))]
    if len(rows) < 2:
        return None
    dur = it["end"] - it["start"]
    ts = [r["atT"] for r in rows]
    named = [bool(r.get("at")) and _beat_mismatch(r, r["at"], order, words) is None and isinstance(r.get("text"), str)
             and any(_stem(t) for t in r["text"].split()) for r in rows]
    new = list(ts)
    if not any(named):
        span = max(ts[-1] - ts[0], LIST_GAP * (len(ts) - 1))
        end = min(ts[0] + span, max(ts[0], dur - 0.45))
        step = (end - ts[0]) / (len(ts) - 1)
        new = [round(ts[0] + i * step, 3) for i in range(len(ts))]
    else:
        for i in range(1, len(new)):
            new[i] = round(min(max(new[i], new[i - 1] + LIST_GAP), max(new[i - 1], dur - 0.45)), 3)
    if all(abs(a - b) < 0.02 for a, b in zip(ts, new)):
        return None
    for r, t in zip(rows, new):
        r["atT"] = t
    return (f"moment '{it['kind']}' od {it['start']:.2f}s: redovi liste ravnomerno ({', '.join(f'{t:.2f}' for t in new)} s "
            f"umesto {', '.join(f'{t:.2f}' for t in ts)}) (principles.md 105)")


def _stem(s: str) -> str:
    s = re.sub(r"[^\w]|_", "", s.lower())  # slova svih jezika
    return s[:4]


def _beat_mismatch(node: dict, w: str, order: list, words: dict) -> tuple[str, str] | None:
    """Tekst dela (npr. ime koraka) mora da se čuje oko svoje reči 'at' (test-24-10 00:29: "Lead gen" je stavljen na
    "two", pa je ime stajalo zamućeno dok ga govornik pokazuje). Gleda reč pre i 4 posle; samo kratki natpisi (≤ 4 reči)."""
    tx = node.get("text")
    if not isinstance(tx, str):
        return None
    toks = [_stem(t) for t in tx.split() if t.lower() not in _lang.cur().visual_filler and _stem(t)]
    if not toks or len(tx.split()) > 4 or any(ch.isdigit() for ch in tx):
        return None
    i = order.index(w) if w in order else -1
    if i < 0:
        return None
    near = {_stem(words[x]["text"]) for x in order[max(0, i - 1): i + 5]}
    return None if any(t in near for t in toks) else (tx, words[w]["text"])


def warnings(items: list[dict]) -> list[str]:
    """Montažna pravila koja engine može da proveri (skill: templates.md)."""
    out = list(items[0].get("notes", [])) if items else []
    for it in items:
        if it.get("kind") == "custom":
            continue  # taktove scene pisane za video piše scena sama (cue), ovde se ne vide; pokret meri motion.py posle rendera
        dur = it["end"] - it["start"]
        beats = []

        def walk(n, acc_text=None):
            if isinstance(n, dict):
                tx = n.get("text") or n.get("label") or n.get("title")
                if "atT" in n and tx:
                    beats.append((n["atT"], str(tx)))
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(it["data"])
        alltimes = []  # svaki takt (i objave/slike bez teksta) je promena na ekranu

        def walk_t(n):
            if isinstance(n, dict):
                if "atT" in n:
                    alltimes.append(n["atT"])
                for v in n.values():
                    walk_t(v)
            elif isinstance(n, list):
                for v in n:
                    walk_t(v)
        walk_t(it["data"])
        last = max(alltimes + [b for b, _ in beats], default=0.0)
        # "Nešto novo na 1.5–3 s": dug moment je u redu samo ako ima taktove — ne sme dugo da stoji bez promene.
        moving = it["kind"] == "video" or (it["kind"] in ("mediatext", "spotlight") and
                                           str(it["data"].get("file", "")).lower().endswith(tuple(VIDEO_EXT)))
        if dur > MAX_LEN and dur - last > 2.5 and not moving:  # snimak se sam kreće
            out.append(f"moment '{it['kind']}' od {it['start']:.2f}s traje {dur:.1f}s, a poslednja promena je posle "
                       f"{last:.1f}s — {dur - last:.1f}s bez ičeg novog; podeli ga ili dodaj takt")
        elif not moving and it["kind"] in TEMPLATE_KINDS:
            # Nikad mirno duže od 2 s (principles.md 63): šablon se sam blago pokreće posle ~2 s bez takta, ali rupa
            # između taktova duža od 3 s znači da priča stoji — novi takt na reč (deo, oznaka, vrednost) je bolji.
            ts = sorted({0.8, *[x for x in alltimes if 0 < x < dur], dur})
            gap = max((b - a, a) for a, b in zip(ts, ts[1:]))
            if gap[0] > 2.5:
                out.append(f"moment '{it['kind']}' od {it['start']:.2f}s: {gap[0]:.1f}s bez novog takta (od "
                           f"{it['start'] + gap[1]:.1f}s) — ništa ne sme da stoji mirno > 2 s (principles.md 63): takt na reč "
                           "u toj rupi (sledeći deo, oznaka, vrednost, sub) ili podeli moment")
        # Redosled čitanja (principles.md 70): delovi jedne liste ulaze redom kojim se čitaju (gore → dole, levo → desno),
        # novi red ispod prethodnog; takt koji ide unazad znači da će gledalac čitati naopako.
        def order(n, path=""):
            if isinstance(n, dict):
                for k2, v in n.items():
                    order(v, k2)
            elif isinstance(n, list):
                ts2 = [x.get("atT") for x in n if isinstance(x, dict) and isinstance(x.get("atT"), (int, float))]
                if any(b < a - 0.05 for a, b in zip(ts2, ts2[1:])):
                    out.append(f"moment '{it['kind']}' od {it['start']:.2f}s: delovi liste '{path}' ulaze van redosleda "
                               "čitanja (principles.md 70): poređaj ih redom kojim se izgovaraju (prvi gore/levo)")
                for v in n:
                    order(v, path)
        order(it["data"])
        # Tekst koji gledalac mora da PROČITA (naslov vesti, objava): ~3.5 reči/s + ulaz.
        body = it["data"].get("headline") if it["kind"] == "news" else it["data"].get("text") if it["kind"] == "post" else None
        if isinstance(body, str):
            n = len(body.split())
            # govornik ga čita naglas (read-along isticanje) → gledalac prati, ne mora sam da pročita svaku reč
            need = round(0.6 + n / (5.0 if it["data"].get("highlight") else 3.5), 1)
            if dur < need:
                out.append(f"'{it['kind']}' od {it['start']:.2f}s ima {n} reči, a na ekranu je {dur:.1f}s (treba ~{need}s da se "
                           f"pročita) — produži moment ili skrati tekst na glavni deo (pravi tekst, sa '…')")
        # Screenshot/slika sa isticanjem: ulaz + pokret kamere + MIRNA pauza za čitanje na kraju (TopHalf camTiming).
        if it["kind"] in ("screenshot", "image") and isinstance(it["data"].get("highlight"), dict):
            hl = it["data"]["highlight"].get("atT")
            need_end = 1.2  # posle reči sa isticanjem: isticanje + najmanje 0.9 s mirne scene
            if dur < 1.8:
                out.append(f"screenshot od {it['start']:.2f}s traje {dur:.1f}s — premalo za ulaz, pokret kamere i čitanje "
                           f"(bar 1.8 s): produži moment")
            elif hl is not None and dur - hl < need_end:
                out.append(f"screenshot od {it['start']:.2f}s: isticanje kreće {dur - hl:.1f}s pre kraja — gledalac nema "
                           f"vremena da pročita (bar {need_end:.1f}s): produži moment ili uvedi screenshot ranije")
        # Vreme za procesuiranje: tekst mora ostati dovoljno dugo da se pročita (i da se highlight iscrta).
        acc = str((it["data"].get("accent") or "")).lower()
        marks = {str(h.get("text", "")).lower() for h in (it["data"].get("highlight") or []) if isinstance(h, dict)} \
            if it["kind"] in ("post", "news") else set()
        for bt, tx in beats:
            need = max(0.9, 0.45 + 0.04 * len(tx)) + (0.4 if it["kind"] == "headline" and acc and acc in tx.lower() else 0)
            if tx.lower() in marks:  # isticanje teksta koji je već na ekranu (čita se naglas) — dovoljno da se vidi
                need = 0.7
            seen = dur - bt
            if seen + 0.05 < need:
                out.append(f"'{tx}' (od {it['start'] + bt:.2f}s) je na ekranu {seen:.1f}s, a treba bar {need:.1f}s da se "
                           f"pročita — neka uđe na početku fraze ili produži moment")
    # Nikad prazan kadar (recenzija test v1, s15): u šablonima čiji se SVI delovi pojavljuju na reč, prvi deo
    # mora doći odmah — inače gornja polovina stoji prazna dok se ne izgovori.
    # Naslov NE puni kadar (CCC 24.11., test 00:32 i 00:40, principles.md 97): sam natpis "Brands outside
    # China" 4 s je poluprazna scena — i sa naslovom, prvi pravi deo (strana, stavka, korak) mora doći odmah.
    TIMED = ("flow", "notify", "headline", "comment", "chat", "versus", "steps", "pillars", "faceoff", "checklist")  # p6-split 24.11.: versus je stajao prazan 2 s  # filter: natpis i mreža ulaze odmah
    for it in items:
        if it["kind"] not in TIMED:
            continue
        if it["kind"] == "steps" and (it["data"].get("active") or 0) < len(it["data"].get("items") or []):
            continue  # uvod i aktivan korak: okvir/kartica je tu od prvog frejma, na reč se samo izoštri ime (101)
        ts = []

        def walk_a(n):
            if isinstance(n, dict):
                if "atT" in n:
                    ts.append(n["atT"])
                for v in n.values():
                    walk_a(v)
            elif isinstance(n, list):
                for v in n:
                    walk_a(v)
        walk_a(it["data"])
        if it["kind"] == "comment":
            ts = [0.0]  # komentar se kuca od početka; odgovor na reč
        if ts and min(ts) > EMPTY_MAX:
            out.append(f"'{it['kind']}' od {it['start']:.2f}s: prvi deo se pojavljuje tek posle {min(ts):.1f}s — gornja polovina je "
                       "prazna ili poluprazna (sam naslov ne puni kadar); prvi deo na prvu reč momenta, kreni moment kasnije, "
                       "ili dok se čeka pokaži ono o čemu se govori (logoi firmi, slika) — nikad poluprazan kadar (principles.md 97)")
    # Scena (vlasnik, transformer v1 s08: "ne smemo da imamo prazne frejmove duže od pola sekunde"): glumci ulaze na reč i
    # izlaze (exit) — ni na početku ni USRED scene ne sme biti > 0.5 s bez ijednog glumca/oznake na ekranu.
    for it in items:
        if it["kind"] != "scene":
            continue
        d = it["data"]
        dur = it["end"] - it["start"]
        beats_ = [b for b in d.get("beats") or [] if isinstance(b, dict)]
        spans = []
        for a in d.get("actors") or []:
            if not isinstance(a, dict):
                continue
            t0 = float(a.get("atT", 0.0))
            ex = [float(b.get("atT", dur)) + 0.4 for b in beats_ if b.get("do") == "exit" and b.get("target") == a.get("id")]
            spans.append((t0, min(ex) if ex else dur))
        for b in beats_:
            if b.get("do") in ("tag", "stamp"):
                ex = [float(x.get("atT", dur)) + 0.4 for x in beats_ if x.get("do") == "exit" and b.get("target") and x.get("target") == b.get("target")]
                spans.append((float(b.get("atT", 0.0)), min(ex) if ex else dur))
        cur, worst, at_ = 0.0, 0.0, 0.0
        for a0, a1 in sorted(spans):
            if a0 - cur > worst:
                worst, at_ = a0 - cur, cur
            cur = max(cur, a1)
        if dur - cur > worst:
            worst, at_ = dur - cur, cur
        if worst > EMPTY_MAX:
            out.append(f"'scene' od {it['start']:.2f}s: prazan kadar {worst:.1f}s (od {it['start'] + at_:.2f}s) — nijedan glumac na ekranu; "
                       "prvi glumac na prvu reč momenta, sledeći ulazi pre nego što prethodni ode (nikad prazan kadar > 0.5 s)")
    # Duža scena sa jednom slikom (recenzija test v1, s21): smeni 2–3 slike u istom okviru.
    for it in items:
        d = it["data"]
        if it["kind"] == "mediatext" and not d.get("more") and it["end"] - it["start"] > 5.0 and \
                not str(d.get("file", "")).lower().endswith(tuple(VIDEO_EXT)) and "logo" not in str(d.get("file", "")):
            out.append(f"mediatext od {it['start']:.2f}s traje {it['end'] - it['start']:.1f}s sa jednom slikom — dodaj 1–2 slike "
                       "(more: [{file, at}]) da se smenjuju na reč")
    # Dynamic: prvi vizual nije otvaranje kad video počinje govornikom (scena 1) ili kasnije u videu
    dyn_open_talk = bool(items) and items[0].get("scene") is not None and (items[0]["scene"] == 1 or items[0]["start"] > 0.5)
    if items and items[0]["kind"] in ("headline", "key", "stat") and not dyn_open_talk:
        out.append(f"prvi moment je '{items[0]['kind']}' — otvaranje mora pokazati pravu temu videa "
                   f"(video, spotlight, faceoff, photo ili scene — principles.md 30–34), ne naslov/broj")
    for it in items:
        if it["kind"] != "headline":
            continue
        ws = it["data"].get("words") or []
        if len(ws) >= 2:
            first = ws[0] if isinstance(ws[0], str) else ws[0].get("text", "")
            nxt = ws[1].get("atT") if isinstance(ws[1], dict) else None
            alone = (nxt or 0) > 0.6
            if alone and (first.lower().strip(".,!?") in _lang.cur().visual_filler or len(first.split()) == 1 and len(first) <= 4):
                out.append(f"headline od {it['start']:.2f}s: '{first}' stoji sam {nxt:.1f}s — usamljen fragment; "
                           f"spoji ga sa sledećim delom ili kreni moment kasnije")
    return out


def validate_plan(plan: dict, job) -> list[str]:
    """Oblik plana: vrste, obavezna polja, fajlovi postoje i odgovarajućeg su tipa."""
    errs = []
    items = plan.get("items")
    if not isinstance(items, list) or not items:
        return ["plan mora imati listu 'items' sa bar jednim momentom"]
    for i, it in enumerate(items, 1):
        k = it.get("kind")
        if k == "talk" and job is not None and (job.load().get("layout") or {}).get("type") != "dynamic":
            errs.append(f"moment {i}: talk (samo govornik) postoji samo u Dynamic Edit-u")
            continue
        if k not in KINDS:
            errs.append(f"moment {i}: nepoznata vrsta '{k}' (postoje: {', '.join(KINDS)})")
            continue
        d = it.get("data") or {}
        for f in KINDS[k]["required"]:
            if not d.get(f):
                errs.append(f"moment {i} ({k}): nedostaje data.{f}")
        unknown = set(d) - set(KINDS[k]["required"]) - set(KINDS[k]["optional"])
        if unknown:
            errs.append(f"moment {i} ({k}): nepoznata polja {sorted(unknown)}")
        if k == "custom":
            from .scenes import NAME
            if not NAME.fullmatch(str(d.get("scene") or "X")):
                errs.append(f"moment {i} (custom): scene '{d.get('scene')}' mora biti ime fajla kao OpenMagazine (veliko početno slovo, slova i brojevi)")
            fb = it.get("fallback")
            if fb is not None and (not isinstance(fb, dict) or fb.get("kind") in (None, "custom")):
                errs.append(f"moment {i} (custom): fallback je šablon {{\"kind\", \"data\"}} (ne custom)")
            elif fb:  # rezerva se proverava odmah: kad zatreba, mora da radi
                sub = validate_plan({"items": [{**{x: it[x] for x in ("from", "why", "scene") if x in it}, **fb}]}, job)
                errs += [e.replace("moment 1", f"moment {i} (custom, fallback)", 1) for e in sub]
        if k == "key" and d.get("icon") and d["icon"] not in ICONS:
            errs.append(f"moment {i}: nepoznata ikonica '{d['icon']}' (postoje: {', '.join(ICONS)})")
        if k == "steps" and not (2 <= len(d.get("items") or []) <= 5):
            errs.append(f"moment {i}: steps ima 2–5 stavki")
        if k == "steps" and not (-1 <= int(d.get("active") or 0) <= len(d.get("items") or [])):
            errs.append(f"moment {i}: steps active je -1 (uvod) … {len(d.get('items') or [])} (svi otkriveni)")
        if k == "steps" and d.get("icon") and d["icon"] not in ICONS:
            errs.append(f"moment {i}: nepoznata ikonica '{d['icon']}'")
        if k == "flow" and not (2 <= len(d.get("nodes") or []) <= 4):
            errs.append(f"moment {i}: flow ima 2–4 čvora")
        if k == "flow" and d.get("layout") not in (None, "row", "column", "quad", "hub"):
            errs.append(f"moment {i}: flow layout je row | column | quad | hub")
        if k == "flow" and d.get("layout") == "hub" and len(d.get("nodes") or []) < 3:
            errs.append(f"moment {i}: hub traži 3–4 čvora (prvi gore, ostali ispod)")
        if k == "flow" and (d.get("loop") or d.get("center")) and d.get("layout") != "quad":
            errs.append(f"moment {i}: loop/center postoje samo uz layout quad (petlja kroz 3–4 čvora)")
        if k == "flow" and d.get("layout") == "quad" and len(d.get("nodes") or []) < 3:
            errs.append(f"moment {i}: quad raspored traži 3–4 čvora")
        if "—" in json.dumps(d, ensure_ascii=False):  # pravilo vlasnika: "—" nikad u tekstu na ekranu
            errs.append(f"moment {i} ({k}): tekst na ekranu sadrži '—' — zameni tačkom, zarezom ili dvotačkom")
        if k == "talk" and not str(it.get("why") or "").strip():
            it["why"] = "the speaker alone, the video breathes"  # govornik sam nije vizual: razlog se ne traži (23.12.)
        if not str(it.get("why") or "").strip():
            errs.append(f"moment {i} ({k}): nedostaje \"why\" — jedna rečenica zašto baš taj vizual za tu rečenicu")
        for key in ("nodes", "items"):
            for x in d.get(key) or []:
                if isinstance(x, dict) and x.get("icon") and x["icon"] not in ICONS:
                    errs.append(f"moment {i}: nepoznata ikonica '{x['icon']}'")
        if k == "chart" and not (2 <= len(d.get("bars") or []) <= 7):
            errs.append(f"moment {i}: chart ima 2–7 stubića")
        if k == "pillars":
            bars, sets = d.get("bars") or [], d.get("sets") or []
            if not 2 <= len(bars) <= 3:
                errs.append(f"moment {i}: pillars ima 2–3 stubića (bars)")
            for b in bars:
                if not isinstance(b, dict) or not (b.get("file") or b.get("logo")):
                    errs.append(f"moment {i}: svaki stubić traži file (lice) ili logo — da se zna čiji je")
            for s in sets:
                if len(s.get("values") or []) != len(bars):
                    errs.append(f"moment {i}: pillars skup '{s.get('label', '')}' ima {len(s.get('values') or [])} vrednosti za {len(bars)} stubića")
        if k == "scene":
            ids = [a.get("id") for a in d.get("actors") or [] if isinstance(a, dict)]
            for a in d.get("actors") or []:
                if not isinstance(a, dict) or not a.get("id") or not (a.get("file") or a.get("icon") or a.get("text")):
                    errs.append(f"moment {i}: svaki glumac scene traži id i file | icon | text")
                elif a.get("icon") and a["icon"] not in ICONS:
                    errs.append(f"moment {i}: nepoznata ikonica '{a['icon']}'")
            DOS = ("move", "clone", "cycle", "tag", "stamp", "dim", "focus", "swap", "exit")
            for b in d.get("beats") or []:
                if b.get("do") not in DOS:
                    errs.append(f"moment {i}: scene beat 'do' je {' | '.join(DOS)} (dobijeno {b.get('do')!r})")
                if b.get("target") and b["target"] not in ids:
                    errs.append(f"moment {i}: scene beat cilja nepostojećeg glumca '{b['target']}'")
                if b.get("do") in ("move", "clone", "cycle", "dim", "focus", "swap", "exit") and not b.get("target"):
                    errs.append(f"moment {i}: scene beat '{b.get('do')}' traži target")
                if b.get("do") == "cycle" and not any(x.get("do") == "clone" and x.get("target") == b.get("target") for x in d.get("beats") or []):
                    errs.append(f"moment {i}: 'cycle' vrti kopije — prvo 'clone' istog glumca")
        if k == "app":
            errs += _app_errors(i, d, job)
        if k == "faceoff":
            sides = d.get("sides") or []
            if len(sides) != 2:
                errs.append(f"moment {i}: faceoff ima tačno 2 strane (sides) — obe u kadru istovremeno")
            for j, s in enumerate(sides):
                if not isinstance(s, dict) or not s.get("file"):
                    errs.append(f"moment {i}: faceoff strana {j + 1} traži file (prava slika osobe/proizvoda)")
                elif set(s) - {"file", "name", "logo", "values"}:
                    errs.append(f"moment {i}: faceoff strana {j + 1}: nepoznata polja {sorted(set(s) - {'file', 'name', 'logo', 'values'})}")
                for v in (s.get("values") or []) if isinstance(s, dict) else []:
                    if not isinstance(v, dict) or not v.get("text"):
                        errs.append(f"moment {i}: faceoff vrednost traži {{text, at}} (npr. \"$4.2M\" na reč)")
        def files_in(n):
            if isinstance(n, dict):
                if isinstance(n.get("file"), str):
                    yield n["file"]
                for key, v in n.items():
                    if key in ("logo", "image", "avatar") and isinstance(v, str) and k in ("news", "post") and "." in v:
                        yield v
                    yield from files_in(v)
            elif isinstance(n, list):
                for v in n:
                    yield from files_in(v)
        if k == "post" and d.get("platform") not in ("x", "reddit", "linkedin", "threads"):
            errs.append(f"moment {i} (post): platform mora biti x | reddit | linkedin | threads")
        if k in ("timeline", "quote", "network", "dossier", "lowerthird", "compare", "map", "breaking", "trend", "ranking", "date"):
            errs += _story_errors(i, k, d, job)
        if k in ("logo", "screenshot", "news", "photo", "post", "search", "faceoff", "pillars", "scene", "flow", "stat", "notify",
                 "timeline", "quote", "network", "dossier", "compare", "map", "ranking"):
            from .assets import nfc, prepare
            man = prepare(job)
            for f in files_in(d):
                m = man.get(nfc(f))
                if m is None:
                    errs.append(f"moment {i}: fajl '{f}' ne postoji u {assets_dir(job)}")
                elif m["kind"] != "image":
                    errs.append(f"moment {i}: '{f}' nije slika ({m.get('error') or m['kind']})")
            if k == "logo" and not d.get("file") and not d.get("logos"):
                errs.append(f"moment {i} (logo): potreban je data.file ili data.logos")
        if k == "screenshot" and d.get("tour") is not None:
            tour = d["tour"]
            names = {str(m.get("text", "")).lower() for m in d.get("marks") or [] if isinstance(m, dict)}
            if not isinstance(tour, list) or not (2 <= len(tour) <= 6):
                errs.append(f"moment {i} (screenshot tour): 2 do 6 tačaka [{{mark|rect|all, at}}]")
            else:
                for x in tour:
                    if not isinstance(x, dict) or not x.get("at"):
                        errs.append(f"moment {i} (tour): svaka tačka ima 'at' (reč koja imenuje deo ekrana)"); continue
                    if not (x.get("all") or isinstance(x.get("rect"), dict) or str(x.get("mark", "")).lower() in names):
                        errs.append(f"moment {i} (tour): tačka mora biti 'all': true, 'rect' {{x,y,w,h}} ili 'mark' iz marks "
                                    "(ccc shot … --mark \"<tekst>\")")
        if k == "screenshot":
            hl = d.get("highlight") if isinstance(d.get("highlight"), dict) else {}
            if any(key in hl for key in ("x", "y", "w", "h")) or d.get("focus"):
                errs.append(f"moment {i} (screenshot): ručne koordinate isticanja/fokusa nisu dozvoljene (seku tekst) — "
                            "uzmi ih iz stranice: ccc shot --find \"<fraza>\" (fokus) i --mark \"<ime/cifra>\" (oznake)")
            if d.get("highlight") and not d.get("marks") and not d.get("tour") and job is not None:
                # isticanje bez nađenog dela (PLAN §29.34, rare-meta-ads-2: --find nije našao frazu → stranica je u sceni
                # 2 i 4 odletela gore levo, sitna i isečena): bez fokusa nema čega da se istakne
                from .web import sources as _srcs
                from .assets import nfc as _nfc
                ws0 = _srcs(job).get(_nfc(str(d.get("file")))) or {}
                if ws0.get("kind") == "screenshot" and not ws0.get("rect"):
                    errs.append(f"moment {i} (screenshot): highlight bez nađenog dela ('{ws0.get('find') or ''}' nije nađen pri "
                                "snimanju) — izbaci highlight (cela stranica) ili snimi ponovo sa frazom koja postoji na stranici")
            stp = d.get("stamp")
            if stp is not None and not (isinstance(stp, dict) and 1 <= len(_t(stp)) <= 14):
                errs.append(f"moment {i} (screenshot): stamp je {{text (≤ 14 znakova, npr. \"LEAKED\"), at, tone}}")
            if d.get("marks"):
                from .web import sources
                src = sources(job).get(str(d["file"])) or {}
                got = {str(x.get("text", "")).lower(): x for x in src.get("marks") or []}
                main = src.get("rect")
                for mk in d["marks"]:
                    x = got.get(str((mk or {}).get("text", "")).lower())
                    if not x:
                        errs.append(f"moment {i} (screenshot): oznaka \"{(mk or {}).get('text')}\" nije snimljena — "
                                    f"ponovi ccc shot sa --mark \"{(mk or {}).get('text')}\"")
                    elif main and x.get("rect"):
                        r = x["rect"]
                        inside = (r["x"] >= main["x"] - 8 and r["y"] >= main["y"] - 8 and r["x"] + r["w"] <= main["x"] + main["w"] + 8
                                  and r["y"] + r["h"] <= main["y"] + main["h"] + 8)
                        if not inside:
                            errs.append(f"moment {i} (screenshot): oznaka \"{mk.get('text')}\" je van istaknutog dela (mali/zatamnjen "
                                        "element) — označi frazu iz naslova/istaknutog dela ili je izostavi")
        if k == "spotlight":
            from .assets import nfc, prepare
            man = prepare(job)
            m = man.get(nfc(str(d.get("file"))))
            if m is None or m["kind"] not in ("image", "video"):
                errs.append(f"moment {i} (spotlight): '{d.get('file')}' ne postoji ili nije slika/snimak")
            lg = d.get("logo")
            if lg is not None and not (isinstance(lg, dict) and (man.get(nfc(str(lg.get("file")))) or {}).get("kind") == "image"):
                errs.append(f"moment {i} (spotlight): logo je {{\"file\": \"web-logo-….png\", \"at\": \"wID\"}}")
            if len(str(d.get("title") if isinstance(d.get("title"), str) else (d.get("title") or {}).get("text", ""))) > 26:
                errs.append(f"moment {i} (spotlight): naslov ≤ 26 znakova — kratak i upadljiv")
        if k == "mediatext":
            from .assets import nfc, prepare
            m = prepare(job).get(nfc(str(d.get("file"))))
            if m is None:
                errs.append(f"moment {i}: fajl '{d.get('file')}' ne postoji u {assets_dir(job)}")
            elif m["kind"] not in ("image", "video"):
                errs.append(f"moment {i}: '{d.get('file')}' nije slika ni snimak ({m.get('error') or m['kind']})")
            if not (1 <= len(d.get("lines") or []) <= 4):
                errs.append(f"moment {i} (mediatext): 1–4 rečenice u lines")
            if d.get("side") not in (None, "left", "right"):
                errs.append(f"moment {i} (mediatext): side je left | right")
            # Slika se NIKAD ne seče (recenzija test v1, s16): okvir medija je 430×560 (uspravan). Široka slika bez
            # lica ili sa 2+ lica (kolaž, dva kadra) bi bila presečena → oblik se bira prema slici (pun prikaz, photo, image).
            man = prepare(job)
            for x in [d] + [y for y in (d.get("more") or []) if isinstance(y, dict)]:
                mm = man.get(nfc(str(x.get("file"))))
                if x is not d and mm is None:
                    errs.append(f"moment {i} (mediatext): more → fajl '{x.get('file')}' ne postoji")
                    continue
                if not mm or mm["kind"] != "image" or not mm.get("w") or not mm.get("h") or "logo" in str(x.get("file")):
                    continue
                ar = mm["w"] / mm["h"]
                off = max(ar / (430 / 560), (430 / 560) / ar)
                fc = mm.get("face") or {}
                if off > 1.6 and (not fc or fc.get("n", 1) >= 2):
                    errs.append(f"moment {i} (mediatext): '{x.get('file')}' ({mm['w']}×{mm['h']}) bi bio isečen u uskom okviru"
                                + (" — na slici su 2+ lica (kolaž)" if fc else " — nema lica za centriranje")
                                + "; izaberi oblik prema slici (spotlight/photo/image ceo) ili drugu sliku")
        if k == "montage":
            from .assets import nfc, prepare
            man = prepare(job)
            its = d.get("items") or []
            if not (3 <= len(its) <= 8):
                errs.append(f"moment {i} (montage): 3 do 8 kadrova (pravi rezultati: objave, brojke, snimci)")
            for x in its:
                if not isinstance(x, dict) or not x.get("file"):
                    errs.append(f"moment {i} (montage): svaki kadar je {{\"file\", \"at\"?}}"); continue
                if (man.get(nfc(x["file"])) or {}).get("kind") not in ("image", "video"):
                    errs.append(f"moment {i} (montage): '{x['file']}' ne postoji ili nije slika/snimak")
        if k == "posts":
            from .assets import nfc, prepare
            man = prepare(job)
            its = d.get("items") or []
            if not (2 <= len(its) <= 3):
                errs.append(f"moment {i} (posts): 2–3 objave")
            for x in its:
                if not isinstance(x, dict):
                    errs.append(f"moment {i} (posts): svaka objava je objekat"); continue
                if x.get("file"):
                    if (man.get(nfc(x["file"])) or {}).get("kind") != "image":
                        errs.append(f"moment {i} (posts): '{x['file']}' ne postoji ili nije slika")
                elif x.get("platform") not in ("x", "reddit", "linkedin", "threads") or not x.get("text"):
                    errs.append(f"moment {i} (posts): objava treba file, ili platform (x|reddit|linkedin|threads) + text")
        if k in ("image", "video") and d.get("file"):
            from .assets import nfc, prepare
            m = prepare(job).get(nfc(d["file"]))
            if m is None:
                errs.append(f"moment {i}: fajl '{d['file']}' ne postoji u {assets_dir(job)}")
            elif m["kind"] == "error":
                errs.append(f"moment {i}: '{d['file']}' ne može da se koristi ({m['error']}) — reci klijentu")
            elif m["kind"] != k:
                errs.append(f"moment {i}: '{d['file']}' je {m['kind']}, a ne {k} — promeni \"kind\"")
            elif k == "video" and d.get("start") and float(d["start"]) >= m.get("duration", 0):
                errs.append(f"moment {i}: start {d['start']}s je posle kraja klipa ({m.get('duration')}s)")
    return errs


def publish_assets(job, items: list[dict]) -> None:
    """Pripremljene (_ready) verzije fajlova iz plana → remotion/public/jobs/<ime>/assets + putanje za render."""
    from .assets import prepare
    if not any(json.dumps(it.get("data") or {}).count('"file"') or (it.get("data") or {}).get("logo") for it in items):
        return
    man = prepare(job)
    dst = job.public / "assets"
    dst.mkdir(parents=True, exist_ok=True)
    from .assets import nfc

    from .web import sources as web_sources
    srcs = web_sources(job)

    def attach(node: dict, f: str) -> dict | None:
        """Fajl → pripremljena verzija u public/ + putanja i dimenzije na tom čvoru plana."""
        m = man.get(nfc(f))
        ws = srcs.get(nfc(f))
        if ws:  # pravi asset sa interneta: domen za okvir pregledača; nađen deo stranice = podrazumevani fokus
            node.setdefault("url", ws.get("url"))
            if ws.get("crop"):  # isečen element (npr. objava) → lebdeća kartica, ne prozor
                node["cropped"] = True
            f = (m or {}).get("w", 0) / ws["w"] if ws.get("w") and m and m.get("w") else 1.0
            if ws.get("rect") and "focus" not in node and ws.get("kind") == "screenshot":
                # koordinate su u originalnom screenshotu; pripremljena slika može biti smanjena (≤ 2000 px)
                node["focus"] = {k2: round(v * f) for k2, v in ws["rect"].items() if isinstance(v, (int, float))}
            if isinstance(node.get("marks"), list):  # izgovorene fraze → tačni pravougaonici sa stranice
                found = {str(x.get("text", "")).lower(): x for x in ws.get("marks") or [] if x.get("rect")}
                for mk in node["marks"]:
                    x = found.get(str(mk.get("text", "")).lower())
                    if x:
                        mk["rect"] = {k2: round(v * f) for k2, v in x["rect"].items()}
                        mk["lines"] = [{k2: round(v * f) for k2, v in q.items()} for q in x.get("lines") or []] or [mk["rect"]]
                        if isinstance(x.get("block"), dict):  # rečenica oko oznake: redovi koji ostaju puni (principles.md 96)
                            mk["block"] = {k2: (round(v * f) if k2 in ("x", "y", "w", "h", "lh") else v) for k2, v in x["block"].items()}
        if not m or m["kind"] == "error":
            return None
        for key in ("ready", "last"):
            if m.get(key):
                src, out = assets_dir(job) / "_ready" / m[key], dst / m[key]
                if not out.exists() or out.stat().st_size != src.stat().st_size:
                    shutil.copy2(src, out)
                node["src" if key == "ready" else "last"] = job.public_rel(f"assets/{m[key]}")
        node["clipDur"] = m.get("duration")
        node["mkind"] = m["kind"]  # image | video (medij + tekst bira prikaz)
        node["alpha"] = m["kind"] == "image" and m["ready"].endswith(".png")  # providna slika → bez okvira
        node["w"], node["h"] = m.get("w"), m.get("h")
        for key in ("edge", "edgeUniform", "edgeSides", "dark", "face"):  # način prikaza (pun/stapanje/prozor), tamni logo → beo
            if key in m:
                node[key] = m[key]
        hl_rect = node.get("focus") if isinstance(node.get("focus"), dict) else None
        if hl_rect and m.get("ready") and "dimBg" not in node:  # isticanje: boja pozadine oko istaknutog dela
            from .assets import around_color
            c = around_color(assets_dir(job) / "_ready" / m["ready"], hl_rect)
            if c:
                node["dimBg"] = c
            else:
                node["lift"] = True  # pozadina oko dela nije jednobojna → stranica zamućena, deo izlazi kao kartica
        return m

    def walk(n):
        if isinstance(n, dict):
            if isinstance(n.get("file"), str):
                attach(n, n["file"])
            for key in ("logo", "image", "avatar"):  # news/post: "logo"/"image"/"avatar" kao ime fajla
                if isinstance(n.get(key), str) and ("headline" in n or "platform" in n) and n[key].startswith(("web-", "")) \
                        and "." in n[key]:
                    n[key] = {"file": n[key]}
            for v in list(n.values()):
                walk(v)
        elif isinstance(n, list):
            for v in n:
                walk(v)

    for it in items:
        walk(it.get("data") or {})
        d = it.get("data") or {}
        if d.get("src"):  # image/video: putanje i na samom momentu (Media)
            it["src"], it["last"] = d["src"], d.get("last")


SWEEP_GAP = 12.0  # s — "light sweep" je naglasak, ne efekat na svakom vizualu: najviše jedan na ~12 s
SWEEP_KINDS = ("stat", "week", "versus", "steps", "chart", "flow", "image", "video")  # "payoff" momenti


def mark_sweeps(items: list[dict]) -> None:
    """Gde ide light sweep: otvaranje + ručno označeni (`"sweep": true` u planu) + po potrebi payoff momenti,
    uvek razmaknuti bar SWEEP_GAP. Ostali momenti ga nemaju."""
    last = -1e9
    for i, it in enumerate(items):
        want = i == 0 or it.get("sweep") is True or (it["kind"] in SWEEP_KINDS and it.get("sweep") is not False)
        if want and it["start"] - last >= SWEEP_GAP and (i == 0 or it.get("sweep") is True or it["end"] - it["start"] >= 1.8):
            it["data"]["sweep"] = True
            last = it["start"]


FIRST_NOW = {"notify": ("items",), "posts": ("items",), "payments": ("items",), "app": ("notifications", "emails")}


def first_now(items: list[dict]) -> None:
    """Prvi deo je na ekranu od prvog frejma momenta (22.12.2026: posle tvrdog reza je gornja polovina bila prazna dok
    prva notifikacija, mejl ili objava ne stigne na svoju reč). Menja se podatak, ne šablon, pa i zvuk (sfx.py) ide
    zajedno sa slikom. Ako nešto već stoji (deo bez takta), ne menja se ništa."""
    for it in items:
        d = it.get("data") or {}
        if it["start"] < 0.01 or (it["kind"] == "app" and d.get("app") not in ("iphone", "gmail")) or "compose" in d:
            continue
        for key in FIRST_NOW.get(it["kind"], ()):
            rows = [x for x in d.get(key) or [] if isinstance(x, dict)]
            if rows and all(isinstance(x.get("atT"), (int, float)) for x in rows):
                min(rows, key=lambda x: x["atT"])["atT"] = 0.0


def render_spec(job, p: dict) -> dict | None:
    """Prop za Remotion (Split Screen; Dynamic Edit dobija i scene, karticu i pozornice — dynamic.py)."""
    kind = (p.get("layout") or {}).get("type")
    if kind not in ("split", "dynamic"):
        return None
    items, _ = timeline(p)
    extra = {}
    if kind == "dynamic":
        from .dynamic import render_spec as dyn_spec
        extra = dyn_spec(p, items)
        items = extra.pop("items")
    for it in items:  # CTA komentar: polje za unos je podrazumevani izgled (principles.md 80, odluka d16)
        if it["kind"] == "comment" and not (it.get("data") or {}).get("look"):
            it["data"]["look"] = "field"
        if it.get("swap"):  # zamena u istom okviru (principles.md 78): šablon bez izlaza/ulaza, bljesak
            it["data"]["swap"] = True
    first_now(items)
    publish_assets(job, items)
    from .captions import DEFAULT_ACCENT
    accent = (p.get("choices") or {}).get("color") or p.get("caption_accent") or DEFAULT_ACCENT
    style = (p.get("choices") or {}).get("top_style") or "dark"
    if items and items[0]["start"] < 0.5:
        items[0]["data"]["hero"] = True  # otvaranje: veći, bogatiji vizual (TopHalf.tsx)
    mark_sweeps(items)
    from .scenes import dress
    dress(job, p, items)
    from .ideas import BLEND, style_of
    blend = BLEND.get(style_of(job, p))
    return {"style": style, "accent": accent, "items": items, **({"blend": blend} if blend else {}), **extra}


def describe(p: dict, job=None) -> str:
    items, problems = timeline(p)
    words = {w["id"]: w["text"] for w in p["words"]}
    lines = []
    for i, it in enumerate(items, 1):
        d = it.get("data") or {}
        def t(x):
            return x if isinstance(x, str) else (x.get("text") or x.get("label") or x.get("title") or "")
        parts = d.get("items") or d.get("nodes") or d.get("words") or d.get("messages") or []
        if d.get("left"):
            parts = [d["left"], d["right"]]
        if d.get("sides"):  # faceoff: "Ime (vrednosti) VS Ime (vrednosti)"
            parts = [{"text": f"{s.get('name', '')} ({' → '.join(v.get('text', '') for v in s.get('values') or [])})"}
                     for s in d["sides"]]
        what = (d.get("file") or d.get("value") or d.get("line1") or d.get("text") or d.get("label") or
                " · ".join(t(x) for x in parts))
        beats = []

        def walk(n):
            if isinstance(n, dict):
                if "atT" in n:
                    beats.append(f"{it['start'] + n['atT']:.1f}")
                for v in n.values():
                    walk(v)
            elif isinstance(n, list):
                for v in n:
                    walk(v)
        walk(d)
        what += f"  [taktovi: {', '.join(beats)}s]" if beats else ""
        sc = f"S{it.get('scene', '?')} " if (p.get("layout") or {}).get("type") == "dynamic" else ""
        lines.append(f"{i:2d}. {it['start']:6.2f}–{it['end']:6.2f}s  {sc}{it['kind']:7s} od {it['from']} '{words.get(it['from'], '?')}'  · {what}")
    story, dyn = [], []
    shown = [it for it in items if it["kind"] != "talk"]  # Dynamic: "talk" nije vizual (samo govornik)
    if job is not None:
        from .story import story_warnings
        opening = items[0] if items and items[0]["kind"] == "talk" else None
        story = story_warnings(job, p, shown, opening) if shown else []
    if (p.get("layout") or {}).get("type") == "dynamic":
        from .dynamic import problems as dyn_problems
        dyn = [f"! [{sev}] {msg}" for sev, msg in dyn_problems(p, items)]
    from .planner import report as plan_report  # faza 5: tip videa, ciljni brojevi, okidači, paket klijenta
    dyn += [f"! [{sev}] {msg}" for sev, msg in plan_report(p, items)]
    return "\n".join(lines + [f"! [must] {x}" for x in problems] + dyn
                     + [f"! [{severity(x)}] {x}" for x in warnings(shown)] + [f"! [{story_severity(x)}] {x}" for x in story])


# [must] = mora da se popravi pre build-a (čitljivost, tajming, prazan kadar); [aim] = cilj koji zavisi od materijala
# (pravi materijal %, raznovrsnost, portreti…) — najviše 2 kruga ispravki, pa objasniti u rezimeu (QA 0.8.0, P0:
# "popravi svaki !" je vodilo u beskonačne ispravke ili u ignorisanje svega).
EMPTY_MAX = 0.5  # s — vlasnik (transformer v1 s08): nikad prazan kadar duži od pola sekunde
MUST_MARKERS = ("je na ekranu", "pre kraja", "prvi deo se pojavljuje", "prazan kadar", "izbačen", "van momenta", "ne postoji",
                "nema reči", "prazn", "fokus screenshot-a")


APPS = ("claude", "chatgpt", "notion", "sheets", "instagram", "iphone", "gmail", "n8n", "zapier", "make", "web",
        "gemini", "perplexity", "midjourney", "slack", "calendar", "stripe", "shopify", "google",
        "terminal", "cursor", "vscode", "canva", "capcut", "ads", "ytstudio", "tiktok",
        # faza B: aplikacije kao podaci (remotion/src/components/AppSpec.tsx) + custom = bilo koji alat
        "copilot", "grok", "deepseek", "metaai", "lechat", "outlook", "hubspot", "linear",
        "gumroad", "kajabi", "paypal", "analytics", "beehiiv", "custom")
SPEC_CHAT = ("copilot", "grok", "deepseek", "metaai", "lechat")
SPEC_LIST = ("outlook", "hubspot", "linear")
SPEC_DASH = ("gumroad", "kajabi", "paypal", "analytics", "beehiiv")
SPEC_COLS = {"outlook": ("from", "subject", "time"), "hubspot": ("name", "stage", "amount"), "linear": ("id", "title", "status")}
APP_MENU = {  # isto kao MENU_DEFAULT u remotion/src/components/AppUI.tsx (ostale aplikacije: meni samo sa svojim items)
    "claude": ["Add files or photos", "Take a screenshot", "Add to project", "Use a skill"],
    "chatgpt": ["Add photos & files", "Create image", "Deep research", "Agent mode"],
    "notion": ["Text", "Heading 1", "To-do list", "Table", "Ask AI"],
    "sheets": ["Add-ons", "Macros", "Apps Script"],
}
IG_SCREENS = ("profile", "insights", "inbox", "stories", "story", "reel", "dm")
APP_ICONS = {"instagram", "gmail", "stripe", "shopify", "calendar", "messages", "whatsapp", "slack", "paypal", "sheets",
             "notion", "openai", "chatgpt", "claude", "webhook", "typeform", "calendly", "hubspot", "zoom", "tiktok", "youtube",
             "linkedin", "x", "discord", "airtable", "schedule", "cron", "code", "filter", "if", "ai", "agent", "email", "mail",
             "database", "crm"}  # isto kao APP_ICON_NAMES u remotion/src/components/appIcons.tsx


def _app_anchor_names(app: str, d: dict) -> set[str]:
    """Imenovani delovi aplikacije na koje ciljaju kamera (zoom.to) i kursor/dodir (cursor.to) — isto kao anchors() u skinu."""
    if app == "claude":
        return {"window", "rail", "main", "greeting", "input", "plus", "toggle", "model", "mic", "send", "chat"}
    if app == "chatgpt":
        return {"window", "rail", "main", "greeting", "input", "plus", "mic", "send", "model", "chat"}
    if app == "notion":
        return {"window", "sidebar", "page", "title", "blocks", "input"}
    if app == "sheets":
        return {"window", "title", "menubar", "toolbar", "formula", "grid", "input"} | {f"{c}{r}" for c in "ABCDE" for r in range(1, 9)}
    if app == "instagram":
        sc = d.get("screen") or "profile"
        if sc == "insights":
            return {"header", "period", "metric", "value", "chart", "rows"} | {f"row{j}" for j in range(len(d.get("rows") or []))}
        if sc == "inbox":
            return {"header", "search", "requests", "list", "input"} | {f"row{j}" for j in range(8)}
        if sc == "stories":
            return {"header", "tray", "feed", "you"} | {f"story{j}" for j in range(6)}
        if sc == "story":
            return {"header", "media", "sticker", "seen", "sheet", "input"}
        if sc == "reel":
            return {"media", "rail", "likes", "caption", "center"}
        if sc == "dm":
            return {"header", "thread", "input"} | {f"msg{j}" for j in range(8)}
        return {"header", "avatar", "stats", "posts", "followers", "following", "bio", "button", "grid", "profile"} | {f"tile{j}" for j in range(9)}
    if app == "iphone":
        return {"clock", "list"} | {f"n{j}" for j in range(5)}
    if app == "gmail":
        return {"compose", "inbox", "search", "list", "sidebar", "draft", "input", "send", "toast", "main"} | {f"row{j}" for j in range(8)}
    if app in ("n8n", "zapier", "make"):
        return {"canvas", "title", "flow"} | {f"node{j}" for j in range(len(d.get("nodes") or []))}
    if app == "gemini":
        return {"window", "rail", "main", "greeting", "input", "plus", "mic", "send", "model", "chat"}
    if app == "perplexity":
        return {"window", "rail", "logo", "input", "send", "question", "sources", "answer"} | {f"src{j}" for j in range(min(4, len(d.get("sources") or [])))}
    if app == "midjourney":
        return {"window", "input", "send", "grid"} | {f"tile{j}" for j in range(4)}
    if app == "slack":
        return {"window", "sidebar", "channel", "list", "input", "send"} | {f"msg{j}" for j in range(len(d.get("messages") or []))}
    if app == "calendar":
        return {"window", "header", "week"} | {f"day{j}" for j in range(5)} | {f"ev{j}" for j in range(len(d.get("events") or []))}
    if app in ("stripe", "shopify"):
        return {"window", "sidebar", "metric", "value", "chart", "list"} | {f"row{j}" for j in range(5)}
    if app == "google":
        if d.get("screen") == "home":  # samo pretraga: logo + polje + predlozi (forbes 0:55)
            return {"window", "logo", "search", "input", "suggest"} | {f"sug{j}" for j in range(min(5, len(d.get("suggest") or [])))}
        return {"window", "search", "input", "overview", "results"} | {f"res{j}" for j in range(len(d.get("results") or []))}
    if app == "terminal":
        return {"window", "lines", "input", "send", "header"} | {f"line{j}" for j in range(len(d.get("lines") or []))}
    if app in ("cursor", "vscode"):
        n = len(d.get("code") or []) + len(d.get("add") or [])
        return {"window", "tree", "editor", "chat", "input", "send"} | ({"diff"} if d.get("add") else set()) | {f"line{j}" for j in range(n)}
    if app == "canva":
        return {"window", "toolbar", "canvas", "share", "magic", "variants"}
    if app == "capcut":
        return {"window", "preview", "timeline", "captions", "track0", "track1", "track2"}
    if app == "ads":
        return {"window", "metrics", "table", "spent", "results", "roas"} | {f"row{j}" for j in range(len(d.get("campaigns") or []))}
    if app == "ytstudio":
        return {"window", "metrics", "chart", "list", "m0", "m1", "m2", "row0", "row1", "row2"}
    if app == "tiktok":
        return {"video", "likes", "comments", "share", "caption", "drawer", "rail"}
    kind = d.get("type") if app == "custom" else ("chat" if app in SPEC_CHAT else "list" if app in SPEC_LIST else "dashboard" if app in SPEC_DASH else None)
    if kind == "chat":
        return {"window", "rail", "main", "greeting", "input", "plus", "mic", "send", "model", "chat"}
    if kind == "list":
        return {"window", "sidebar", "header", "button", "list"} | {f"row{j}" for j in range(8)}
    if kind == "dashboard":
        return {"window", "sidebar", "metric", "value", "chart", "list"} | {f"row{j}" for j in range(5)}
    if app == "web":
        return {"page", "bar", "focus"} | {f"mark{j}" for j in range(len(d.get("marks") or []))} \
            | {_t(m).lower() for m in d.get("marks") or []}
    return set()


def _app_errors(i: int, d: dict, job=None) -> list[str]:
    """Oblik `app` momenta: poznata aplikacija, stavka menija postoji, kamera/kursor ciljaju postojeće delove,
    podaci svake aplikacije potpuni (faza 1: instagram / iphone / gmail / n8n·zapier·make / web)."""
    errs = []
    app = d.get("app")
    if app not in APPS:
        return [f"moment {i} (app): app mora biti {' | '.join(APPS)} (dobijeno {app!r})"]
    menu = d.get("menu") if isinstance(d.get("menu"), dict) else None
    if menu and app not in APP_MENU and not menu.get("items"):
        errs.append(f"moment {i} (app): {app} nema podrazumevani meni — daj menu.items")
    items = [_t(x) for x in (menu.get("items") or APP_MENU.get(app, []))] if menu else []
    names = _app_anchor_names(app, d) | {"menu", "top", "window"}
    if menu and menu.get("highlight"):
        h = _t(menu["highlight"]).lower()
        if h not in [x.lower() for x in items]:
            errs.append(f"moment {i} (app): menu.highlight \"{_t(menu['highlight'])}\" nije među stavkama menija {items} — "
                        "dodaj ga u menu.items (tačan tekst kao u aplikaciji)")
        names.add("item")
    if menu and len(items) > 6:
        errs.append(f"moment {i} (app): meni ima {len(items)} stavki (najviše 6 staje i čita se)")
    card = d.get("card") if isinstance(d.get("card"), dict) else None
    if card:
        names.add("card")
        if not _t(card.get("title")):
            errs.append(f"moment {i} (app): card traži title (ime skill-a / dokumenta)")
        if len(card.get("steps") or []) > 6:
            errs.append(f"moment {i} (app): kartica ima najviše 6 koraka")
    tabs = d.get("tabs") or []
    if len(tabs) > 4:
        errs.append(f"moment {i} (app): najviše 4 taba")
    if tabs and app in ("instagram", "iphone"):
        errs.append(f"moment {i} (app): {app} je telefon — tabovi pregledača ne postoje")
    names |= {f"tab{j}" for j in range(len(tabs))}
    for z in d.get("zoom") or []:
        if isinstance(z, dict) and str(z.get("to")) not in names:
            errs.append(f"moment {i} (app): zoom.to \"{z.get('to')}\" ne postoji (za {app}: {', '.join(sorted(names))})")
    for c in d.get("cursor") or []:
        to = c.get("to") if isinstance(c, dict) else None
        if not isinstance(to, dict) and str(to) not in names:
            errs.append(f"moment {i} (app): cursor.to \"{to}\" ne postoji (za {app}: {', '.join(sorted(names))})")
    if len(d.get("notes") or []) > 3:
        errs.append(f"moment {i} (app): najviše 3 beleške (notes) po momentu")
    if d.get("send") and not d.get("input"):
        errs.append(f"moment {i} (app): send bez input-a — šta se šalje?")
    # --- podaci po aplikaciji
    if app == "instagram":
        sc = d.get("screen") or "profile"
        if sc not in IG_SCREENS:
            errs.append(f"moment {i} (app): instagram screen mora biti {' | '.join(IG_SCREENS)}")
        if sc == "insights" and not isinstance(d.get("metric"), dict):
            errs.append(f"moment {i} (app): instagram insights traži metric {{label, value, from, at, delta}} — broj koji raste")
        if sc == "inbox":
            th = d.get("threads") or []
            if not th:
                errs.append(f"moment {i} (app): instagram inbox traži threads [{{name, text, at}}] — poruke koje stižu")
            if len(th) > 8:
                errs.append(f"moment {i} (app): inbox prikazuje najviše 8 razgovora")
            for x in th:
                if not (isinstance(x, dict) and _t(x.get("name")) and _t(x.get("text"))):
                    errs.append(f"moment {i} (app): svaki thread traži name + text")
                    break
        if sc == "stories" and not (d.get("stories") or []):
            errs.append(f"moment {i} (app): instagram stories traži stories [{{name, avatar?, seen?, at?}}] — tuđe priče u redu")
        if sc == "stories" and len(d.get("stories") or []) > 5:
            errs.append(f"moment {i} (app): red priča prikazuje najviše 5 tuđih priča")
        if sc == "story" and not (d.get("media") or d.get("sticker") or d.get("viewers") or d.get("sheet")):
            errs.append(f"moment {i} (app): instagram story traži bar media, sticker, viewers ili sheet — šta se vidi u priči")
        if sc == "story" and d.get("sheet") and not ((d["sheet"] or {}).get("rows") if isinstance(d["sheet"], dict) else None):
            errs.append(f"moment {i} (app): story sheet traži rows [{{name, note, at}}] — ko je gledao")
        if sc == "reel" and not (d.get("media") and (d.get("likes") or d.get("like") or d.get("views"))):
            errs.append(f"moment {i} (app): instagram reel traži media + likes/like/views — šta se dešava na reelu")
        if sc == "dm":
            ms = d.get("messages") or []
            if not ms or not all(isinstance(m, dict) and _t(m.get("text")) and m.get("from") in ("them", "you") for m in ms):
                errs.append(f"moment {i} (app): instagram dm traži messages [{{from: them|you, text, at, auto?}}]")
            if len(ms) > 8:
                errs.append(f"moment {i} (app): dm prikazuje najviše 8 poruka")
        if sc == "profile" and not _t(d.get("handle")):
            errs.append(f"moment {i} (app): instagram profile traži handle (korisničko ime)")
        if len(d.get("grid") or []) > 9:
            errs.append(f"moment {i} (app): grid ima najviše 9 polja")
    if app == "iphone":
        ns = d.get("notifications") or []
        if not 1 <= len(ns) <= 6:
            errs.append(f"moment {i} (app): iphone traži 1–6 notifications [{{app, title, body, at}}]")
        for x in ns:
            if not (isinstance(x, dict) and _t(x.get("title"))):
                errs.append(f"moment {i} (app): svaka notifikacija traži title (i body)")
                break
    if app == "gmail":
        em = d.get("emails") or []
        if len(em) > 8:
            errs.append(f"moment {i} (app): gmail prikazuje najviše 8 mejlova")
        for x in em:
            if not (isinstance(x, dict) and _t(x.get("from")) and _t(x.get("subject"))):
                errs.append(f"moment {i} (app): svaki mejl traži from + subject")
                break
        if d.get("input") and not d.get("compose"):
            errs.append(f"moment {i} (app): gmail input se kuca u Compose — dodaj compose {{at, to, subject}}")
    if app in ("n8n", "zapier", "make"):
        ns = d.get("nodes") or []
        if not 2 <= len(ns) <= 6:
            errs.append(f"moment {i} (app): {app} traži 2–6 nodes [{{app, label, at}}] (okidač pa koraci)")
        for x in ns:
            if not (isinstance(x, dict) and _t(x.get("label"))):
                errs.append(f"moment {i} (app): svaki čvor traži label")
                break
    if app == "perplexity" and len(d.get("sources") or []) > 4:
        errs.append(f"moment {i} (app): perplexity prikazuje najviše 4 izvora")
    if app == "midjourney":
        if not (d.get("send") or d.get("generate")):
            errs.append(f"moment {i} (app): midjourney traži send (posle input-a) ili generate {{at}} — kad slike počnu da se razvijaju")
        if len(d.get("images") or []) > 4:
            errs.append(f"moment {i} (app): midjourney ima 4 slike")
        up = d.get("upscale")
        if isinstance(up, dict) and not 0 <= int(up.get("index", 0) or 0) <= 3:
            errs.append(f"moment {i} (app): upscale.index je 0–3")
    if app == "slack":
        if not (d.get("messages") or d.get("input")):
            errs.append(f"moment {i} (app): slack traži messages [{{name, text, at}}] ili input (poruka koja se kuca)")
        for x in d.get("messages") or []:
            if not (isinstance(x, dict) and _t(x.get("name")) and _t(x.get("text"))):
                errs.append(f"moment {i} (app): svaka slack poruka traži name + text")
                break
    if app == "calendar":
        evs = d.get("events") or []
        if not evs:
            errs.append(f"moment {i} (app): calendar traži events [{{title, day, start, end, at}}] (pon–pet, 9–17 h)")
        for x in evs:
            if not (isinstance(x, dict) and _t(x.get("title"))):
                errs.append(f"moment {i} (app): svaki događaj traži title")
                break
        if len(evs) > 12:
            errs.append(f"moment {i} (app): najviše 12 događaja u nedelji (čitljivost)")
    if app in ("stripe", "shopify"):
        if not isinstance(d.get("metric"), dict) and not d.get("payments"):
            errs.append(f"moment {i} (app): {app} traži metric {{label, value, start, at}} i/ili payments [{{amount, customer, at}}]")
        if len(d.get("payments") or []) > 5:
            errs.append(f"moment {i} (app): {app} prikazuje najviše 5 uplata/porudžbina")
    if app == "google":
        if not (d.get("input") or d.get("query")):
            errs.append(f"moment {i} (app): google traži input (upit koji se kuca) ili query")
        if len(d.get("results") or []) > 3:
            errs.append(f"moment {i} (app): google prikazuje najviše 3 rezultata (krupno i čitljivo)")
        if d.get("screen") not in (None, "home", "results"):
            errs.append(f"moment {i} (app): google screen je home (samo polje + predlozi) ili results")
        if len(d.get("suggest") or []) > 5:
            errs.append(f"moment {i} (app): google prikazuje najviše 5 predloga")
    if app == "terminal":
        ls = d.get("lines") or []
        if not ls and not d.get("input"):
            errs.append(f"moment {i} (app): terminal traži lines [{{text, kind, at}}] (kind: cmd | out | ok | err | claude | tool) ili input")
        for x in ls:
            if isinstance(x, dict) and x.get("kind") not in (None, "cmd", "out", "ok", "err", "claude", "tool", "prompt"):
                errs.append(f"moment {i} (app): terminal kind \"{x.get('kind')}\" ne postoji (cmd | out | ok | err | claude | tool)")
                break
    if app in ("cursor", "vscode"):
        if not (d.get("code") or d.get("add")):
            errs.append(f"moment {i} (app): {app} traži code (postojeće linije) i/ili add [{{text, at}}] (linije koje se dopisuju)")
        if len(d.get("code") or []) + len(d.get("add") or []) > 14:
            errs.append(f"moment {i} (app): editor prikazuje najviše 14 linija koda (čitljivost)")
    if app == "canva" and not d.get("elements"):
        errs.append(f"moment {i} (app): canva traži elements [{{text | file, at}}] (prvi tekst = naslov dizajna)")
    if app == "capcut" and not (d.get("captions") or d.get("cuts")):
        errs.append(f"moment {i} (app): capcut traži captions {{at, text}} i/ili cuts [{{at}}]")
    if app == "ads":
        cs = d.get("campaigns") or []
        if not cs:
            errs.append(f"moment {i} (app): ads traži campaigns [{{name, results, cost, roas, at, tone, off}}]")
        if len(cs) > 5:
            errs.append(f"moment {i} (app): ads prikazuje najviše 5 kampanja")
    if app == "ytstudio" and len(d.get("metrics") or []) > 3:
        errs.append(f"moment {i} (app): ytstudio ima 3 metrike (Views, Watch time, Subscribers)")
    if app == "tiktok" and len(d.get("comments") or []) > 4:
        errs.append(f"moment {i} (app): tiktok fioka prikazuje najviše 4 komentara")
    if app == "custom":
        b = d.get("brand") if isinstance(d.get("brand"), dict) else {}
        if not _t(b.get("name")):
            errs.append(f"moment {i} (app): custom traži brand {{name, color, logo: {{file}}}} — ime alata (logo iz `ccc logo` kad postoji)")
        if b.get("color") and not re.match(r"^#[0-9a-fA-F]{6}$", str(b.get("color"))):
            errs.append(f"moment {i} (app): brand.color mora biti hex (#RRGGBB)")
        if d.get("type") not in ("chat", "list", "dashboard"):
            errs.append(f"moment {i} (app): custom type mora biti chat | list | dashboard (AI asistent / inbox-CRM-zadaci / prihod-pretplatnici)")
        if isinstance(b.get("logo"), str):
            errs.append(f"moment {i} (app): brand.logo je objekat {{\"file\": \"web-logo-….png\"}}")
    kind = d.get("type") if app == "custom" else ("list" if app in SPEC_LIST else "dashboard" if app in SPEC_DASH else None)
    if kind == "list":
        rows = d.get("rows") or []
        if not rows:
            errs.append(f"moment {i} (app): {app} traži rows [{{…, at, tone}}] — redovi koji stižu na reč")
        if len(rows) > 7:
            errs.append(f"moment {i} (app): lista prikazuje najviše 7 redova")
        keys = SPEC_COLS.get(app) or tuple(str((c.get("key") if isinstance(c, dict) else c)) for c in d.get("columns") or []) or ("name", "status", "time")
        for r in rows:
            if isinstance(r, dict) and not any(_t(r.get(k)) for k in keys):
                errs.append(f"moment {i} (app): red u listi nema nijedno polje od {list(keys)}")
                break
    if kind == "dashboard":
        if not isinstance(d.get("metric"), dict) and not (d.get("payments") or d.get("rows")):
            errs.append(f"moment {i} (app): {app} traži metric {{label, value, start, at}} i/ili payments [{{amount, customer, at}}]")
        if len(d.get("payments") or d.get("rows") or []) > 5:
            errs.append(f"moment {i} (app): dashboard prikazuje najviše 5 redova")
    if app == "web":
        if not d.get("file"):
            errs.append(f"moment {i} (app): web traži file — screenshot stranice iz `ccc shot` (sa --mark za fraze koje se klikću/ističu)")
        elif job is not None:
            from .web import sources as _src
            from .assets import nfc
            ws = _src(job).get(nfc(str(d["file"])))
            if not ws or ws.get("kind") != "screenshot":
                errs.append(f"moment {i} (app): web file '{d['file']}' nije screenshot iz `ccc shot`")
            else:
                found = {str(m.get("text", "")).lower() for m in ws.get("marks") or [] if m.get("rect")}
                for m in d.get("marks") or []:
                    if _t(m).lower() not in found:
                        errs.append(f"moment {i} (app): web mark \"{_t(m)}\" nije snimljen na stranici — ccc shot … --mark \"{_t(m)}\"")
    return errs


def _story_errors(i: int, k: str, d: dict, job=None) -> list[str]:
    """Priča i ljudi (faza 1): oblik podataka — broj delova, veze ka postojećim licima, citat koji se ističe postoji u citatu."""
    errs: list[str] = []
    if k == "timeline":
        ev = d.get("events") or []
        if not 2 <= len(ev) <= 5:
            errs.append(f"moment {i} (timeline): 2–5 events [{{year | date, label, file, at}}]")
        for x in ev:
            if not (isinstance(x, dict) and _t(x.get("label") or x.get("text")) and (x.get("year") or x.get("date"))):
                errs.append(f"moment {i} (timeline): svaki event traži year (ili date) + label")
                break
    if k == "quote":
        q = str(d.get("text") or "")
        if len(q) > 160:
            errs.append(f"moment {i} (quote): citat ima {len(q)} znakova (najviše 160) — pokaži glavnu rečenicu citata (sa … ako je skraćen)")
        for h in d.get("highlight") or []:
            if _t(h) and _t(h).lower() not in q.lower():
                errs.append(f"moment {i} (quote): highlight \"{_t(h)}\" nije deo citata — isticanje samo tačnih reči iz citata")
        if not d.get("name"):
            errs.append(f"moment {i} (quote): citat traži name (ko je to rekao) — i file (njegov portret) kad postoji")
    if k == "network":
        ppl = d.get("people") or []
        if not 2 <= len(ppl) <= 4:
            errs.append(f"moment {i} (network): 2–4 people [{{file, name, role, at}}]")
        for x in ppl:
            if not (isinstance(x, dict) and _t(x.get("name"))):
                errs.append(f"moment {i} (network): svaka osoba traži name")
                break
        for l in d.get("links") or []:
            try:
                ab = l.get("between") if isinstance(l, dict) else None
                ok = isinstance(ab, list) and len(ab) == 2 and all(0 <= int(x) < len(ppl) for x in ab) and int(ab[0]) != int(ab[1])
            except (TypeError, ValueError):
                ok = False
            if not ok:
                errs.append(f"moment {i} (network): link traži between: [osoba, osoba] — brojevi osoba (0–{len(ppl) - 1}), različiti")
                break
    if k == "dossier":
        if len(d.get("facts") or []) > 4:
            errs.append(f"moment {i} (dossier): najviše 4 činjenice")
        if not d.get("file"):
            errs.append(f"moment {i} (dossier): dosije traži file (pravi portret osobe)")
    if k == "compare":
        for side in ("before", "after"):
            v = d.get(side)
            if not (isinstance(v, dict) and v.get("file")):
                errs.append(f"moment {i} (compare): {side} traži {{file, label}} (pravi snimak tada / sada)")
    if k == "map":
        pins = d.get("pins") or []
        if not 1 <= len(pins) <= 8:
            errs.append(f"moment {i} (map): 1–8 pins [{{lat, lon, label, at}}]")
        for x in pins:
            try:
                ok = isinstance(x, dict) and -60 <= float(x.get("lat")) <= 85 and -180 <= float(x.get("lon")) <= 180
            except (TypeError, ValueError):
                ok = False
            if not ok:
                errs.append(f"moment {i} (map): svaki pin traži lat (−60…85) i lon (−180…180) kao brojeve — koordinate mesta iz izvora")
                break
        for l in d.get("lines") or []:
            ab = l.get("between") if isinstance(l, dict) else None
            if not (isinstance(ab, list) and len(ab) == 2 and all(isinstance(v, int) and 0 <= v < len(pins) for v in ab) and ab[0] != ab[1]):
                errs.append(f"moment {i} (map): line traži between: [pin, pin] (brojevi pinova 0–{len(pins) - 1})")
                break
        if d.get("zoom") is not None and not (isinstance(d.get("zoom"), (int, float)) and 4 <= d["zoom"] <= 360):
            errs.append(f"moment {i} (map): zoom = širina pogleda u stepenima (4–360; grad ~6, država ~25, kontinent ~70, svet 360)")
    if k == "breaking":
        if len(str(d.get("headline") or "")) > 90:
            errs.append(f"moment {i} (breaking): naslov najviše 90 znakova (tačan naslov vesti, skraćen sa …)")
    if k == "trend":
        pts = d.get("points") or []
        if not 3 <= len(pts) <= 24:
            errs.append(f"moment {i} (trend): 3–24 points [{{value, label}}] — prave vrednosti iz izvora")
        for e in d.get("events") or []:
            if not (isinstance(e, dict) and isinstance(e.get("index"), int) and 0 <= e["index"] < len(pts) and _t(e.get("label"))):
                errs.append(f"moment {i} (trend): event traži index (tačka 0–{len(pts) - 1}) + label")
                break
        if len(d.get("events") or []) > 3:
            errs.append(f"moment {i} (trend): najviše 3 događaja na grafiku")
    if k == "ranking":
        its = d.get("items") or []
        if not 3 <= len(its) <= 5:
            errs.append(f"moment {i} (ranking): 3–5 items [{{file, name, value, at}}]")
        for x in its:
            if not (isinstance(x, dict) and _t(x.get("name")) and str(x.get("value") or "")):
                errs.append(f"moment {i} (ranking): svaki red traži name + value")
                break
    if k == "date":
        ds = d.get("dates") or []
        if not 1 <= len(ds) <= 3:
            errs.append(f"moment {i} (date): 1–3 dates [{{text, at}}] (\"March 2024\" → \"Today\")")
        for x in ds:
            if len(_t(x)) > 18:
                errs.append(f"moment {i} (date): datum \"{_t(x)}\" je predug (najviše 18 znakova: \"March 2024\", \"6 months later\")")
                break
    if k == "lowerthird":
        if not d.get("file"):
            errs.append(f"moment {i} (lowerthird): traži file — pravi snimak ili foto osobe")
        elif job is not None:
            from .assets import nfc, prepare
            m = prepare(job).get(nfc(str(d["file"])))
            if m is None:
                errs.append(f"moment {i}: fajl '{d['file']}' ne postoji u {assets_dir(job)}")
            elif m["kind"] == "video" and d.get("start") and float(d["start"]) >= m.get("duration", 0):
                errs.append(f"moment {i}: start {d['start']}s je posle kraja klipa ({m.get('duration')}s)")
    return errs


STORY_MUST = ("fokus screenshot-a", "ikonica je glavni vizual")  # priča/smisao je inače [aim]; ovo se ne isporučuje (principles.md 51)


def story_severity(msg: str) -> str:
    return "must" if any(m in msg for m in STORY_MUST) else "aim"


def severity(msg: str) -> str:
    return "must" if any(m in msg for m in MUST_MARKERS) else "aim"


LIST_FIELDS = ("items", "nodes", "words", "bars", "sets", "actors", "beats", "lines", "rows", "messages", "sides",
               "logos", "more", "marks", "values", "highlight", "x", "display", "tones")


def _types(plan: dict) -> list[str]:
    """Tipovi polja koje šabloni koriste bez provere: `from`/`at` su id reči (tekst), liste su liste, brojevi brojevi."""
    errs: list[str] = []
    items = plan.get("items")
    if not isinstance(items, list):
        return ["plan mora imati listu 'items'"]

    def walk(n, path):
        if isinstance(n, dict):
            for key, v in n.items():
                here = f"{path}.{key}"
                if key in ("from", "at") and not isinstance(v, str):
                    errs.append(f"{here}: mora biti id reči kao tekst (npr. \"w42\"), a ne {type(v).__name__}")
                elif key in LIST_FIELDS and key not in ("highlight", "x") and v is not None and not isinstance(v, list) \
                        and not (key == "rows" and isinstance(v, int)):  # resource: rows = broj praznih redova je OK
                    errs.append(f"{here}: mora biti lista")
                elif key in ("text", "label", "name", "title", "line1", "line2", "kicker") and v is not None \
                        and not isinstance(v, (str, dict)):
                    errs.append(f"{here}: mora biti tekst (npr. \"$4.2M\"), a ne {type(v).__name__}")
                elif key in ("n", "size", "x", "y", "rx", "ry", "scale", "speed", "cols", "gap", "aspect") \
                        and (".actors[" in here or ".beats[" in here) and v is not None and not isinstance(v, (int, float)):
                    # samo položaji u sceni (chart koristi x = lista oznaka, y = naziv ose — 0.8.1 ih je odbijao)
                    errs.append(f"{here}: mora biti broj")
                walk(v, here)
        elif isinstance(n, list):
            for j, v in enumerate(n):
                walk(v, f"{path}[{j}]")

    for i, it in enumerate(items, 1):
        if not isinstance(it, dict):
            errs.append(f"moment {i}: mora biti objekat {{from, kind, why, data}}")
            continue
        walk(it, f"moment {i}")
        d = it.get("data") or {}
        if it.get("kind") == "pillars":
            for s_ in d.get("sets") or []:
                if isinstance(s_, dict) and any(not isinstance(v, (int, float)) or v < 0 for v in s_.get("values") or []):
                    errs.append(f"moment {i} (pillars): values su brojevi ≥ 0 (visine stubića); tekst ide u display")
        if it.get("kind") == "scene":
            for b in d.get("beats") or []:
                nn = b.get("n") if isinstance(b, dict) else None
                if isinstance(b, dict) and b.get("do") == "clone" and isinstance(nn, (int, float)) and not 2 <= nn <= 24:
                    errs.append(f"moment {i} (scene): clone n je broj 2–24 (više kopija ne staje na ekran)")
            for a_ in d.get("actors") or []:
                ax, ay = (a_.get("x"), a_.get("y")) if isinstance(a_, dict) else (None, None)
                ax = ax if isinstance(ax, (int, float)) else 540
                ay = ay if isinstance(ay, (int, float)) else 480
                if isinstance(a_, dict) and (not 0 <= ax <= 1080 or not 120 <= ay <= 900):
                    errs.append(f"moment {i} (scene): glumac '{a_.get('id')}' je van pozornice (x 0–1080, y 120–900)")
        errs += _lengths(i, it.get("kind"), d if isinstance(d, dict) else {})
    return errs[:20]


def _t(x) -> str:
    return x if isinstance(x, str) else str(x.get("text") or x.get("label") or "") if isinstance(x, dict) else ""


def _lengths(i: int, kind, d: dict) -> list[str]:
    """Najduži tekst koji šablon još čita: auto-fit ga smanjuje do ~60%, duži postaje sitan (QA 0.8.0, P1-23)."""
    out = []

    def cap(txt: str, mx: int, what: str):
        if len(txt) > mx:
            out.append(f"moment {i} ({kind}): {what} \"{txt[:40]}…\" ima {len(txt)} znakova (najviše {mx}) — skrati; "
                       "ceo izgovor je već u titlu")
    if kind == "faceoff":
        for s_ in d.get("sides") or []:
            if isinstance(s_, dict):
                cap(_t(s_.get("name")), 28, "ime")
                for v in s_.get("values") or []:
                    cap(_t(v), 26, "vrednost")
                    if isinstance(v, dict):
                        cap(_t(v.get("label")), 40, "natpis")
    elif kind == "pillars":
        for b in d.get("bars") or []:
            if isinstance(b, dict):
                cap(_t(b.get("name")), 22, "ime stubića")
        for s_ in d.get("sets") or []:
            if isinstance(s_, dict):
                cap(_t(s_.get("label")), 60, "natpis skupa")
                cap(_t(s_.get("note")), 44, "note")
                for x in s_.get("display") or []:
                    cap(_t(x), 10, "prikaz vrednosti")
    elif kind == "resource":
        cap(_t(d.get("title")), 60, "naslov")
        cap(_t(d.get("sub")), 90, "podnaslov")
        cap(_t(d.get("badge")), 28, "badge")
        for r in d.get("rows") if isinstance(d.get("rows"), list) else []:
            cap(_t(r), 70, "red")
    elif kind == "app":
        m = d.get("menu") if isinstance(d.get("menu"), dict) else {}
        for x in m.get("items") or []:
            cap(_t(x), 26, "stavka menija")
        cap(_t(d.get("input")), 70, "kucani tekst")
        cap(_t(d.get("reply")), 140, "odgovor")
        for n in d.get("notes") or []:
            cap(_t(n), 42, "beleška")
        c = d.get("card") if isinstance(d.get("card"), dict) else {}
        cap(_t(c.get("title")), 30, "naslov kartice")
        for st in c.get("steps") or []:
            cap(_t(st), 30, "korak")
        for tb in d.get("tabs") or []:
            cap(_t(tb), 18, "tab")
        for x in d.get("threads") or []:
            if isinstance(x, dict):
                cap(_t(x.get("name")), 24, "ime u inbox-u")
                cap(_t(x.get("text")), 44, "poruka u inbox-u")
        for x in d.get("notifications") or []:
            if isinstance(x, dict):
                cap(_t(x.get("title")), 32, "naslov notifikacije")
                cap(_t(x.get("body")), 80, "tekst notifikacije")
        for x in d.get("emails") or []:
            if isinstance(x, dict):
                cap(_t(x.get("from")), 22, "pošiljalac")
                cap(_t(x.get("subject")) + " " + _t(x.get("snippet")), 70, "naslov + početak mejla")
        for x in d.get("nodes") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label")), 22 if d.get("app") != "zapier" else 36, "čvor")
        for x in d.get("rows") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label")), 26, "red")
        cap(_t(d.get("bio")), 120, "bio")
        for x in d.get("messages") or []:
            if isinstance(x, dict):
                cap(_t(x.get("text")), 60, "slack poruka")
        for x in d.get("events") or []:
            if isinstance(x, dict):
                cap(_t(x.get("title")), 20, "događaj")
        for x in d.get("results") or []:
            if isinstance(x, dict):
                cap(_t(x.get("title")), 60, "naslov rezultata")
                cap(_t(x.get("snippet")), 80, "opis rezultata")
        for x in d.get("sources") or []:
            if isinstance(x, dict):
                cap(_t(x.get("title")), 44, "izvor")
        if isinstance(d.get("overview"), dict):
            cap(_t(d["overview"]), 180, "AI Overview")
        for x in d.get("lines") or []:
            cap(_t(x), 60, "linija terminala")
        for x in (d.get("code") or []) + (d.get("add") or []):
            cap(_t(x), 52, "linija koda")
        for x in d.get("campaigns") or []:
            if isinstance(x, dict):
                cap(_t(x.get("name")), 34, "ime kampanje")
        for x in d.get("comments") or []:
            if isinstance(x, dict):
                cap(_t(x.get("text")), 70, "komentar")
        cap(_t(d.get("caption")), 90, "opis videa")
    elif kind == "timeline":
        for x in d.get("events") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label") or x.get("text")), 46, "opis događaja")
                cap(str(x.get("year") or x.get("date") or ""), 12, "godina/datum")
    elif kind == "network":
        for x in d.get("people") or []:
            if isinstance(x, dict):
                cap(_t(x.get("name")), 20, "ime")
                cap(_t(x.get("role")), 24, "uloga")
        for x in d.get("links") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label")), 18, "oznaka veze")
    elif kind == "dossier":
        for x in d.get("facts") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label")), 26, "oznaka činjenice")
                cap(str(x.get("value") or ""), 20, "vrednost")
    elif kind == "map":
        for x in d.get("pins") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label")), 22, "oznaka pina")
    elif kind == "breaking":
        cap(str(d.get("ticker") or ""), 120, "traka")
    elif kind == "trend":
        for x in d.get("events") or []:
            if isinstance(x, dict):
                cap(_t(x.get("label")), 22, "oznaka događaja")
    elif kind == "ranking":
        for x in d.get("items") or []:
            if isinstance(x, dict):
                cap(_t(x.get("name")), 22, "ime")
                cap(str(x.get("value") or ""), 10, "vrednost")
    elif kind == "lowerthird":
        cap(_t(d.get("name")), 26, "ime")
        cap(" · ".join(filter(None, [_t(d.get("sub")), _t(d.get("place"))])), 44, "uloga · mesto")
    elif kind == "scene":
        for b in d.get("beats") or []:
            if isinstance(b, dict) and b.get("do") in ("tag", "stamp"):
                cap(_t(b.get("text")), 30, b["do"])
        for a_ in d.get("actors") or []:
            if isinstance(a_, dict) and isinstance(a_.get("text"), str):
                cap(a_["text"], 60, "tekst glumca")
    return out


def _merge(base, over):
    """Duboko spajanje: `over` menja samo ono što navodi (callback: ista kartica, jedna promena stanja)."""
    if isinstance(base, dict) and isinstance(over, dict):
        out = dict(base)
        for k, v in over.items():
            out[k] = _merge(base.get(k), v)
        return out
    return over


def expand_callbacks(plan: dict) -> None:
    """`"callback": "w…"` (principles.md 79, odluka d12): moment je kopija ranijeg momenta koji počinje na toj reči
    (ista vrsta, scena i podaci); njegov `data` menja samo ono što navodi (npr. upaljen korak, veći broj). Bez novog
    `at`-a za stare takte: delovi koji su već bili na ekranu su odmah tu (callback, ne ponovno građenje)."""
    items = plan.get("items") or []
    by_from = {}
    for it in items:
        ref = it.get("callback")
        if isinstance(ref, str) and ref in by_from:
            src = by_from[ref]
            base = json.loads(json.dumps(src.get("data") or {}))

            def strip_at(n):  # stari takti: odmah prisutni (bez ponovnog ulaza na reč iz ranijeg dela videa)
                if isinstance(n, dict):
                    n.pop("at", None)
                    for v in n.values():
                        strip_at(v)
                elif isinstance(n, list):
                    for v in n:
                        strip_at(v)
            strip_at(base)
            new = it.get("data") or {}
            # broj koji se promenio broji od stare vrednosti ka novoj (ista kartica, novo stanje)
            if "value" in new and base.get("value") and new["value"] != base["value"]:
                new = {**new, "from": base["value"]}
            fb, fn = base.get("followers"), new.get("followers")
            if fn and fb:
                vb = fb.get("value") if isinstance(fb, dict) else fb
                vn = fn.get("value") if isinstance(fn, dict) else fn
                if vb and vn and vb != vn:
                    new = {**new, "followers": {**(fn if isinstance(fn, dict) else {"value": fn}), "from": vb}}
            it["data"] = _merge(base, new)
            it.setdefault("kind", src.get("kind"))
            it.setdefault("scene", src.get("scene"))
            it.setdefault("why", f"callback: ista kartica kao od {ref}")
            it["callback"] = True
        by_from[it.get("from")] = it


def save_plan(job, p: dict, path: Path, fallback: bool = False) -> None:
    """Proveri oblik plana i sačuvaj ga; vremenske probleme (prekratko, izbačena reč) prikazuje `describe`.
    fallback (CCC 28.11.: montaža se nikad ne zaustavlja): momenti koje provera odbija postaju govornik sam (Dynamic
    `talk`) ili ih nosi prethodni moment (Split), pa se plan uvek sačuva."""
    try:
        plan = json.loads(Path(path).read_text())
    except FileNotFoundError:
        raise SystemExit(f"Plan nije sačuvan: fajl {path} ne postoji")
    except json.JSONDecodeError as err:
        raise SystemExit(f"Plan nije sačuvan: neispravan JSON ({err})")
    expand_callbacks(plan)
    errs = _types(plan) or validate_plan(plan, job)
    for _ in range(4 if fallback else 0):
        if not errs:
            break
        bad = sorted({int(m.group(1)) for e in errs for m in [re.search(r"moment (\d+)", e)] if m}, reverse=True)
        if not bad:
            break
        items = plan.get("items") or []
        for n in bad:
            if 1 <= n <= len(items):
                it = items[n - 1]
                print(f"! fallback: moment {n} ({it.get('kind')}, od {it.get('from')}) nije prošao proveru → "
                      + ("govornik sam" if "scene" in it else "nosi ga prethodni moment"))
                if "scene" in it and n > 1:
                    items[n - 1] = {"from": it.get("from"), "scene": 1, "kind": "talk", "why": "fallback: moment nije prošao proveru"}
                elif n > 1 or len(items) > 1:
                    items.pop(n - 1)
        errs = _types(plan) or validate_plan(plan, job)
    if not errs:
        # Probni prolaz na KOPIJI pre čuvanja: plan koji prođe proveru oblika, a ruši timeline/describe, ranije se
        # sačuvao pa je svaka sledeća komanda (visuals, stills, build) pucala dok se ne postavi novi (QA 0.8.0, P0).
        import copy
        q = copy.deepcopy(p)
        q["visuals"] = {"items": copy.deepcopy(plan["items"])}
        try:
            describe(q, None)
        except Exception as err:  # noqa: BLE001
            errs = [f"plan ne može da se prikaže ({type(err).__name__}: {err}) — proveri tipove polja (from/at = id reči "
                    "kao tekst, liste kao liste, tekstovi kao tekst)"]
    if errs:
        raise SystemExit("Plan nije sačuvan:\n" + "\n".join(f"  ✗ {x}" for x in errs)
                         + ("" if fallback else "\n  (posle 2 odbijena pokušaja: isti plan sa --fallback; moment koji ne prolazi "
                                                 "postaje govornik sam i montaža ide dalje)"))
    p["visuals"] = {"items": plan["items"], **({"idea": plan["idea"]} if isinstance(plan.get("idea"), dict) else {})}
