"""Geometrijska provera kadrova (PLAN §29; principles.md 60, 65, 66, 71).

Probni render (remotion/probe.mjs + components/GeomProbe.tsx) meri sve što je nacrtano u zadatim frejmovima; ovde se
iz mera prave nalazi, pre nego što korisnik vidi storyboard:
  - isečen efekat (glow, senka) ili isečen element / tekst (71, 66)
  - element van ekrana (66)
  - titl preko vizuala (preklapanje)
  - prevelik razmak element ↔ titl u sceni 4 i kartici scene 1 (65)
  - tekst pod gornjom IG/TikTok trakom (60)
  - grupa nije centrirana u sceni 4 (56)
Težine: must = vidljiva greška (sečenje, preklapanje, van ekrana); aim = mera (razmak, centriranje, safe zona).
"""
from __future__ import annotations

import json
import subprocess

from .project import REMOTION

from .dynamic import SAFE_TOP  # remotion/src/layout.json
PROBE_TIMEOUT = 900  # s: proba celog videa (sporo kod dugih videa; zaglavljen Chrome ne sme da drži build zauvek)
GAP_MAX = 80        # vidljiv razmak element ↔ titl (cilj ~40, principles.md 65)
CENTER_TOL = 24     # px od sredine ekrana
CUT_TOL = 4         # px: manje od ovoga je zaokruživanje
FILL_MIN = 0.12     # deo pozornice koji sadržaj mora da pokrije (CCC 24.11., test 00:32: sam natpis 4 s = poluprazno)
# pun kadar koji proba ne meri kao element (mapa i snimak preko cele širine su "ukras" za probu); app: zum na deo UI-ja
# sa utapanjem ostatka je namerni fokus (vidljiv je samo deo u rupi), ne prazan kadar
FILL_SKIP = ("talk", "app", "map", "video", "montage", "spotlight", "image", "photo", "lowerthird", "breaking", "compare")
FOCUS_SETTLE = 1.4  # s: posle ovoliko je kamera stigla na istaknutu rečenicu (stil čitanja)


def fill_ratio(frame: dict, scene: int) -> float | None:
    """Koliki deo pozornice zauzima sadržaj (okvir oko svega vidljivog vizuala). Scena 2 / Split: gornja polovina,
    scena 4: ceo ekran; scena 1 (kartica uz govornika) i 3 (pravi snimak) se ne mere."""
    if scene not in (2, 4):
        return None
    stage = {"l": 0, "t": 0, "r": 1080, "b": 960 if scene == 2 else 1440}  # scena 4: iznad titla
    bs = []
    for e in frame.get("els") or []:
        if e["layer"] == "visual":
            v = _inter(_visible(e), stage)
            if _area(v) > 1:
                bs.append(v)
    for x in frame.get("texts") or []:
        if x["layer"] == "visual":
            v = _inter(_visible(x), stage)
            if _area(v) > 1:
                bs.append(v)
    if not bs:
        return 0.0
    u = {"l": min(b["l"] for b in bs), "t": min(b["t"] for b in bs), "r": max(b["r"] for b in bs), "b": max(b["b"] for b in bs)}
    return _area(u) / _area(stage)


def sample_times(spec: dict) -> list[tuple[float, dict]]:
    """Za svaki vizuelni moment: posle ulaza, sredina, pred kraj (posle svih taktova)."""
    out = []
    for it in spec.get("items") or []:
        if it.get("kind") == "talk":
            continue
        s, e = float(it["start"]), float(it["end"])
        d = e - s
        last = round(e - min(0.12, d * 0.1), 2)
        for t in sorted({round(s + min(0.6, d * 0.3), 2), round(s + d * 0.55, 2), last}):
            out.append((t, {**it, "_settled": t == last}))
    return out


def _over(a: dict, c: dict) -> float:
    """Koliko okvir a izlazi iz okvira c (najviše po jednoj strani)."""
    return max(c["l"] - a["l"], c["t"] - a["t"], a["r"] - c["r"], a["b"] - c["b"], 0.0)


