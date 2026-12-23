"""Dynamic Edit (PLAN §26.5–26.7): talking head kroz tri scene, uvek hard cut između njih.

  1 = govornik preko celog ekrana (zum kao Basic), titl po pravilu 0.24 (ispod brade), mala kartica ispod titla
      preko tela, iza nje blaga crna senka od dna ekrana (0.7). `kind: "talk"` = scena 1 bez kartice.
  2 = split kao Split Screen: pozornica 1080×960 gore, govornik dole (isti isečak), titl fiksno na liniji 960.
  3 = pozadina šablona preko celog ekrana, ista pozornica u sredini ekrana (y 480–1440), titl fiksno na 1440;
      slike/video od ivice do ivice pozornice. Govornika nema, glas teče.

Plan je isti kao Split Screen plan (visuals.py) + `scene` po momentu. Titl ima svoju poziciju po sceni: titlovi se
uvek prelamaju na promeni scene (titl nikad ne preskače sa jednog mesta na drugo usred reda), pa svaki nosi `y`.
Otvaranje je scena 1 (hook ispod titla, kartica tek kad hook nestane) ili scena 2 (hook na liniji); nikad scena 3.
"""
from __future__ import annotations

import json as _json

from .project import ROOT as _ROOT

# Zajedničke mere sa Remotion šablonima (remotion/src/layout.json): menjaju se samo tamo (revizija 24.11.)
LAYOUT = _json.loads((_ROOT / "remotion" / "src" / "layout.json").read_text())

LINE = LAYOUT["line"]  # scena 2: linija podele (= Split Screen)
STAGE = LAYOUT["stage"] # visina pozornice šablona (Split Screen gornja polovina)
STAGE3_TOP = LAYOUT["stage3Top"]  # scena 3: pozornica u sredini ekrana (480 iznad, 480 ispod; principles.md 56), titl 1440
CARD_GAP = 36          # scena 1: razmak dno titla → vrh kartice
CARD_BOTTOM = 1520     # scena 1: dno kartice (donja IG/TikTok UI zona počinje na 1540)
CARD_MIN = 300         # scena 1: najmanja visina kartice; manje i posle spuštanja u UI zonu → kartica ide u scenu 2
CARD_BOTTOM_LOW = 1700 # scena 1, krupan/nizak kadar (CCC 21.11.): kartica sme niže, preko grudi u donju UI zonu
SHADE = 0.7            # scena 1: tamnoća senke na dnu ekrana (CCC 20.11.)
# Šabloni koji su čitljivi u maloj kartici (faza 1: ostali imaju tekst ~25 px → samo scene 2/3).
CARD_KINDS = ("stat", "key", "logo", "search", "notify", "headline",  # headline: najviše 2, preko govornika (principles.md 81)
              "reels", "igheader", "payments", "comment", "follow",  # kit dokaza ispod titla (principles.md 74, odluka d04)
              "balance", "profiles", "pill", "hire", "custom")
