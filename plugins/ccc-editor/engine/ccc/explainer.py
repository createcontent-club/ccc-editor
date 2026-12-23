"""Visual Explainer: glas → video bez snimka (PLAN §31, CCC 23.12.). Dva stila iz dva CCC skilla:
  simple    jedna linija koja postaje svaka scena i jednostavne figure (remotion/src/explainer/simple)
  detailed  kartice, grafikoni i pravi materijal, primer koji se prati kroz video (remotion/src/explainer/detailed)

Glas prolazi isti rez kao svaki drugi video (početak, kraj, pauze, loši pokušaji). Crtež se vezuje za ID reči (`T('w12')`),
ne za sekunde ni redni broj, pa ostaje tačan i kad se rez kasnije promeni. Dizajner piše:
  scenes/Video.tsx  crtež celog videa (izvozi `Scene`), uvozi `./voice` i kit svog stila
  plan.json         {"idea": {...}, "pages": ["w0-w4|w5-w8", ...], "emphasis": ["w4"]}
`voice.ts` pravi engine pri svakom renderu. Bez Video.tsx ili kad ne radi, crta se rezerva (FallbackSimple/Detailed).
"""
from __future__ import annotations

import json
import re
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

from . import lang
from .project import REMOTION

STYLES = {
    "simple": {"name": "Simple", "font": "Manrope", "file": "Manrope-Variable.ttf", "range": "200 800", "color": "#FB5421"},
    "detailed": {"name": "Detailed", "font": "Space Grotesk", "file": "SpaceGrotesk-Variable.ttf", "range": "300 700", "color": "#0A7CFF"},
}
ENDINGS = ("follow", "comment", "link", "none")
LINE_CHARS = 22     # dva reda od najviše ~22 znaka (pravilo oba skilla)
PAGE_GAP = 0.6      # titl ostaje najviše ovoliko posle svoje poslednje reči
ID = re.compile(r"w\d+(?:\.\d+)*")  # "w36.2" = reč umetnuta naknadnim slušanjem (ccc relisten)
# Vrh i dno crteža po stilu: ispod/iznad ovoga stoje titlovi ili traka aplikacije (style pravila oba skilla)
BAND = {"simple": (1130, 1180), "detailed": (566, 600)}      # između crteža i titla: ovde ne sme ništa da stoji
STAGE = {"simple": (300, 1130), "detailed": (615, 1465)}     # ovde se meri da li se nešto dešava


def is_explainer(p: dict) -> bool:
    return (p.get("layout") or {}).get("type") == "explainer"


def style_of(p: dict) -> str:
    s = (p.get("choices") or {}).get("explainer_style")
    return s if s in STYLES else "simple"


# ------------------------------------------------------------------ reči i stranice titla
def words(job, p: dict) -> list[dict]:
    """Zadržane reči na izlaznoj vremenskoj liniji: [{id, text, start, end}]. Isti račun kao titlovi ostalih formata."""
    from .captions import snap_to_voice, span_to_out
    from .energy import Voice
    from .media import decode_mono
    runs = Voice(decode_mono(job.dir / "source-audio.wav")).runs
    removed = {w for r in p.get("removed") or [] for w in r["words"]}
    out = []
    for w in p["words"]:
        if w["id"] in removed or not str(w.get("text", "")).strip():
            continue
        s, e = snap_to_voice(w["start"], runs, 0, 0.12, 0.08), snap_to_voice(w["end"], runs, 1, 0.08, 0.12)
        span = span_to_out(min(s, w["start"]), max(e, w["end"]), p["segments"])
        if span:
            out.append({"id": w["id"], "u": w.get("u"), "text": w["text"].strip(), "start": round(span[0], 3),
                        "end": round(max(span[1], span[0] + 0.05), 3)})
    _spell(out, str((p.get("choices") or {}).get("script") or ""))
    for a, b in zip(out, out[1:]):  # nikad unazad: preklopljena vremena bi dala dve stranice titla odjednom
        b["start"] = max(b["start"], a["start"] + 0.02)
        a["end"] = min(a["end"], b["start"])
    return out


def _spell(ws: list[dict], script: str) -> None:
    """Klijentov tekst: vremena ostaju iz glasa, a pravopis (imena, brojevi, interpunkcija) iz onoga što je klijent napisao.
    Reč koje u glasu nema se ne dodaje, a reč koju je klijent dodao u snimku ostaje kako je izgovorena."""
    import difflib
    want = [t for t in script.split() if re.search(r"\w", t)]
    if len(want) < 3:
        return
    norm = lambda t: re.sub(r"[^\w]", "", t.lower())  # noqa: E731
    for op, a0, a1, b0, b1 in difflib.SequenceMatcher(None, [norm(w["text"]) for w in ws], [norm(t) for t in want], autojunk=False).get_opcodes():
        if op == "equal" or (op == "replace" and a1 - a0 == b1 - b0 <= 3):
            for w, t in zip(ws[a0:a1], want[b0:b1]):
                w["text"] = t


def _chars(ws: list[dict]) -> int:
    return len(" ".join(w["text"] for w in ws))


