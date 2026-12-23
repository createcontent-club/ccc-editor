"""Scene pisane za jedan video (kind "custom"): work/<ime>/scenes/*.tsx → Remotion, proba svake pre rendera, rezerva.

CCC 22.12. (PLAN §30.4, korak 2): vizuale crta Claude iz govora, za svaki video iznova; engine pazi da video UVEK izađe:
  - svaka scena je svoj fajl (`Hook.tsx` izvozi `Scene`), pa jedna pokvarena ne ruši ostale;
  - `ccc scenes <ime> --check`: tipovi, probni kadrovi svake scene, mere (sigurna zona, isečeno), slike sa ucrtanom zonom;
  - scena koja ne radi → `fallback` iz plana (šablon), u nuždi govornik sam; original ostaje u planu (`was`) i vraća se čim
    se fajl popravi.
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

from .project import REMOTION

SRC = REMOTION / "src" / "custom" / "jobs"
NAME = re.compile(r"[A-Z][A-Za-z0-9]{0,39}")
FATAL_TS = re.compile(r"error TS(1\d{3}|17\d{3}|2304|2305|2307|2552|2724)\b")  # sintaksa, nepoznato ime, uvoz: scena ne može da radi
_ERR = re.compile(r"CCC_SCENE_ERROR <([^>]*)>\s*([^\n]*)")


def folder(job) -> Path:
    return job.dir / "scenes"


def files(job) -> list[Path]:
    d = folder(job)
    return sorted(f for f in d.glob("*.tsx") if not f.name.startswith((".", "_"))) if d.exists() else []


def custom(items: list[dict]) -> list[dict]:
    return [it for it in items or [] if it.get("kind") == "custom"]


def _put(path: Path, text: str) -> None:
    if not path.exists() or path.read_text() != text:  # nepromenjen fajl se ne dira: Remotion-ov keš ostaje
        path.write_text(text)


def activate(job, p: dict) -> None:
    """Objavi scene projekta u Remotion i kaži bundler-u gde su. Zove se pre SVAKOG rendera (render_props)."""
    os.environ.pop("CCC_SCENES", None)
    fs = files(job)
    exp = (p.get("layout") or {}).get("type") == "explainer"  # Visual Explainer: jedna scena, Video.tsx (explainer.py)
    if not fs or not (exp or custom((p.get("visuals") or {}).get("items"))):
        return
    out = SRC / job.name
    out.mkdir(parents=True, exist_ok=True)
    skip = set(p.get("scene_skip") or [])
    use = [f for f in fs if f.stem not in skip]
    keep = {f.name for f in use} | {"index.tsx", "tsconfig.json"} | ({"voice.ts"} if exp else set())
    for old in out.iterdir():
        if old.name not in keep:
            old.unlink(missing_ok=True)
    for f in use:
        _put(out / f.name, f.read_text())
    if exp:
        from .explainer import voice_ts
        _put(out / "voice.ts", voice_ts(job, p))
    rows = "\n".join(f"import * as m{i} from './{f.stem}';" for i, f in enumerate(use))
    pick = ", ".join(f"...pick('{f.stem}', m{i})" for i, f in enumerate(use))
    _put(out / "index.tsx", f"""// Pravi engine/ccc/scenes.py iz work/{job.name}/scenes: ne menjati ovde.
{rows}
const pick = (n: string, m: any): Record<string, any> => m.scenes ?? (m.Scene || m.default || m[n] ? {{[n]: m.Scene ?? m.default ?? m[n]}} : {{}});
export const scenes: Record<string, any> = {{{pick}}};
""")
    _put(out / "tsconfig.json", json.dumps({"extends": "../../../../tsconfig.json", "include": ["./*.tsx", "./*.ts"], "exclude": [],
                                            "compilerOptions": {"noUnusedLocals": False}}))
    os.environ["CCC_SCENES"] = str(out / "index.tsx")


def look(job, p: dict) -> None:
    """Boja i stil koje je klijent izabrao važe i pre builda (split-editorial 22.12.: probne slike su nosile staru boju)."""
    f = job.dir / "choices.json"
    if not f.exists():
        return
    ch = p["choices"] = {**(p.get("choices") or {}), **json.loads(f.read_text())}
    color = ch.get("color")
    if not color:
        return
    if p.get("caption_accent"):
        p["caption_accent"] = color
    h = p.get("hook")
    if isinstance(h, dict) and h.get("bg"):
        from .hook import text_on
        h.update(bg=color, fg=text_on(color))


def place_hook(p: dict) -> None:
    """Hook na mestu na kom će ga build staviti (22.12., AI glumica: plan je menjao otvaranje, proba je imala staro mesto hooka,
    pa je i sigurna zona prve scene bila druga i "$38,000" je u gotovom videu iskočilo iz svoje trake)."""
    if (p.get("layout") or {}).get("type") != "dynamic" or not (p.get("hook") or {}).get("text"):
        return
    from .dynamic import hook_position
    from .hook import rebuild
    try:
        p["hook"] = rebuild(p, hook_position(p))
    except Exception:  # noqa: BLE001 — bez lica/titlova (rani korak) ostaje staro mesto; build ga računa ponovo
        pass


def box_captions(p: dict) -> None:
    """Split: scena pisana za video ima svoju, često svetlu podlogu, pa titl preko nje dobija mirnu podlogu."""
    kind = (p.get("layout") or {}).get("type")
    if kind == "dynamic":  # titl prati NOV plan: skriven samo na punom ekranu (22.12.: proba je crtala titlove po starom planu)
        from .dynamic import place_captions
        place_captions(p)
    if kind != "split":
        return
    on = False
    starts = {str(x.get("from")): x.get("kind") == "custom" for x in ((p.get("visuals") or {}).get("items") or [])}
    flag = {w["id"]: (on := starts.get(str(w["id"]), on)) for w in p.get("words") or []}
    for c in p.get("captions") or []:
        c["boxed"] = bool(flag.get((c.get("words") or [""])[0]))


def signature(job) -> str:
    h = hashlib.sha1()
    for f in files(job):
        h.update(f.name.encode() + f.read_bytes())
    return h.hexdigest()[:16]


def names(job) -> dict[str, str]:
    """Ime scene → fajl. Fajl sa `export const scenes = {…}` nosi više scena (stariji oblik)."""
    out = {}
    for f in files(job):
        s = f.read_text()
        m = re.search(r"export const scenes[^=]*=\s*\{(.*?)\};?\s*$", s, re.S)
        if m:
            out.update({k: f.stem for k in re.findall(r"([A-Z][A-Za-z0-9]*)\s*(?=[:,}]|$)", m.group(1))})
        else:
            out[f.stem] = f.stem
    return out


def typecheck(job) -> dict[str, list[str]]:
    """Fajl → greške koje sigurno ruše scenu (sintaksa, nepoznato ime, uvoz). Ostale greške tipova ne zaustavljaju ništa."""
    cfg = SRC / job.name / "tsconfig.json"
    tsc = REMOTION / "node_modules" / "typescript" / "bin" / "tsc"
    if not tsc.exists() or not cfg.exists():
        return {}
    try:
        r = subprocess.run(["node", str(tsc), "--noEmit", "-p", str(cfg)], cwd=REMOTION, capture_output=True, text=True, timeout=180)
    except (subprocess.TimeoutExpired, OSError):
        return {}
    out: dict[str, list[str]] = {}
    for line in r.stdout.splitlines():
        m = re.match(r"(.+?)\((\d+),\d+\): (error TS\d+: .*)", line.strip())
        if m and Path(m.group(1)).parent.name == job.name and FATAL_TS.search(line):
            out.setdefault(Path(m.group(1)).stem, []).append(f"red {m.group(2)}: {m.group(3)}")
    return out


def spare(it: dict, dynamic: bool) -> dict:
    """Moment koji menja scenu koja ne radi: `fallback` iz plana, inače govornik sam (Dynamic) ili kartica sa rečju (Split)."""
    base = {k: copy.deepcopy(it[k]) for k in ("from", "scene", "why") if k in it}
    fb = it.get("fallback") or {}
    if fb.get("kind") and fb["kind"] != "custom":
        out = {**base, "kind": fb["kind"], "data": copy.deepcopy(fb.get("data") or {})}
        if dynamic and fb.get("scene"):
            out["scene"] = fb["scene"]
        elif dynamic and fb["kind"] == "talk":
            out["scene"] = 1
    elif dynamic:
        out = {**base, "kind": "talk", "scene": 1, "data": {}}
    else:
        out = {**base, "kind": "key", "data": {"line1": str((it.get("data") or {}).get("scene") or "")}}
    return {**out, "was": copy.deepcopy({k: v for k, v in it.items() if k != "was"})}


def swap(p: dict, bad: dict[str, str]) -> list[str]:
    """Zameni scene koje ne rade; vraća redove za ispis."""
    plan = p.get("visuals") or {}
    dyn = (p.get("layout") or {}).get("type") == "dynamic"
    out = []
    for i, it in enumerate(plan.get("items") or []):
        n = (it.get("data") or {}).get("scene") if it.get("kind") == "custom" else None
        if n in bad:
            plan["items"][i] = spare(it, dyn)
            out.append(f"scena {n}: {bad[n]} → šablon '{plan['items'][i]['kind']}'")
    return out


def restore(p: dict) -> int:
    """Vrati prave scene na mesto rezervi (fajl je popravljen ili je krenuo nov krug)."""
    items, n = (p.get("visuals") or {}).get("items") or [], 0
    for i, it in enumerate(items):
        if it.get("was"):
            items[i], n = it["was"], n + 1
    p.pop("scene_skip", None)
    return n


def errors_in(text: str) -> dict[str, str]:
    """Greške scena iz poruke rendera ili probe."""
    return {m.group(1): m.group(2).strip()[:200] or "greška pri crtanju" for m in _ERR.finditer(text or "")}


def times(it: dict, dense: bool = False) -> list[float]:
    """Kadrovi za pogled: prvi, posle svake trećine takta i poslednji (posle svih taktova); `dense` = 10, vidi se i pokret."""
    s, e = float(it["start"]), float(it["end"])
    d = e - s
    if dense:
        last = max(0.05, d - 0.08)
        return [round(s + 0.02 + (last - 0.02) * i / 9, 3) for i in range(10)]
    return [round(s + x, 3) for x in (0.02, d * 0.3, d * 0.55, d * 0.78, max(0.05, d - 0.08))]


SELF = re.compile(r"""\bmec?-[\w$.]|\btalk-w|\bshot-[\d$]|['"`]f(?:0\d|1[01])['"`.]|<Portrait\b|data:image/""")  # slike govornika (scene_assets)
# Ne računa se: tabela veličina ('shot-1.jpg': [540, 960]) i mala okrugla profilna slika u aplikaciji (<Face f="…">, npr. Follow).
NOT_SELF = re.compile(r"""['"][\w.-]+['"]\s*:\s*\[[^\]]*\]|<Face\b[^>]*>""")