CUSTOM4_MAX = 7.0      # s: scena pisana za video u punom ekranu (design.md 3)
SCENE3_MAX = 4.0       # s: najduži niz bez govornika (scene 3 i 4 zajedno; govornik je sidro videa)
# Scena 3 = SAMO prave slike, snimci, b-roll (CCC 22.11., test v5); UI, stranice, animacije → scena 4 (PLAN §28).
MEDIA3 = ("video", "image", "photo", "spotlight", "lowerthird", "breaking", "compare", "mediatext", "montage")
SPEAKER_MIN = 0.6      # deo videa sa govornikom na ekranu (scene 1 + 2)
TALK_MIN = 0.8         # s: samo govornik na obrtu
SCENE_MIN = 1.5        # s: kraća scena je samo treptaj (gledalac ne stigne da vidi šta je)
TALK_MAX = 5.0         # s: govornik sam duže od ovoga → nešto novo (principles.md 74: cilj ~2.5 s, do 5 s na mišljenju; d21)
HEADLINE_MAX = 2       # veliki tekst najviše 2 puta po videu, samo preko govornika (scena 1; principles.md 81, d13)
PINGPONG = (6.0, 3)    # u 6 s najviše 3 promene scene
# Faza 3 (Dynamic v2, reference B10/E): trajanja i obrt
S4_MAX = 2.8           # s: scena 4 (pun ekran UI/stranica/grafika) 1 do 2.8 s; duže samo dok se sama kreće (app)
CARD1_MAX = 3.5        # s: kartica scene 1 0.8 do 3.5 s (CTA polje ostaje do kraja)
from . import lang as _lang
TURN_WORDS = _lang.EN.turn_words  # aktivni jezik: _lang.cur().turn_words (ma, però)
HOOK_CARD_GAP = 50     # px: razmak dno hooka → vrh kartice ispod hooka (reference 40 do 100)
# najmanja visina zone po šablonu (CARD_FIT u Dynamic.tsx + 20): kompaktni delovi kita staju i u tesnu zonu ispod hooka
CARD_NEED = {k: min(CARD_MIN, h + 20) for k, (_, h) in LAYOUT["cardFit"].items()}  # obrt: vizual nestaje, ostaje samo lice 0.8 do 2 s (R08 3.04, R14 11.88)


def is_dynamic(p: dict) -> bool:
    return (p.get("layout") or {}).get("type") == "dynamic"


SAFE_TOP = LAYOUT["safeTop"]  # gornja IG/TikTok traka: kartica iznad glave nikad ne ide iznad ovoga
HEAD_GAP = 40          # razmak dna kartice iznad glave od vrha kose (pri najvećem zumu)


def head_room(p: dict) -> tuple[int, int] | None:
    """Prostor iznad glave za karticu (vrh, dno) ili None: vrh kose pri NAJVEĆEM zumu (kartica nikad ne dodiruje
    kosu), od gornje trake do kose."""
    if not p.get("face"):
        return None
    try:
        from .camera import head_limits
        clear, _ = head_limits(p)
    except Exception:  # noqa: BLE001
        return None
    bottom = int(clear - HEAD_GAP)
    return (SAFE_TOP + 20, bottom) if bottom - SAFE_TOP - 20 >= CARD_MIN else None


def card_place(p: dict) -> dict:
    """Gde stoji kartica scene 1 (principles.md 74, odluka d06): ispod titla kad ima mesta (većina referenci); inače
    IZNAD GLAVE kad je kadar širok i glava nisko (R04, R05, R06); inače preko grudi u donjoj UI zoni; inače scena 2."""
    from .captions import half_h
    top = int(p.get("captionY", 1180) + half_h(p) + CARD_GAP)
    if CARD_BOTTOM - top >= CARD_MIN:
        return {"top": top, "bottom": CARD_BOTTOM, "above": False}
    hr = head_room(p)
    if hr:
        return {"top": hr[0], "bottom": hr[1], "above": True}
    return {"top": top, "bottom": max(CARD_BOTTOM, min(CARD_BOTTOM_LOW, top + CARD_MIN)), "above": False}


def hook_card_box(p: dict, kind: str | None = None) -> tuple[int, int] | None:
    """Otvaranje "hook + kartica" (reference B1.4, 14/20): zona kartice ISPOD hooka dok hook traje, od frejma 0. Kad hook
    nestane kartica se podigne (reflow) u svoju zonu ispod titla. None = nema mesta (kartica čeka kraj hooka)."""
    h = p.get("hook") or {}
    if not _hook_below(h) or not h.get("bottom") or card_place(p)["above"]:
        return None
    top = int(h["bottom"] + HOOK_CARD_GAP)
    bottom = max(CARD_BOTTOM, min(CARD_BOTTOM_LOW, top + CARD_MIN))
    return (top, bottom) if bottom - top >= CARD_NEED.get(kind or "", CARD_MIN) else None


