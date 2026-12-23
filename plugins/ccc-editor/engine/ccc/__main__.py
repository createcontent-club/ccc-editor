"""CCC engine — komande:

  ./ccc doctor [--quick]             provera instalacije (alati, fontovi, modeli, Remotion)
  ./ccc name <video>                 ime projekta za ovaj snimak (bezbedno: mala slova, cifre, crtice)
  ./ccc prepare <video>              prijem + normalizacija + transkripcija + automatski rezovi
  ./ccc transcript <ime>             rečenice sa ID-jevima reči (za odluke o retake-ovima)
  ./ccc remove <ime> w12-w20 <razlog>  izbaci reči (retake | false-start | off-script | filler | …)
  ./ccc keep <ime> w30-w31           vrati reči (poništava automatsko ili ručno izbacivanje)
  ./ccc cut <ime>                    ponovo izračunaj rezove (posle izmena podešavanja)
  ./ccc review <ime>                 pregled rezova za stajanje #1
  ./ccc render <ime> [--final]       preview (540×960) ili final (1080×1920)
  ./ccc check <ime>                  automatska provera (reči, pauze, klikovi, sinhronizacija, frejmovi)
  ./ccc picker <ime> [--format F]    otvori CCC Editing Style Menu (format → stil), sačekaj izbore → work/<ime>/choices.json
                                     (radi i dok priprema još traje; kod 2 = klijent nije izabrao u roku)
  ./ccc choices <ime> k=v …          upiši/izmeni izbore bez stranice (format, hook_text, hook_style, hook_position, hook_duration=start|full,
                                     caption_style, color, camera; Split: top_style, web=on|off, links="url url"; Dynamic: + sfx=on|off)
                                     — rezervni put i izmene posle isporuke
  ./ccc formats                      formati u meniju i šta svaki preuzima iz Basic-a (pravila u engine/ccc/formats.py)
  ./ccc build <ime>                  izbori → titlovi, kamera, hook, zvuk, final render, provera, izvoz, izveštaj
  ./ccc transcript <ime> [wA-wB] [--words]   delovi sa ID-jevima; --words = svaka reč (w14:First), izbačene ~…~
  ./ccc at <ime> 0:22 [--original]   šta se govori u gotovom videu (ili originalu) u tom trenutku + ID-jevi
  ./ccc support-info                 blok za Discord podršku (verzije, sistem, instalacija, poslednja greška)
  ./ccc update-check [--force]       da li postoji novija verzija plugina (GitHub, keš 6 h) · ./ccc update = ažuriraj
  ./ccc clean [<ime>|--all]          disk: briše teške fajlove (snimak, zvuk, renderi) — vraćaju se sami iz originala
  ./ccc report <ime>                 izveštaj za klijenta (engleski)
  ./ccc word <ime> wID "tekst"       ispravi tekst reči u titlu (npr. ime brenda) — tajming i rezovi ostaju
  ./ccc keys <ime>                   glavne reči po titlu (Minimal stil)
  ./ccc key <ime> <br. titla> <reč>  ručno postavi glavnu reč titla (Minimal)
  ./ccc approve <ime> <korak>        zabeleži odobrenje: cut | captions | hook | camera | audio | final
  ./ccc captions <ime> [--style S] [--color C]
                                     titlovi: clean (Stil 1) | karaoke (Stil 2, C = boja naglaska) | box (Stil 3) | minimal (Stil 4)
  ./ccc retime <ime>                 tačnija vremena reči oko brojeva/simbola (bez ponovne transkripcije i rezova)
  ./ccc hook <ime> "tekst" [--style S] [--color C]
                                     text hook: box (Stil 1) | serif (Stil 2) | color (Stil 3) | stack (Stil 4, deli se sa "|"); C = boja brenda;
                                     --position below (ispod titla) | above (iznad glave)
  ./ccc camera <ime> [--off]         pokreti kamere: punch-in na rezovima + spor push-in, centar na licu
  ./ccc audio <ime> [--off]          audio fix: izmeri → šum/de-esser/kompresor → -14 LUFS; A/B fajlovi u work/<ime>/ab/
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from .audio import loudness
from .project import DEFAULT_CUT, PACING, ROOT, SPLIT_LINE, Job


def _abandoned_take(job: Job, p: dict, moved: list[dict], old_span: dict) -> list[tuple[float, float]]:
    """Posle `relisten`: delovi izvora gde su pomerene reči ranije stajale, a sada nema nijedne zadržane reči →
    napušten pokušaj. Granica je najdublja pauza između tog dela i nove pozicije reči (glas reči ostaje ceo)."""
    if not moved:
        return []
    from .cut import resolve
    from .energy import HOP, Voice
    from .media import decode_mono
    removed = resolve(p["words"], p["utterances"], p["decisions"])
    ids = {w["id"] for w in moved}
    others = [w for w in p["words"] if w["id"] not in ids and w["id"] not in removed and str(w.get("text", "")).strip()]
    o_lo = min(old_span[i][0] for i in ids); o_hi = max(old_span[i][1] for i in ids)
    n_lo = min(w["start"] for w in moved); n_hi = max(w["end"] for w in moved)
    voice = Voice(decode_mono(job.dir / "source-audio.wav"))

    def deepest(a: float, b: float) -> float:
        i0, i1 = int(a / HOP), min(len(voice.rel), int(b / HOP))
        if i1 - i0 < 3:
            return a
        seg = voice.rel[i0:i1]
        return (i0 + min(range(len(seg)), key=lambda i: seg[i])) * HOP

    out = []
    if n_lo - o_lo >= 0.3:  # reči su otišle KASNIJE: prvi pokušaj [o_lo, pauza pred n_lo]
        # Whisper zna da stavi početak reči ~0.2 s ranije (test 207.75 naspram stvarnih 207.94): pauza se traži i malo
        # posle n_lo; najdublja tačka nikad nije usred glasa reči
        b = deepest(max(o_lo, n_lo - 0.4), n_lo + 0.15)
        span = (round(max(0.0, o_lo - 0.02), 3), round(b, 3))
        if span[1] - span[0] >= 0.15 and not any(w["start"] < span[1] and w["end"] > span[0] for w in others):
            out.append(span)
            for w in moved:  # reč počinje posle pauze (inače bi prazan deo "preklapao" reč i rez bi ga zanemario)
                if w["start"] < span[1] < w["end"]:
                    w["start"] = span[1]
    if o_hi - n_hi >= 0.3:  # reči su otišle RANIJE: kasniji (napušten) pokušaj [pauza posle n_hi, o_hi]
        a = deepest(max(0.0, n_hi - 0.15), max(n_hi + 0.03, min(o_lo + 0.05, o_hi) if o_lo > n_hi else n_hi + 0.4))
        span = (round(a, 3), round(o_hi + 0.02, 3))
        if span[1] - span[0] >= 0.15 and not any(w["start"] < span[1] and w["end"] > span[0] for w in others):
            out.append(span)
            for w in moved:
                if w["start"] < span[0] < w["end"]:
                    w["end"] = span[0]
    return out


def _recut(job: Job, p: dict) -> dict:
    from . import cut
    from .audio import finalize_voice, loudness
    from .energy import Voice
    from .media import decode_mono

    src_audio = job.dir / "source-audio.wav"
    # Podešavanja = trenutni CCC standard; projekat može da prepiše pojedina polja kroz "cut_override".
    p["cut"] = {**DEFAULT_CUT, **PACING.get(p.get("pacing") or "fast", {}), **p.get("cut_override", {})}
    voice = Voice(decode_mono(src_audio))
    removed = cut.resolve(p["words"], p["utterances"], p["decisions"])
    p["segments"], p["removed"] = cut.compute(p["words"], p["utterances"], removed, voice, p["fps"], p["cut"])
    after = sum(s["srcEnd"] - s["srcStart"] for s in p["segments"])
    video_dur = sum(s["vFrames"] for s in p["segments"]) / p["fps"]
    finalize_voice(job, p)  # sa audio fix-om: obrađen izvor + -14 LUFS; bez njega: sirov isečen zvuk
    voice_dur = float(__import__("subprocess").run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(job.public / "voice.wav")],
        capture_output=True, text=True).stdout.strip())
    p["stats"] = {"before": round(p["source"]["duration"], 2), "after": round(after, 3),
                  "video": round(video_dur, 3), "voice": round(voice_dur, 3)}
    p["approved"]["cut"] = False
    job.save(p)
    return p


REFRAME_VERSION = 4  # 4: prozor nikad viši od izvora; 3: dvoje ljudi u Split-u (22.11.) · povećaj kad se promeni ccc/reframe.py → stari reframe-ovi se prave ponovo (2: režim full, 22.11.)


def _reframe(job: Job, p: dict, wide, dst, mode: str) -> dict:
    import subprocess
    env = {**os.environ, "PYTHONPATH": str(ROOT / "engine")}
    tmp = job.public / f"video-reframe-{mode}.mp4"
    r = subprocess.run([sys.executable, "-m", "ccc.reframe", str(wide), str(tmp), str(p["fps"]), mode],
                       capture_output=True, text=True, env=env)
    if r.returncode != 0 or not tmp.exists():
        raise SystemExit("Reframe nije uspeo:\n" + (r.stderr or r.stdout)[-1500:])
    tmp.replace(dst)
    info = json.loads(r.stdout.strip().splitlines()[-1])
    print(f"  ✓ {mode}: prozor {info['window'][0]}×{info['window'][1]} iz {info['source'][0]}×{info['source'][1]} "
          f"(×{info['scale']}), lice u {info['faces']}/{info['samples']} uzoraka, kamera se pomera do {info['pan_px']} px")
    if not info["faces"]:
        print("  ! lice nije nađeno — miran centralni kadar")
    return info


def _file_wide(path: Path) -> bool:
    """Horizontalan ili kvadratan kadar, mereno na normalizovanom fajlu (on je uvek u stvarnoj orijentaciji).
    p["source"] starih projekata ima sirove dimenzije iz telefona (1920×1080 + rotacija 270 = uspravan snimak,
    test 22.11.), pa se na njega ne oslanja."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                        "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    try:
        w, h = (int(x) for x in r.split(",")[:2])
    except ValueError:
        return False
    return w >= h


def _speaker_video(job: Job, p: dict) -> None:
    """Horizontalan izvor (PLAN §29.11): klijent ništa ne bira, alat sam pravi uspravni kadar.
    Split Screen: govornik u donjoj polovini (reframe split). Basic: uspravni kadar preko celog ekrana (reframe full).
    Dynamic: oba: video.mp4 = full (scena 1), video-split.mp4 = split (scena 2). Original se čuva kao video-wide.mp4."""
    cur, wide = job.public / "video.mp4", job.public / "video-wide.mp4"
    if not _file_wide(wide if wide.exists() else cur):  # uspravan: ništa; kvadratan i horizontalan: reframe
        return
    if not wide.exists():
        cur.rename(wide)
    lay = (p.get("layout") or {}).get("type") or "full"
    modes = {"split": ["split"], "dynamic": ["full", "split"]}.get(lay, ["full"])
    rf = p.get("reframe") or {}
    if rf.get("version") == REFRAME_VERSION and rf.get("modes") == modes and cur.exists() \
            and ("split" not in modes or lay == "split" or (job.public / "video-split.mp4").exists()):
        return
    print("▶ Reframe: kamera prati lice govornika (horizontalni snimak → uspravni kadar)…")
    infos = {}
    for m in modes:
        dst = cur if (m == modes[0]) else job.public / "video-split.mp4"
        infos[m] = _reframe(job, p, wide, dst, m)
    p["reframe"] = {"version": REFRAME_VERSION, "modes": modes, **infos[modes[0]], "by_mode": infos}