# Slika govornika kao profilna (<Face f="mec-1.png">, "shot-…", "f03.jpg"): nikad, ni u jednoj sceni (principles.md 121)
SELF_FACE = re.compile(r"""<Face\b[^>]*\bf=\{?\s*['"`](?:mec?-|talk-w|shot-|f(?:0\d|1[01])\.)""")


def self_faces(job, p: dict) -> list[str]:
    """Fajlovi scena (i zajednički delovi) u kojima je snimak govornika profilna slika."""
    if not custom((p.get("visuals") or {}).get("items")):
        return []
    return [f"{f.name}: snimak govornika je profilna slika. Komentar, poruku ili nalog uvek ima neko drugi: <Face i={{1 do 30}} /> ili <Reply …/> "
            "(principles.md 121)" for f in sorted(folder(job).glob("*.tsx")) if not f.name.startswith((".", "_")) and SELF_FACE.search(f.read_text())]


def _shows_self(text: str) -> bool:
    return bool(SELF.search(NOT_SELF.sub("", text)))


def _self_parts(text: str) -> set[str]:
    """Imena delova iz zajedničkog fajla (common.tsx, stills.tsx) koji crtaju govornika, i onih koji ih koriste."""
    parts = {m.group(1): m.group(0) for m in re.finditer(r"^(?:export )?const (\w+)\b.*?(?=^(?:export )?const |\Z)", text, re.M | re.S)}
    hit = {n for n, t in parts.items() if _shows_self(t)}
    while more := {n for n, t in parts.items() if n not in hit and any(re.search(rf"\b{h}\b", t.split("=", 1)[-1]) for h in hit)}:
        hit |= more
    return hit