def _bare(w: dict) -> str:
    return re.sub(r"[^\w'’]", "", w["text"].lower())


def _weak_end(w: dict) -> bool:
    """Stranica se nikad ne završava na „a”, „the”, „is”, „your”, „to”."""
    return _bare(w) in lang.cur().stop_end and not re.search(r"[.,!?;:]$", w["text"])


def num(wid: str) -> tuple[int, ...]:
    """Redosled reči po ID-u: w36 < w36.1 < w36.10 < w37 (umetnute reči imaju tačku; italijanska proba 23.12. je na njima pukla)."""
    return tuple(int(x) for x in str(wid)[1:].split("."))


def two_lines(ws: list[dict]) -> list[list[dict]]:
    """Jedna ili dve što ravnomernije linije."""
    if _chars(ws) <= LINE_CHARS or len(ws) < 2:
        return [ws]
    k = min(range(1, len(ws)), key=lambda i: abs(_chars(ws[:i]) - _chars(ws[i:])) + (8 if _weak_end(ws[i - 1]) else 0))
    return [ws[:k], ws[k:]]


def auto_pages(ws: list[dict]) -> list[list[list[dict]]]:
    """Stranice bez plana: prekid na interpunkciji i tamo gde osoba udahne, inače kad se napune dve linije."""
    pages, cur = [], []
    for i, w in enumerate(ws):
        cur.append(w)
        nxt = ws[i + 1] if i + 1 < len(ws) else None
        if nxt is None:
            break
        breath = nxt["start"] - w["end"] > 0.22 or nxt.get("u") != w.get("u")
        full = max(_chars(x) for x in two_lines(cur + [nxt])) > LINE_CHARS + 1
        if re.search(r"[.!?;:]$", w["text"]) or (re.search(r"[,]$", w["text"]) and _chars(cur) >= 10) or (breath and _chars(cur) >= 10):
            pages.append(cur); cur = []
        elif full:
            k = len(cur)
            while k > 1 and _weak_end(cur[k - 1]) and k > len(cur) - 3:
                k -= 1
            pages.append(cur[:k]); cur = cur[k:]
    if cur:
        pages.append(cur)
    return [two_lines(x) for x in pages if x]


def planned_pages(ws: list[dict], spec: list) -> tuple[list[list[list[dict]]], list[str]]:
    """Stranice iz plana ("w0-w4|w5-w8"). Reč isečena posle plana samo nestane; reč koju nijedna stranica ne pokriva ide
    na stranicu ispred. Titl tako nikad ne laže i nikad ne ruši video."""
    order = {w["id"]: i for i, w in enumerate(ws)}
    starts: list[tuple[int, int, int]] = []  # (redni broj reči, stranica, linija)
    notes: list[str] = []
    for n, page in enumerate(spec):
        for k, line in enumerate(str(page).split("|")):
            ids = ID.findall(line)
            if not ids:
                notes.append(f'pages: "{page}" nema ID reči (oblik "w0-w4|w5-w8")')
                continue
            a, b = num(ids[0]), num(ids[-1])
            here = [order[w["id"]] for w in ws if a <= num(w["id"]) <= b]
            if here:
                starts.append((min(here), n, k))
    if not starts:
        return auto_pages(ws), notes
    starts.sort()
    pages: dict[int, dict[int, list[dict]]] = {}
    at = -1
    for i, w in enumerate(ws):
        while at + 1 < len(starts) and starts[at + 1][0] <= i:
            at += 1
        _, n, k = starts[max(0, at)]
        pages.setdefault(n, {}).setdefault(k, []).append(w)
    out = []
    for n in sorted(pages, key=lambda x: pages[x][min(pages[x])][0]["start"]):
        lines = [pages[n][k] for k in sorted(pages[n])]
        for ln in lines:
            if _chars(ln) > LINE_CHARS + 4:
                notes.append(f'titl: red "{" ".join(w["text"] for w in ln)}" ima {_chars(ln)} znakova (najviše ~{LINE_CHARS})')
        if len(lines) > 2:
            notes.append(f'titl: stranica {n + 1} ima {len(lines)} reda (najviše 2)')
        last = lines[-1][-1]
        if _weak_end(last) and last is not ws[-1]:
            notes.append(f'titl {last["start"]:.1f}s: "{" ".join(w["text"] for ln in lines for w in ln)}" se završava na "{last["text"]}" '
                         f'(prelomi pre {last["id"]}, ili ostavi ako osoba tu udahne)')
        out.append(lines)
    return out, notes


