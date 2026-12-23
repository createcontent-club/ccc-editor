"""Formati — glavni meni (CCC Editing Style Menu) i pravila svakog formata.

Svaki format kaže samo dve stvari:
  1. ŠTA PREUZIMA IZ BASIC-A (`from_basic`) i sa kojim pravilima;
  2. ŠTA JE SAMO NJEGOVO (`own`) — elementi koje gradimo posebno za taj format.

Pravila za element iz Basic-a (hook, captions, camera):
  • izostavljen ključ      → isto kao u Basic-u (klijent bira sve što bira i u Basic-u)
  • False                  → element ne postoji u ovom formatu (npr. nema hooka)
  • {"styles": [...]}      → klijent bira samo među ovim stilovima
  • {"positions": ["above"]}, {"modes": ["static"]} … → jedna vrednost = zaključano, klijent to ne bira
  • {"optional": False}    → (hook) hook je obavezan, nema "No text hook"
  • {"modes": ["chill"]}   → (pacing) fast = tesni rezovi, chill = malo više vazduha; jedna vrednost = zaključano
  • {"choices": ["ccc"]}   → (font) set fontova za titlove + hook (engine/ccc/fonts.py); jedna vrednost = zaključano
Sečenje (tight cuts) i zvuk (-14 LUFS) uvek važe — to je CCC standard za svaki format.

Primer novog formata:
    fmt("talking-points", "Talking Points", "…", status="soon",
        from_basic={"hook": {"positions": ["above"], "optional": False},
                    "captions": {"styles": ["karaoke", "minimal"]},
                    "camera": {"modes": ["static"]}},
        own=["numbered points on screen"])

Status: "ready" = radi i klijent ga bira; "soon" = kartica "Coming soon" u meniju (ne može se izabrati).
"""
from __future__ import annotations

import re

import os

from .fonts import IDS as FONT_IDS, SETS as FONT_SETS

HOOK_STYLES = ["box", "serif", "color", "stack", "paper", "noir", "glass", "card"]
CARD_HOOKS = ["paper", "noir", "glass", "card"]  # hook na kartici (22.12.): radi na liniji podele, pa ga imaju svi formati
# Par teksta za stil vizuala (CCC 22.12.): kad klijent izabere Visual style a ne izabere tekst
TEXT_PAIR = {"editorial": ("paper", "paper"), "interface": ("card", "card"), "classic": ("glass", "glass")}
DEFAULT_STYLE = "editorial"
HOOK_POSITIONS = ["below", "above"]
# Koliko hook stoji (CCC 30.11.): "start" = do kraja prve rečenice (~3.4 s, CCC standard), "full" = ceo video.
# Samo Basic: u Split-u titlovi posle hooka stoje na njegovom mestu, u Dynamic-u se scene menjaju.
HOOK_DURATIONS = ["start", "full"]
FORMAT_ONLY = {"hook.positions": ["line", "auto"]}  # vrednosti koje Basic ne nudi, ali format sme da zaključa
DEV = bool(os.environ.get("CCC_DEV"))       # razvoj: "soon" formati se mogu editovati (klijenti ne)
CAPTION_STYLES = ["clean", "karaoke", "box", "minimal", "paper", "glass", "card"]
CAMERA_MODES = ["zoom", "static"]
EXPLAINER_STYLES = ("simple", "detailed")  # Visual Explainer (explainer.py)
VISUAL_LAYOUTS = ("split", "dynamic")  # formati sa planom vizuala (visuals.py)
PACING_MODES = ["fast", "chill"]

BASIC = {
    "hook": {"styles": HOOK_STYLES, "positions": HOOK_POSITIONS, "durations": HOOK_DURATIONS, "optional": True},
    "captions": {"styles": CAPTION_STYLES},
    "camera": {"modes": CAMERA_MODES},
    "font": {"choices": FONT_IDS},
    "pacing": {"modes": PACING_MODES},
}