def _build(job: Job, name: str) -> None:
    """Izbori klijenta → gotov video. Svaki korak je ista komanda koju bi pokrenuo i ručno."""
    from .check import report, run_checks

    f = job.dir / "choices.json"
    p = job.load()
    choices = json.loads(f.read_text()) if f.exists() else p.get("choices")
    if not choices:
        raise SystemExit("Nema izbora klijenta (work/<ime>/choices.json) — pokreni ./ccc picker ili postavi pitanja.")
    from .formats import get as get_format
    choices.setdefault("format", "basic")  # projekti pre menija formata = Basic
    fmt = get_format(choices["format"])
    from .formats import DEV
    if fmt["status"] != "ready" and not DEV:
        raise SystemExit(f"Format {fmt['id']} još nije spreman (status {fmt['status']}).")
    # Horizontalan ili kvadratan snimak: više se ne zaustavlja (CCC_NEEDS_VERTICAL, QA 0.8.0); _speaker_video pravi
    # uspravni kadar sam za svaki format (PLAN §29.11, CCC 22.11.: "da se uvek odabere najbolje rešenje")
    p["choices"] = choices
    # Krug montaže (CCC 28.11.: "plugin mora definitivno da izbaci gotov video"): provere smeju da zaustave build samo
    # u prvim krugovima, dok Claude ispravlja sam; u krugu MAX_ROUNDS video se izvozi i sa onim što je ostalo (za doradu).
    p["build_round"] = int(p.get("build_round") or 0) + 1
    rnd = p["build_round"]
    p["fallback"] = rnd >= MAX_ROUNDS
    p["font"] = choices.get("font") or "ccc"  # set fontova: titlovi + hook (meri ga i hook, i render)
    p["pacing"] = choices.get("pacing") or "fast"
    if not choices.get("color"):  # boja brenda uklonjena → nazad na podrazumevanu (ranije je ostajala stara)
        p.pop("caption_accent", None)
        if isinstance(p.get("hook"), dict):
            p["hook"].pop("bg", None)
            p["hook"].pop("brand", None)
    if fmt.get("layout") in ("split", "dynamic"):  # sadržaj gore, govornik dole (crop računa korak Titlovi)
        p["layout"] = {"type": fmt["layout"], "line": SPLIT_LINE, **{k: v for k, v in (p.get("layout") or {}).items()
                                                                    if k == "cropY"}}
    elif fmt.get("layout") == "explainer":  # Visual Explainer: ceo kadar se crta uz glas (explainer.py)
        p["layout"] = {"type": "explainer"}
        p["hook"], p["camera"], p["sfx"] = None, [], None
    else:
        p.pop("layout", None)
    if (p.get("source") or {}).get("audio_only") and fmt.get("layout") != "explainer":
        raise SystemExit(f"CCC_AUDIO_ONLY: this file is only sound, so it can only become a Visual Explainer (not {fmt['title']}): "
                         f"`ccc choices {name} format=visual-explainer`, or ask for the video file.")
    if fmt.get("layout") != "explainer":
        _speaker_video(job, p)
    job.save(p)
    from .fonts import get as get_font
    if fmt.get("layout") == "explainer":
        from .explainer import STYLES, style_of
        print(f"▶ Format: {fmt['title']} · stil: {STYLES[style_of(p)]['name']} · pacing: {p['pacing']}")
    else:
        print(f"▶ Format: {fmt['title']} · font: {get_font(p['font'])['name']} · pacing: {p['pacing']}")
    print("▶ Rezovi (pacing)"); main(["cut", name])
    print("▶ Slušanje reza (gotov zvuk → zaostali pokušaji, isečen govor, tačna vremena reči)"); main(["verify", name])
    if fmt.get("layout") == "explainer":
        return _build_explainer(job, name, rnd)
    if fmt.get("layout") in ("split", "dynamic"):  # svaka scena pisana za video se proba; ona koja ne radi dobija rezervu
        from .scenes import apply, custom as _custom, ensure
        q = job.load()
        if _custom((q.get("visuals") or {}).get("items")) or any(x.get("was") for x in (q.get("visuals") or {}).get("items") or []):
            print("▶ Scene (proba svake)")
            swapped = ensure(job, q)
            apply(job, q, swapped)
            n = len(_custom(q["visuals"]["items"]))
            print(f"✓ {n} scena pisanih za ovaj video radi" + (f", {len(swapped)} zamenjeno šablonom (popravi fajl u scenes/ pa ponovi build)" if swapped else ""))
    color, cs, hs = choices.get("color"), choices["caption_style"], choices.get("hook_style")

    print("▶ Titlovi"); main(["captions", name, "--style", cs] + (["--color", color] if color and cs == "karaoke" else []))
    print("▶ Kamera"); main(["camera", name] + ([] if choices.get("camera", "zoom") == "zoom" else ["--off"]))
    print("▶ Hook")
    if choices.get("hook_text") and hs:
        from .hook import BRAND
        pos = choices.get("hook_position", "below")
        if pos == "auto":  # Dynamic: hook prati scenu otvaranja (1 → ispod titla, 2 → na liniji)
            from .dynamic import hook_position
            pos = hook_position(job.load())
        main(["hook", name, choices["hook_text"], "--style", hs, "--position", pos,
              "--duration", choices.get("hook_duration") or "start"]
             + (["--color", color] if color and hs in BRAND else [])
             + (["--key", choices["hook_key"]] if choices.get("hook_key") else []))
    else:
        main(["hook", name, ""])
    print("▶ Zvuk"); main(["audio", name])
    if fmt.get("layout") == "dynamic":
        print("▶ Zvučni efekti"); main(["sfx", name] + ([] if choices.get("sfx", "on") == "on" else ["--off"]))
    elif job.load().get("sfx"):  # format bez zvučnih efekata (Dynamic → Split/Basic): miks se gasi (revizija 24.11.)
        main(["sfx", name, "--off"])
    # Geometrijska provera PRE finalnog rendera (revizija 24.11.): proba meri samo raspored (props, bez videa, ~10–20 s),
    # pa kad nađe [must] build staje odmah — svaki krug ispravki više ne košta ceo render od nekoliko minuta.
    geo = None
    if fmt.get("layout") in ("split", "dynamic"):
        print("▶ Geometrija (isečeno, van ekrana, preklapanje, razmaci)")
        from .geometry import probe as geo_probe
        geo = geo_probe(job, job.load())
        for sev, msg in geo:
            print(f"! [{sev}] {msg}")
        n_must0 = sum(1 for sv, _ in geo if sv == "must")
        if n_must0 and not any(sv == "skip" for sv, _ in geo) and rnd == 1:
            # samo u prvom krugu: ispravka plana pre rendera štedi ceo render; posle toga se video uvek pravi
            print(f"✗ geometrija: {n_must0} grešaka, {sum(1 for sv, _ in geo if sv == 'aim')} za doradu")
            print(f"CCC_GEOMETRY: {n_must0} geometrijskih grešaka iznad (isečeno / preklapanje / van ekrana): popravi plan "
                  f"(ccc stills {name} <sekunde> za pogled) pa ccc build {name}. Finalni render nije pokrenut "
                  f"(krug 1/{MAX_ROUNDS}; od sledećeg kruga se video pravi i sa ovim linijama).")
            return
        if n_must0:
            print(f"! geometrija: {n_must0} grešaka ostaje za doradu (krug {rnd}/{MAX_ROUNDS}: video se pravi)")
    _sound_gate(job, name, rnd)
    print("▶ Render"); main(["render", name, "--final"])

    p = job.load()
    print("▶ Provera")
    res = run_checks(job, p, job.dir / "final.mp4")
    passed = report(res)
    p["open_issues"] = [m for ok, m, _ in res if not ok]
    job.save(p)
    if not passed and rnd < MAX_ROUNDS:
        print(f"CCC_CHECK_FAILED: provera nije prošla (krug {rnd}/{MAX_ROUNDS}): ispravi pa ponovo ./ccc build (video NIJE "
              f"izvezen). U krugu {MAX_ROUNDS} se video izvozi i sa ovim linijama.")
        sys.exit(EXIT_CHECK)
    if not passed:
        print(f"! CCC_CHECK_OPEN: {len(p['open_issues'])} provera ostaje za doradu (krug {rnd}/{MAX_ROUNDS}): video se izvozi; "
              "u izveštaju reci klijentu šta ćeš popraviti u sledećoj verziji")

    _review(job, p, name, rnd, geo)


def _review(job: Job, p: dict, name: str, rnd: int, geo: list | None) -> None:
    """Pregled pre izvoza za SVE formate (principles.md 51): provere ne vide smisao, Claude mora da pogleda svaki moment."""
    from . import motion
    from .critic import packet
    from .review_sheet import basic_items, make_pages
    from .visuals import timeline, total
    visual = (p.get("layout") or {}).get("type") in ("split", "dynamic")
    moves: dict[int, dict] = {}
    n_must = 0
    if visual:
        items = [it for it in motion.rendered_items(job, p, timeline(p)[0]) if it["kind"] != "talk"]
        # Geometrijska provera (engine/ccc/geometry.py, principles.md 65, 66, 71): urađena pre rendera
        if geo is None:
            from .geometry import probe as geo_probe
            geo = geo_probe(job, p)
        n_must = sum(1 for sv, _ in geo if sv == "must")
        skipped = [m for sv, m in geo if sv == "skip"]
        if skipped:
            print(f"✗ geometrija NIJE izvršena: {skipped[0]}")
            print("CCC_GEOMETRY_SKIPPED: the automatic layout check could not run. Look at every frame of the pages "
                  "extra carefully (cut or off-screen elements) and mention it in `ccc support-info` if it repeats")
        else:
            print(f"{'✓' if n_must == 0 else '✗'} geometrija: {n_must} grešaka, {sum(1 for sv, _ in geo if sv == 'aim')} za doradu")
        try:
            moves = motion.run(job, p, items)
        except Exception as err:  # merenje pokreta je pomoć za pogled, nikad ne ruši build
            print(f"! pokret nije izmeren ({type(err).__name__}): pogledaj trake pokreta pažljivije")
        for n, m in moves.items():
            for x in motion.lines(items[n - 1], m):
                print(f"! [pokret] moment {n} ({items[n - 1]['kind']}) {x}")
    else:
        items = basic_items(p, total(p))
    files = make_pages(job, p, items, moves)
    pages = [str(f) for f in files["pages"] + files["motion"]]
    crit = packet(job, p, items, geo or [], moves, basic=not visual)
    p["review"] = {"video_mtime": (job.dir / "final.mp4").stat().st_mtime, "pages": pages, "moments": len(items),
                   "geometry_must": n_must, "motion": sum(len(motion.lines(items[n - 1], m)) for n, m in moves.items())}
    job.save(p)
    print(f"CCC_CRITIC: {crit}: rubrika za svaki moment (uz stranice); sve prolazi → ccc critic {name} --save <json>")
    if n_must and rnd < MAX_ROUNDS:
        print(f"CCC_GEOMETRY: {n_must} geometrijskih grešaka iznad (isečeno / preklapanje / van ekrana): popravi plan ili "
              f"šablon pa ccc build {name} (krug {rnd}/{MAX_ROUNDS}; posle toga se izvozi i sa njima)")
    print(f"CCC_REVIEW_NEEDED: {len(pages)} stranica, {len(items)} momenata, krug {rnd}/{MAX_ROUNDS}: pročitaj SVAKU pre izvoza "
          f"(video još NIJE izvezen):")
    for f in pages:
        print(f"  {f}")
    print(f"sve u redu → ccc export {name}; inače popravi {'plan' if visual else 'izbor ili tekst'} pa ccc build {name}"
          + (f". Ovo je poslednji krug: upiši kritiku i sa momentima koji ne prolaze (ok: false + šta ostaje) pa ccc export "
             f"{name}: video se izvozi, ostatak ide u sledeću verziju" if rnd >= MAX_ROUNDS else ""))


SOUND_CHECKS = {"glas-isecen", "glas-tisina", "pocetak", "kraj", "rupe", "uzdasi"}


def _sound_gate(job: Job, name: str, rnd: int) -> None:
    """Rez se proverava na gotovom zvuku PRE rendera: ispravka reza tada ne košta render i pregled (proba klijenta 23.12.:
    jedan udah = tri rendera, 13 min). U poslednjem krugu se samo ide dalje, video uvek izlazi."""
    from .check import report, run_checks
    bad = [x for x in run_checks(job, job.load(), None) if not x[0] and x[2] in SOUND_CHECKS]
    if bad and rnd < MAX_ROUNDS:
        print("▶ Provera zvuka (pre rendera)")
        report(bad)
        print(f"CCC_CHECK_FAILED: rez nije čist (krug {rnd}/{MAX_ROUNDS}): ispravi pa ponovo ./ccc build. Render nije pokrenut.")
        sys.exit(EXIT_CHECK)