def _area(a: dict) -> float:
    return max(0.0, a["r"] - a["l"]) * max(0.0, a["b"] - a["t"])


def _inter(a: dict, b: dict) -> dict:
    return {"l": max(a["l"], b["l"]), "t": max(a["t"], b["t"]), "r": min(a["r"], b["r"]), "b": min(a["b"], b["b"])}


def _visible(x: dict) -> dict:
    """Vidljiv deo: okvir ∩ isecanje predaka, minus snimak koji ga pokriva (Split: sve ispod linije)."""
    v = _inter(x["box"], x["clip"])
    o = x.get("occ")
    if o and o["l"] <= v["l"] + 1 and o["r"] >= v["r"] - 1:
        if o["t"] <= v["t"] + 1:
            v = {**v, "b": v["t"]}          # ceo ispod snimka
        elif o["t"] < v["b"]:
            v = {**v, "b": o["t"]}
    return v


def _backdrop(b: dict, c: dict) -> bool:
    """Podloga (panel, prozor) koja pokriva ceo okvir po širini ili visini: njen isečak je namerna kartica, ne sečenje."""
    return (b["l"] <= c["l"] + 2 and b["r"] >= c["r"] - 2) or (b["t"] <= c["t"] + 2 and b["b"] >= c["b"] - 2)


def _ink(x: dict) -> dict:
    """Vidljiv deo; kod teksta bez praznog dela reda iznad i ispod slova."""
    v = _visible(x)
    if "text" in x:
        pad = 0.18 * (x["box"]["b"] - x["box"]["t"])
        v = {**v, "t": v["t"] + pad, "b": v["b"] - pad}
    return v


SAFE_TOL = 8  # px: zaokruživanje i nagnut papir
SMALL_TEXT = 24  # px na 1080×1920