def pages_of(job, p: dict, ws: list[dict] | None = None) -> tuple[list[dict], list[str]]:
    """Stranice titla za render: [{lines: [[reč]], start, end}] + napomene."""
    ws = ws or words(job, p)
    plan = p.get("explainer_plan") or {}
    pages, notes = planned_pages(ws, plan["pages"]) if plan.get("pages") else (auto_pages(ws), [])
    em = {x for s in plan.get("emphasis") or [] for x in _expand(str(s), ws)}
    if not plan:  # rezerva: naglasak na reči koja nosi rečenicu, na svakoj drugoj stranici
        from .captions import key_word
        for pg in pages[::2]:
            flat = [w for ln in pg for w in ln]
            em.add(flat[key_word([_bare(w) for w in flat])]["id"])
    known = {w["id"] for w in ws}
    out = []
    for pg in pages:
        lines = [[{"id": w["id"], "text": w["text"], "start": w["start"], "end": w["end"],
                   **({"emphasis": True} if w["id"] in em & known else {})} for w in ln] for ln in pg if ln]
        out.append({"lines": lines, "start": lines[0][0]["start"], "end": lines[-1][-1]["end"]})
    for a, b in zip(out, out[1:]):
        a["end"] = round(min(b["start"], a["end"] + PAGE_GAP), 3)
    return out, notes


def _expand(s: str, ws: list[dict]) -> list[str]:
    ids = ID.findall(s)
    if len(ids) < 2 or "-" not in s:
        return ids
    a, b = num(ids[0]), num(ids[-1])
    return [w["id"] for w in ws if a <= num(w["id"]) <= b]


# ------------------------------------------------------------------ plan
def save_plan(job, p: dict, path: Path) -> list[str]:
    try:
        d = json.loads(Path(path).read_text())
    except (OSError, ValueError) as err:
        raise SystemExit(f"CCC_BAD_PLAN: {path}: {err}")
    if not isinstance(d, dict) or not isinstance(d.get("pages", []), list) or not isinstance(d.get("emphasis", []), list):
        raise SystemExit('CCC_BAD_PLAN: plan.json for Visual Explainer = {"idea": {...}, "pages": ["w0-w4|w5-w8", ...], "emphasis": ["w4", ...]}')
    p["explainer_plan"] = {k: d[k] for k in ("idea", "pages", "emphasis") if d.get(k)}
    return pages_of(job, p)[1]


# ------------------------------------------------------------------ font i boja
def _google_font(job, family: str) -> dict | None:
    """Bilo koji Google font po imenu: preuzme se jednom u projekat. Šalje se samo ime fonta."""
    d = job.public / "fonts"
    slug = re.sub(r"[^a-z0-9]+", "-", family.lower()).strip("-")
    have = sorted(d.glob(f"{slug}-*.ttf")) if d.exists() else []
    if not have:
        for weights in ("500;600;700;800", "500;600;700", "400;700", "700"):
            url = f"https://fonts.googleapis.com/css2?family={urllib.parse.quote_plus(family)}:wght@{weights}"
            try:  # bez pregledača u User-Agent-u Google vraća ceo TTF po težini, sa svim slovima
                css = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/4.0"}), timeout=20).read().decode()
            except OSError:
                continue
            faces = re.findall(r"font-weight:\s*(\d+).*?url\((https://fonts\.gstatic\.com/[^)]+\.ttf)\)", css, re.S)
            if not any(int(w) >= 600 for w, _ in faces):
                continue
            d.mkdir(parents=True, exist_ok=True)
            try:
                for w, u in faces:
                    (d / f"{slug}-{w}.ttf").write_bytes(urllib.request.urlopen(u, timeout=30).read())
            except OSError:
                continue
            break
        have = sorted(d.glob(f"{slug}-*.ttf")) if d.exists() else []
    if not have:
        return None
    return {"family": f"CCC X {family}", "faces": [{"file": job.public_rel(f"fonts/{f.name}"), "weight": f.stem.rsplit("-", 1)[1]} for f in have]}


def font(job, p: dict) -> tuple[dict, str | None]:
    """→ (font za render, poruka). Podrazumevan font stila, font iz seta plugina, ili Google font po imenu."""
    from .fonts import SETS
    st = STYLES[style_of(p)]
    own = {"family": f"CCC X {st['font']}", "faces": [{"file": f"fonts/{st['file']}", "weight": st["range"]}]}
    want = str((p.get("choices") or {}).get("explainer_font") or "").strip()
    if not want or want.lower() in ("default", st["font"].lower()):
        return own, None
    for x in STYLES.values():
        if want.lower() == x["font"].lower():
            return {"family": f"CCC X {x['font']}", "faces": [{"file": f"fonts/{x['file']}", "weight": x["range"]}]}, None
    for k, s in SETS.items():
        if want.lower() in (k, s["name"].lower()):
            c = s["caption"]
            faces = [{"file": f"fonts/{c['variable']}", "weight": c["range"]}] if "variable" in c else \
                [{"file": f"fonts/{f}", "weight": str(w)} for w, f in c["files"].items()]
            return {"family": f"CCC X {s['name']}", "faces": faces}, None
    got = _google_font(job, want)
    if got:
        return got, None
    return own, f'FONT_NOT_FOUND: "{want}" is not a Google Font with a bold weight (or there is no internet): {st["font"]} is used. Tell the client.'


def _lum(h: str) -> float:
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    v = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]