# Imena za klijenta (engleski) — za "Set by this format" i izveštaje.
NAMES = {
    "hook.styles": {"box": "TikTok Box hook", "serif": "Editorial Serif hook", "color": "Color Block hook",
                    "stack": "Stacked hook", "paper": "Paper hook", "noir": "Glass Serif hook",
                    "glass": "Glass hook", "card": "Card hook"},
    "hook.positions": {"below": "hook below the captions", "above": "hook above your head",
                       "line": "hook on the split line, then captions there",
                       "auto": "hook placed by the opening scene"},
    "hook.durations": {"start": "hook only at the start", "full": "hook stays the whole video"},
    "captions.styles": {"clean": "Clean captions", "karaoke": "Karaoke captions", "box": "Box Fill captions",
                        "minimal": "Minimal captions", "paper": "Paper captions", "glass": "Glass captions",
                        "card": "Card captions"},
    "camera.modes": {"zoom": "zoom on jump cuts", "static": "static camera"},
    "font.choices": {k: f"{v['name']} font" for k, v in FONT_SETS.items()},
    "pacing.modes": {"fast": "fast-paced cuts", "chill": "chill pacing"},
}


def fmt(id: str, title: str, tagline: str, *, status: str = "soon", from_basic: dict | None = None,
        own: list[str] | None = None, includes: list[str] | None = None, layout: str = "full", dev: bool = False, best: str = "") -> dict:
    """Napravi format: Basic elementi sa pravilima ovog formata + njegovi sopstveni elementi."""
    rules = from_basic or {}
    unknown = set(rules) - set(BASIC)
    if unknown:
        raise ValueError(f"{id}: nepoznat Basic element {unknown} (postoje: {list(BASIC)})")
    elements: dict = {}
    for name, base in BASIC.items():
        rule = rules.get(name, {})
        if rule is False:
            continue
        el = dict(base)
        for k, v in rule.items():
            if k not in base:
                raise ValueError(f"{id}: {name}.{k} ne postoji (postoje: {list(base)})")
            if isinstance(base[k], list):
                ok = base[k] + FORMAT_ONLY.get(f"{name}.{k}", [])
                bad = set(v) - set(ok)
                if bad or not v:
                    raise ValueError(f"{id}: {name}.{k} = {v} — dozvoljeno: {ok}")
                v = [x for x in ok if x in v]  # redosled kao u Basic-u
            el[k] = v
        elements[name] = el
    return {"id": id, "title": title, "tagline": tagline, "status": status, "elements": elements,
            "own": own or [], "includes": includes or [], "layout": layout, "dev": dev, "best": best}


# ------------------------------------------------------------------ registar (redosled = redosled u meniju)
FORMATS: list[dict] = [
    fmt("basic", "Basic Edit",
        "Just you, edited the CCC way: tight cuts, a hook, captions and clean audio.",
        status="ready", best="stories, opinions, tips",
        includes=["Tight cuts", "Text hook", "Captions", "Camera zoom", "Clean audio"]),
    # Split Screen: 50/50 — sadržaj gore, govornik dole; hook prvih ~3 s na liniji podele,
    # pa na istom mestu titlovi (bez hooka titlovi od starta); kamera uvek statična; Editorial Serif hook samo u Basic-u
    # (ne uklapa se na liniju podele, CCC 15.11.); ostalo kao Basic.
    fmt("split-screen", "Split Screen",
        "You below, what you talk about above: designed visuals, real logos and your screenshots.",
        status="ready", best="apps, news, tutorials",
        from_basic={"hook": {"styles": ["box", "color", "stack", *CARD_HOOKS], "positions": ["line"], "durations": ["start"]},
                    "camera": {"modes": ["static"]}},
        own=["50/50 split: visuals on top, you below", "top half filled automatically (or with your files)"],
        includes=["50/50 split", "Animated visuals", "Real logos & headlines", "Your screenshots", "Captions"],
        layout="split"),
    # Dynamic Edit (PLAN §26): talking head kroz 3 scene (govornik + kartica, split, ceo ekran), hard cut između njih.
    # Hook prati otvaranje (scena 1 → ispod titla, scena 2 → na liniji), pa ga klijent ne bira; Serif kao u Split-u
    # (ne staje na liniju). Zum samo u sceni 1. Opcije vizuala kao Split Screen. "soon" dok se gradi (razvoj: CCC_DEV).
    fmt("dynamic", "Dynamic Edit",
        "A video that keeps moving: you on camera, split scenes and full-screen visuals.",
        best="fast reels, big claims, results",
        from_basic={"hook": {"styles": ["box", "color", "stack", *CARD_HOOKS], "positions": ["auto"], "durations": ["start"]}},
        own=["three scenes: you + card, split, full screen", "visuals filled automatically (or with your files)"],
        includes=["Scene changes", "Animated visuals", "Real logos & headlines", "Your screenshots", "Captions"],
        status="ready", layout="dynamic"),  # CCC 27.11.: dostupan klijentima od 0.25.0
    # Visual Explainer (PLAN §31, CCC 23.12.): video bez snimka, crta se uz glas. Prihvata i snimak samo glasa. Rez kao
    # svuda; hook, titl i kameru nema da bira (svaki stil ima svoj titl). Izbore proverava _validate_explainer.
    fmt("visual-explainer", "Visual Explainer",
        "Just your voice: we draw the whole video. Nobody on camera.",
        best="ideas, stories, how-to",
        from_basic={"hook": False, "captions": False, "camera": False, "font": False},
        own=["the whole picture is drawn to your voice", "captions built into the style"],
        includes=["Voice only", "Drawn for your words", "Simple or Detailed", "Light or dark", "Captions built in"],
        status="ready", layout="explainer"),
    # Sledeći formati: dok se grade stoje kao "soon" (kartica Coming soon); kad su gotovi → status="ready".
    fmt("tier-list", "Tier List",
        "Rank anything from S to F on screen while you talk. The format people can't help commenting on."),
]
BY_ID = {f["id"]: f for f in FORMATS}