def analyze(frame: dict, t: float, it: dict) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    if frame.get("error"):
        return [("skip", f"{t:.2f}s: proba nije uspela ({frame['error']})")]
    els, texts = frame.get("els") or [], frame.get("texts") or []
    scene = it.get("scene", 2)
    tag = f"{t:5.2f}s {it['kind']}"
    seen = set()

    def add(sev, msg):
        # scena pisana za ovaj video: traka, brojač, lupa i maska namerno prelaze ivicu; presuđuje pregled kadrova, ne mera
        if sev == "must" and it.get("kind") == "custom":
            sev = "aim"
        if msg not in seen:
            seen.add(msg)
            out.append((sev, f"{tag}: {msg}"))

    vis = [e for e in els if e["layer"] == "visual"]
    vtext = [x for x in texts if x["layer"] == "visual"]
    # Sitan tekst (forbes 26.11.: desktop prozor Gmail-a i lista na punom ekranu staju po širini, a slova su ~20 px —
    # na telefonu se ne čitaju): 3+ vidljiva natpisa niža od SMALL_TEXT px = ceo vizual je sitan.
    cust = it.get("kind") == "custom"  # podloga scene pisane za video (novinski stubac, traka, papir) nije tekst za čitanje
    small = [x for x in vtext if not (cust and x.get("edge")) and 4 < x["box"]["b"] - x["box"]["t"] < SMALL_TEXT and x["box"]["r"] - x["box"]["l"] > 30
             and _area(_inter(x["box"], x["clip"])) > 1]
    if len(small) >= 3:
        add("aim", f"sitan tekst: {len(small)} natpisa niža od {SMALL_TEXT} px (npr. \"{small[0]['text'][:30]}\") — na "
                   "telefonu se ne čita: deo o kome se govori krupno (zum, scena 2) ili mobilni/izvorni oblik (principles.md 69)")
    for e in vis:
        if cust and e.get("edge"):
            continue
        shown = _visible(e)
        if _area(shown) < 1:
            continue  # potpuno van svog okvira ili ispod snimka = nevidljivo
        full = _inter(e["box"], e["clip"])
        if e.get("occ") and shown["b"] < full["b"] - CUT_TOL - 2 and not _backdrop(e["box"], e["clip"]) and e["tag"] != "IMG":
            add("must", f"element prelazi liniju podele i snimak ga seče ({e['tag']} {e['box']['r'] - e['box']['l']:.0f}×"
                        f"{e['box']['b'] - e['box']['t']:.0f}) (principles.md 66)")
        b, bl = e["box"], e["bleed"]
        drawn = {"l": b["l"] - bl["l"], "t": b["t"] - bl["t"], "r": b["r"] + bl["r"], "b": b["b"] + bl["b"]}
        # ivica okvira koja je ivica ekrana ili linija ispod koje je snimak: efekat tamo nije vidljivo isečen
        cl, o = e["clip"], e.get("occ")
        sides = {"l": cl["l"] - drawn["l"] if cl["l"] > 1 else 0, "t": cl["t"] - drawn["t"] if cl["t"] > 1 else 0,
                 "r": drawn["r"] - cl["r"] if cl["r"] < 1079 else 0,
                 "b": 0 if cl["b"] >= 1919 or (o and cl["b"] >= o["t"] - 2) else drawn["b"] - cl["b"]}
        # element priljubljen uz ivicu okvira (portret preko cele visine pozornice scene 3): ta strana nastavlja u ivicu,
        # efekat tu nema šta da pokaže (test 22.11., spotlight 146–934 × 480–1440)
        sides = {k: (0 if abs(b[k] - cl[k]) <= 2 else v) for k, v in sides.items()}
        if bl.get("strong") and e["by"] != "screen" and _over(b, cl) <= 1 and max(sides.values()) > CUT_TOL:
            add("must", f"isečen glow/senka elementa ({e['tag']}, {max(sides.values()):.0f} px van okvira) — okvir mora "
                        "da ima mesta i za efekat (principles.md 71)")
        cut = _over(b, e["clip"])
        if e["tag"] not in ("IMG", "VIDEO", "CANVAS") and e["by"] != "screen" and cut > CUT_TOL + 2 and not _backdrop(b, e["clip"]):
            add("must", f"isečen element ({e['tag']} {b['r'] - b['l']:.0f}×{b['b'] - b['t']:.0f}, {cut:.0f} px odsečeno, "
                        f"{e['by']}) — ceo ili nikako (principles.md 66, 71)")
        # stil čitanja (principles.md 96): izbledela stranica namerno ide preko ivica; proverava se samo rečenica (focus)
        reading_page = e["tag"] == "IMG" and bool(frame.get("focus"))
        if e["by"] == "screen" and _over(b, {"l": 0, "t": 0, "r": 1080, "b": 1920}) > CUT_TOL and _area(b) > 4000 and not reading_page:
            add("must", f"element izlazi van ekrana ({e['tag']} {b['l']:.0f}…{b['r']:.0f} × {b['t']:.0f}…{b['b']:.0f})")
    vtext = [x for x in vtext if _area(_visible(x)) > 1]  # tekst ispod snimka ili van okvira se ne vidi
    vis = [e for e in vis if _area(_visible(e)) > 1]
    for x in vtext:
        if cust and x.get("edge"):
            continue
        if _over(_ink({**x, "clip": x["box"]}), x["clip"]) > 2 and not x.get("ellipsis") and (not cust or it.get("_settled")):  # maska u pokretu nije sečenje
            add("must", f"isečen tekst \"{x['text']}\" ({x['by']})")
        if _ink(x)["t"] < SAFE_TOP - (SAFE_TOL if cust else 0) and x["box"]["b"] > 0:
            add("aim", f"tekst \"{x['text']}\" je pod gornjom trakom (y {x['box']['t']:.0f} < {SAFE_TOP}) (principles.md 60)")
    # Marker nikad preko drugog markera (CCC 23.12., principles.md 120): tamnija pruga između redova
    bars = [e["box"] for e in els if e.get("mark")]
    if any(_area(_inter(a, b)) > 0.04 * min(_area(a), _area(b)) for i, a in enumerate(bars) for b in bars[i + 1:] if min(_area(a), _area(b)) > 200):
        add("aim", "markeri se preklapaju: svaki red ima svoju traku, sa tankim razmakom (<Lines> ili bars() iz ccc-kit) (principles.md 120)")
    # Scena pisana za video: sav sadržaj u sigurnoj zoni (CCC 22.12.); podloga i ono sa data-ccc-bleed sme do ivice
    z = (it.get("data") or {}).get("safe")
    # ulaz (prvih 0.8 s) sme da dođe spolja; SVG platno preko cele scene nije oblik; red teksta ima vazduh iznad slova
    if z and it.get("kind") == "custom" and (it.get("_settled") or t - float(it.get("start", 0.0)) >= 0.8):
        off = [(_over(v, z), x.get("text") or x.get("tag")) for x in vtext + [e for e in vis if e["tag"] != "IMG" and not (e["tag"] == "svg" and e["box"]["r"] - e["box"]["l"] > 860)]
               if (not x.get("edge") or x.get("mark")) for v in [_ink(x)] if _area(v) > 400 and not (v["l"] <= 2 and v["r"] >= 1078)]
        off = sorted((o for o in off if o[0] > SAFE_TOL), key=lambda o: -o[0])
        if off:
            add("aim", f"van sigurne zone: {len(off)} delova, najviše {off[0][0]:.0f} px (\"{off[0][1]}\"); sadržaj ide u <Fit>, "
                       f"zona {z['l']}…{z['r']} × {z['t']}…{z['b']} (principles.md 116)")
    # titl
    cap_el = [e for e in els if e["layer"] == "caption"]
    cap_tx = [x for x in texts if x["layer"] == "caption"]
    cap = None
    if cap_el or cap_tx:
        bs = [e["box"] for e in cap_el] + [x["box"] for x in cap_tx]
        cap = {"l": min(b["l"] for b in bs), "t": min(b["t"] for b in bs), "r": max(b["r"] for b in bs), "b": max(b["b"] for b in bs)}
    if cap:
        # u splitu (scena 2, Split Screen) titl na liniji namerno stoji preko donjeg dela vizuala (senka iza titla):
        # tamo se broji samo tekst ispod titla
        cards = [] if scene in (2, 3) else [_visible(e) for e in vis if e["tag"] != "IMG"]
        for o in [_visible(x) for x in vtext] + cards:
            if _area(_inter(o, cap)) > 60:
                add("must", "titl preklapa vizual (tekst ili kartica ispod titla)")
                break
        if scene in (1, 4) and (vis or vtext):
            boxes = [e["box"] for e in vis] + [x["box"] for x in vtext]
            col = [b for b in boxes if b["r"] > cap["l"] and b["l"] < cap["r"]]
            above = [b for b in col if b["b"] <= cap["t"] + 2]
            below = [b for b in col if b["t"] >= cap["b"] - 2]
            gap = None
            if scene == 4 and above:
                gap = cap["t"] - max(b["b"] for b in above)
            elif scene == 1 and below:
                gap = min(b["t"] for b in below) - cap["b"]
            if gap is not None and gap > GAP_MAX:
                add("aim", f"razmak element ↔ titl {gap:.0f} px (cilj ~40, najviše {GAP_MAX}) (principles.md 65)")
    # Nikad poluprazan kadar (CCC 24.11., test 00:32, principles.md 97): sam natpis ili jedan red teksta na
    # celoj pozornici ostavlja gledaoca bez razloga da ostane — glavni deo mora biti na ekranu (proba posle ulaza)
    fr = fill_ratio(frame, scene)
    low = 0.10 if it.get("kind") == "comment" else FILL_MIN  # polje za komentar je jedan red po odluci (principles.md 80)
    if cust and (not fr or (it.get("data") or {}).get("clip")):
        fr = None  # SVG crtež preko cele scene se ne meri po delovima; prazan kadar hvata motion.py na gotovom videu
    if fr is not None and fr < low and it.get("kind") not in FILL_SKIP:
        add("must", f"poluprazan kadar: sadržaj pokriva {fr:.0%} pozornice (najmanje {FILL_MIN:.0%}) — glavni deo vizuala mora "
                    "biti na ekranu odmah; dok se čeka, ispuni kadar onim o čemu se govori (logoi, slika, kartica) (principles.md 97)")
    # stil čitanja (principles.md 96): istaknuta rečenica cela u sigurnoj zoni i u sredini, kad kamera stigne
    rel = t - float(it.get("start", 0.0))
    for fb in frame.get("focus") or []:
        if rel < FOCUS_SETTLE:
            break
        top_min = SAFE_TOP - 10 if fb["t"] < 960 else 0
        if fb["l"] < 80 or fb["r"] > 1000 or fb["t"] < top_min or (cap and fb["b"] > cap["t"] - 6) or fb["b"] > 1920:
            add("must", f"istaknuta rečenica nije cela u sigurnoj zoni ({fb['l']:.0f}…{fb['r']:.0f} × {fb['t']:.0f}…{fb['b']:.0f}) "
                        "(principles.md 96)")
        elif abs((fb["l"] + fb["r"]) / 2 - 540) > 40:
            add("aim", f"istaknuta rečenica nije u sredini ({(fb['l'] + fb['r']) / 2 - 540:+.0f} px) (principles.md 96)")
    if scene == 4 and (vis or vtext) and it.get("_settled", True):  # centriranje samo u smirenom kadru (posle taktova)
        bx = [e["box"] for e in vis] + [x["box"] for x in vtext]
        u = {"l": min(b["l"] for b in bx), "r": max(b["r"] for b in bx)}
        off = (u["l"] + u["r"]) / 2 - 540
        if abs(off) > CENTER_TOL and u["r"] - u["l"] < 1000:
            add("aim", f"grupa nije centrirana ({off:+.0f} px od sredine) (principles.md 56)")
    return out