def color_note(p: dict) -> str | None:
    """Isto pravilo kao fitAccent u theme.ts oba stila: boja koja se na podlozi ne vidi se malo pomeri; klijentu se to kaže."""
    ch, st = p.get("choices") or {}, style_of(p)
    c, mode = ch.get("color"), ch.get("top_style") or "light"
    if not c:
        return None
    bg, need = {("simple", "light"): ("#F8F6F4", 1.9), ("simple", "dark"): ("#060606", 4.2),
                ("detailed", "light"): ("#FFFFFF", 2.0), ("detailed", "dark"): ("#0E1626", 3.2)}[(st, mode)]
    a, b = _lum(c), _lum(bg)
    if (max(a, b) + 0.05) / (min(a, b) + 0.05) >= need:
        return None
    other = "dark" if mode == "light" else "light"
    return (f"COLOR_ADJUSTED: {c} is too {'pale for a light' if mode == 'light' else 'dark for a dark'} video, so a "
            f"{'deeper' if mode == 'light' else 'lighter'} shade is used. Tell the client; {other} would show the exact color.")


# ------------------------------------------------------------------ logotipi
def add_logos(job, p: dict, names: list[str]) -> list[str]:
    """Znak brenda iz Simple Icons (javni skup) → <Logo name="…"/> i <LogoTile name="…"/> u stilu Detailed."""
    out, have = [], dict(p.get("explainer_logos") or {})
    for q in names:
        slug = re.sub(r"[^a-z0-9]", "", q.lower().replace("+", "plus").replace("&", "and").replace(".", "dot"))
        svg = ""
        for url in (f"https://cdn.simpleicons.org/{slug}", f"https://cdn.jsdelivr.net/npm/simple-icons@13.21.0/icons/{slug}.svg"):
            try:
                svg = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=15).read().decode()
                break
            except (OSError, UnicodeDecodeError):
                continue
        d = re.search(r'\bd="([^"]+)"', svg)
        if not d:
            out.append(f"! {q}: nema ga u javnom skupu. Uzmi pravi fajl (ccc logo / ccc fetch) i prikaži ga sa <Shot>, ili napiši ime; logo se nikad ne crta")
            continue
        col = re.search(r'fill="(#[0-9A-Fa-f]{6})"', svg)
        have[slug] = {"d": d.group(1), "hex": col.group(1) if col else "#111111"}
        out.append(f'✓ {q}: <LogoTile name="{slug}" … />')
    p["explainer_logos"] = have
    return out


# ------------------------------------------------------------------ render
def ending(p: dict) -> dict:
    ch = p.get("choices") or {}
    it = p.get("language") == "it"
    kind = ch.get("ending") if ch.get("ending") in ENDINGS else "follow"
    word = str(ch.get("ending_word") or "").strip()[:24]
    fall = {"follow": "Segui" if it else "Follow", "comment": "INFO", "link": "Link in bio", "none": ""}[kind]
    return {"kind": kind, "word": fall if kind in ("follow", "none") else word or fall}


def describe_look(p: dict) -> str:
    """Red za izveštaj klijentu."""
    ch, st = p.get("choices") or {}, STYLES[style_of(p)]
    e = ending(p)
    end = {"follow": "Follow at the end", "comment": f"“{e['word']}” to comment at the end", "link": f"“{e['word']}” at the end", "none": "no last button"}[e["kind"]]
    return f"Look: {st['name']}, {ch.get('top_style') or 'light'}, {ch.get('color') or st['color']}, {ch.get('explainer_font') or st['font']}, {end}"


def seconds(p: dict) -> float:
    return round(sum(s["vFrames"] for s in p["segments"]) / p["fps"], 3)


def spec(job, p: dict) -> dict:
    """Prop za Remotion (ExplainerBody)."""
    ch = p.get("choices") or {}
    f, _ = font(job, p)
    pages, _ = pages_of(job, p)
    pages[-1]["end"] = seconds(p) + 0.1  # poslednji titl ostaje do kraja videa
    from .scenes import files
    return {"style": style_of(p), "mode": ch.get("top_style") if ch.get("top_style") in ("light", "dark") else "light",
            "accent": ch.get("color") or STYLES[style_of(p)]["color"], "seconds": seconds(p), "pages": pages, "font": f,
            "ending": ending(p), "fallback": bool(p.get("explainer_fallback")) or not any(x.stem == "Video" for x in files(job)),
            **({"gallery": True} if p.get("_gallery") else {})}


def voice_ts(job, p: dict) -> str:
    """Modul koji scena uvozi: `import {T, END, SECONDS, WORDS, BRAND, ENDING, asset} from './voice'`."""
    s, ws = spec(job, p), words(job, p)
    kit = f"ccc-explainer-{s['style']}"
    data = [{k: w[k] for k in ("id", "text", "start", "end")} for w in ws]
    logos = p.get("explainer_logos") or {}
    extra = f"import {{LOGOS}} from '{kit}';\nObject.assign(LOGOS, {json.dumps(logos)});\n" if logos and s["style"] == "detailed" else ""
    return f"""// Pravi engine/ccc/explainer.py pri svakom renderu: ne menjati.
import {{staticFile}} from 'remotion';
import {{brandTheme}} from '{kit}';
{extra}export const WORDS: {{id: string; text: string; start: number; end: number}}[] = {json.dumps(data, ensure_ascii=False)};
const num = (id: string) => id.slice(1).split('.').reduce((s, x, i) => s + Number(x) / 1000 ** i, 0);
const at = (id: string) => {{
  const n = num(id);
  return WORDS.find((w) => w.id === id) ?? WORDS.find((w) => num(w.id) > n) ?? WORDS[WORDS.length - 1];
}};
/** Početak i kraj reči u gotovom videu; reč koja je u međuvremenu isečena daje prvu sledeću. */
export const T = (id: string) => at(id).start;
export const END = (id: string) => at(id).end;
export const SECONDS = {s['seconds']};
export const BRAND = brandTheme({json.dumps({'mode': s['mode'], 'accent': s['accent'], 'font': s['font']['family']})});
export const ENDING = {json.dumps(s['ending'], ensure_ascii=False)};
/** Slika iz materijala ovog videa (ccc explainer {job.name} --files). */
export const asset = (file: string) => `jobs/{job.name}/custom/${{file}}`;
export const src = (file: string) => staticFile(asset(file));
"""