def card_box(p: dict) -> tuple[int, int]:
    """Scena 1: (vrh, dno) kartice na ekranu (card_place)."""
    c = card_place(p)
    return c["top"], c["bottom"]


def card_room(p: dict) -> int:
    top, bottom = card_box(p)
    return bottom - top


def scene_of(p: dict, it: dict) -> int:
    """Scena u kojoj moment stvarno ide: kartica bez mesta (lice nisko) → scena 2."""
    s = int(it.get("scene") or 1)
    if s == 1 and it.get("kind") != "talk" and card_room(p) < (230 if it.get("kind") == "custom" else CARD_MIN):
        return 2
    return s


def caption_y(p: dict, scene: int) -> int:
    if scene == 2:
        return (p.get("layout") or {}).get("line", LINE)
    if scene in (3, 4):  # scena 4: titl na istoj liniji kao scena 3 (ispod elementa)
        return STAGE3_TOP + STAGE
    return int(p.get("captionY", 1180))


def spans(p: dict) -> list[dict]:
    """Uzastopni nizovi iste scene: [{scene, start, end, from}] (izlazno vreme)."""
    from .visuals import timeline
    out: list[dict] = []
    for it in timeline(p)[0]:
        s = scene_of(p, it)
        if out and out[-1]["scene"] == s:
            out[-1]["end"] = it["end"]
        else:
            out.append({"scene": s, "start": it["start"], "end": it["end"], "from": it["from"]})
    return out


def opening_scene(p: dict) -> int:
    sp = spans(p) if (p.get("visuals") or {}).get("items") else []
    return sp[0]["scene"] if sp else 1


def hook_position(p: dict) -> str:
    """Hook prati otvaranje: scena 2 → na liniji (titlovi posle hooka); scena 1 sa karticom od prvog frejma (hook +
    kartica, principles.md 82; CCC 22.11.) → iznad glave, a kartica u svojoj zoni ispod titla od frejma 0 (hook.build
    sam vraća hook ispod titla kad iznad glave nema mesta); inače ispod titla."""
    if opening_scene(p) == 2:
        return "line"
    its = (p.get("visuals") or {}).get("items") or []
    if its and its[0].get("kind") != "talk" and int(its[0].get("scene") or 1) == 1 and not card_place(p)["above"]:
        return "above"
    return "below"


def scene_words(p: dict) -> dict[str, int]:
    """id reči → scena u kojoj se izgovara."""
    starts = {sp["from"]: sp["scene"] for sp in spans(p)}
    out, cur = {}, 1
    for w in p["words"]:
        cur = starts.get(w["id"], cur)
        out[w["id"]] = cur
    return out


def breaks(p: dict) -> set[str]:
    """Reči na kojima se menja scena (titl se tu obavezno prelama)."""
    return {sp["from"] for sp in spans(p)[1:]}


JUMP_SNAP = 0.4  # s: promena scene ovoliko blizu jump cut-a ide TAČNO na rez (CCC 22.11. v6, s05)


def cut_times(p: dict) -> list[float]:
    """Izlazna vremena jump cut-ova (granice segmenata)."""
    out, f = [], 0
    for g in p["segments"][:-1]:
        f += g["vFrames"]
        out.append(f / p["fps"])
    return out