def get(fid: str | None) -> dict:
    f = BY_ID.get(fid or "basic")
    if not f:
        raise ValueError(f"Unknown format: {fid}")
    return f


def fixed(f: dict) -> list[str]:
    """Šta je u ovom formatu zaključano (klijent ne bira) — rečenice za stranicu."""
    out = []
    if "hook" not in f["elements"]:
        out.append("no text hook")
    for el, key in (("hook", "styles"), ("hook", "positions"), ("captions", "styles"), ("camera", "modes"),
                    ("font", "choices"), ("pacing", "modes")):
        vals = f["elements"].get(el, {}).get(key)
        if vals and len(vals) == 1:
            out.append(NAMES[f"{el}.{key}"][vals[0]])
    return out


def menu() -> list[dict]:
    return [{k: f[k] for k in ("id", "title", "tagline", "status", "includes", "best", "layout")} for f in FORMATS if DEV or not f["dev"]]


CHOICE_KEYS = ("format", "hook_text", "hook_key", "hook_style", "hook_position", "hook_duration", "caption_style", "font", "color", "camera",
               "pacing", "visual_style", "visual_motion", "top_style", "web", "links", "assets", "sfx",
               "explainer_style", "explainer_font", "ending", "ending_word", "handle", "script", "wishes")


def carry_over(cur: dict, new_format: str) -> dict:
    """Promena formata: zadrži svaki izbor koji novi format dozvoljava (ranije su ostajali samo hook tekst i boja —
    QA 0.8.0, P1-32); ostalo se vraća na podrazumevano novog formata."""
    f = get(new_format)
    el = f["elements"]
    allowed = {
        "hook_style": (el.get("hook") or {}).get("styles", []), "hook_position": (el.get("hook") or {}).get("positions", []),
        "hook_duration": (el.get("hook") or {}).get("durations", []),
        "caption_style": (el.get("captions") or {}).get("styles", []), "camera": (el.get("camera") or {}).get("modes", []),
        "pacing": (el.get("pacing") or {}).get("modes", []), "font": (el.get("font") or {}).get("choices", []),
    }
    out = {"format": f["id"]}
    for k, v in cur.items():
        if k == "format":
            continue
        if k in allowed:
            if v in allowed[k]:
                out[k] = v
        elif k in ("top_style", "assets"):
            if f.get("layout") in (*VISUAL_LAYOUTS, "explainer"):
                out[k] = v
        elif k in ("explainer_style", "explainer_font", "ending", "ending_word", "handle", "script", "wishes"):
            if f.get("layout") == "explainer":
                out[k] = v
        elif k in ("visual_style", "visual_motion", "web", "links"):
            if f.get("layout") in VISUAL_LAYOUTS:
                out[k] = v
        elif k == "sfx":
            if f.get("layout") == "dynamic":
                out[k] = v
        elif k in ("hook_text", "hook_key") and el.get("hook") or k == "color":
            out[k] = v
    return out