# ------------------------------------------------------------------ materijal (Detailed)
def files_ready(job, p: dict) -> list[str]:
    """Klijentove i preuzete slike → public/jobs/<ime>/custom/<ime>.jpg|png; ispis: kako se zove u sceni i koliko je velika."""
    from PIL import Image, ImageOps
    src, dst = job.dir / "assets", job.public / "custom"
    out = []
    for f in sorted(src.glob("*")) if src.exists() else []:
        if f.name.startswith((".", "_")) or not f.is_file():
            continue
        slug = re.sub(r"[^a-z0-9]+", "-", f.stem.lower()).strip("-")[:60] or "file"
        try:
            if f.suffix.lower() in (".heic", ".heif"):
                import pillow_heif
                pillow_heif.register_heif_opener()
            im = ImageOps.exif_transpose(Image.open(f))
        except Exception:  # noqa: BLE001 — klip ili nečitljiv fajl
            out.append(f"! {f.name}: nije slika koju stil Detailed može da pokaže")
            continue
        alpha = im.mode in ("RGBA", "LA", "P") and im.convert("RGBA").getextrema()[3][0] < 250
        dst.mkdir(parents=True, exist_ok=True)
        t = dst / f"{slug}.{'png' if alpha else 'jpg'}"
        im = im.convert("RGBA" if alpha else "RGB")
        im.thumbnail((1800, 2600))
        im.save(t, **({} if alpha else {"quality": 92}))
        out.append(f"{f.name} → asset('{t.name}')  {im.width}×{im.height}" + ("  (mala: prikaži je najviše ovoliko široko)" if im.width < 400 else "")
                   + f"  {t}")
    return out


def tiles(job, shot: str, names: str) -> list[str]:
    """Snimak ekrana klijentovog profila (naslovnice jedna do druge) → posebne slike u assets/."""
    from PIL import Image
    from .picker import safe_name
    im, ns = Image.open(Path(shot).expanduser()).convert("RGB"), [n.strip() for n in names.split(",") if n.strip()]
    if not ns:
        raise SystemExit("--tiles: imena razdvojena zarezom, sleva nadesno")
    d, w = job.dir / "assets", im.width / len(ns)
    d.mkdir(parents=True, exist_ok=True)
    out = []
    for i, n in enumerate(ns):
        f = d / f"{Path(safe_name(n + '.jpg')).stem}.jpg"
        t = im.crop((round(i * w) + 1, 0, round((i + 1) * w) - 1, im.height))
        t.save(f, quality=94)
        out.append(f"✓ {f.name}  {t.width}×{t.height}")
    return out


# ------------------------------------------------------------------ provera scene pre rendera i pogled
USED = re.compile(r"""\b(?:T|END)\(\s*['"`](w\d+(?:\.\d+)*)['"`]""")


def code_notes(job, p: dict) -> list[str]:
    f = job.dir / "scenes" / "Video.tsx"
    if not f.exists():
        return ["scenes/Video.tsx ne postoji: crta se rezerva"]
    s = f.read_text()
    live = {w["id"] for w in words(job, p)}
    gone = sorted({x for x in USED.findall(s) if x not in live}, key=num)
    out = []
    if gone:
        out.append(f"[must] reči koje nisu u videu: {', '.join(gone)} (isečene ili pogrešan ID; koristi se prva sledeća)")
    if re.search(r"#[0-9A-Fa-f]{6}\b", s):
        out.append("[aim] boja upisana u sceni: koristi BRAND (Simple) ili useT() (Detailed), inače Dark/Light i boja klijenta ne rade")
    for a in re.findall(r"\b(?:asset|src)\(\s*['\"`]([^'\"`$]+)['\"`]", s):
        if not (job.public / "custom" / a).exists():
            out.append(f"[must] slika {a} ne postoji (ccc explainer {job.name} --files)")
    return out


