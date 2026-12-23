"""Kritičar pre izvoza (PLAN §29): Claude pregleda svaki vizuelni moment po rubrici pre nego što video ide dalje.

Build pravi `work/<ime>/review/critic.md`: za svaki moment šta se govori, šta je gore i zašto, nalazi
geometrijske provere u tom momentu i (u razvoju) šta je korisnik ranije rekao o istoj vrsti scene. Claude gleda list
kadrova (review/page-N.jpg, motion-N.jpg) i za SVAKI moment odgovara na rubriku; `ccc critic <ime> --save <json>` upisuje odgovore.
`ccc export` ne prolazi bez kritike za ovaj render (kao i bez pregleda).
"""
from __future__ import annotations

import json
from pathlib import Path

from .motion import lines as motion_lines
from .project import ROOT

# Rubrika: iz svih ocena storyboard-a (history/feedback.jsonl, 22.11.: ~80 komentara "popravi/ponovo" u 4 grupe)
RUBRIC = [
    ("smisao", "Da li vizual pokazuje TAČNO ono što se govori, konkretno (pravi UI, pravi materijal, rečenica umesto "
               "stranice), a ne ikonicu ili šablon sa tekstom? U klipu sa strane nema TUĐEG upisanog teksta ili titla (drugi deo klipa, "
               "ili fotografija umesto njega)? (principles.md 57, 64, 69)"),
    ("celo", "Da li je sve celo: nijedan element, slika, tekst, glow ili senka isečeni, ništa ne viri sa ivice? UI na okolini "
             "svoje boje bez okvira kartice (bez zaobljenja, senke, ivica)? (66, 71)"),
    ("sredina", "Da li je vizual centriran, sa jednakim praznim prostorom levo/desno (i gore/dole u punom ekranu; u gornjoj polovini Dynamic-a sme malo niže, uz jasan razmak do titla)? (56, 114)"),
    ("razmaci", "Da li je grupa kompaktna, sa vazduhom oko nje? Kartica pod titlom u sceni 1 stoji ~40 px ispod njega. (65, 116)"),
    ("safe", "Da li je sve čitljivo van gornje IG trake (y < 240) i desnih dugmadi, sa jednakim marginama i vazduhom oko sadržaja (scena pisana za video: x 120 do 960)? Ništa ne deluje preveliko? (60, 116)"),
    ("pokret", "Da li se nešto menja bar na 2 s (taktovi na reč), ulazi redom čitanja, ništa se ne resetuje? (44, 63, 70)"),
    ("raznovrsno", "Da li se razlikuje od prethodnog momenta (ne isti šablon/izgled zaredom)? (variety)"),
    ("prava aplikacija", "Interface stil: da li bi snimak ekrana prošao kao prava aplikacija (prave fotografije ljudi, prave ikonice, sitna "
                         "tipografija, senke i dubina), bez nacrtanih likova, ravnih obojenih podloga i ogromnih zaobljenih natpisa? (117)"),
    ("hook", "Da li se slika menja na svaku frazu izgovorenog hooka, na njenu ključnu reč, i da li je prvi kadar već pun? (55, 110)"),
    ("govornik", "Dok se govornik vidi, da li je vizual bez njegove slike? Profilna slika na ekranu je uvek neko drugi. (119, 121)"),
    ("rez", "Da li promena scene pada na reč ili jump cut, i da li je prvi/poslednji frejm pun? (55, 58, 68)"),
]
RUBRIC_BASIC = [
    ("hook", "Da li je hook ceo na ekranu, čita se odjednom, ne pokriva oči ni usta i ima smisla uz ono što se govori?"),
    ("titl", "Da li je tekst titla tačan (imena, brendovi, brojevi, bez pogrešno čutih reči) i da li stoji ispod brade, "
             "nikad preko usta?"),
    ("kadar", "Da li je glava cela i kad je zum najjači, lice u sredini, ništa važno odsečeno?"),
    ("slika", "Da li je slika normalna: nije preterano tamna, zamućena, razvučena, bez crnog ili praznog kadra?"),
    ("kraj", "Da li je prvi kadar jak (otvorene oči, bez pripreme) i da li se video završava posle poslednje reči?"),
]
FEEDBACK = ROOT / "history" / "feedback.jsonl"


def _said(p: dict, s: float, e: float) -> str:
    return " ".join(c.get("text", "") for c in p.get("captions") or [] if c["start"] < e and c["end"] > s).strip()