def place_captions(p: dict) -> None:
    """Svaki titl dobija scenu i svoju poziciju (scena 1: pravilo 0.24, 2: linija, 3: ispod pozornice, 4: prati element
    pa y = -1 i titl crta scena). Scene 3/4 (bez govornika): titl na crnoj providnoj podlozi (`boxed`). Prvi titl nove
    scene počinje na jump cut-u kad je rez blizu (promena scene i rez u istom frejmu)."""
    sw = scene_words(p)
    caps = p.get("captions") or []
    cuts = cut_times(p) if p.get("segments") else []
    cust, on = set(), False
    starts = {str(x.get("from")): x.get("kind") == "custom" for x in ((p.get("visuals") or {}).get("items") or [])}
    for x in p.get("words") or []:
        on = starts.get(str(x.get("id")), on)
        if on:
            cust.add(x.get("id"))
    prev = None
    for i, c in enumerate(caps):
        s = sw.get((c.get("words") or [""])[0], 1)
        c["scene"], c["y"] = s, (-1 if s == 4 else caption_y(p, s))
        # scene pisane za ovaj video (custom) imaju svoju podlogu, često svetlu: titl na liniji dobija istu mirnu podlogu
        # umesto sive senke preko dna vizuala (22.12., stilovi).
        c["boxed"] = s in (3, 4) or (s == 2 and (c.get("words") or [""])[0] in cust)
        # principles.md 73 (odluka d01): na punom ekranu sa UI-jem, stranicom ili grafikom titla nema; ekran govori sam.
        # Reči ostaju u podacima (provere glasa i titla rade isto), samo se ne crtaju.
        c["hide"] = s == 4
        if prev is not None and s != prev and i and cuts:
            near = min(cuts, key=lambda x: abs(x - c["start"]))
            if abs(near - c["start"]) <= JUMP_SNAP and near > caps[i - 1]["start"] + 0.2:
                c["start"] = caps[i - 1]["end"] = round(near, 3)
        prev = s