def sheet(job, p: dict, times: list[float] | None = None, cols: int = 6) -> dict:
    """Probni kadrovi bez rendera: {"bad": greška scene | None, "pages": [slike], "notes": [...]}."""
    from .render import fps_mult, render_props
    from .scenes import errors_in, shoot, typecheck
    total = seconds(p)
    big = bool(times)
    if p.get("_gallery"):  # rečnik stila: jedna slika po sekundi, u boji i svetlu ovog klijenta
        g = (REMOTION / "src" / "explainer" / style_of(p) / "Gallery.tsx").read_text()
        n = len(re.findall(r"^  (?:\{ name: \"[^\"]+\", ?(?:line|draw|accent)|\[\")", g, re.M)) or 20
        times, big, cols = [min(i + 0.5, total - 0.05) for i in range(n)], False, 7
    ts = [min(max(0.0, t), total - 0.05) for t in times] if times else [round(0.02 + i * 0.5, 2) for i in range(int((total - 0.05) / 0.5) + 1)] + [total - 0.05]
    notes, props = code_notes(job, p), render_props(job, p)
    broken = typecheck(job)
    if broken:
        return {"bad": "; ".join(f"{k}.tsx {v[0]}" for k, v in broken.items()), "pages": [], "notes": notes}
    fps = p["fps"] * fps_mult(p)
    shots = job.dir / "scenes" / "_check"
    import shutil
    shutil.rmtree(shots, ignore_errors=True)
    fr = {t: int(round(t * fps)) for t in ts}
    got = shoot(job, props, sorted(set(fr.values())), shots, scale=0.6 if big else 0.36)
    try:
        probe = json.loads((job.dir / "stills-probe.json").read_text())["frames"]
    except (OSError, ValueError, KeyError):
        probe = []
    err = next((e for x in probe if x.get("error") for e in errors_in(x["error"]).values()), None)
    if not err and not got:
        err = next((x["error"][:300] for x in probe if x.get("error") and "mere" not in x["error"]), "proba nije završena")
    return {"bad": err, "pages": _sheet(job, [(t, got.get(f)) for t, f in fr.items()], 3 if big else cols, "_zoom" if big else "_sheet"), "notes": notes}