def probe(job, p: dict, times: list[float] | None = None) -> list[tuple[str, str]]:
    from .render import fps_mult, render_props
    from .visuals import render_spec
    spec = render_spec(job, p) or {}
    samples = sample_times(spec)
    if times:
        items = spec.get("items") or []
        samples = [(t, next((x for x in items if x["start"] <= t < x["end"]), {"kind": "?", "scene": 1})) for t in times]
    if not samples:
        return []
    fps = p["fps"] * fps_mult(p)
    props = render_props(job, p)
    out_json = job.dir / "geometry-probe.json"
    frames = [str(int(round(t * fps))) for t, _ in samples]
    # pad probe NIJE "0 grešaka" (revizija 24.11.: kod klijenta probe.mjs nije postojao, a build je pisao ✓):
    # "skip" = provera se nije izvršila; build to piše kao ✗ i CCC_GEOMETRY_SKIPPED
    if not (REMOTION / "probe.mjs").exists():
        return [("skip", f"nema {REMOTION / 'probe.mjs'} (instalacija nepotpuna: ccc setup)")]
    try:
        r = subprocess.run(["node", str(REMOTION / "probe.mjs"), str(props), str(out_json), *frames], cwd=REMOTION,
                           capture_output=True, text=True, timeout=PROBE_TIMEOUT)
    except subprocess.TimeoutExpired:
        return [("skip", f"proba nije završila za {PROBE_TIMEOUT // 60} min (pregledač zaglavljen)")]
    if r.returncode != 0 or "CCC_PROBE_DONE" not in r.stdout:
        return [("skip", "proba nije uspela: " + (r.stderr or r.stdout).strip()[-400:])]
    data = json.loads(out_json.read_text())
    found: list[tuple[str, str]] = []
    for (t, it), fr in zip(samples, data["frames"]):
        found += analyze(fr, t, it)
    (job.dir / "geometry.json").write_text(json.dumps([{"sev": s, "msg": m} for s, m in found], ensure_ascii=False, indent=1))
    return found