def _past(kind: str, scene, n: int = 3) -> list[str]:
    """Razvoj: poslednji komentari korisnika (popravi/ponovo) za istu vrsti scene; klijenti ovaj fajl nemaju."""
    if not FEEDBACK.exists():
        return []
    rows = []
    for line in FEEDBACK.read_text().splitlines():
        try:
            r = json.loads(line)
        except ValueError:
            continue
        if r.get("kind") == kind and r.get("verdict") in ("fix", "redo") and r.get("comment"):
            rows.append(r)
    same = [r for r in rows if scene is None or r.get("dynamic_scene") == scene] or rows
    return [f"[{r.get('video')} v{r.get('version')}] {r['comment'].strip()[:260]}" for r in same[-n:]]


def packet(job, p: dict, items: list[dict], geo: list[tuple[str, str]], motion: dict[int, dict] | None = None,
           basic: bool = False) -> Path:
    out = job.dir / "review" / "critic.md"
    out.parent.mkdir(exist_ok=True)
    L = [f"# Kritika pre izvoza: {job.name}", "",
         "Pogledaj svaku stranicu review/page-N.jpg (dva kadra po momentu)" + ("" if basic else " i svaku traku "
         "review/motion-N.jpg (kadrovi redom kroz ulaz ili označeno mesto)") + " i za SVAKI moment odgovori na rubriku. Sve što ne prolazi "
         "popravi (plan, šablon) i ponovo build; tek kad sve prolazi: `ccc critic " + job.name + " --save <json>` "
         "(lista {\"n\", \"ok\", \"notes\"} za svaki moment), pa `ccc export`.", "", "## Rubrika", ""]
    L += [f"- **{k}**: {q}" for k, q in (RUBRIC_BASIC if basic else RUBRIC)]
    L += ["", "## Momenti", ""]
    for n, it in enumerate(items, 1):
        s, e = float(it["start"]), float(it["end"])
        sc = it.get("scene")
        L.append(f"### {n}. {s:.2f}–{e:.2f}s · {'S' + str(sc) + ' · ' if sc else ''}{it['kind']}")
        L.append(f"- govori: {_said(p, s, e) or '—'}")
        if it.get("why"):
            L.append(f"- zašto: {it['why']}")
        g = [m for sv, m in geo if sv in ("must", "aim") and s - 0.01 <= float(m.split('s', 1)[0]) <= e + 0.01]
        for m in g:
            L.append(f"- geometrija: {m}")
        for m in motion_lines(it, motion[n]) if motion and n in motion else []:
            L.append(f"- pokret: {m}")
        for c in _past(it["kind"], sc):
            L.append(f"- ranije rečeno za ovu vrstu: {c}")
        L.append("")
    out.write_text("\n".join(L))
    return out


def save(job, p: dict, path: Path, moments: int, allow_open: bool = False) -> dict:
    form = "kritika: očekujem JSON listu [{\"n\": 1, \"ok\": true, \"notes\": \"…\"}, …]"
    try:  # loš JSON ili pogrešan oblik → jasna poruka, ne pad engine-a (revizija 24.11.: CCC_CRASH → podrška)
        data = json.loads(Path(path).read_text())
    except (OSError, ValueError) as err:
        raise SystemExit(f"{form} ({err})")
    if not isinstance(data, list) or not all(isinstance(x, dict) for x in data):
        raise SystemExit(form)
    try:
        got = {int(x.get("n", 0)) for x in data}
    except (TypeError, ValueError):
        raise SystemExit(form + ": \"n\" je broj momenta")
    missing = [n for n in range(1, moments + 1) if n not in got]
    if missing:
        raise SystemExit(f"kritika: fale momenti {missing} — svaki moment mora biti pregledan")
    bad = [x for x in data if not x.get("ok")]
    if bad and not allow_open:
        raise SystemExit("kritika: momenti koji ne prolaze (" + ", ".join(str(x['n']) for x in bad) + ") — popravi pa build; "
                         "kritika se upisuje tek kad sve prolazi (u poslednjem krugu se upisuje i sa njima, za doradu)")
    return {"video_mtime": (job.dir / "final.mp4").stat().st_mtime, "moments": moments,
            "notes": [{"n": x["n"], "notes": str(x.get("notes", ""))[:300]} for x in data],
            "open": [{"n": x["n"], "notes": str(x.get("notes", ""))[:200]} for x in bad]}