def problems(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Pravila formata za plan: (težina, poruka); must = mora pre build-a, aim = cilj, info = samo obaveštenje."""
    out: list[tuple[str, str]] = []
    if not items:
        return out
    hook = p.get("hook") or {}
    hook_end = float(hook.get("end") or 0.0)
    total = items[-1]["end"]
    for i, it in enumerate(items, 1):
        planned = it.get("scene")
        if planned not in (1, 2, 3, 4):
            out.append(("must", f"moment {i} ('{it['kind']}'): scene mora biti 1, 2, 3 ili 4 (sada {planned!r})"))
            continue
        if planned == 3 and it["kind"] not in MEDIA3:
            out.append(("must", f"moment {i} ('{it['kind']}'): scena 3 je samo za prave slike, snimke i b-roll; "
                                "UI, stranica ili animacija ide u scenu 4 (ceo ekran, ceo element, okolina u boji animacije)"))
        if planned == 3 and it["kind"] in ("image", "photo"):
            # test 22.11.: image/photo crtaju karticu kao u gornjoj polovini, pa u sceni 3 ostaje mala slika na praznom
            # ekranu; spotlight puni pozornicu (pejzaž ivica do ivice, portret cele visine) i nosi naslov na reč
            out.append(("aim", f"moment {i} ('{it['kind']}'): u sceni 3 ova slika je mala kartica na praznom ekranu; "
                               "spotlight je puni (naslov ide u title sa at), ili prebaci moment u scenu 2"))
        if it["kind"] == "news" and (it.get("data") or {}).get("layout") == "center":
            for h in (it.get("data") or {}).get("highlight") or []:
                t = h.get("text") if isinstance(h, dict) else str(h)
                if t and len(t.split()) > 3:
                    out.append(("aim", f"moment {i} (news center): istaknut deo '{t}' ima {len(t.split())} reči; dug se prelama "
                                       "i podvlaka staje samo ispod poslednjeg reda: istakni 1 do 3 izgovorene reči (može više kratkih)"))
        s = scene_of(p, it)
        if it["kind"] == "talk" and planned != 1:
            out.append(("must", f"moment {i}: talk (samo govornik) postoji samo u sceni 1"))
        if it["kind"] == "headline":
            # principles.md 81 (odluka d13): veliki tekst najviše 2 puta, uvek preko slike: ovde preko govornika (scena 1);
            # na praznoj pozadini (scene 2–4) i dalje ne (57)
            n_head = sum(1 for x in items[:i] if x["kind"] == "headline")
            if planned != 1:
                out.append(("must", f"moment {i}: headline samo preko govornika (scena 1), nikad na praznoj pozadini "
                                    "(principles.md 57, 81)"))
            elif n_head > HEADLINE_MAX:
                out.append(("must", f"moment {i}: već {n_head - 1} velika teksta u videu (najviše {HEADLINE_MAX}, principles.md 81)"))
            continue
        dd = it.get("data") or {}
        if planned == 4 and it["kind"] == "screenshot" and len(dd.get("marks") or []) == 1 and not dd.get("crop"):
            # CCC 22.11. (test v7 s14): stranica čija je poenta jedna rečenica nema šta da traži u telefonu/prozoru
            out.append(("aim", f"moment {i} (screenshot, oznaka \"{(dd['marks'][0] or {}).get('text', '')}\"): ako je poenta stranice "
                               "jedna rečenica, prikaži nju: news sa layout \"center\" (rečenica u sredini + čip izvora: favicon "
                               "iz ccc logo --domain, i domen) (principles.md 69). Telefon/prozor samo kad sama stranica nešto "
                               "dokazuje (izgled, brend, više delova)"))
        if planned == 1 and it["kind"] not in CARD_KINDS + ("talk",):
            out.append(("must", f"moment {i} ('{it['kind']}'): premali za karticu scene 1: stavi scene 2 ili 3 "
                                f"(u kartici: {', '.join(CARD_KINDS)})"))
        if planned == 1 and it["kind"] == "notify" and len((it.get("data") or {}).get("items") or []) > 1:
            out.append(("must", f"moment {i}: notify u kartici scene 1 ima najviše 1 obaveštenje"))
        if planned == 1 and s == 1 and card_place(p)["above"] and i == next(
                (k for k, x in enumerate(items, 1) if x.get("scene") == 1 and x["kind"] != "talk"), 0):
            out.append(("info", f"širok kadar, glava nisko: kartice scene 1 idu IZNAD GLAVE, y {card_box(p)[0]}–{card_box(p)[1]} "
                                "(principles.md 74)"))
        if planned == 1 and s == 1 and not card_place(p)["above"] and card_box(p)[1] > CARD_BOTTOM and i == next(
                (k for k, x in enumerate(items, 1) if x.get("scene") == 1 and x["kind"] != "talk"), 0):
            out.append(("info", f"krupan kadar: kartice scene 1 idu niže, y {card_box(p)[0]}–{card_box(p)[1]} (preko grudi, "
                                "deo donje UI zone)"))
        if planned == 1 and s == 2:
            out.append(("info", f"moment {i} ('{it['kind']}'): ispod titla ima samo {card_room(p)} px (< {CARD_MIN}) → "
                                "kartica ide u scenu 2 (alat sam)"))
        if s == 1 and it["kind"] != "talk" and hook and _hook_below(hook) and it["start"] < hook_end \
                and not card_place(p)["above"]:  # kartica iznad glave ne deli mesto sa hookom ispod titla
            hz = hook_card_box(p, _need_kind(it))
            if hz:
                out.append(("info", f"moment {i} ('{it['kind']}'): kartica ispod hooka od {it['start']:.2f}s (y {hz[0]}–{hz[1]}); "
                                    f"kad hook nestane ({hook_end:.2f}s) podigne se ispod titla"))
            elif it["end"] - hook_end < 1.2:
                out.append(("must", f"moment {i} ('{it['kind']}'): kartica i hook dele mesto ispod titla, a kartica "
                                    f"nestaje {max(0.0, it['end'] - hook_end):.1f}s posle hooka: pomeri je posle hooka ili u scenu 2"))
            else:
                out.append(("info", f"moment {i} ('{it['kind']}'): kartica ulazi kad hook nestane ({hook_end:.2f}s)"))
    out += _phase3(p, items)
    sp = spans(p)
    if sp and hook and sp[0]["end"] < hook_end - 0.05:
        out.append(("must", f"prva scena traje do {sp[0]['end']:.2f}s, a hook do {hook_end:.2f}s: hook pripada sceni "
                            "otvaranja: produži prvi moment do kraja hooka (promena scene tek posle njega)"))
    if sp and sp[0]["scene"] in (3, 4):
        out.append(("must", "video ne sme da počne scenom 3 ili 4: otvaranje je scena 1 (govornik) ili 2 (vizual + govornik)"))
    run0 = None  # nizovi bez govornika (3 i 4 zajedno)
    for x in sp + [{"scene": 0, "start": total, "end": total}]:
        if x["scene"] in (3, 4):
            run0 = x["start"] if run0 is None else run0
            continue
        # scena pisana za video drži 2.5 do 7 s (design.md 3), šablon u punom ekranu je kratak (principles.md 84)
        most = CUSTOM4_MAX if run0 is not None and any(it["kind"] == "custom" and run0 - 1e-3 <= it["start"] < x["start"] - 1e-3 for it in items) else SCENE3_MAX
        if run0 is not None and x["start"] - run0 > most + 1e-3:
            out.append(("aim", f"bez govornika od {run0:.2f}s ({x['start'] - run0:.1f}s > {most}s, scene 3/4): "
                               "vrati govornika (scena 1/2) ili podeli"))
        run0 = None
    for k, x in enumerate(sp):
        # samo govornik na obrtu ("But", "However") sme kratko (principles.md 83)
        turn = any(it["kind"] == "talk" and abs(it["start"] - x["start"]) < 1e-3 for it in items) and x["scene"] == 1
        if 0 < k < len(sp) - 1 and x["end"] - x["start"] < (TALK_MIN if turn else SCENE_MIN) - 1e-3:
            out.append(("aim", f"scena {x['scene']} od {x['start']:.2f}s traje {x['end'] - x['start']:.1f}s (< {SCENE_MIN}s): "
                               "samo treptaj: spoji je sa susednom"))
    run0 = None
    for it in items + [{"kind": "_end", "start": total, "end": total}]:
        if it["kind"] == "talk":
            run0 = it["start"] if run0 is None else run0
            continue
        if run0 is not None and it["start"] - run0 > TALK_MAX + 1e-3:
            out.append(("aim", f"govornik sam od {run0:.2f}s do {it['start']:.2f}s ({it['start'] - run0:.1f}s > {TALK_MAX}s): "
                               "kartica (scena 1) ili vizual (scena 2) na rečenici koja nosi novu stvar"))
        run0 = None
    cuts = [x["start"] for x in sp[1:]]
    win, most = PINGPONG
    for i, c in enumerate(cuts):
        n = sum(1 for d in cuts[i:] if d - c <= win)
        if n > most:
            out.append(("aim", f"od {c:.2f}s {n} promena scene za {win:.0f}s: previše skakanja; drži scenu dok traje misao"))
            break
    if total > 0:
        seen = sum(x["end"] - x["start"] for x in sp if x["scene"] in (1, 2)) / total
        if seen < SPEAKER_MIN:
            out.append(("aim", f"govornik je na ekranu {seen:.0%} videa (cilj ≥ {SPEAKER_MIN:.0%}): manje scene 3"))
    return out


def _hook_below(h: dict) -> bool:
    """Hook stoji ispod titla (deli mesto sa karticom scene 1). Iznad glave ili na liniji ne smeta kartici."""
    pos = str(h.get("position", ""))  # stvarno mesto (izabrano "above" bez mesta → hook.build ga vrati ispod titla)
    return bool(h) and h.get("placement") != "line" and (pos.startswith("ispod titla") or (not pos and h.get("placement") != "above"))


def _need_kind(it: dict) -> str:
    d = it.get("data") or {}
    if it["kind"] == "follow" and not d.get("name"):
        return "followbtn"  # native dugme Follow (principles.md 99)
    return "keyrow" if it["kind"] == "key" and (d.get("layout", "row") == "row") else it["kind"]


def kept_words(p: dict) -> list[tuple[str, str]]:
    """(id, tekst) reči koje su ostale u videu, redom (iz reza, radi i pre prvog build-a; revizija 24.11.)."""
    from .visuals import kept_words as kw
    return [(wid, t) for wid, t, _ in kw(p)]


def _phase3(p: dict, items: list[dict]) -> list[tuple[str, str]]:
    """Faza 3 (reference): scena 4 kratka, kartica scene 1 kratka, obrt oduzimanjem na "but"."""
    out: list[tuple[str, str]] = []
    for i, it in enumerate(items, 1):
        dur = it["end"] - it["start"]
        sc = it.get("scene")
        if sc == 4 and dur > S4_MAX + 0.05 and it["kind"] not in ("app", "scene", "video", "montage", "custom"):
            out.append(("aim", f"moment {i} ('{it['kind']}', scena 4) traje {dur:.1f}s: pun ekran bez govornika je u referencama "
                               f"1 do {S4_MAX}s (kamera završi na izgovorenom delu, pa nazad na govornika); duže samo dok se sam kreće"))
        if sc == 1 and it["kind"] not in ("talk", "headline", "comment", "follow") and dur > CARD1_MAX + 0.05 \
                and not (it.get("data") or {}).get("swap") and not any(x.get("swap") for x in items[i:i + 1]):
            out.append(("aim", f"moment {i} ('{it['kind']}', kartica scene 1) traje {dur:.1f}s (cilj 0.8 do {CARD1_MAX}s): "
                               "posle nje govornik sam, sledeća kartica ili zamena u istom okviru"))
        if it["kind"] == "montage":
            n = len((it.get("data") or {}).get("items") or []) or 1
            per = dur / n
            if per > 0.7:
                out.append(("aim", f"moment {i} (montage): {n} kadrova za {dur:.1f}s = {per:.2f}s po kadru; brza montaža je "
                                   "0.2 do 0.6 s po kadru: dodaj kadrove ili skrati moment"))
    # obrt: rečenica koja počinje rečju kontrasta, a na ekranu je i dalje vizual
    kw = kept_words(p)
    pos = {wid: k for k, (wid, _) in enumerate(kw)}
    starts = sorted((pos[it["from"]], n) for n, it in enumerate(items) if it["from"] in pos)
    for k, (wid, t) in enumerate(kw):
        word = t.strip().lower().strip(",.!?…\"'")
        if word not in _lang.cur().turn_words or (k and not kw[k - 1][1].rstrip().endswith((".", "!", "?", "…"))):
            continue
        cur = max((n for a, n in starts if a <= k), default=None)
        if cur is None:
            continue
        it = items[cur]
        if it["kind"] in ("talk", "headline") or (cur == 0 and it["start"] < float((p.get("hook") or {}).get("end") or 0)):
            continue
        out.append(("aim", f"obrt na '{t.strip()}' ({wid}): vizual '{it['kind']}' je i dalje na ekranu; u referencama na reč "
                           f"kontrasta sve nestane i ostaje samo lice 0.8 do 2 s (`talk` od {wid}), pa sledeći vizual"))
    return out


def shift_beats(it: dict, d: float) -> None:
    """Početak scene se pomera na rez za `d` s ranije: taktovi (atT, od početka scene) ostaju na SVOJIM rečima. Do 22.12. su
    išli sa scenom, pa su animacije padale do 0.4 s pre reči. Takt 0 šablona ostaje 0 (pun ekran od prvog frejma)."""
    keep0 = it.get("kind") != "custom"

    def walk(n):
        if isinstance(n, dict):
            if isinstance(n.get("atT"), (int, float)) and not (keep0 and n["atT"] <= 0):
                n["atT"] = round(max(0.0, n["atT"] + d), 3)
            for v in n.values():
                walk(v)
        elif isinstance(n, list):
            for v in n:
                walk(v)
    if abs(d) > 1e-6:
        walk(it.get("data") or {})


def safe_zone(p: dict, it: dict, scene: int) -> dict:
    """Okvir u kome stoji sav sadržaj scene pisane za video (CCC 22.12.: "sve je preveliko i ide van zona"). Jednake margine
    levo i desno (desno su dugmad IG/TikTok-a), gore ispod trake, dole iznad titla / hooka / opisa. Podloga ide do ivice."""
    z = LAYOUT["safe"]
    if scene == 4:
        return {"l": z["l"], "r": z["r"], "t": z["fullTop"], "b": z["fullBottom"]}
    gap, line = LAYOUT.get("splitGap", 46), (p.get("layout") or {}).get("line", LINE)
    b, h = line - 50 - gap, p.get("hook") or {}
    if h.get("y") and it["start"] < float(h.get("end") or 0) and h["y"] < line:
        b = min(b, int(h["y"]) - gap)
    return {"l": z["l"], "r": z["r"], "t": z["splitTop"], "b": b}


def render_spec(p: dict, items: list[dict]) -> dict:
    """Dodatak za Remotion (faza 3): scene, kartica, pozornice. Kartica scene 1 kreće kad hook nestane."""
    hook_end = float((p.get("hook") or {}).get("end") or 0.0) if p.get("hook") else 0.0
    # Hard cut tačno kad krene prvi titl nove scene (titl i scena menjaju mesto u istom frejmu; vreme momenta je
    # početak reči, a titl je poravnat sa glasom, razlika do ~0.1 s).
    cap_at = {(c.get("words") or [""])[0]: c["start"] for c in p.get("captions") or []}  # već poravnat sa jump cut-om
    cuts = breaks(p)
    hook_zone = None
    for i, it in enumerate(items):
        if i and it["from"] in cuts and it["from"] in cap_at and abs(cap_at[it["from"]] - it["start"]) <= JUMP_SNAP + 0.1:
            shift_beats(it, it["start"] - cap_at[it["from"]])
            it["start"] = items[i - 1]["end"] = cap_at[it["from"]]
    shown = []
    for it in items:
        s = scene_of(p, it)
        it["scene"] = s
        if it["kind"] == "talk":
            continue
        if s == 1 and it["kind"] == "key":
            it["data"].setdefault("layout", "row")  # kartica: ikonica levo, tekst levo poravnat (CCC 22.11.)
        if s == 1 and it["start"] < hook_end and not card_place(p)["above"] and _hook_below(p.get("hook") or {}):
            hz = hook_card_box(p, _need_kind(it))
            if hz:  # kartica ispod hooka od frejma 0 (reference B1.4/B1.5), posle hooka reflow ispod titla
                hook_zone = hz if hook_zone is None else (max(hook_zone[0], hz[0]), min(hook_zone[1], hz[1]))
            elif it["end"] > hook_end:
                it["start"] = round(hook_end, 3)
        shown.append(it)
    cp = card_place(p)
    top, bottom = cp["top"], cp["bottom"]
    scenes = []
    for it in items:
        if scenes and scenes[-1]["scene"] == it["scene"]:
            scenes[-1]["end"] = it["end"]
        else:
            scenes.append({"scene": it["scene"], "start": it["start"], "end": it["end"]})
    return {"items": shown, "scenes": scenes,
            "card": {"top": top, "bottom": bottom, "shade": SHADE, "above": cp["above"],
                     **({"hook": {"top": hook_zone[0], "bottom": hook_zone[1], "until": round(hook_end, 3)}} if hook_zone else {})},
            "line": (p.get("layout") or {}).get("line", LINE), "stage3": STAGE3_TOP, "cap34": STAGE3_TOP + STAGE,
            # vrh hooka na liniji podele: Scena 2 spušta vizual do `splitGap` iznad njega (CCC 27.11., test 00:03)
            **({"hookTop": int((p.get("hook") or {})["y"]), "hookEnd": round(hook_end, 3)}
               if (p.get("hook") or {}).get("placement") == "line" and isinstance((p.get("hook") or {}).get("y"), (int, float)) else {})}