def _validate_explainer(f: dict, d: dict) -> dict:
    """Visual Explainer: stil, svetlo/tamno, boja, font, tekst koji izgovara, kraj, nalog i želje. Sve ima podrazumevano."""
    from .captions import parse_color
    st = str(d.get("explainer_style") or "simple").lower()
    if st not in EXPLAINER_STYLES:
        raise ValueError("The style must be Simple or Detailed.")
    mode = d.get("top_style") or "light"
    if mode not in ("dark", "light"):
        raise ValueError("The look must be Light or Dark.")
    pacing = d.get("pacing") or "fast"
    if pacing not in PACING_MODES:
        raise ValueError("Pacing must be fast or chill.")
    end = str(d.get("ending") or "follow").lower()
    if end not in ("follow", "comment", "link", "none"):
        raise ValueError("The ending must be Follow, Comment, Link or None.")
    word = re.sub(r"\s+", " ", str(d.get("ending_word") or "")).strip().strip("\"'“”")
    if end == "comment" and not word:
        raise ValueError("Type the word people should comment.")
    if len(word) > 24:
        raise ValueError("That's too long for the last screen: keep it under 24 characters.")
    color = None
    if d.get("color"):
        try:
            color = parse_color(d["color"])
        except ValueError:
            raise ValueError("That color isn't valid. Use a hex like #FF5A1F.")
    font = re.sub(r"\s+", " ", str(d.get("explainer_font") or "")).strip()
    if font and not re.fullmatch(r"[A-Za-z0-9 .&'-]{2,40}", font):
        raise ValueError("Type just the font's name, the way Google Fonts writes it.")
    handle = str(d.get("handle") or "").strip()
    handle = re.sub(r"^(https?://)?(www\.)?instagram\.com/", "", handle, flags=re.I).strip("@/ ").split("/")[0].split("?")[0]
    if handle and not re.fullmatch(r"[A-Za-z0-9._]{1,30}", handle):
        raise ValueError("That Instagram name doesn't look right. Type it like @yourname.")
    out = {"format": f["id"], "explainer_style": st, "top_style": mode, "color": color, "pacing": pacing, "ending": end,
           "ending_word": word if end in ("comment", "link") else "", "hook_text": "", "caption_style": "clean", "font": "ccc", "camera": "static"}
    script, wishes = str(d.get("script") or "").strip()[:12000], str(d.get("wishes") or "").strip()[:1500]
    return {**out, **{k: v for k, v in (("explainer_font", font), ("handle", handle), ("script", script), ("wishes", wishes)) if v}}