def _build_explainer(job: Job, name: str, rnd: int) -> None:
    """Visual Explainer posle reza: titl → zvuk → proba crteža → render → provere → pregled (isti krugovi kao ostali formati)."""
    from . import explainer as ex
    from .check import report, run_checks
    p = job.load()
    print("▶ Titlovi")
    notes = ex.pages_of(job, p)[1]
    p["captions"] = ex.captions(job, p)
    p.pop("explainer_fallback", None)  # nov krug: prvo opet pravi crtež
    job.save(p)
    print(f"✓ {len(p['captions'])} stranica titla")
    for x in notes + [n for n in (ex.font(job, p)[1], ex.color_note(p)) if n]:
        print(f"! {x}")
    print("▶ Zvuk"); main(["audio", name])
    p = job.load()
    print("▶ Crtež (proba)")
    r = ex.sheet(job, p, [0.0, ex.seconds(p) / 2, ex.seconds(p) - 0.1])
    for x in r["notes"]:
        print(f"! {x}")
    if r["bad"] and rnd == 1:
        print(f"✗ Video.tsx ne radi: {r['bad']}\nCCC_SCENE_BROKEN: popravi scenes/Video.tsx (ccc explainer {name} --check), pa ccc build {name}. "
              f"Render nije pokrenut (krug 1/{MAX_ROUNDS}; od sledećeg kruga se video pravi sa ugrađenim crtežom).")
        return
    if r["bad"]:
        p["explainer_fallback"] = str(r["bad"])[:300]
        job.save(p)
        print(f"! rezerva: Video.tsx ne radi ({r['bad']}); crta se ugrađen crtež")
    _sound_gate(job, name, rnd)
    print("▶ Render"); main(["render", name, "--final"])
    p = job.load()
    print("▶ Provera")
    res = run_checks(job, p, job.dir / "final.mp4")
    passed = report(res)
    p["open_issues"] = [m for ok, m, _ in res if not ok]
    job.save(p)
    if not passed and rnd < MAX_ROUNDS:
        print(f"CCC_CHECK_FAILED: provera nije prošla (krug {rnd}/{MAX_ROUNDS}): ispravi pa ponovo ./ccc build (video NIJE izvezen).")
        sys.exit(EXIT_CHECK)
    found = ex.measure(job.dir / "final.mp4", ex.style_of(p), ex.seconds(p))
    for x in found:
        print(f"! [{'must' if x[0] == 'titl' else 'aim'}] {ex.describe(x)}")
    from .review_sheet import make_pages
    items = ex.moments(job, p)
    files = make_pages(job, p, items, turns=ex.turns(job.dir / "final.mp4", ex.style_of(p), ex.seconds(p)))
    pages = [str(f) for f in files["pages"] + files["motion"]]  # trake prelaza se čitaju isto kao stranice
    crit = ex.packet(job, p, items, found)
    p["review"] = {"video_mtime": (job.dir / "final.mp4").stat().st_mtime, "pages": pages, "moments": len(items),
                   "geometry_must": sum(1 for x in found if x[0] == "titl"), "motion": sum(1 for x in found if x[0] == "mirno")}
    job.save(p)
    print(f"CCC_CRITIC: {crit}: rubrika za svaki moment; sve prolazi → ccc critic {name} --save <json>")
    print(f"CCC_REVIEW_NEEDED: {len(pages)} stranica (motion-N = najveći prelazi, kadar po kadar), {len(items)} momenata, krug {rnd}/{MAX_ROUNDS}: pročitaj SVAKU pre izvoza "
          f"(video još NIJE izvezen):")
    for f in pages:
        print(f"  {f}")
    print(f"sve u redu → ccc export {name}; inače popravi scenes/Video.tsx ili plan.json pa ccc build {name}"
          + (" . Ovo je poslednji krug: video se izvozi i sa onim što ostaje (upiši u kritiku)" if rnd >= MAX_ROUNDS else ""))


def _export(job: Job, p: dict) -> None:
    """Gotov i proveren final.mp4 → pored klijentovog originala (+ izveštaj; u razvoju i storyboard)."""
    from .review import client_report
    from .storage import export
    src = Path(p["source"]["path"])
    prev = p.get("exported")
    dest, note = export(job.dir / "final.mp4", src)
    p["exported"] = str(dest)
    p.setdefault("exports", []).append({"file": str(dest), "at": __import__("time").strftime("%Y-%m-%d %H:%M"),
                                        "open": (p.get("open_issues") or []) + [f"moment {x['n']}: {x.get('notes', '')}"
                                                for x in ((p.get("review") or {}).get("critic") or {}).get("open") or []]})
    open_now = p["exports"][-1]["open"]
    p["build_round"] = 0  # izmene klijenta posle izvoza = novi krugovi
    job.save(p)
    print(f"▶ Izvoz: {dest}" + (f" (prethodna verzija ostaje: {Path(prev).name})" if prev and prev != str(dest)
                                 and Path(prev).exists() else ""))
    if note:
        print(f"! EXPORT_NOTE: {note}")
    if (p.get("layout") or {}).get("type") in ("split", "dynamic"):  # struktura ovog videa — da sledeći ne liči na njega
        from .story import remember
        from .visuals import timeline
        remember(job, [it for it in timeline(p)[0] if it["kind"] != "talk"])
        from .ideas import remember as remember_idea  # ideja ovog videa: sledeći dobija druge karte (ideas.py)
        remember_idea(job, p)
        from .planner import remember_package  # logoi i avatari → paket klijenta za sledeće videe (principles.md 90)
        n_pk = remember_package(job, timeline(p)[0])
        if n_pk:
            print(f"✓ paket klijenta: {n_pk} fajl(ova) zapamćeno za sledeće videe (ccc package <ime>)")
    if (p.get("layout") or {}).get("type") == "explainer":  # ideja ovog videa: sledeći dobija drugu
        from .explainer import remember as remember_explainer
        remember_explainer(job, p)
    if open_now:
        print("! ZA DORADU (u izveštaju klijentu, jednom rečenicom: šta će biti bolje u sledećoj verziji): " + " · ".join(open_now[:8]))
    from .reveal import reveal, sources_file
    src_file = None
    if (p.get("layout") or {}).get("type") in ("split", "dynamic") or p.get("top"):
        from .web import real_visuals
        try:
            src_file = sources_file(dest, real_visuals(job, p))
        except Exception:  # izvori nikad ne ruše izvoz
            src_file = None
        if src_file:
            print(f"▶ Izvori: {src_file}")
    if reveal(dest):
        print(f"▶ Folder otvoren: {dest.parent} (klijentu: \"I opened the folder for you.\")")
    else:
        print(f"! FOLDER_NOT_OPENED: folder nije otvoren sam; klijentu reci punu putanju: {dest}")
    print("\n" + client_report(p, p["exported"], sources=src_file))
    from . import storyboard
    if storyboard.available():  # razvoj: svaki test dobija storyboard za ocenu (klijentski paket ga nema)
        sb = storyboard.make(job, p)
        print(f"\nSTORYBOARD v{sb['version']}: {sb['html']} ({sb['scenes']} scena) — objavi ga kao Artifact (vidi CLAUDE.md)")


MAX_ROUNDS = 3  # build krugova pre obaveznog izvoza (CCC 28.11.: klijent uvek dobija gotov video)


# Izlazni kodovi (QA 0.8.0, P1-31) — SKILL.md ih čita ovako:
#   0 gotovo · 1 CCC_<KOD>/greška u ulazu (poruka kaže šta da se uradi) · 2 picker: nema izbora (pitaj u chatu)
#   3 nije instaliran (wrapper `ccc`) · 4 CCC_CHECK_FAILED: provera gotovog videa pala, NIŠTA nije izvezeno
#   5 CCC_CRASH: greška u engine-u (log u logs/) — nije klijentova ni Claude-ova greška
EXIT_ERROR, EXIT_PICKER, EXIT_CHECK, EXIT_CRASH = 1, 2, 4, 5

READ_ONLY = {"reveal", "at", "transcript", "review", "report", "keys", "listen", "research", "check"}
# Komande koje ne čitaju snimak/zvuk — rade i na očišćenom projektu bez vraćanja medija.
NO_MEDIA = {"scenes", "idea", "reveal", "at", "transcript", "review", "report", "keys", "approve", "visuals", "storyboard", "feedback", "word", "key"}


REASONS = {"off-script", "retake", "false-start", "filler", "stutter"}


def _range(spec: str) -> tuple[str, str]:
    """"w3-w7" (prihvata i "–"/"—" kakve ispisuje `ccc transcript`) → ("w3", "w7")."""
    spec = spec.replace("–", "-").replace("—", "-").strip()
    a, _, b = spec.partition("-")
    return a.strip(), (b.strip() or a.strip())


class _Parser(argparse.ArgumentParser):
    """Pogrešan argument = "pogrešan unos" = izlaz 1 (SKILL.md tabela). argparse inače izlazi sa 2, a 2 znači "Style Menu
    bez izbora" — skill bi tada počeo da postavlja pitanja klijentu (revizija 24.11.). Važi i za sve podkomande."""
    def error(self, message):
        self.print_usage(sys.stderr)
        print(f"ccc: wrong input: {message}", file=sys.stderr)
        sys.exit(EXIT_ERROR)


