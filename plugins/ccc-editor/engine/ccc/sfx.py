"""Zvučni efekti (PLAN §29.2, CCC 22.11.): samo bitni momenti, iz CCC biblioteke (engine/ccc/sfx/, pravo deljenja potvrđeno).

  - prelaz hook → telo: riser + hit, vrh tačno na kraju hooka (najglasniji trenutak videa)
  - svaka promena scene (Dynamic hard cut): tih klik na rezu
  - događaji koji imaju svoj pravi zvuk: notifikacija, nova poruka (tuđa), štikla na listi, brojač dok se broj vrti,
    kucanje dok se kuca, dugme (slanje / objava komentara)
  - bez muzike; ulazi elemenata i klizanja bez zvuka

Nivoi su apsolutni (vrh RMS-a u prozoru od 10 ms, dBFS) jer su fajlovi biblioteke vrlo različito glasni; glas ostaje
iznad svega (glas na -14 LUFS ima vrhove oko -8 dBFS). Miks: voice.wav + efekti → mix.wav, ponovo na -14 LUFS / -1 dBTP.
voice.wav ostaje čist (provere reza, daha i klikova rade na njemu).
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

LIB = Path(__file__).resolve().parent / "sfx"
# zvuk → (ciljni vrh dBFS, prioritet: viši pobeđuje kad su dva preblizu)
LEVEL = {
    "riser-hit-1": (-14.0, 9),
    "notification-1": (-20.0, 6),
    "bleep-1": (-21.0, 5),
    "correct-1": (-21.0, 5),
    "ui-button-1": (-22.0, 4),
    "mouse-click-1": (-22.0, 4),
    "digital-counter-1": (-25.0, 3),
    "keyboard-typing-1": (-26.0, 3),
    "subtle-click-1": (-27.0, 2),   # "tih klik" na promeni scene
}
MIN_GAP = 0.22   # s: dva efekta bliže od ovoga → ostaje važniji (jedan udar po trenutku)
# Brojač: zvuk traje TAČNO koliko se cifre vrte, od istog trenutka (remotion/src/motion.ts counterK; CCC 27.11.,
# test 00:16: zvuk je poranio, 00:18: zvuk bez vrćenja). Jedan broj za oba sveta: remotion/src/layout.json.
COUNTER = float(json.loads((Path(__file__).resolve().parents[2] / "remotion" / "src" / "layout.json").read_text()).get("counter", 1.0))


def counts(v) -> bool:
    """Da li se tekst stvarno odbrojava u šablonu (isto pravilo kao countUp u TopHalf.tsx): jedan broj, ili više brojeva
    koji su svi ≥ 10; godine, decimalni zarez i verzije se ne vrte. Bez vrćenja nema ni zvuka brojača."""
    v = str(v or "")
    if re.search(r"(^|[^0-9.,])(19|20)\d\d(?![0-9])", v) or re.search(r"\d,\d{1,2}(?!\d)", v) or re.search(r"\d\.\d+\.\d", v):
        return False
    nums = re.findall(r"[0-9][0-9,.]*", v)
    if len(nums) == 1:
        return True
    return len(nums) > 1 and all(float(x.replace(",", "").rstrip(".") or 0) >= 10 for x in nums)


def _cat() -> dict:
    return json.loads((LIB / "catalog.json").read_text())


def _cue(name: str, t: float, why: str, dur: float | None = None) -> dict:
    """t = trenutak događaja (vrh/udar zvuka pada tačno na njega)."""
    c = _cat()[name]
    lead = c["peak_s"] if name in ("riser-hit-1", "notification-1", "digital-counter-1") else c["onset_s"]
    if name in ("keyboard-typing-1", "digital-counter-1"):
        lead = 0.0  # traju dok traje radnja: počinju sa njom
    return {"sfx": name, "t": round(t, 3), "start": round(max(0.0, t - lead), 3), "dur": dur, "why": why,
            "gain_db": round(LEVEL[name][0] - c["peak_db"], 1), "prio": LEVEL[name][1]}


def _at(x) -> float | None:
    return x.get("atT") if isinstance(x, dict) and isinstance(x.get("atT"), (int, float)) else None


def scene_counts(scenes: Path | None, name: str) -> bool:
    """Da li scena pisana za video stvarno vrti broj (računa ga po frejmu). Broj koji se odštampa, upiše ili otkrije nije
    brojač, pa uz njega nema ni zvuka brojača (Ramp, 22.12.: račun izlazi iz štampača uz zvuk odbrojavanja)."""
    if not scenes:
        return True
    try:
        return bool(re.search(r"Math\.(round|floor|ceil)\(|toLocaleString|toFixed\(", (scenes / f"{name}.tsx").read_text(encoding="utf-8")))
    except OSError:
        return True


def cues(p: dict, spec: dict, scenes: Path | None = None) -> list[dict]:
    out: list[dict] = []
    hook = p.get("hook") or {}
    if hook.get("end"):
        out.append(_cue("riser-hit-1", float(hook["end"]), "prelaz hook → telo"))
    if (p.get("layout") or {}).get("type") == "dynamic":
        from .dynamic import spans
        for x in (spec.get("scenes") or spans(p))[1:]:  # vremena iz rendera: klik pada na rez, ne na reč posle njega
            out.append(_cue("subtle-click-1", x["start"], f"promena scene → {x['scene']}"))
    for it in spec.get("items") or []:
        s, e, k, d = float(it["start"]), float(it["end"]), it["kind"], it.get("data") or {}
        ev = lambda name, a, why, dur=None: out.append(_cue(name, s + a, why, dur)) if a is not None and 0 <= a < e - s else None
        # revizija 24.11.: udarni trenuci bez zvuka (zamena u istom okviru, outlieri, brojači u kitu)
        if d.get("swap"):
            ev("mouse-click-1", 0.0, "zamena u istom okviru")
        if k in ("igheader", "follow", "profiles"):
            fo = d.get("followers")
            if isinstance(fo, dict) and _at(fo) is not None and counts(fo.get("value") or fo.get("to")):
                ev("digital-counter-1", _at(fo), "pratioci se vrte", COUNTER)
        if k == "balance" and isinstance(d.get("atT"), (int, float)) and counts(d.get("value")):
            ev("digital-counter-1", d["atT"], "iznos se vrti", COUNTER)
        if k == "reels":
            for x in d.get("items") or []:
                if isinstance(x, dict) and isinstance(x.get("views"), list) and len(x["views"]) > 1:
                    last = x["views"][-1]
                    if counts(last.get("value") if isinstance(last, dict) else last):
                        ev("digital-counter-1", _at(last), "pregledi se vrte", COUNTER)
        if k == "app" and d.get("app") == "instagram":
            for x in d.get("grid") or []:
                if isinstance(x, dict) and x.get("tone") == "good":
                    ev("bleep-1", _at(x), "outlier objava")
        if k == "custom":  # zvuk traži sama scena: [{"at": "w12", "name": "mouse-click-1", "dur": 0.6, "shift": 0.1}]
            for x in d.get("sfx") or []:
                if x["name"] == "digital-counter-1" and not scene_counts(scenes, str(d.get("scene"))):
                    print(f"! zvuk brojača izostavljen: scena {d.get('scene')} ne odbrojava (broj se samo pojavi)")
                    continue
                ev(x["name"], (_at(x) or 0.0) + float(x.get("shift") or 0), "custom scena", x.get("dur"))
        if k == "notify":
            for x in d.get("items") or []:
                ev("notification-1", _at(x), "notifikacija")
        if k == "checklist":
            for x in d.get("items") or []:
                ev("correct-1", _at(x), "štikla")
        # zvuk brojača samo kad se broj STVARNO vrti (CCC 27.11., forbes 00:07: "Thousands" je reč, brojač se ne vidi)
        if k == "stat" and isinstance(d.get("atT"), (int, float)) and counts(d.get("value")):
            ev("digital-counter-1", d["atT"], "broj se vrti", COUNTER)
        if k == "hire":  # kursor klikne dugme na kartici uloge (principles.md 108)
            ev("mouse-click-1", d.get("atT") if isinstance(d.get("atT"), (int, float)) else None, "klik na dugme")
        if k == "chat":
            for m in d.get("messages") or []:
                if isinstance(m, dict) and m.get("from") != "you":
                    ev("bleep-1", _at(m), "nova poruka")
        if k == "comment" and d.get("typing"):
            n = len(str(d.get("text") or ""))
            t_end = 0.25 + n * 0.07
            ev("keyboard-typing-1", 0.2, "kucanje komentara", max(0.4, t_end - 0.2))
            ev("ui-button-1", t_end + 0.15, "objava komentara")
        if k == "app":
            if d.get("app") == "iphone":
                for x in d.get("notifications") or []:
                    ev("notification-1", _at(x), "notifikacija")
            for m in d.get("messages") or []:
                if isinstance(m, dict) and m.get("from") != "you":
                    ev("bleep-1", _at(m), "nova poruka")
            inp = d.get("input")
            if inp:
                t0 = _at(inp) if _at(inp) is not None else 0.4
                n = len(inp if isinstance(inp, str) else str(inp.get("text") or ""))
                ev("keyboard-typing-1", t0, "kucanje", min(1.5, max(0.5, n * 0.05)))
            if _at(d.get("send")) is not None:
                ev("ui-button-1", _at(d.get("send")), "slanje")
    # jedan udar po trenutku: bliži od MIN_GAP → ostaje važniji
    out.sort(key=lambda c: (-c["prio"], c["t"]))
    kept: list[dict] = []
    for c in out:
        if all(abs(c["t"] - x["t"]) >= MIN_GAP for x in kept):
            kept.append(c)
    return sorted(kept, key=lambda c: c["t"])


def mix(job, p: dict, spec: dict) -> dict:
    """voice.wav + efekti → public/mix.wav (−14 LUFS, −1 dBTP). Vraća {cues, file}."""
    from .audio import _normalize
    cs = cues(p, spec, job.dir / "scenes")
    voice = job.public / "voice.wav"
    dur = sum(s["vFrames"] for s in p["segments"]) / p["fps"]
    if not cs:
        return {"cues": [], "file": None}
    args = ["ffmpeg", "-v", "error", "-y", "-i", str(voice)]
    flt = []
    for i, c in enumerate(cs, 1):
        args += ["-i", str(LIB / f"{c['sfx']}.flac")]
        trim = f"atrim=0:{c['dur']},afade=t=out:st={max(0.0, c['dur'] - 0.12)}:d=0.12," if c.get("dur") else ""
        ms = int(round(c["start"] * 1000))
        flt.append(f"[{i}:a]{trim}volume={c['gain_db']}dB,adelay={ms}|{ms}[s{i}]")
    ins = "[0:a]" + "".join(f"[s{i}]" for i in range(1, len(cs) + 1))
    flt.append(f"{ins}amix=inputs={len(cs) + 1}:normalize=0:dropout_transition=0,atrim=0:{dur}[m]")
    tmp = job.dir / "mix-unnormalized.wav"
    args += ["-filter_complex", ";".join(flt), "-map", "[m]", "-ar", "48000", "-c:a", "pcm_f32le", str(tmp)]
    subprocess.run(args, check=True)
    out = job.public / "mix.wav"
    _normalize(tmp, out, dur, latency=True)
    tmp.unlink(missing_ok=True)
    return {"cues": cs, "file": job.public_rel("mix.wav")}