def doubled(job, p: dict) -> list[str]:
    """Scene koje ponovo prikazuju govornika dok je on već na ekranu (Split, Dynamic scena 2); principles.md 119."""
    kind, have, out = (p.get("layout") or {}).get("type"), names(job), []
    for it in custom((p.get("visuals") or {}).get("items")):
        n = (it.get("data") or {}).get("scene")
        if n not in have or (kind == "dynamic" and int(it.get("scene") or 2) not in (1, 2)):
            continue
        text = (folder(job) / f"{have[n]}.tsx").read_text()
        bad = _shows_self(text)
        for names_, f in re.findall(r"import\s*\{([^}]*)\}\s*from\s*['\"]\./([\w-]+)['\"]", text):
            src = folder(job) / f"{f}.tsx"
            used = {x.strip().split(" as ")[0].strip() for x in names_.split(",")}
            bad = bad or (src.exists() and bool(used & _self_parts(src.read_text())))
        if bad:
            out.append(f"scena {n}: govornik je već na ekranu ispod, a vizual ga prikazuje ponovo (isečak, portret, oči, sličica ili traka "
                       "njegovog snimka): pokaži ono o čemu priča, druge ljude ili pravi materijal (principles.md 119)")
    return out


def check(job, p: dict, only: list[str] | None = None, images: bool = True) -> dict:
    """Proba svih scena: {"bad": {scena: razlog}, "notes": [...], "pages": [...]}; plan i projekat se ovde ne menjaju."""
    from . import geometry
    from .render import fps_mult, render_props
    from .visuals import render_spec
    have = names(job)
    q = copy.deepcopy(p)
    restore(q)
    look(job, q)
    box_captions(q)
    place_hook(q)
    dense = bool(only) and images
    want = [(it.get("data") or {}).get("scene") for it in custom((q.get("visuals") or {}).get("items"))]
    bad = {n: "fajl scene ne postoji (work/<ime>/scenes/)" for n in want if n not in have}
    if only:
        want = [n for n in want if n in only]
        bad = {n: v for n, v in bad.items() if n in only}
    activate(job, q)
    broken = typecheck(job)
    for n in want:
        if have.get(n) in broken:
            bad[n] = broken[have[n]][0]
        elif n in have:  # zajednički fajl (common.tsx) je pokvaren: padaju samo scene koje ga uvoze
            src = (folder(job) / f"{have[n]}.tsx").read_text()
            hit = next((f for f in broken if re.search(rf"['\"]\./{re.escape(f)}['\"]", src)), None)
            if hit:
                bad[n] = f"{hit}.tsx {broken[hit][0]}"
    notes = [f"{f}.tsx {x}" for f, xs in broken.items() for x in xs[:6]] + [f"[must] {x}" for x in doubled(job, q) + self_faces(job, q)]
    q["scene_skip"] = sorted(broken)
    swap(q, bad)
    spec = render_spec(job, q) or {}
    todo = [it for it in custom(spec.get("items")) if not only or it["data"]["scene"] in only]
    pages: list[Path] = []
    if todo:
        fps = q["fps"] * fps_mult(q)
        plan = [(it, t) for it in todo for t in (times(it, dense) if images else times(it)[1:5:3])]
        props, out = render_props(job, q), job.dir / "scenes-probe.json"
        shots = job.dir / "scenes" / ("_part" if only else "_check")  # provera dela scena ne briše slike cele provere
        if images:
            shutil.rmtree(shots, ignore_errors=True)
        env = {**os.environ, **({"CCC_PROBE_IMAGES": str(shots)} if images else {})}
        r = subprocess.run(["node", str(REMOTION / "probe.mjs"), str(props), str(out), *[str(int(round(t * fps))) for _, t in plan]],
                           cwd=REMOTION, capture_output=True, text=True, timeout=geometry.PROBE_TIMEOUT, env=env)
        if "CCC_PROBE_DONE" not in r.stdout:
            tail = (r.stderr or r.stdout).strip()
            hit = errors_in(tail) or {n: tail.splitlines()[0][:200] for n in want for f in [have.get(n)] if f and f"/{f}.tsx" in tail}
            bad.update(hit)
            notes.append("proba nije završena: " + tail[-500:])
        else:
            for (it, t), fr in zip(plan, json.loads(out.read_text())["frames"]):
                n = it["data"]["scene"]
                if fr.get("error"):
                    e = errors_in(fr["error"])
                    lost = _file_in(fr["error"])
                    if e:
                        bad[n] = next(iter(e.values()))
                    elif lost:
                        bad[n] = f"fajl {lost} ne postoji u materijalu (ccc scene-assets)"
                    notes.append(f"{n} {t:.2f}s: {fr['error'][:220]}")
                else:
                    notes += [f"{n} {m}" for _, m in geometry.analyze(fr, t, {**it, "_settled": t == times(it, dense)[-1]})]
            if images:
                pages = _pages(job, plan, shots, fps, "_part" if only else "_check")
                if not only:
                    from . import variety
                    notes += variety.notes([(it["data"]["scene"], shots / f"f{int(round(times(it, dense)[-1] * fps))}.jpg",
                                             1920 if it.get("scene") == 4 else 960) for it in todo])
    seen: set[str] = set()
    return {"bad": bad, "notes": [x for x in notes if not (x in seen or seen.add(x))], "pages": pages, "scenes": [it["data"]["scene"] for it in todo]}