def main(argv: list[str]) -> None:
    ap = _Parser(prog="ccc", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sp = sub.add_parser("prepare"); sp.add_argument("video"); sp.add_argument("--name")
    sp.add_argument("--force", action="store_true", help="ispočetka: briše postojeći projekat ovog imena")
    sub.add_parser("name").add_argument("video")
    sub.add_parser("doctor").add_argument("--quick", action="store_true")
    sub.add_parser("formats")
    sub.add_parser("support-info")
    sub.add_parser("update-check").add_argument("--force", action="store_true", help="ne koristi keš od 6 h")
    sub.add_parser("update")
    scl = sub.add_parser("clean"); scl.add_argument("name", nargs="?")
    scl.add_argument("--all", action="store_true", help="svi projekti (odluke ostaju, teški fajlovi se brišu)")
    srv = sub.add_parser("reveal", help="otvori folder sa poslednjim izvezenim videom (Finder / Explorer)")
    srv.add_argument("name")
    sat = sub.add_parser("at"); sat.add_argument("name"); sat.add_argument("time", help="0:22, 1:05.5 ili 22.5")
    sat.add_argument("--original", action="store_true", help="vreme je u ORIGINALNOM snimku (podrazumevano: gotov video)")
    stt = sub.add_parser("transcript"); stt.add_argument("name"); stt.add_argument("span", nargs="?", help="npr. w100-w180")
    stt.add_argument("--words", action="store_true", help="svaka reč sa svojim ID-jem (w14:First), izbačene u ~…~")
    for c in ("cut", "review", "check", "retime", "build", "report", "keys", "verify"):
        sub.add_parser(c).add_argument("name")
    sr = sub.add_parser("remove"); sr.add_argument("name"); sr.add_argument("words"); sr.add_argument("reason")
    sk = sub.add_parser("keep"); sk.add_argument("name"); sk.add_argument("words")
    # Isecanje zvuka koji NIJE u transkriptu (zaostali pokušaj koji je Whisper "progutao", vidi `ccc verify`):
    # izvorne sekunde start–end postaju prazan deo (kao dah/šum) — preživi svaki ponovni rez.
    so = sub.add_parser("cutout"); so.add_argument("name"); so.add_argument("start", type=float, nargs="?")
    so.add_argument("end", type=float, nargs="?"); so.add_argument("reason", nargs="?", default="retake")
    # poništi isečak (PLAN §29.33): `cutout <ime> --undo` = poslednji, `cutout <ime> --undo <s>` = onaj koji sadrži s
    so.add_argument("--undo", action="store_true")
    # Brza provera vizuala bez celog rendera: kadrovi gotove kompozicije u zadatim sekundama (izlaz) → work/<ime>/stills/
    st = sub.add_parser("stills"); st.add_argument("name"); st.add_argument("times", nargs="+", type=float)
    # Scene pisane za ovaj video (engine/ccc/scenes.py): radni list za svaku scenu; --check = proba, mere i slike
    sz = sub.add_parser("scenes"); sz.add_argument("name"); sz.add_argument("only", nargs="*", help="samo ove scene")
    sz.add_argument("--check", action="store_true")
    # Visual Explainer (engine/ccc/explainer.py): radni list za dizajnera; --set plan.json; --check = probni kadrovi (cela slika ili sekunde)
    sxp = sub.add_parser("explainer"); sxp.add_argument("name"); sxp.add_argument("--set", dest="plan")
    sxp.add_argument("--check", nargs="*", type=float); sxp.add_argument("--logo", nargs="+", default=[])
    sxp.add_argument("--tiles", nargs=2, metavar=("PNG", "NAMES"))  # snimak ekrana sa N naslovnica jedna pored druge → N slika
    sxp.add_argument("--files", action="store_true"); sxp.add_argument("--gallery", action="store_true")
    sub.add_parser("idea").add_argument("name")  # stil, karte za ovaj video i šta je klijent već dobio (ideas.py)
    # Materijal za scene pisane za video: papir, isečen govornik, logotipi; --talk w12-w20 = portret koji to izgovara
    sm = sub.add_parser("scene-assets"); sm.add_argument("name"); sm.add_argument("--talk", nargs="+", default=[])
    # Geometrijska provera (engine/ccc/geometry.py): probni render meri raspored → isečeno, van ekrana, preklapanje, razmaci
    ge = sub.add_parser("geometry"); ge.add_argument("name"); ge.add_argument("times", nargs="*", type=float)
    sn = sub.add_parser("render"); sn.add_argument("name"); sn.add_argument("--final", action="store_true")
    su = sub.add_parser("audio"); su.add_argument("name"); su.add_argument("--off", action="store_true")
    # Zvučni efekti (engine/ccc/sfx.py): Dynamic, samo bitni momenti; --off = samo glas
    sx = sub.add_parser("sfx"); sx.add_argument("name"); sx.add_argument("--off", action="store_true")
    sc = sub.add_parser("camera"); sc.add_argument("name"); sc.add_argument("--off", action="store_true")
    from .formats import CAPTION_STYLES, HOOK_STYLES
    sp_c = sub.add_parser("captions"); sp_c.add_argument("name")
    sp_c.add_argument("--style", choices=CAPTION_STYLES, help="stil titla (podrazumevano: dosadašnji ili clean)")
    sp_c.add_argument("--color", help="boja naglaska za Karaoke: hex (#FF5A1F) ili naziv (yellow, green, blue…)")
    sh = sub.add_parser("hook"); sh.add_argument("name"); sh.add_argument("text", nargs="?", default="")
    sh.add_argument("--style", choices=HOOK_STYLES, help="stil hooka (podrazumevano: dosadašnji ili box)")
    sh.add_argument("--color", help="boja brenda za Stil 3/4 (hex ili naziv); podrazumevano: boja brenda iz titlova")
    sh.add_argument("--key", help="glavna fraza na kartici (paper, noir, card): tačan deo teksta hooka; bez nje se bira sama")
    sh.add_argument("--position", choices=["below", "above", "line"],
                    help="below = ispod titla (podrazumevano), above = iznad glave, line = linija podele (Split Screen)")
    sh.add_argument("--duration", choices=["start", "full"],
                    help="start = samo na početku (podrazumevano), full = ceo video (samo Basic)")
    spk = sub.add_parser("picker"); spk.add_argument("name")
    spk.add_argument("--timeout", type=float, default=1800, help="sekunde čekanja na izbor (podrazumevano 30 min)")
    spk.add_argument("--no-open", action="store_true", help="ne otvaraj pregledač (samo ispiši adresu)")
    spk.add_argument("--format", help="otvori direktno dashboard ovog formata (npr. basic), bez glavnog menija")
    sq = sub.add_parser("choices"); sq.add_argument("name"); sq.add_argument("pairs", nargs="*")
    sv = sub.add_parser("visuals"); sv.add_argument("name"); sv.add_argument("--set", dest="plan")
    # posle 2 odbijena plana: momenti koji ne prolaze postaju govornik sam, plan se uvek sačuva (montaža ne staje)
    sv.add_argument("--fallback", action="store_true")
    # Pravi asseti sa interneta (Split Screen, PLAN §12) — engine/ccc/web.py
    sf = sub.add_parser("fetch"); sf.add_argument("name"); sf.add_argument("url"); sf.add_argument("--for", dest="for_word")
    sf.add_argument("--as", dest="as_name")
    ss = sub.add_parser("shot"); ss.add_argument("name"); ss.add_argument("url"); ss.add_argument("--for", dest="for_word")
    ss.add_argument("--find"); ss.add_argument("--selector"); ss.add_argument("--mobile", action="store_true")
    ss.add_argument("--crop", action="store_true", help="samo traženi element (npr. objava), ne ceo ekran")
    ss.add_argument("--as", dest="as_name")
    ss.add_argument("--keep", action="store_true", help="sačuvaj i kad engine misli da je zid (pogledao si sliku i dobra je)")
    ss.add_argument("--mark", action="append", dest="marks", default=[],
                    help="tačna fraza sa stranice (ime, cifra) koja se ističe markerom kad se izgovori; može više puta")
    sl = sub.add_parser("logo"); sl.add_argument("name"); sl.add_argument("brand"); sl.add_argument("--domain")
    spk = sub.add_parser("package", help="paket vizuala klijenta (logoi, avatari iz ranijih videa): lista ili --use")
    spk.add_argument("name"); spk.add_argument("--use", nargs="*", default=None)
    sc2 = sub.add_parser("clip"); sc2.add_argument("name"); sc2.add_argument("url"); sc2.add_argument("--for", dest="for_word")
    sc2.add_argument("--from", dest="t_from", type=float, required=True); sc2.add_argument("--to", dest="t_to", type=float, required=True)
    sc2.add_argument("--as", dest="as_name")
    sub.add_parser("research").add_argument("name")
    sa2 = sub.add_parser("assets"); sa2.add_argument("name"); sa2.add_argument("--add", dest="add_file")
    sa2.add_argument("--note", default="")
    # pogrešno preuzet fajl (PLAN §29.27): briše original, pripremljene kopije i zapis porekla; nikad fajl iz plana
    sa2.add_argument("--remove", dest="remove_file")
    sw = sub.add_parser("word"); sw.add_argument("name"); sw.add_argument("id"); sw.add_argument("text", nargs="?")
    # tačno vreme reči u izvoru (PLAN §29.33: reč postavljena na udah, relisten je nije pomerio): --at <s> <e>
    sw.add_argument("--at", nargs=2, type=float, metavar=("START", "END"))
    sl = sub.add_parser("listen"); sl.add_argument("name"); sl.add_argument("start", type=float); sl.add_argument("end", type=float)
    sy = sub.add_parser("key"); sy.add_argument("name"); sy.add_argument("index", type=int); sy.add_argument("word")
    sa = sub.add_parser("approve"); sa.add_argument("name"); sa.add_argument("gate", choices=["cut", "captions", "hook", "camera", "audio", "final"])
    rl = sub.add_parser("relisten"); rl.add_argument("name"); rl.add_argument("start", type=float); rl.add_argument("end", type=float)
    rl.add_argument("--words", help="reči ovog dela, npr. w149-w160 (kad su im sadašnja vremena pogrešna)")
    rl.add_argument("--replace", action="store_true",
                    help="tekst ovih reči zameni onim što se čuje (Whisper izostavio ime ili izmislio reč)")
    cr = sub.add_parser("critic"); cr.add_argument("name"); cr.add_argument("--save", required=True)  # kritika pre izvoza (critic.py)
    ex = sub.add_parser("export"); ex.add_argument("name")  # Split Screen: izvoz posle pregleda kadrova (CCC_REVIEW_NEEDED)
    sb = sub.add_parser("storyboard"); sb.add_argument("name"); sb.add_argument("--label")
    sb.add_argument("--artifact", help="URL objavljenog storyboard-a (upisuje se u meta.json poslednje verzije)")
    sfb = sub.add_parser("feedback"); sfb.add_argument("name"); sfb.add_argument("--save", dest="notes", required=True,
                                                                                help="JSON iz ArtifactData list (kolekcija notes)")
    sfb.add_argument("--version", type=int)
    sle = sub.add_parser("lessons"); sle.add_argument("--kind"); sle.add_argument("--last", type=int, default=40)
    a = ap.parse_args(argv)

    if a.cmd == "lessons":  # razvoj: sve što je naučeno iz storyboard ocena (engine/ccc/storyboard.py)
        from .storyboard import lessons
        print(lessons(a.kind, a.last))
        return

    if a.cmd == "doctor":
        import subprocess
        from .project import CODE
        r = subprocess.run([sys.executable, str(CODE / "tools" / "doctor.py")] + (["--quick"] if a.quick else []))
        sys.exit(r.returncode)

    if a.cmd in ("update-check", "update"):  # najnovija verzija plugina (engine/ccc/update.py); nikad ne ruši izmenu
        from . import update
        st = update.check(force=a.force) if a.cmd == "update-check" else update.apply()
        print(update.line(st))
        return

    if a.cmd == "support-info":  # jedan blok za Discord podršku (engine/ccc/support.py)
        from .support import report
        print("```\n" + report() + "\n```")
        return

    if a.cmd == "clean":  # disk: teški fajlovi (snimak, zvuk, renderi) — vraćaju se sami iz originala kad zatrebaju
        from .storage import clean, projects, space_report
        if not a.name and not a.all:
            print("Projekti na disku:\n" + space_report() + "\n`ccc clean <ime>` ili `ccc clean --all`")
            return
        total = 0
        for job in ([Job(a.name)] if a.name else projects()):
            if not job.exists:
                raise SystemExit(f"Nema projekta '{job.name}'.")
            job.lock()
            freed = clean(job)
            total += freed
            print(f"  {job.name}: {freed / 1024 ** 3:.2f} GB")
        print(f"✓ oslobođeno {total / 1024 ** 3:.1f} GB (odluke, izbori, asseti i izvezeni videi ostaju)")
        return

    if a.cmd == "formats":
        from . import formats as F
        for f in F.FORMATS:
            print(f"{f['id']:14s} {f['status']:6s} {f['title']}")
            if f["status"] == "ready" or f["elements"] != F.fmt("x", "", "")["elements"]:
                for el, rules in f["elements"].items():
                    print(f"    iz Basic-a: {el:9s} " + ", ".join(f"{k}={v}" for k, v in rules.items()))
                for el in set(F.BASIC) - set(f["elements"]):
                    print(f"    iz Basic-a: {el:9s} — NE KORISTI SE")
            for o in f["own"]:
                print(f"    sopstveno:  {o}")
        return

    if a.cmd == "name":
        # 1. red = ime projekta (jedinstveno: drugi fajl istog imena dobija -2, -3…); 2. red = orijentacija —
        # Claude je zna PRE menija (horizontalan/kvadratan snimak → Split Screen, Basic traži uspravan).
        from .media import probe
        from .project import unique_name
        src = Path(a.video).expanduser()
        if not src.is_file():
            raise SystemExit(f"CCC_NO_FILE: there is no video file at {src}")
        nm = unique_name(src.resolve())
        print(nm)
        try:
            i = probe(src)
            kind = "vertical" if i["height"] > i["width"] else "square" if i["height"] == i["width"] else "horizontal"
            print(f"orientation: {kind} {i['width']}x{i['height']} · {i['duration']:.0f}s · "
                  f"{'sound' if i['has_audio'] else 'NO SOUND'}")
        except SystemExit as e:
            print(f"orientation: unknown ({e})")
        print(f"files: {Job(nm).desk}")  # ovde Claude piše research.json, plan.json, critic.json i scenes/*.tsx
        return

    if a.cmd == "picker":  # ne zavisi od pripreme — izbori idu u zaseban fajl
        from .picker import run as run_picker
        job = Job(a.name)
        p = job.load() if job.exists else {"name": a.name}
        choices, status = run_picker(job, p, a.timeout, not a.no_open, a.format)
        if choices is None:
            if status == "not_opened":
                print("CCC_PICKER_NOT_OPENED: the browser did not open the Style Menu: ask the questions in Claude Code "
                      "(or give the client the address above to open by hand: `ccc picker <name> --no-open`).")
            else:
                print("CCC_PICKER_TIMEOUT: no choice within the time limit: ask the questions in Claude Code.")
            sys.exit(EXIT_PICKER)
        job.dir.mkdir(parents=True, exist_ok=True)
        (job.dir / "choices.json").write_text(json.dumps(choices, indent=1, ensure_ascii=False))
        print("✓ izbori: " + json.dumps(choices, ensure_ascii=False))
        return

    if a.cmd == "package":  # paket vizuala klijenta (engine/ccc/planner.py, principles.md 90)
        from .planner import package_list, package_use
        if a.use:
            print("✓ iz paketa: " + ", ".join(package_use(Job(a.name), a.use)))
        else:
            print(package_list())
        return

    if a.cmd in ("fetch", "shot", "logo", "clip", "research"):  # pravi asseti sa interneta (engine/ccc/web.py)
        from . import web
        job = Job(a.name)
        cf = job.dir / "choices.json"
        if a.cmd in ("fetch", "shot", "clip"):
            a.url = web.check_url(a.url)
        if a.cmd != "research" and cf.exists() and json.loads(cf.read_text()).get("web") is False \
                and not (a.cmd != "logo" and web._from_link(job, a.url)):
            raise SystemExit("Klijent je isključio prave vizuale sa interneta (dashboard) — dozvoljeni su samo njegovi linkovi "
                             f"({', '.join(web.client_links(job)) or 'nema ih'}). Koristi animirane šablone ili njegove fajlove.")
        if a.cmd == "fetch":
            print(f"✓ preuzeto: {web.fetch(job, a.url, a.for_word, a.as_name)}")
        elif a.cmd == "shot":
            name, res = web.shot(job, a.url, a.for_word, a.find, a.selector, a.mobile, a.as_name, a.crop, a.keep, a.marks)
            r = res.get("rect")
            for m in res.get("marks") or []:
                print(f"  {'✓' if m.get('rect') else '✗'} oznaka \"{m['text']}\"" + ("" if m.get("rect") else
                      " nije nađena na vidljivom delu stranice (proveri tačan tekst ili skroluj --find bliže)"))
            # stil čitanja (principles.md 96): rečenica staje u ~900 px širine; red teksta tada mora biti ≥ 40 px na ekranu
            small = [m for m in res.get("marks") or [] if (m.get("block") or {}).get("w") and
                     m["block"]["lh"] * 900 / m["block"]["w"] < 40]
            if small and not a.mobile:
                print(f"  ⚠ tekst rečenice oko oznake \"{small[0]['text']}\" biće sitan na telefonu (kolona široka, slova mala) — "
                      "za istaknut tekst snimi stranicu sa --mobile (krupna slova, kolona preko cele širine)")
            if res.get("partial"):
                print(f"  ⚠ \"{a.find or a.selector}\" je veći od ekrana — deo je isečen; uzmi kraću frazu (naslov, jedna rečenica)")
            print(f"✓ screenshot: {name} · {res.get('w')}×{res.get('h')} · \"{(res.get('title') or '')[:70]}\""
                  + (f" · deo \"{a.find or a.selector}\": x {r['x']} y {r['y']} w {r['w']} h {r['h']} (za focus/highlight)" if r else "")
                  + ("" if res.get("found") else f" · ⚠ \"{a.find or a.selector}\" nije nađen na stranici"))
            if (res.get("matches") or 0) > 1:
                print(f"  ⚠ \"{a.find}\" se na stranici javlja {res['matches']} puta: fokus je na najkrupnijem, a možda nije onaj "
                      "o kome se govori — pogledaj snimak ili uzmi frazu koja se javlja jednom (naslov, cela rečenica)")
            if not res.get("found"):
                print("  ⚠ bez nađenog dela nema fokusa: u planu ovaj snimak ide bez `highlight` (ceo ekran, lagan zum), "
                      "ili snimi ponovo sa frazom koja postoji na stranici")
        elif a.cmd == "logo":
            print(web.logo(job, a.brand, a.domain))
        elif a.cmd == "clip":
            print(f"✓ isečak: {web.clip(job, a.url, a.for_word, a.t_from, a.t_to, a.as_name)}")
        else:
            print(web.research_summary(job))
        return

    if a.cmd == "assets":  # Split Screen: klijentovi fajlovi — priprema + pregled za Claude-a (engine/ccc/assets.py)
        from .assets import add, describe, prepare
        job = Job(a.name)
        job.lock()
        if a.add_file:
            print(f"✓ dodat fajl: {add(job, Path(a.add_file).expanduser(), a.note)}")
        if a.remove_file:
            from .assets import adir, nfc, uid
            name = nfc(Path(a.remove_file).name)
            f = adir(job) / name
            if not f.exists():
                raise SystemExit(f"Nema fajla {name} u assets/ (vidi `ccc assets {a.name}`)")
            pf = job.dir / "project.json"
            plan = json.loads(pf.read_text()).get("visuals") if pf.exists() else None
            if plan and name in json.dumps(plan, ensure_ascii=False):
                raise SystemExit(f"{name} je u planu vizuala: prvo ga zameni u planu (`ccc visuals {a.name} --set …`), pa obriši")
            f.unlink()
            for sub_d in ("_ready", "_preview"):
                for x in (adir(job) / sub_d).glob(uid(name) + "*"):
                    x.unlink()
            sf = adir(job) / "_sources.json"
            if sf.exists():
                src = json.loads(sf.read_text())
                if src.pop(name, None) is not None:
                    sf.write_text(json.dumps(src, indent=1, ensure_ascii=False))
            cf = job.dir / "choices.json"
            if cf.exists():
                ch = json.loads(cf.read_text())
                if any(nfc(x.get("file", "")) == name for x in ch.get("assets", [])):
                    ch["assets"] = [x for x in ch["assets"] if nfc(x.get("file", "")) != name]
                    cf.write_text(json.dumps(ch, indent=1, ensure_ascii=False))
            print(f"✓ obrisan fajl: {name} (i njegov zapis porekla)")
        cf = job.dir / "choices.json"
        notes = {x["file"]: x.get("note", "") for x in json.loads(cf.read_text()).get("assets", [])} if cf.exists() else {}
        print(describe(prepare(job, notes)))
        return

    if a.cmd == "choices":  # ne zavisi od pripreme
        from .picker import validate
        job = Job(a.name)
        job.lock()
        f = job.dir / "choices.json"
        cur = json.loads(f.read_text()) if f.exists() else {}
        from .formats import CHOICE_KEYS, carry_over
        pairs = []
        for kv in a.pairs:
            k, sep, v = kv.partition("=")
            if not sep:
                raise SystemExit(f"CCC_BAD_CHOICE: expected key=value, got: {kv}")
            if k.strip() not in CHOICE_KEYS:  # tipfeler ("hook_txt") se ranije tiho ignorisao
                raise SystemExit(f"CCC_BAD_CHOICE: unknown key '{k.strip()}'. Use: "
                                 f"{', '.join(x for x in CHOICE_KEYS if x != 'assets')}")  # assets = interni ključ
            pairs.append((k.strip(), v.strip() or None))
        new_fmt = next((v for k, v in pairs if k == "format"), None)
        if new_fmt and new_fmt != cur.get("format", "basic"):  # drugi format: ostaje sve što on dozvoljava
            cur = carry_over(cur, new_fmt)
        for k, v in pairs:
            cur[k] = v
        try:
            clean = validate(cur)
        except ValueError as err:
            raise SystemExit(str(err))
        if cur.get("assets") and clean.get("top_style"):  # Split Screen: klijentovi fajlovi + napomene ostaju
            clean["assets"] = cur["assets"]
        job.dir.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(clean, indent=1, ensure_ascii=False))
        print("✓ izbori: " + json.dumps(clean, ensure_ascii=False))
        pj = job.dir / "project.json"
        if clean.get("hook_text") and pj.exists():
            from .hook import text_warnings
            try:
                for m in text_warnings(json.loads(pj.read_text()), clean["hook_text"]):
                    print(f"! hook: {m}")
            except Exception:  # noqa: BLE001 — upozorenje nikad ne ruši čuvanje izbora
                pass
        return

    if a.cmd == "prepare":
        from .media import normalize, probe
        from .transcribe import transcribe
        src = Path(a.video).expanduser().resolve()
        if not src.is_file():
            raise SystemExit(f"CCC_NO_FILE: there is no video file at {src}")
        from .project import same_source, unique_name
        job = Job(a.name or unique_name(src))
        job.lock()
        if job.exists:
            # QA 0.8.0, P0: ponovni prepare je tiho brisao sve odluke, a drugi video istog imena preuzimao tuđe
            # izbore, assete i izvoz (u Split Screen-u čak sliku starog videa).
            try:
                old = job.load()
            except (OSError, json.JSONDecodeError):
                old = {}
            if not a.force:
                if same_source(old, src):
                    raise SystemExit(f"CCC_PROJECT_EXISTS: '{job.name}' is already prepared for this video: keep "
                                     "using it (changes go through `ccc build`). Only to start over from scratch: "
                                     "`ccc prepare <video> --force` (deletes its edits).")
                raise SystemExit(f"CCC_NAME_TAKEN: project '{job.name}' belongs to another video: run without "
                                 "--name (or use the name `ccc name` prints).")
        else:
            job.wipe_desk()  # nov projekat: fajlovi ranijeg, obrisanog projekta istog imena ne smeju da uđu u njega
        if a.force:  # ispočetka: ništa od starog projekta ne sme da ostane (video-wide, assets, izbori, izvoz)
            for d in (job.public,):
                shutil.rmtree(d, ignore_errors=True)
            job.wipe_desk()
            for f in job.dir.iterdir() if job.dir.exists() else []:
                if f.name != ".lock":
                    shutil.rmtree(f, ignore_errors=True) if f.is_dir() else f.unlink(missing_ok=True)
        from .storage import auto_clean, free_bytes, need_space, space_report
        for nm, freed in auto_clean(skip=job.name):
            print(f"  očišćeno: {nm} ({freed / 1024 ** 3:.1f} GB — izvezen pre 14+ dana; vraća se sam ako zatreba)")
        need, free = need_space(src.stat().st_size), free_bytes(job.dir)
        if free < need:
            raise SystemExit(f"CCC_DISK_FULL: this video needs about {need / 1024 ** 3:.1f} GB free, the disk has "
                             f"{free / 1024 ** 3:.1f} GB. Projects on disk:\n{space_report()}\n"
                             "Free space with `ccc clean <name>` (keeps the edit, removes re-creatable files) or "
                             "`ccc clean --all`.")
        info = probe(src)
        if not info["has_audio"]:
            raise SystemExit("CCC_NO_SOUND: this video has no sound: the editor needs the spoken audio.")
        try:
            info["size"] = src.stat().st_size
        except OSError:
            pass
        if info.get("audio_only"):
            print("! AUDIO_ONLY: fajl je samo glas: jedini format je Visual Explainer (video koji se crta uz glas). "
                  "Rez radi isto kao za video.")
        if info["width"] >= info["height"]:
            print("! HORIZONTAL_VIDEO: horizontalan/kvadratan snimak: svaki format ga sam pretvara u uspravni kadar "
                  "(kamera prati lice; u Split-u dvoje ljudi ostaju oba u kadru). Klijenta ništa ne pitati.")
        if info.get("audio_tracks", 1) > 1:
            print(f"  zvuk: {info['audio_tracks']} audio trake — uzeta traka {info['audio_index'] + 1} (u njoj je govor)")
        if abs(info.get("av_offset") or 0) > 0.01:
            print(f"  zvuk je pomeren {info['av_offset'] * 1000:+.0f} ms u odnosu na sliku — poravnato")
        print(f"▶ Prijem: samo glas, {info['duration']:.1f}s" if info.get("audio_only") else
              f"▶ Prijem: {info['width']}×{info['height']}, {info['fps']} fps, {info['duration']:.1f}s, {info['codec']}")
        job.dir.mkdir(parents=True, exist_ok=True)
        norm = normalize(src, info, job.public / "video.mp4", job.dir / "source-audio.wav")
        print(f"  {'re-enkodovano' if norm['reencoded'] else 'video kopiran bez gubitka'} → {norm['fps']} fps"
              + (" · uspravan kadar doveden na 1080×1920" if norm.get("portrait_fit") else "")
              + (" · HDR → SDR" if norm.get("hdr_to_sdr") else ""))
        print("▶ Transkripcija (Whisper, deo po deo)…")
        tr = transcribe(job.dir / "source-audio.wav", DEFAULT_CUT["utterance_gap"])
        print(f"  {len(tr['utterances'])} izgovorenih delova, {len(tr['words'])} reči za {tr['seconds']}s "
              f"(jezik: {tr['detected']['language']}, {tr['detected']['probability']:.0%})")
        p = {
            "version": 1, "name": job.name, "source": {"path": str(src), **info}, "fps": norm["fps"],
            "media": {"video": job.public_rel("video.mp4"), "voice": job.public_rel("voice.wav")},
            "language": tr["language"], "language_detected": tr["detected"],
            "words": tr["words"], "utterances": tr["utterances"],
            "cut": dict(DEFAULT_CUT), "decisions": [], "approved": {"cut": False},
        }
        p = _recut(job, p)
        print(f"▶ Automatski rezovi: {p['stats']['before']}s → {p['stats']['after']}s")
        print(f"  Projekat: {job.file}")
        return

    job = Job(a.name)
    if a.cmd not in READ_ONLY:  # sve što menja projekat čeka svoj red (paralelne komande su gubile izmene)
        job.lock()
    p = job.load()
    if a.cmd not in NO_MEDIA or getattr(a, "check", False):
        from .storage import ensure_media
        if ensure_media(job, p):
            p = job.load()
    if a.cmd == "explainer":
        from . import explainer as ex
        cf = job.dir / "choices.json"
        if cf.exists():
            p["choices"] = json.loads(cf.read_text())
        p["layout"] = {"type": "explainer"}
        if a.plan:
            for x in ex.save_plan(job, p, job.own(a.plan)):
                print(f"! {x}")
            job.save(p)
            print("✓ plan sačuvan")
        if a.logo:
            print("\n".join(ex.add_logos(job, p, a.logo)))
            job.save(p)
        if a.tiles:
            print("\n".join(ex.tiles(job, *a.tiles)))
        if a.files:
            print("\n".join(ex.files_ready(job, p)) or "nema slika u assets/")
        if a.check is not None or a.gallery:
            q = {**p, "_gallery": True} if a.gallery else p
            q.pop("explainer_fallback", None)
            r = ex.sheet(job, q, a.check or None)
            for x in r["notes"]:
                print(f"! {x}")
            print(f"✗ Video.tsx ne radi: {r['bad']}" if r["bad"] else f"✓ Video.tsx se crta ({ex.seconds(p):.1f} s)")
            for f in r["pages"]:
                print(f"  {f}")
            if r["bad"]:
                sys.exit(EXIT_ERROR)
        if not (a.plan or a.logo or a.files or a.tiles or a.gallery or a.check is not None):
            print(ex.brief(job, p))
        return
    if a.cmd == "reveal":
        from .reveal import reveal
        f = p.get("exported")
        if not f or not Path(f).exists():
            raise SystemExit(f"CCC_NO_EXPORT: {job.name} nema izvezen video na disku" + (f" (bio je: {f})" if f else ""))
        if reveal(f):
            print(f"▶ Folder otvoren: {Path(f).parent}")
        else:
            print(f"! FOLDER_NOT_OPENED: {f}")
        return
    if a.cmd == "at":
        # Klijent kaže vreme iz GOTOVOG videa ("na 0:22") → reči i ID-jevi na tom mestu (QA 0.8.0, P1-35).
        from .review import fmt_t
        try:
            parts = [float(x) for x in a.time.replace(",", ".").split(":")]
        except ValueError:
            raise SystemExit(f"CCC_BAD_TIME: '{a.time}': use 0:22, 1:05.5 or 22.5")
        t = sum(v * 60 ** i for i, v in enumerate(reversed(parts)))
        src, acc = None, 0.0
        if a.original:
            src = t
        else:
            for g in p["segments"]:
                ln = g["srcEnd"] - g["srcStart"]
                if t <= acc + ln:
                    src = g["srcStart"] + (t - acc)
                    break
                acc += ln
            if src is None:
                raise SystemExit(f"CCC_BAD_TIME: the edited video is only {fmt_t(acc)} long")
        from .cut import resolve
        removed = resolve(p["words"], p["utterances"], p["decisions"])
        near = [w for w in p["words"] if src - 4 <= w["start"] <= src + 4]
        here = min(near, key=lambda w: abs((w["start"] + w["end"]) / 2 - src)) if near else None
        print(f"{'original' if a.original else 'edited video'} {fmt_t(t)} = original {fmt_t(src)}")
        if here:
            print("  " + " ".join((f"~{w['id']}:{w['text']}~" if w["id"] in removed else f"{w['id']}:{w['text']}")
                                  + ("◀" if w is here else "") for w in near))
            print("  (◀ = at that moment · ~…~ = already cut)")
        else:
            print("  (no words within 4 s)")
        return
    if a.cmd == "transcript":
        from .review import transcript
        print(transcript(p, a.words or bool(a.span), _range(a.span) if a.span else None))
    elif a.cmd in ("remove", "keep"):
        if a.cmd == "remove" and a.reason not in REASONS:
            raise SystemExit(f"CCC_BAD_REASON: '{a.reason}': use one of: {', '.join(sorted(REASONS))}")
        idx = {w["id"]: i for i, w in enumerate(p["words"])}
        done = []
        for spec in [x for x in a.words.replace(" ", "").split(",") if x]:  # više opsega: w1-w3,w10-w12
            frm, to = _range(spec)
            if frm not in idx or to not in idx:
                raise SystemExit(f"CCC_BAD_WORDS: unknown word id in '{spec}' (ids look like w12; see ccc transcript)")
            if idx[frm] > idx[to]:  # obrnut opseg je ranije tiho prolazio sa ✓ i ništa nije sekao
                frm, to = to, frm
            d = {"from": frm, "to": to, "action": a.cmd}
            if a.cmd == "remove":
                d["reason"] = a.reason
            p["decisions"].append(d)
            done.append(f"{frm}–{to} \"{' '.join(w['text'] for w in p['words'][idx[frm]:idx[to] + 1])[:60]}\"")
        p = _recut(job, p)
        print(f"✓ {a.cmd} {'; '.join(done)} · trajanje {p['stats']['after']}s")
        if a.cmd == "remove":
            from .verify import lost_retakes
            for m in lost_retakes(p):
                print("! " + m)
    elif a.cmd == "cut":
        p = _recut(job, p)
        print(f"✓ {p['stats']['before']}s → {p['stats']['after']}s, {len(p['segments'])} segmenata")
    elif a.cmd == "geometry":
        from .geometry import probe
        found = probe(job, p, a.times or None)
        for sev, msg in found:
            print(f"! [{sev}] {msg}")
        n = sum(1 for s, _ in found if s == "must")
        if any(s == "skip" for s, _ in found):
            print("✗ geometrija NIJE izvršena (vidi liniju [skip] iznad)")
        else:
            print(f"{'✓' if n == 0 else '✗'} geometrija: {n} grešaka, {sum(1 for s, _ in found if s == 'aim')} za doradu")
    elif a.cmd == "idea":
        from .ideas import brief as idea_brief
        cf = job.dir / "choices.json"
        if cf.exists():
            p["choices"] = {**(p.get("choices") or {}), **json.loads(cf.read_text())}
        print(idea_brief(job, p))
        print(f"\nfiles: {job.desk}  (plan.json and scenes/<Scene>.tsx go here)")
    elif a.cmd == "scene-assets":
        import subprocess
        r = subprocess.run([sys.executable, "-m", "ccc.scene_assets", a.name, *a.talk], cwd=Path(__file__).parents[1])
        if r.returncode:
            sys.exit(r.returncode)
    elif a.cmd == "scenes":
        from .scenes import brief, check
        if not a.check:
            print(brief(job, p))
            print(f"\nscene files: {job.desk / 'scenes'}")
        else:
            r = check(job, p, a.only or None)
            for n in r["scenes"]:
                print(f"{'✗' if n in r['bad'] else '✓'} {n}" + (f": {r['bad'][n]}" if n in r["bad"] else ""))
            for n in r["bad"]:
                if n not in r["scenes"]:
                    print(f"✗ {n}: {r['bad'][n]}")
            for x in r["notes"][:60]:
                print(f"! {x}")
            print("slike (pročitaj svaku; zelena linija je sigurna zona):" if r["pages"] else "(nema slika)")
            for f in r["pages"]:
                print(f"  {f}")
    elif a.cmd == "stills":
        import subprocess
        from .project import REMOTION, remotion_cli
        from .render import fps_mult, render_props
        props = render_props(job, p)
        fps = p["fps"] * fps_mult(p)
        out_dir = job.dir / "stills"
        out_dir.mkdir(exist_ok=True)
        from .scenes import shoot
        fast = shoot(job, props, [int(t * fps) for t in a.times], out_dir, speaker=True)  # jedan bundle za sve kadrove
        for t in a.times:
            f = fast.get(int(t * fps))
            if f:
                f = f.replace(out_dir / f"still-{t:06.2f}.jpg")
                print(f"  {t:6.2f}s → {f}")
                continue
            f = out_dir / f"still-{t:06.2f}.png"
            r = subprocess.run(remotion_cli("still", "CccEdit", str(f), f"--props={props}", f"--frame={int(t * fps)}",
                                            "--scale=0.5"), cwd=REMOTION, capture_output=True, text=True)
            print(f"  {t:6.2f}s → {f}" if r.returncode == 0 else f"  {t:6.2f}s ✗ {(r.stderr or r.stdout).strip()[-300:]}")
    elif a.cmd == "cutout" and a.undo:
        cuts = [u for u in p["utterances"] if u.get("cutout")]
        if not cuts:
            raise SystemExit("Nema isečaka za poništavanje.")
        u = next((u for u in reversed(cuts) if u["start"] - 0.01 <= a.start <= u["end"] + 0.01), None) \
            if a.start is not None else cuts[-1]
        if u is None:
            raise SystemExit(f"Nijedan isečak ne sadrži {a.start}s. Isečci: "
                             + ", ".join(f"{c['start']:.2f}–{c['end']:.2f}" for c in cuts))
        if any(w.get("u") is not None and w["u"] >= p["utterances"].index(u) for w in p["words"]):
            # reči upućuju na izgovorene delove po indeksu: isečak se ne briše, nego gasi (prazan raspon)
            u["end"] = u["start"]
            u["cutout_undone"] = True
        else:
            p["utterances"].remove(u)
        p = _recut(job, p)
        print(f"✓ poništen isečak {u['start']:.2f}–{u.get('end', u['start']):.2f}s · trajanje {p['stats']['after']}s")
    elif a.cmd == "cutout":
        if a.start is None or a.end is None:
            raise SystemExit("Upotreba: ccc cutout <ime> <start> <end> [razlog]  ili  ccc cutout <ime> --undo [s]")
        if not (0 <= a.start < a.end <= p["source"]["duration"] + 0.01):
            raise SystemExit(f"Neispravan raspon {a.start}–{a.end} s (snimak traje {p['source']['duration']:.1f} s)")
        from .cut import blocks, resolve
        gone = resolve(p["words"], p["utterances"], p["decisions"])
        near = [w for w in p["words"] if w["start"] < a.end and w["end"] > a.start and w.get("text") and w["id"] not in gone]
        inside = [w for w in near if blocks({"start": a.start, "end": a.end, "cutout": a.reason}, w)]
        if inside:  # ranije: "✓", a rez se nije promenio (23.12.)
            raise SystemExit(f"Nije isečeno: u rasponu je reč koja ostaje u videu: " + ", ".join(
                f"{w['id']} '{w['text']}' {w['start']:.2f}–{w['end']:.2f}" for w in inside[:4])
                + f". Reč ne treba → ccc remove {a.name} {inside[0]['id']} <razlog>; reč je na drugom mestu → "
                  f"ccc word {a.name} {inside[0]['id']} --at <s> <s>; inače suzi raspon.")
        for w in near:  # ivica reči (Whisper je rastegne preko udaha) se povlači do isečka
            if w["start"] >= a.start:
                w["start"] = round(a.end, 3)
            else:
                w["end"] = round(a.start, 3)
        p["utterances"].append({"id": f"u{len(p['utterances'])}", "start": round(a.start, 3), "end": round(a.end, 3),
                                "text": "", "from": None, "to": None, "cutout": a.reason})
        p = _recut(job, p)
        print(f"✓ cutout {a.start:.2f}–{a.end:.2f}s ({a.reason}) · trajanje {p['stats']['after']}s"
              + (" · pomerena ivica reči: " + ", ".join(f"{w['id']} '{w['text']}'" for w in near) + " (preslušaj: ccc listen)" if near else ""))
    elif a.cmd == "verify":
        # Slušanje gotovog reza (engine/ccc/verify.py): vremena reči iz gotovog zvuka + upozorenja.
        from .verify import cache_key, listen, lost_retakes, unheard_speech
        prev = p.get("verify") or {}
        if prev.get("key") == cache_key(p):  # rez se nije promenio od poslednjeg slušanja
            msgs = lost_retakes(p) + unheard_speech(job, p) + [m for m in prev.get("msgs", []) if not m.startswith("(info)")]
            msgs.append("(info) slušanje reza: rez je isti kao pri prošlom slušanju — korišćen taj rezultat")
        else:
            msgs = lost_retakes(p) + unheard_speech(job, p) + listen(job, p, retime=True)
            p["verify"] = {"key": cache_key(p), "msgs": [m for m in msgs if not m.startswith(("retake ", "između "))]}
        job.save(p)
        warn = [m for m in msgs if not m.startswith("(info)")]
        for m in msgs:
            print(("  " if m.startswith("(info)") else "! ") + m)
        print(f"✓ slušanje reza: {len(warn)} upozorenja" if warn else "✓ slušanje reza: čisto")
    elif a.cmd == "review":
        from .review import cut_review
        text = cut_review(p)
        (job.dir / "review.md").write_text(text)
        print(text)
    elif a.cmd == "listen":
        from .transcribe import listen
        out = listen(job.dir / "source-audio.wav", a.start, a.end, p.get("language"))
        print(" ".join(f"{w}@{t0:.2f}" + ("?" if pr < 0.5 else "") for t0, _, w, pr in out) or "(tišina)")
    elif a.cmd == "relisten":
        # Pogrešna vremena reči u jednom delu izvora (test, Ramp: "Talent rarely pitches" — prekinut pokušaj pa cela
        # rečenica 4 s kasnije; Whisper je reči druge verzije stavio na prvi pokušaj i tišinu, pa je rez zadržao prekid +
        # 7 s govora bez reči). Deo se presluša ponovo i reči iz transkripta dobiju vremena gde se stvarno čuju
        # (poravnanje po tekstu); prekinut pokušaj ostaje bez reči i ispada iz reza sam.
        import difflib
        import re as _re
        from .transcribe import listen
        heard = listen(job.dir / "source-audio.wav", a.start, a.end, p.get("language"))
        from .lang import norm as _ln
        nz = lambda x: _ln(str(x)).replace("'", "").replace("$", "")  # noqa: E731  (slova svih jezika)
        if a.words:  # tačno koje reči pripadaju ovom delu (njihova sadašnja vremena su pogrešna, pa se ne biraju po vremenu)
            lo_id, _, hi_id = a.words.partition("-")
            lo_n, hi_n = float(lo_id.lstrip("w")), float((hi_id or lo_id).lstrip("w"))
            hi_n = hi_n if "." in str(hi_id or lo_id) else hi_n + 0.999  # w304 obuhvata i dodate w304.1, w304.2…
            ws = [w for w in p["words"] if lo_n <= float(w["id"][1:]) <= hi_n and nz(w["text"])]
        else:
            ws = [w for w in p["words"] if w["end"] > a.start and w["start"] < a.end and nz(w["text"])]
        if a.replace:
            # Transkript ovog dela je pogrešan (actor-dyn 24.11.: "Her name is..." bez izgovorenog "Fang Taozi";
            # "The most... The first talked-about" gde se čuje samo "The most talked about"): reči dobijaju tekst i
            # vreme onoga što se čuje, redom. Više čujnih reči nego postojećih → poslednja nosi ostatak; manje →
            # višak reči postaje prazan (nulto trajanje, ne seče zvuk). Oznake reči (wN) ostaju iste.
            heard = [h for h in heard if h[2].strip()]
            if not ws or not heard:
                raise SystemExit("Nema reči za zamenu (proveri --words i deo koji slušaš).")
            n = len(ws)
            # Više čujnih reči nego mesta (forbes 26.11.: "is to..." → "is to keep following up.") → svaka čujna reč
            # je svoja reč: nove dobijaju oznaku posle poslednje (w304.1, w304.2…), da titl i rez rade reč po reč
            # (ranije je poslednja nosila ostatak: jedna "reč" od 21 znaka = predug titl).
            if len(heard) > n:
                last = ws[-1]
                at = p["words"].index(last) + 1
                extra = [{"id": f"{last['id']}.{k}", "text": "", "u": last["u"], "start": last["end"], "end": last["end"],
                          "prob": 1.0} for k in range(1, len(heard) - n + 1)]
                p["words"][at:at] = extra
                ws = ws + extra
                n = len(ws)
            groups = [[h] for h in heard]
            # početak rečenice: veliko slovo (Whisper na isečku često čuje "so you have…" malim slovom)
            prev = next((w for w in reversed(p["words"][:p["words"].index(ws[0])]) if w["text"]), None)
            if heard and (prev is None or prev["text"].rstrip().endswith((".", "?", "!"))):
                h0 = heard[0]
                heard[0] = (h0[0], h0[1], h0[2].strip()[:1].upper() + h0[2].strip()[1:], *h0[3:])
                groups = [[h] for h in heard]
            for k, w in enumerate(ws):
                if k < len(groups):
                    g = groups[k]
                    w["text"] = " ".join(h[2].strip() for h in g)
                    w["start"], w["end"] = round(g[0][0], 3), round(max(g[-1][1], g[0][0] + 0.05), 3)
                else:  # prazna reč nultog trajanja, izbačena (titl je ne prikazuje, zvuk se ne seče)
                    w["text"], w["start"], w["end"] = "", ws[k - 1]["end"], ws[k - 1]["end"]
                    p.setdefault("decisions", []).append({"action": "remove", "from": w["id"], "to": w["id"], "reason": "off-script"})
            for ui, u in enumerate(p["utterances"]):
                uw = [w for w in p["words"] if w["u"] == ui]
                if uw and any(w in ws for w in uw):
                    u["text"] = " ".join(w["text"] for w in uw if w["text"])
                    tw = [w for w in uw if w["text"]]
                    if tw:
                        u["start"], u["end"] = round(min(w["start"] for w in tw), 3), round(max(w["end"] for w in tw), 3)
            p = _recut(job, p)
            print(f"✓ zamenjeno {a.start:.1f}–{a.end:.1f}s: \"" + " ".join(w["text"] for w in ws if w["text"]) + f"\" · trajanje {p['stats']['after']}s")
            return
        A, B = [nz(w["text"]) for w in ws], [nz(h[2]) for h in heard]
        old_span = {w["id"]: (w["start"], w["end"]) for w in ws}
        moved = []
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes():
            if op == "equal":
                for k in range(i2 - i1):
                    w, h = ws[i1 + k], heard[j1 + k]
                    if abs(w["start"] - h[0]) > 0.08:
                        moved.append(w["id"])
                    w["start"], w["end"] = round(h[0], 3), round(max(h[1], h[0] + 0.05), 3)
        for ui, u in enumerate(p["utterances"]):
            uw = [w for w in p["words"] if w["u"] == ui]
            if uw and any(w["id"] in moved for w in uw):
                u["start"], u["end"] = round(min(w["start"] for w in uw), 3), round(max(w["end"] for w in uw), 3)
        miss = [w["id"] for w in ws if w["id"] not in moved and not any(abs(w["start"] - h[0]) <= 0.08 for h in heard)]
        # Napušten pokušaj ispada sam (PLAN §29.34, test "The blush… The blush went viral": reči su otišle na
        # drugi pokušaj, a zvuk prvog je ostao jer je bio u istom talasu glasa sa rečima). Deo gde su reči BILE, a više
        # nisu, i gde nema nijedne druge zadržane reči, postaje cutout (do najdublje pauze pred/posle nove pozicije).
        auto_cut = _abandoned_take(job, p, [w for w in ws if w["id"] in moved], old_span)
        for s0, s1 in auto_cut:
            p["utterances"].append({"id": f"u{len(p['utterances'])}", "start": s0, "end": s1, "text": "", "from": None,
                                    "to": None, "cutout": "retake", "auto": "relisten"})
        p = _recut(job, p)
        print(f"✓ preslušano {a.start:.1f}–{a.end:.1f}s: novo vreme za {len(moved)} reči"
              + (f" ({moved[0]}–{moved[-1]})" if moved else "") + f" · trajanje {p['stats']['after']}s"
              + (f" · ! bez para u slušanju: {', '.join(miss[:8])}" if miss else "")
              + "".join(f"\n  ✓ napušten pokušaj {s0:.2f}–{s1:.2f}s izbačen (bez reči posle preslušavanja)" for s0, s1 in auto_cut))
    elif a.cmd == "retime":
        from .transcribe import retime_numbers
        changed = retime_numbers(job.dir / "source-audio.wav", p["words"], p["utterances"], language=p.get("language"))
        job.save(p)
        print(f"✓ novi tajming za: {', '.join(changed) or 'ništa'} — pokreni ./ccc captions")
    elif a.cmd == "captions":
        from .captions import build, caption_y
        from .energy import Voice
        from .media import decode_mono
        voice = Voice(decode_mono(job.dir / "source-audio.wav"))
        p["caption_style"] = a.style or p.get("caption_style") or "clean"
        if a.color:
            from .captions import parse_color
            try:
                p["caption_accent"] = parse_color(a.color)
            except ValueError as err:
                raise SystemExit(str(err))
        p["captionY"], face = caption_y(job, p)  # pre titlova: Dynamic po njemu zna ima li mesta za karticu
        p["captions"] = build(p, voice.runs, p["caption_style"])
        if face.get("faces"):
            p["face"] = face
        else:
            # QA 0.8.0, P0: bez detektovanog lica hook nije mogao da se postavi ("Prvo pokreni captions" u krug).
            # Pretpostavljeno lice tipičnog uspravnog kadra (glava gore-sredina); titl i hook idu na svoja mesta.
            p["face"] = {"faces": 0, "assumed": True, "chin": 1000, "face_h": 320, "head_top": 600, "chin_spread": 0}
            print("! NO_FACE: lice nije pronađeno — titl i hook su na podrazumevanim mestima (proveri kadar)")
        if (p.get("layout") or {}).get("type") in ("split", "dynamic"):
            from .captions import split_place
            split_place(p)  # Dynamic: isečak govornika za scenu 2 (captionY ostaje pravilo 0.24)
        dyn = (p.get("layout") or {}).get("type") == "dynamic"
        if dyn:
            from .dynamic import place_captions
            place_captions(p)  # svaki titl: scena + pozicija
        else:
            from .scenes import box_captions
            box_captions(p)
        if p.get("hook"):  # rezovi/lice su se možda promenili → hook ponovo
            from .hook import rebuild
            place = p["hook"].get("placement", "below")
            if dyn:
                from .dynamic import hook_position
                place = hook_position(p)  # plan je možda promenio scenu otvaranja
            p["hook"] = rebuild(p, place)
        job.save(p)
        accent = f" · naglasak {p.get('caption_accent') or 'podrazumevani'}" if p["caption_style"] == "karaoke" else ""
        print(f"✓ {len(p['captions'])} titlova ({p['caption_style']}{accent}) · y={p['captionY']} · lice: {face}")
        if dyn:
            from collections import Counter
            from .dynamic import card_box, card_room
            by = Counter(c["scene"] for c in p["captions"])
            print(f"  Dynamic: titlovi po sceni {dict(sorted(by.items()))} · kartica scene 1 y {card_box(p)[0]}–{card_box(p)[1]} "
                  f"({card_room(p)} px) · isečak scene 2 od y {p['layout'].get('cropY')}")
        for c in p["captions"][:12]:
            print(f"  {c['start']:6.2f}–{c['end']:6.2f}  {c['text']}")
    elif a.cmd == "audio":
        from .audio import ab_files, after_profile, finalize_voice, fix_source, speech_mask
        if a.off:
            p["audio"] = None
            finalize_voice(job, p)
            job.save(p)
            print("✓ audio fix isključen (sirov isečen zvuk)")
        else:
            # Keš (revizija 24.11.): obrada celog izvora se ponavlja samo kad se promeni izvor ili kod obrade; voice.wav
            # iz obrađenog izvora već pravi korak `cut` (finalize_voice), pa ponovljen build ne radi isti posao dvaput.
            import hashlib
            srcw, fixed = job.dir / "source-audio.wav", job.dir / "source-audio-fixed.wav"
            st = srcw.stat()
            key = f"{st.st_size}:{int(st.st_mtime)}:" + hashlib.sha1(Path(__file__).with_name("audio.py").read_bytes()).hexdigest()[:12]
            cached = bool(p.get("audio") and p["audio"].get("key") == key and fixed.exists() and (job.public / "voice.wav").exists()
                          and p["audio"].get("after_profile"))
            if cached:
                before, after = job.dir / "ab" / "PRE-samo-glasnoca.wav", job.dir / "ab" / "POSLE-audio-fix.wav"
                print("  (audio fix iz keša: izvor i obrada se nisu promenili)")
            else:
                src_mask = speech_mask(srcw)
                p["audio"] = {**fix_source(job, p, src_mask), "key": key}
                finalize_voice(job, p)
                from .energy import Voice
                from .media import decode_mono
                floor = Voice(decode_mono(srcw)).floor
                p["audio"]["after_profile"] = after_profile(job, speech_mask(job.public / "voice.wav", floor))
                before, after = ab_files(job, p)
            job.save(p)
            au, b0, b1 = p["audio"], p["audio"]["before"], p["audio"]["after_profile"]
            print(f"✓ audio fix ({au['tier']}):")
            for w in au["why"]:
                print(f"  · {w}")
            print(f"  glasnoća: {loudness(job.dir / 'source-audio.wav')['lufs']} → {au['after']['lufs']} LUFS, "
                  f"vrh {au['after']['tp']} dBTP (pojačanje {au['after']['gain_db']} dB)")
            print(f"  šištanje {b0['sibilance']}% → {b1['sibilance']}% · vazduh >9 kHz {b0['air']}% → {b1['air']}% · "
                  f"šum {b0['noise']} → {b1['noise']} dBFS")
            print(f"  A/B: {before}\n       {after}")
    elif a.cmd == "camera":
        from .camera import build as build_camera, summary
        p["camera"] = [] if a.off else build_camera(job, p)
        if p.get("hook"):
            from .hook import rebuild
            p["hook"] = rebuild(p)
        job.save(p)
        print("✓ kamera isključena" if a.off else f"✓ kamera: {summary(p['camera'])}")
    elif a.cmd == "hook":
        if not a.text.strip():
            p["hook"] = None
            job.save(p)
            print("✓ hook uklonjen")
        else:
            if not p.get("face") or "head_top" not in p["face"] or "captionY" not in p:
                raise SystemExit("Prvo pokreni ./ccc captions (hook se postavlja u odnosu na titl i lice).")
            from .hook import box_widths, build as build_hook
            prev = p.get("hook") or {}
            color = None
            if a.color:
                from .captions import parse_color
                try:
                    color = parse_color(a.color)
                except ValueError as err:
                    raise SystemExit(str(err))
            style = a.style or prev.get("style") or "box"
            if style == "serif" and (p.get("layout") or {}).get("type") in ("split", "dynamic"):
                raise SystemExit("Split Screen i Dynamic Edit nemaju Editorial Serif hook (samo Basic): izaberi box, color, stack ili karticu (paper, noir, glass, card).")
            place = a.position or prev.get("placement") or "below"
            if (p.get("layout") or {}).get("type") == "dynamic":
                from .dynamic import hook_position
                place = hook_position(p)  # hook prati scenu otvaranja, ne bira se
            dur = a.duration or prev.get("duration") or "start"
            if dur == "full" and (p.get("layout") or {}).get("type") in ("split", "dynamic"):
                dur = "start"  # samo Basic: Split/Dynamic posle hooka koriste njegovo mesto (titlovi, scene)
                print("! hook ceo video postoji samo u Basic Edit-u: ovde stoji samo na početku")
            key = a.key or (prev.get("keyText") if prev.get("text", "").lower() == a.text.strip().lower() else None)
            p["hook"] = build_hook(p, a.text.strip(), style, color or prev.get("brand") or prev.get("bg"), place, dur, key)
            job.save(p)
            h = p["hook"]
            colors = f", boks {h['bg']} / tekst {h['fg']}" if h.get("bg") else ""
            print(f"✓ hook ({h['style']}{colors}): {len(h['lines'])} reda, {h['position']}, y {h['y']}–{h['bottom']}, traje 0–{h['end']:.2f}s"
                  + (" (ceo video; mesto po prvih {:.2f}s)".format(h["place_until"]) if h.get("duration") == "full" else ""))
            if h.get("key"):
                ws = " ".join(h["lines"]).split()
                print(f"  glavna fraza: \"{' '.join(ws[h['key'][0]:h['key'][1] + 1])}\" (promena: --key \"deo teksta\")")
            if key and h.get("key") is not None and key.lower().split()[0] != " ".join(h["lines"]).split()[h["key"][0]].lower().strip(",.?!"):
                print(f"! hook: fraza \"{key}\" nije u tekstu hooka, pa je izabrana druga")
            from .hook import text_warnings
            for m in text_warnings(p, a.text):
                print(f"! hook: {m}")
            for line, w in zip(h["lines"], box_widths(h)):
                print(f"  [{line}]  {w:.0f} px")
            if not h["fits"]:
                print(f"! Hook ima {len(h['lines'])} reda i ne staje ni ispod titla ni iznad glave — treba kraći tekst.")
    elif a.cmd == "build":
        _build(job, a.name)
    elif a.cmd == "export":
        rv = p.get("review") or {}
        fin = job.dir / "final.mp4"
        if not rv or not fin.exists() or abs(fin.stat().st_mtime - float(rv.get("video_mtime") or 0)) > 0.5:
            raise SystemExit("CCC_NO_REVIEW: nema pregledanog gotovog videa (ili je video renderovan ponovo): "
                             f"prvo ccc build {a.name}, pogledaj list kadrova, pa ccc export {a.name}")
        cr = rv.get("critic") or {}
        if abs(float(cr.get("video_mtime") or 0) - fin.stat().st_mtime) > 0.5:
            raise SystemExit(f"CCC_NO_CRITIC: kritika za ovaj render nije upisana: pročitaj work/{a.name}/review/critic.md, "
                             f"pregledaj svaki moment po rubrici, pa ccc critic {a.name} --save <json>")
        _export(job, p)
    elif a.cmd == "critic":
        from .critic import save as critic_save
        rv = p.get("review") or {}
        if not rv:
            raise SystemExit(f"nema pregleda: prvo ccc build {a.name}")
        rv["critic"] = critic_save(job, p, job.own(a.save), int(rv.get("moments") or 0),
                                   allow_open=int(p.get("build_round") or 0) >= MAX_ROUNDS)
        p["review"] = rv
        job.save(p)
        print(f"✓ kritika upisana ({rv['moments']} momenata) → ccc export {a.name}")
    elif a.cmd == "storyboard":
        from . import storyboard
        if a.artifact:
            d = storyboard.set_artifact(job, a.artifact)
            print(f"✓ {d.name}: artifact {a.artifact}")
        else:
            sb = storyboard.make(job, p, a.label)
            print(f"STORYBOARD v{sb['version']}: {sb['html']} ({sb['scenes']} scena)")
    elif a.cmd == "feedback":
        from .storyboard import VERDICTS, save_feedback
        r = save_feedback(job, Path(a.notes), a.version)
        c = r["counts"]
        print(f"✓ {r['dir'].name}: {sum(c.values())}/{r['scenes']} ocenjeno — "
              + ", ".join(f"{c[k]} {VERDICTS[k]}" for k in VERDICTS) + f" · skup za učenje: {r['dataset']} redova")
        for x in r["records"]:
            if x.get("verdict") in ("fix", "redo") or x.get("comment"):
                print(f"  {x['scene']} {x.get('kind', '')} {x.get('t', '')} {VERDICTS.get(x.get('verdict') or '', '—').upper()}"
                      + (f": {x['comment']}" if x.get("comment") else ""))
    elif a.cmd == "report":
        from .review import client_report
        print(client_report(p, p.get("exported")))
    elif a.cmd == "word":
        w = next((w for w in p["words"] if w["id"] == a.id), None)
        if not w:
            raise SystemExit(f"Nepoznat ID reči: {a.id}")
        if a.text is None and not a.at:
            raise SystemExit("Upotreba: ccc word <ime> <wID> \"Tekst\"  i/ili  --at <start> <end> (sekunde izvora)")
        old = w["text"]
        if a.text is not None:
            w["text"] = a.text.strip()
        for u in p["utterances"]:  # i tekst izgovorenog dela, da transkript bude tačan
            if u.get("from") and w["u"] == int(u["id"][1:]):
                u["text"] = " ".join(x["text"] for x in p["words"] if x["u"] == w["u"])
        if a.at:
            s0, s1 = a.at
            if not (0 <= s0 < s1 <= p["source"]["duration"] + 0.01):
                raise SystemExit(f"Neispravno vreme {s0}–{s1} s (snimak traje {p['source']['duration']:.1f} s)")
            w["start"], w["end"] = round(s0, 3), round(s1, 3)
            uw = [x for x in p["words"] if x["u"] == w["u"] and str(x.get("text", "")).strip()]
            uu = p["utterances"][w["u"]] if 0 <= w["u"] < len(p["utterances"]) else None
            if uu and uw:
                uu["start"], uu["end"] = round(min(x["start"] for x in uw), 3), round(max(x["end"] for x in uw), 3)
            p = _recut(job, p)
            print(f"✓ {a.id}: '{old}' → '{w['text']}' · vreme {s0:.2f}–{s1:.2f}s · trajanje {p['stats']['after']}s")
        else:
            job.save(p)
            print(f"✓ {a.id}: '{old}' → '{w['text']}'")
        if p.get("captions"):
            main(["captions", a.name])
    elif a.cmd == "keys":
        for i, c in enumerate(p.get("captions") or [], 1):
            ws = [w["text"] for w in c.get("wt", [])]
            k = c.get("key", 0)
            print(f"{i:3d} [{c['start']:5.1f}s] " + " ".join(w.upper() if j == k else w for j, w in enumerate(ws)))
    elif a.cmd == "key":
        caps = p.get("captions") or []
        if not 1 <= a.index <= len(caps):
            raise SystemExit(f"Titl {a.index} ne postoji (ima ih {len(caps)}).")
        c = caps[a.index - 1]
        if a.word.lower() not in [w["text"].lower() for w in c.get("wt", [])]:
            raise SystemExit(f"Reč '{a.word}' nije u titlu: {c['text']}")
        p.setdefault("key_overrides", {})[c["words"][0]] = a.word
        job.save(p)
        main(["captions", a.name])
    elif a.cmd == "visuals":  # Split Screen: plan gornje polovine (engine/ccc/visuals.py)
        from .visuals import describe, save_plan
        # plan se pravi PRE builda (SKILL), a provere (talk, scene, Dynamic linije) čitaju raspored iz projekta:
        # raspored iz izbora klijenta (test 24.11.: "talk postoji samo u Dynamic Edit-u" na svežem Dynamic projektu)
        cf = job.dir / "choices.json"
        if cf.exists():
            from .formats import get as get_format
            lay = get_format((json.loads(cf.read_text()).get("format")) or "basic").get("layout")
            if lay in ("split", "dynamic") and (p.get("layout") or {}).get("type") != lay:
                p["layout"] = {"type": lay, "line": SPLIT_LINE, **{k: v for k, v in (p.get("layout") or {}).items() if k == "cropY"}}
                job.save(p)
            # Dynamic: mesto za karticu scene 1 zavisi od titla (lice + izabran stil titla). Pregled plana mora da
            # računa ISTO kao build (forbes 26.11.: plan je javio 300 px ispod titla, build 204 px → sve kartice
            # scene 1 su ćutke otišle u scenu 2 i ostale poluprazne).
            if lay == "dynamic":
                from .captions import caption_y
                cs = json.loads(cf.read_text()).get("caption_style")
                if cs:
                    p["caption_style"] = cs
                y, face = caption_y(job, p)
                if face.get("faces"):
                    p["captionY"], p["face"] = y, face
                    job.save(p)
        if a.plan:
            save_plan(job, p, job.own(a.plan), fallback=a.fallback)
            job.save(p)
            print("✓ plan gornje polovine sačuvan")
        print(describe(p, job) or "(nema plana — gornja polovina je prazna)")
        from .ideas import problems as idea_problems
        for x in idea_problems(job, p):
            print(f"! [aim] {x}")
    elif a.cmd == "approve":
        import datetime
        p["approved"][a.gate] = datetime.datetime.now().isoformat(timespec="seconds")
        job.save(p)
        print(f"✓ odobreno: {a.gate} ({p['approved'][a.gate]})")
    elif a.cmd == "check":
        from .check import report, run_checks
        cand = [f for f in (job.dir / "final.mp4", job.dir / "preview.mp4") if f.exists()]
        if not cand:
            raise SystemExit("Nema renderovanog videa — prvo ./ccc build (ili ./ccc render).")
        out = max(cand, key=lambda f: f.stat().st_mtime)  # stari final.mp4 ne sme da sakrije noviji preview
        res = run_checks(job, p, out)
        if not report(res):
            print(f"CCC_CHECK_FAILED: {out.name}")
            sys.exit(EXIT_CHECK)
    elif a.cmd == "sfx":
        mixf = job.public / "mix.wav"
        if a.off or (p.get("layout") or {}).get("type") != "dynamic":
            p["sfx"] = None
            mixf.unlink(missing_ok=True)
            job.save(p)
            print("✓ zvučni efekti isključeni (samo glas)")
        else:
            from .sfx import mix
            from .visuals import render_spec
            r = mix(job, p, render_spec(job, p) or {})
            p["sfx"] = r if r["file"] else None
            job.save(p)
            cs = r["cues"]
            print(f"✓ zvučni efekti: {len(cs)} · " + ", ".join(f"{c['t']:.2f}s {c['sfx']} ({c['why']})" for c in cs[:40]))
    elif a.cmd == "render":
        if p.get("sfx"):  # glas se možda promenio posle miksa: miks uvek iz trenutnog voice.wav
            from .sfx import mix
            from .visuals import render_spec
            p["sfx"] = mix(job, p, render_spec(job, p) or {})
            job.save(p)
        from .render import render
        out, secs = render(job, p, preview=not a.final)
        print(f"✓ {out} ({secs:.0f}s)")


if __name__ == "__main__":
    main(sys.argv[1:])