def _sheet(job, shots: list[tuple[float, Path | None]], cols: int, stem: str = "_sheet") -> list[Path]:
    from PIL import Image, ImageDraw
    from .review_sheet import MAX_H, MAX_W, _font
    shots = [(t, f) for t, f in shots if f]
    if not shots:
        return []
    w = (MAX_W - 6 * (cols + 1)) // cols
    y0, y1 = 0.12, 0.84  # bez praznog vrha i dna: crtež i titl krupniji
    h = round(w * 16 / 9 * (y1 - y0))
    rows = max(1, MAX_H // (h + 30))
    out = []
    for n in range(0, len(shots), cols * rows):
        part = shots[n:n + cols * rows]
        im = Image.new("RGB", (MAX_W, (-(-len(part) // cols)) * (h + 30)), "#3A3A3A")
        d = ImageDraw.Draw(im)
        for i, (t, f) in enumerate(part):
            q = Image.open(f).convert("RGB")
            q = q.crop((0, round(q.height * y0), q.width, round(q.height * y1))).resize((w, h))
            x, y = 6 + i % cols * (w + 6), i // cols * (h + 30)
            im.paste(q, (x, y + 26))
            d.text((x + 2, y + 3), f"{t:.2f}s", fill="white", font=_font(18))
        f = job.dir / "scenes" / f"{stem}-{len(out) + 1}.jpg"
        im.save(f, quality=88)
        out.append(f)
    for old in (job.dir / "scenes").glob(f"{stem}-*.jpg"):
        if old not in out:
            old.unlink(missing_ok=True)
    return out


def _grab(path: Path, vf: str, w: int, h: int):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"{vf},scale={w}:{h},format=gray", "-r", "30",
                          "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.int16)


def _spans(flags, mn: float) -> list[tuple[float, float]]:
    out, s = [], None
    for i, v in enumerate(list(flags) + [False]):
        if v and s is None:
            s = i
        if not v and s is not None:
            if (i - s) / 30 >= mn:
                out.append((round(s / 30, 2), round((i - s) / 30, 2)))
            s = None
    return out


def turns(path: Path, style: str, total: float, n: int = 10, span: float = 0.9) -> list[float]:
    """Počeci n najvećih promena crteža, po vremenu: greške u ovom formatu žive usred prelaza, a ne na mirnim kadrovima."""
    import numpy as np
    a, b = STAGE[style]
    g = _grab(path, f"crop=1080:{b - a}:0:{a}", 108, 83)
    d = (np.abs(np.diff(g, axis=0)) > 14).sum(axis=(1, 2)).astype(float)
    k = round(span * 30)
    if len(d) <= k:
        return [0.0]
    w, out = np.convolve(d, np.ones(k), "valid"), []
    for i in np.argsort(-w):
        t = float(i) / 30
        if t + span <= total and all(abs(t - x) >= span * 1.4 for x in out):
            out.append(t)
        if len(out) == n:
            break
    return sorted(round(t, 2) for t in out)


def measure(path: Path, style: str, total: float) -> list[tuple[str, float, float]]:
    """Gotov video: (vrsta, od, trajanje). „mirno” = ništa se na crtežu ne menja 0,5 s; „titl” = crtež ulazi u pojas titla."""
    import numpy as np
    a, b = STAGE[style]
    g = _grab(path, f"crop=1080:{b - a}:0:{a}", 216, 166)
    still = _spans((np.abs(g[3:] - g[:-3]) > 14).sum(axis=(1, 2)) < 15, 0.5)
    a, b = BAND[style]
    q = _grab(path, f"crop=1080:{b - a}:0:{a}", 540, 20)
    cross = _spans(np.abs(np.diff(q, axis=2)).max(axis=(1, 2)) > 40, 0.1 if style == "simple" else 0.3)
    return [("mirno", t, d) for t, d in still if t + d < total - 0.7] + [("titl", t, d) for t, d in cross]


RUBRIC = {
    "simple": [
        ("prvi kadar", "Je li prvi kadar gotova slika, i da li se do 3. sekunde promeni CEO kadar?"),
        ("smisao", "Kad pokriješ titl, vidi li se šta svaka scena kaže? Slika je dokaz, ne ilustracija."),
        ("sredina", "Je li svaka grupa u sredini, sa vazduhom između ruku, oblačića, krune i ivica (60 px)?"),
        ("prelazi", "Usred svakog prelaza: ništa presavijeno, isečeno, ukršteno ili u vazduhu; stopala su na liniji?"),
        ("mera", "Nigde više od četiri stvari na ekranu, ni dva puna predmeta koja se bore za pogled?"),
        ("poreklo", "Svaka nova stvar izlazi iz stare, ili ušeta, digne se ili dokotrlja; ništa se samo ne pojavi?"),
        ("naglasak", "Boja brenda obeležava jednu stvar, onu u koju sada treba gledati?"),
        ("titl", "Titl je tačan (imena, brojevi) i crtež ga ne dodiruje? Isti tekst nije ponovljen na slici?"),
        ("kraj", "Poziv na akciju je onaj koji je klijent izabrao, a poslednji kadrovi vode u prvi?"),
    ],
    "detailed": [
        ("prvi kadar", "Je li prvi kadar pun, i da li se u prve 3 sekunde promene bar tri stvari?"),
        ("smisao", "Kad pokriješ titl, vidi li se šta svaka slika kaže?"),
        ("brojevi", "Je li svaki broj na ekranu isti kao izgovoren broj? Deset je deset, ne šest."),
        ("prostor", "Koristi li glavna stvar 700 do 900 px? Ništa sitno, van sredine, poluprazno duže od trećine sekunde?"),
        ("prelazi", "Usred prelaza: nikad dve slike jedna preko druge ni kartica bez sadržaja?"),
        ("primer", "Prati li se isti predmet iz scene u scenu?"),
        ("naglasak", "Je li u boji brenda samo ono što je sada važno?"),
        ("istina", "Ništa izmišljeno pored pravog imena ili naloga; ništa privatno čitljivo; komentar uvek piše neko drugi?"),
        ("titl", "Titl je tačan (imena, brojevi) i slika ga ne dodiruje?"),
        ("kraj", "Poziv na akciju je onaj koji je klijent izabrao, dovoljno velik, i stoji do kraja?"),
    ],
}


def moments(job, p: dict) -> list[dict]:
    """Pregled pre izvoza: jedan moment = stranica titla (kratke susedne zajedno), pa se svaka rečenica vidi."""
    out: list[dict] = []
    for pg in pages_of(job, p)[0]:
        t = " ".join(w["text"] for ln in pg["lines"] for w in ln)
        if out and out[-1]["end"] - out[-1]["start"] < 1.5:
            out[-1]["end"], out[-1]["said"] = pg["end"], out[-1]["said"] + " " + t
        else:
            out.append({"kind": "explainer", "start": pg["start"], "end": pg["end"], "said": t})
    if out:
        out[0]["start"], out[-1]["end"] = 0.0, seconds(p)
    return out


def captions(job, p: dict) -> list[dict]:
    """Titlovi u obliku ostalih formata: provere, izveštaj i storyboard čitaju p["captions"]."""
    pages, total = pages_of(job, p)[0], seconds(p)
    out = [{"text": " ".join(w["text"] for ln in pg["lines"] for w in ln), "words": [w["id"] for ln in pg["lines"] for w in ln],
            "wt": [{"text": w["text"], "start": w["start"]} for ln in pg["lines"] for w in ln], "key": 0,
            "start": pg["start"], "end": pg["end"]} for pg in pages]
    for a, b in zip(out, out[1:]):
        a["end"] = b["start"]
    if out:
        out[0]["start"], out[-1]["end"] = 0.0, total
    return out


def packet(job, p: dict, items: list[dict], found: list[tuple[str, float, float]]) -> Path:
    out = job.dir / "review" / "critic.md"
    out.parent.mkdir(exist_ok=True)
    idea = (p.get("explainer_plan") or {}).get("idea")
    L = [f"# Kritika pre izvoza: {job.name} (Visual Explainer, {STYLES[style_of(p)]['name']})", "",
         "Pogledaj svaku stranicu review/page-N.jpg i za SVAKI moment odgovori na rubriku. Popravi Video.tsx ili plan.json i ponovo build; "
         f"kad sve prolazi: `ccc critic {job.name} --save <json>` (lista {{\"n\", \"ok\", \"notes\"}}), pa `ccc export`.", "",
         f"Ideja: {json.dumps(idea, ensure_ascii=False) if idea else 'nije upisana u plan.json'}", "", "## Rubrika", ""]
    L += [f"- **{k}**: {q}" for k, q in RUBRIC[style_of(p)]] + ["", "## Momenti", ""]
    for n, it in enumerate(items, 1):
        L += [f"### {n}. {it['start']:.2f} do {it['end']:.2f} s", f"- govori: {it['said']}"]
        L += [f"- izmereno: {describe(x)}" for x in found if it["start"] - 0.01 <= x[1] < it["end"]] + [""]
    out.write_text("\n".join(L))
    return out


def describe(x: tuple[str, float, float]) -> str:
    k, t, d = x
    return (f"{t:.2f}s ništa se ne menja {d:.2f} s: daj toj rečenici još jedan korak koji ima smisla" if k == "mirno"
            else f"{t:.2f}s crtež ulazi u pojas titla {d:.2f} s: pomeri ga ili smanji")


def brief(job, p: dict) -> str:
    """Radni list za dizajnera: reči sa ID-jevima i vremenima, predložene stranice, izbori klijenta, materijal."""
    ch, ws, st = p.get("choices") or {}, words(job, p), style_of(p)
    f, fnote = font(job, p)
    pages, notes = pages_of(job, p, ws)
    e = ending(p)
    L = [f"VISUAL EXPLAINER · {STYLES[st]['name']} · {ch.get('top_style') or 'light'} · boja {ch.get('color') or STYLES[st]['color']} · "
         f"font {f['family'].replace('CCC X ', '')} · {seconds(p):.1f} s · jezik {p.get('language') or 'en'}",
         f"kraj: {e['kind']}" + (f" \"{e['word']}\"" if e["word"] else ""),
         f"files: {job.desk}/plan.json, {job.desk}/scenes/Video.tsx", ""]
    for n in (fnote, color_note(p)):
        if n:
            L.append("! " + n)
    if ch.get("wishes"):
        L.append(f"želje klijenta: {ch['wishes']}")
    if ch.get("handle") and st == "detailed":
        L.append(f"Instagram klijenta: @{ch['handle']}")
    L += ["", "REČI (ID:reč@početak):"]
    row: list[str] = []
    for w, nx in zip(ws, ws[1:] + [None]):
        row.append(f"{w['id']}:{w['text']}@{w['start']:.2f}")
        if nx is None or re.search(r"[.!?]$", w["text"]) or len(row) >= 12:
            L.append("  " + " ".join(row)); row = []
    L += ["", "STRANICE TITLA" + (" (iz plana)" if (p.get("explainer_plan") or {}).get("pages") else " (predlog; prepiši u plan.json i popravi prelome)") + ":"]
    for pg in pages:
        ids = "|".join(f"{ln[0]['id']}-{ln[-1]['id']}" if len(ln) > 1 else ln[0]["id"] for ln in pg["lines"])
        txt = " | ".join(" ".join(("*" + w["text"] + "*") if w.get("emphasis") else w["text"] for w in ln) for ln in pg["lines"])
        L.append(f"  {pg['start']:6.2f}  \"{ids}\"  {txt}")
    L += [f"! {x}" for x in notes]
    past = _past(job)
    if past:
        L += ["", "RANIJE ZA OVOG KLIJENTA (ne ponavljaj ideju ni predmet): " + " · ".join(past)]
    if st == "detailed":
        fs = files_ready(job, p)
        L += ["", "SLIKE:"] + ([f"  {x}" for x in fs] or ["  nema (klijentove idu u assets; ostalo se crta)"])
        notes_ = {x.get("file"): x.get("note") for x in ch.get("assets") or [] if x.get("note")}
        L += [f"  napomena klijenta za {k}: {v}" for k, v in notes_.items()]
    return "\n".join(L)


# ------------------------------------------------------------------ pamćenje ideja: sledeći video ne liči na prošli
def _log() -> Path:
    from .project import HOME
    return HOME / "explainer-ideas.json"


def _past(job, n: int = 6) -> list[str]:
    try:
        d = json.loads(_log().read_text())
    except (OSError, ValueError):
        return []
    return [str(x.get("idea"))[:180] for x in d if x.get("job") != job.name][-n:]


def remember(job, p: dict) -> None:
    idea = (p.get("explainer_plan") or {}).get("idea")
    if not idea:
        return
    try:
        d = json.loads(_log().read_text())
    except (OSError, ValueError):
        d = []
    txt = idea if isinstance(idea, str) else " / ".join(str(v) for v in idea.values())
    d = [x for x in d if x.get("job") != job.name] + [{"job": job.name, "style": style_of(p), "idea": txt[:300]}]
    try:
        _log().write_text(json.dumps(d[-40:], ensure_ascii=False, indent=1))
    except OSError:
        pass


def render_file_ok() -> bool:
    return (REMOTION / "src" / "explainer" / "Body.tsx").exists()