def shoot(job, props: Path, frames: list[int], out_dir: Path, scale: float = 0.5, speaker: bool = False) -> dict[int, Path]:
    """Kadrovi gotove kompozicije kroz jedan bundle (probe.mjs); prazan rečnik = pozivalac ide sporijim putem."""
    from .geometry import PROBE_TIMEOUT
    try:
        r = subprocess.run(["node", str(REMOTION / "probe.mjs"), str(props), str(job.dir / "stills-probe.json"), *map(str, frames)],
                       cwd=REMOTION, capture_output=True, text=True, timeout=PROBE_TIMEOUT,
                       env={**os.environ, "CCC_PROBE_IMAGES": str(out_dir), "CCC_PROBE_SCALE": str(scale),
                            **({"CCC_PROBE_SPEAKER": "1"} if speaker else {})})
        (job.dir / "probe.log").write_text((r.stdout[-4000:] + "\n" + r.stderr[-8000:]) if r.returncode else "")  # zašto proba nije uspela
    except (subprocess.TimeoutExpired, OSError):
        return {}
    return {f: out_dir / f"f{f}.jpg" for f in frames if (out_dir / f"f{f}.jpg").exists()}


def _pages(job, plan: list[tuple[dict, float]], shots: Path, fps: float, tag: str = "_check") -> list[Path]:
    """Po jedan red za svaku scenu (5 kadrova, zona zelenom linijom); do tri scene na stranici, da se svaki tekst čita."""
    from PIL import Image, ImageDraw
    from .review_sheet import _font
    rows: dict[str, list] = {}
    for it, t in plan:
        rows.setdefault(it["data"]["scene"], []).append((it, t))
    out, k = [], 0.4
    groups, cur, h = [], [], 0
    for n, r in rows.items():
        tall = 1920 if r[0][0].get("scene") == 4 else 1060
        if cur and h + tall > 3300:
            groups.append(cur); cur, h = [], 0
        cur.append((n, r, tall)); h += tall
    groups.append(cur)
    W = 432
    lines = lambda r: -(-len(r) // 5)
    for g, group in enumerate(groups, 1):
        H = sum((int(tall * k) + 30) * lines(r) for _, r, tall in group)
        im = Image.new("RGB", (5 * (W + 6), H), "#202020")
        d, y = ImageDraw.Draw(im), 0
        for n, r, tall in group:
            d.text((6, y + 4), f"{n}  {r[0][0]['start']:.2f} do {r[0][0]['end']:.2f} s", fill="white", font=_font(20))
            for c, (it, t) in enumerate(r):
                if c and c % 5 == 0:
                    y += int(tall * k) + 30
                c %= 5
                f = shots / f"f{int(round(t * fps))}.jpg"
                if not f.exists():
                    continue
                q = Image.open(f).convert("RGB")
                z = it["data"].get("safe")
                if z:
                    ImageDraw.Draw(q).rectangle([z["l"] * k, z["t"] * k, z["r"] * k, z["b"] * k], outline="#00C853", width=1)
                im.paste(q.crop((0, 0, W, int(tall * k))), (c * (W + 6), y + 28))
                d.text((c * (W + 6) + W - 70, y + 4), f"{t:.2f}", fill="#9CF", font=_font(20))
            y += int(tall * k) + 30
        f = folder(job) / f"{tag}-{g}.jpg"
        im.save(f, quality=88)
        out.append(f)
    for old in folder(job).glob(f"{tag}-*.jpg"):
        if old not in out:
            old.unlink(missing_ok=True)
    return out


def _file_in(text: str) -> str | None:
    """Slika ili klip iz materijala koji nije mogao da se učita."""
    m = re.search(r"(?:load|404|play|find|fetch)[^\n]*?/custom/([\w.-]+\.(?:png|jpe?g|webp|mp4|mov|svg))", text or "", re.I)
    return m.group(1) if m else None


def material(job) -> None:
    """Materijal scena je u public/ i čisti se sa projektom: napravi ga ponovo kad fali (isti ulaz daje isti rezultat)."""
    if all((job.public / "custom" / f).exists() for f in ("paper.png", "wall-dark.jpg")):
        return
    import sys
    talk = folder(job) / "_talk.json"
    spans = json.loads(talk.read_text()) if talk.exists() else []
    for extra in ([], spans) if spans else ([],):
        subprocess.run([sys.executable, "-m", "ccc.scene_assets", job.name, *extra], cwd=Path(__file__).parents[1],
                       capture_output=True, text=True, timeout=900)


def ensure(job, p: dict) -> list[str]:
    """Pre builda: vrati prave scene, probaj svaku, one koje ne rade zameni rezervom. Vraća redove za ispis."""
    restore(p)
    if not custom((p.get("visuals") or {}).get("items")):
        return []
    material(job)
    r = check(job, p, images=False)
    have = names(job)
    p["scene_skip"] = sorted({have[n] for n in r["bad"] if n in have and not (folder(job) / f"{have[n]}.tsx").read_text().count("export const scenes")})
    out = swap(p, r["bad"])
    if out and custom(p["visuals"]["items"]) and any("proba nije završena" in x for x in r["notes"]):
        out += swap(p, check(job, p, images=False)["bad"])
    return out


def apply(job, p: dict, lines: list[str]) -> None:
    """Posle zamene scene: mesta titlova zavise od scene, a plan mora da ostane sačuvan."""
    if lines and (p.get("layout") or {}).get("type") == "dynamic" and p.get("captions"):
        from .dynamic import place_captions
        place_captions(p)
    job.save(p)
    for x in lines:
        print(f"! rezerva: {x}")


def on_render_error(job, p: dict, text: str) -> list[str]:
    """Render je pukao zbog scene: zameni samo nju (ime je u grešci); nepoznat krivac → sve scene u rezervu."""
    bad = errors_in(text)
    cust = {(it.get("data") or {}).get("scene") for it in custom((p.get("visuals") or {}).get("items"))}
    if not cust:
        return []
    lost = _file_in(text)
    if lost and not (set(bad) & cust):  # nema fajla: krive su samo scene koje ga traže
        have = names(job)
        stem = re.sub(r"-?\d+$", "", Path(lost).stem)
        bad = {n: f"fajl {lost} se ne učitava" for n in cust if n in have and stem in (folder(job) / f"{have[n]}.tsx").read_text()}
    if not (set(bad) & cust):
        if "/custom/" not in text and "ccc-job-scenes" not in text:
            return []
        bad = {n: "render nije uspeo sa scenama pisanim za video" for n in cust}
    return swap(p, bad)


def word_times(p: dict) -> list[tuple[str, str, float]]:
    """Svaka reč transkripta → vreme u gotovom videu; isečena reč nosi vreme sledeće zadržane (scena koja je čeka ne puca)."""
    from .visuals import kept_words
    kept = {i: t for i, _, t in kept_words(p)}
    out, nxt = [], None
    for w in reversed(p.get("words") or []):
        nxt = kept.get(w["id"], nxt)
        if nxt is not None:
            out.append((w["id"], w.get("text", ""), nxt))
    return out[::-1]


def dress(job, p: dict, items: list[dict]) -> None:
    """Svakoj sceni pisanoj za video: folder asseta, sigurna zona i vreme SVAKE reči (`cue("w12")`), bez pisanja u planu."""
    cust = custom(items)
    if not cust:
        return
    from .dynamic import safe_zone
    ws, have = word_times(p), names(job)
    for it in cust:
        d, s, e = it["data"], float(it["start"]), float(it["end"])
        d["dir"] = d.get("set") or job.name
        f = folder(job) / f"{have.get(d.get('scene'))}.tsx"
        d["clip"] = f.exists() and "<Clip" in f.read_text()  # snimak se u probi ne meri kao sadržaj
        d["safe"] = safe_zone(p, it, int(it.get("scene") or 2))
        cues = d.setdefault("cues", {})
        for i, _, t in ws:
            if s - 0.45 <= t < e:
                cues.setdefault(i, {"atT": round(max(0.0, t - s), 3)})


def brief(job, p: dict) -> str:
    """Radni list za dizajnera: za svaku scenu tačno vreme, zona i vreme svake reči od početka scene."""
    from .visuals import render_spec
    q = copy.deepcopy(p)
    restore(q)
    look(job, q)
    place_hook(q)
    spec = render_spec(job, q) or {}
    have, out = names(job), []
    from .visuals import kept_words
    ws = kept_words(q)
    for it in custom(spec.get("items")):
        z, d = it["data"].get("safe") or {}, it["data"]
        s, e = float(it["start"]), float(it["end"])
        said = [f"{i} {t} {x - s:+.2f}" for i, t, x in ws if s - 0.45 <= x < e]
        full = it.get("scene") == 4
        out.append(f"## {d['scene']}  ({'ceo ekran 1080x1920, bez titla' if full else 'gornja polovina 1080x960, titl na liniji 960'})\n"
                   f"traje {e - s:.2f} s ({s:.2f} do {e:.2f}) · zona x {z.get('l')} do {z.get('r')}, y {z.get('t')} do {z.get('b')} · "
                   f"fajl scenes/{d['scene']}.tsx {'postoji' if d['scene'] in have else 'NE postoji'}\n"
                   f"zašto: {it.get('why', '')}\nreči (s od početka scene): {' · '.join(said)}\n"
                   f"rezerva: {(it.get('fallback') or {}).get('kind') or 'NEMA (govornik sam)'}")
    return "\n\n".join(out) or "(plan nema scena vrste custom)"