def validate(d: dict) -> dict:
    """Izbori sa stranice (ili iz `ccc choices`) → čisti izbori za engine, po pravilima formata.
    ValueError sa porukom za klijenta (engleski)."""
    from .captions import parse_color
    f = get(d.get("format"))
    if f["status"] != "ready" and not DEV:
        raise ValueError(f"{f['title']} isn't available yet — it's coming soon.")
    if f.get("layout") == "explainer":
        return _validate_explainer(f, d)
    el = f["elements"]
    title = f["title"]

    def pick(value, allowed: list, what: str):
        """Izbor klijenta ili podrazumevano (prva dozvoljena); nedozvoljeno → jasna poruka."""
        value = value or allowed[0]
        if value not in allowed:
            if len(allowed) == 1:
                raise ValueError(f"{title} always uses {NAMES[what][allowed[0]]}.")
            raise ValueError(f"That option isn't available in {title}.")
        return value

    pair = TEXT_PAIR.get(str(d.get("visual_style") or "").lower(), TEXT_PAIR[DEFAULT_STYLE]) if f.get("layout") in VISUAL_LAYOUTS else None
    if pair:  # stil vizuala nosi svoj par teksta; klijentov izbor uvek ima prednost
        d = {**d, "hook_style": d.get("hook_style") or pair[0], "caption_style": d.get("caption_style") or pair[1]}
    hook = el.get("hook")
    text = (d.get("hook_text") or "").strip() if hook else ""
    hook_style = pos = dur = None
    if hook:
        if not text and not hook["optional"]:
            raise ValueError("This format needs a text hook — please type one.")
        if len(text) > 160:
            raise ValueError("The hook text is too long — keep it under 160 characters.")
        if text:
            if not d.get("hook_style") and len(hook["styles"]) > 1:
                raise ValueError("Please pick a hook style.")
            hook_style = pick(d.get("hook_style"), hook["styles"], "hook.styles")
        pos = pick(d.get("hook_position"), hook["positions"], "hook.positions")
        dur = pick(d.get("hook_duration"), hook["durations"], "hook.durations")

    caps = el["captions"]
    if not d.get("caption_style") and len(caps["styles"]) > 1:
        raise ValueError("Please pick a caption style.")
    cap = pick(d.get("caption_style"), caps["styles"], "captions.styles")

    cam = el.get("camera")
    camera = pick(d.get("camera"), cam["modes"], "camera.modes") if cam else "static"

    pac = el.get("pacing")
    pacing = pick(d.get("pacing"), pac["modes"], "pacing.modes") if pac else "fast"
    fnt = el.get("font")
    font = pick(d.get("font"), fnt["choices"], "font.choices") if fnt else "ccc"

    top_style, split_extra = None, {}
    if f.get("layout") in VISUAL_LAYOUTS:  # Split Screen / Dynamic: stil vizuala, pravi vizuali, linkovi
        top_style = d.get("top_style") or "light"
        if top_style not in ("dark", "light"):
            raise ValueError("Visuals must be Light or Dark.")
        # Pravi vizuali sa interneta (podrazumevano uključeno) + linkovi koje je klijent naveo (nivo 1 hijerarhije).
        w = d.get("web", True)
        web = not (w is False or str(w).strip().lower() in ("off", "no", "false", "0"))
        raw = d.get("links") or []
        if isinstance(raw, str):
            raw = re.split(r"[\s,]+", raw)
        links = [str(u).strip()[:500] for u in raw if str(u).strip()]
        links = [u if re.match(r"^https?://", u, re.I) else "https://" + u
                 if re.match(r"^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(/\S*)?$", u, re.I) else u for u in links]
        bad = [u for u in links if not re.match(r"^https?://[^\s.]+\.\S+$", u, re.I)]
        if bad:
            raise ValueError(f"That's not a full link: {bad[0][:60]} — paste the full link (copy it from the address bar)")
        # Stil vizuala koje Claude crta za ovaj video (ideas.py). „Surprise me” (auto) je izbačen 22.12. (CCC: random);
        # izbor bez stila ili stari "auto" ne staje, nego dobija Editorial
        vs, vm = str(d.get("visual_style") or "").lower(), str(d.get("visual_motion") or "punchy").lower()
        vs = DEFAULT_STYLE if vs in ("", "auto") else vs
        if vs not in TEXT_PAIR:
            raise ValueError("Visual style must be Editorial, Interface or Classic.")
        if vm not in ("calm", "punchy"):
            raise ValueError("Motion must be Calm or Punchy.")
        split_extra = {"visual_style": vs, "visual_motion": vm, "top_style": top_style, "web": web, "links": links[:20]}
    if f.get("layout") == "dynamic":
        # Zvučni efekti (PLAN §29.2): podrazumevano uključeni; klijent može da ih isključi u Style Menu-ju
        sv = d.get("sfx", "on")
        split_extra["sfx"] = "off" if sv is False or str(sv).strip().lower() in ("off", "no", "false", "0") else "on"

    color = None
    if d.get("color"):
        try:
            color = parse_color(d["color"])
        except ValueError:
            raise ValueError("That color isn't valid — use a hex like #FF5A1F.")
    return {"format": f["id"], "hook_text": text, "hook_style": hook_style, "hook_position": pos or "below",
            "hook_duration": dur or "start",
            "caption_style": cap, "font": font, "color": color, "camera": camera,
            "pacing": pacing, **({"hook_key": str(d["hook_key"]).strip()[:80]} if text and d.get("hook_key") else {}), **split_extra}
