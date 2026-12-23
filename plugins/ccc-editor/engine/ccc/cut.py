"""Sečenje — tajming iz energije zvuka, tekst iz Whisper-a.

1. Šta se izbacuje (po rečima/delovima): poštapalice, mucanje, retake-ovi (automatski) +
   ručne odluke (off-script, false-start…).
2. Šta ostaje = GLAS (Voice.runs: Silero + jak zvuk + suglasnici) minus izbačeno.
   Uzdah, dah i šum nisu glas → nestaju, i između rečenica i usred rečenice.
3. Svaka rupa bez glasa duža od max_gap nestaje; ostaje samo `pre`/`post` (~20 ms) uz glas.
   Video počinje na prvom slogu i završava se na poslednjem.
4. Zvuk se seče do uzorka; slika prati zvuk sa greškom ≤ pola frejma.
"""
from __future__ import annotations

import difflib
import os
import re

from . import lang
from .energy import HOP, Voice
from .lang import norm  # noqa: F401  (slova svih jezika; ranije [^a-z0-9$'] je brisalo è, perché…)

# Liste reči zavise od jezika govora (lang.py); ova imena ostaju = engleski paket (stari uvozi, testovi).
FILLERS, REPEAT_OK = lang.EN.fillers, lang.EN.repeat_ok
L = lang.cur  # aktivni jezik projekta (Job.load / prepare)


# ------------------------------------------------------------------ automatske odluke
def _retakes(words: list[dict], utterances: list[dict], ahead: int = 2, pairs: dict | None = None) -> set[int]:
    """Deo je retake ako ga isti govornik odmah ponovi: sledeći (ili onaj posle) deo počinje
    istim rečima. "This is a..." / "This is how..." / "This is how I would explain it." → prva dva su retake.
    `ahead` = koliko sledećih delova sa rečima se gleda; `pairs` (ako je dat) dobija {retake: deo koji ga ponavlja}."""
    toks = [[norm(w["text"]) for w in words if w["u"] == i] for i in range(len(utterances))]
    out = set()

    def content(ts):  # bez poštapalica i bez ćaskanja na kraju pokušaja ("…see this... Okay.")
        ts = [t for t in ts if t and t not in L().fillers]
        while ts and ts[-1] in L().chatter_tail:
            ts = ts[:-1]
        return ts
    for i, a in enumerate(toks):
        a = content(a)
        if not a:
            continue
        # prekinut pokušaj: "…" pre završnog ćaskanja ("…if you want to see this... Okay.") — revizija test
        tail = "|".join(sorted(map(re.escape, L().chatter_tail)))
        text = re.sub(rf"(\s+({tail})[.!?,]*)+$", "", utterances[i]["text"].rstrip(), flags=re.I)
        cut_off = text.endswith(("...", "…", "-", "—"))
        complete = not cut_off and text.endswith((".", "!", "?"))
        # sledeća 1–2 dela SA rečima (prazni delovi, samo "um" i samo ćaskanje "Okay." između pokušaja se preskaču)
        nxt, j = [], i + 1
        while j < len(toks) and len(nxt) < ahead and j <= i + 3 * ahead:
            if content(toks[j]) and not _chatter(toks[j]):
                nxt.append(j)
            j += 1
        for j in nxt:
            b = content(toks[j])
            prefix = 0
            while prefix < min(len(a), len(b)) and a[prefix] == b[prefix]:
                prefix += 1
            ratio = difflib.SequenceMatcher(None, a, b[: len(a)]).ratio()
            # Paralelizam nije retake (QA 0.8.0, P0): "You don't need more time. / You don't need more money.",
            # "It's not about the money. / It's not about the fame." — obe rečenice su cele, iste dužine, a razlikuju
            # se samo u poslednjih 1–2 reči kojih u drugoj nema. Pravi retake ponavlja i kraj ("…mental health." →
            # "…her mental health.") ili je prvi pokušaj prekinut.
            rest_a, rest_b = a[prefix:], b[prefix:]
            # razlika samo u obliku iste reči ("conference speaking." → "conference speakers.", test-24-10) nije paralelizam
            # (isti koren od 4+ slova; "health/wealth", "time/money" ostaju paralelizam)
            same_word = bool(rest_a and rest_b) and len(os.path.commonprefix([rest_a[0], rest_b[0]])) >= 4
            parallel = (complete and prefix >= 2 and 0 < len(rest_a) <= 2 and rest_b and abs(len(a) - len(b)) <= 1
                        and not set(rest_a) & set(b[prefix:]) and ratio < 0.999 and not same_word)
            if parallel:
                continue
            if len(a) < 2 and not (prefix == len(a) and len(b) > len(a)):
                continue  # jedna reč: samo kad sledeći deo počinje baš njom ("Now." → "Now, I've…"; "Many..." → "Many B2B…")
            # isto kao slova (Whisper ume da spoji ili razdvoji reči: "lead gen" / "LeadGen", test-24-10)
            chars = (difflib.SequenceMatcher(None, " ".join(a), " ".join(b)[: len(" ".join(a)) + 12]).ratio()
                     if len(a) >= 6 and a[0] == b[0] else 0.0)
            # 5+ istih reči na početku = isti početak rečenice ponovo (preformulisan pokušaj, test "First
            # problem, Kylie statics are just glossy product…" ×3) — retake i kad se nastavak razlikuje.
            # kratak započet pa napušten početak ("But no." → "But one thing is certain…", actor-dyn 24.11.): 1–2 reči,
            # ista prva reč, a sledeća rečenica je duža
            false_start = complete and j == nxt[0] and len(a) <= 2 and prefix >= 1 and len(b) >= len(a) + 3
            # ceo kratki deo je početak sledećeg ("Now." → "Now, I've personally…", "Many..." → "Many B2B…")
            restart = prefix == len(a) and len(b) > len(a) and j == nxt[0]
            # isti početak od 4+ reči koji je bar pola rečenice ("I've personally made $150,000 by referring…" →
            # "…from enterprise referrals"), ili 3+ reči i većina reči ista ("Because when I recommend a tool, my
            # executive colleagues listen." → "Because when I refer a tool, my executive peers…", test-24-10)
            reworded = (prefix >= 4 and prefix * 2 >= len(a)) or (prefix >= 3 and ratio >= 0.65)
            if ((prefix >= 2 and (cut_off or ratio >= 0.75)) or ratio >= 0.85 or prefix >= 5 or false_start or restart
                    or reworded or chars >= 0.85):
                out.add(i)
                if pairs is not None:
                    pairs[i] = (j, ratio >= 0.85 or prefix >= 5 or cut_off or reworded or chars >= 0.85)
                break
    return out


def _sentences(words: list[dict]) -> list[list[int]]:
    """Reči → rečenice (kraj na . ! ? … ili na granici Whisper dela); indeksi reči."""
    out, cur = [], []
    for k, w in enumerate(words):
        cur.append(k)
        last = k + 1 >= len(words) or words[k + 1]["u"] != w["u"]
        if last or re.search(r"[.!?…]['\"”’)]*$", w["text"].strip()):
            out.append(cur)
            cur = []
    return out


def _sentence_retakes(words: list[dict]) -> set[str]:
    """Pokušaji po REČENICAMA (revizija test 24.11.: Whisper deo često sadrži dva pokušaja, a ponovljen je blok od
    2–3 rečenice — "This is what genius marketing looks like. A fintech company…" ×2; "…company drives the creative. So
    the most successful … talent drives the creative." u istom delu; "And it worked! Ramp rebooked it. And it worked! In
    fact…"). Vraća id-jeve reči za izbacivanje:
      - rečenica koju govornik ponovi u sledeće ~4 rečenice (ista pravila kao `_retakes`);
      - sve između odbačenog pokušaja i njegovog ponavljanja (ostatak odbačenog bloka, "No, that's wrong", "Okay.");
      - zamenjen kraj: sledeća rečenica počinje sa 3+ reči iz druge polovine prethodne ("…budget, since agents always
        overquote." → "Since agents always push high.") — iz prethodne ide deo od tih reči do kraja."""
    sents = _sentences(words)
    sw = [{**words[k], "u": si} for si, ks in enumerate(sents) for k in ks]
    su = [{"text": " ".join(words[k]["text"] for k in ks)} for ks in sents]
    pairs: dict = {}
    rt = _retakes(sw, su, ahead=4, pairs=pairs)
    drop = set(rt)
    # rečenica koja PONAVLJA neki raniji pokušaj je početak novog pokušaja: nikad se ne briše kao "između"
    # (test: "This is what genius marketing looks like." stoji između "A fintech company…" i njegovog ponavljanja)
    starts = {j for j, _ in pairs.values()}
    toks = [[norm(words[k]["text"]) for k in ks] for ks in sents]
    for i, (j, strong) in pairs.items():
        a = [t for t in toks[i] if t and t not in L().fillers]
        # samo prava rečenica (3+ reči, ne "Thank you." ×2 — test: obrisalo bi "Kylie? She just dropped…" između)
        if strong and j - i <= 6 and len(a) >= 3 and not _chatter(a) and not set(a) <= L().thanks:
            def restarts(x):  # liči na rečenicu iz odbačenog bloka (do 4 pre) = početak novog pokušaja, ostaje
                bx = [t for t in toks[x] if t and t not in L().fillers]
                for y in range(max(0, i - 3), i + 1):
                    ay = [t for t in toks[y] if t and t not in L().fillers]
                    if len(bx) >= 2 and ay and (ay[:2] == bx[:2] or difflib.SequenceMatcher(None, ay, bx).ratio() >= 0.6):
                        return True
                return False
            drop.update(x for x in range(i + 1, j) if x not in starts and not restarts(x))
    out = {words[k]["id"] for si in drop for k in sents[si]}
    for si in range(len(sents) - 1):
        if si in drop:
            continue
        a = [t for t in toks[si] if t and t not in L().fillers]
        if len(a) < 6:
            continue
        cands = [x for x in range(si + 1, min(len(sents), si + 5)) if x not in drop and not _chatter(toks[x])][:2]
        done = False
        for nj in cands:
            b = [t for t in toks[nj] if t and t not in L().fillers]
            if len(b) < 3:
                continue
            for p0 in range(len(a) // 2, len(a) - 2):
                tail = a[p0:]
                # zamenjen ili ponovljen kraj: početak sledeće rečenice ≈ kraj ove (2 od 3 reči), a ceo kraj liči na
                # početak sledeće ("…since agents always overquote." → "Since agents always push high."; "…like PID
                # content." → "Like paid content, thought leadership…"). Nastavak priče ("…ways to use creators for lead
                # gen and closing deals." → "For lead gen, I'd set up…") nije: kraj ne liči na sledeću rečenicu.
                head_ok = difflib.SequenceMatcher(None, a[p0:p0 + 3], b[:3]).ratio() >= 0.66 and a[p0] == b[0]
                if not head_ok or tail == b[: len(tail)]:
                    continue
                sm = difflib.SequenceMatcher(None, tail, b[: len(tail)])
                if sm.ratio() < 0.66:
                    continue
                # poklapanje mora imati bar 2 SADRŽAJNE reči (forbes 26.11.: "…invite you to pitch." ≈ "You have to do
                # something different." samo preko "you"/"to" → izbacilo pravu rečenicu "Remember, they get thousands…")
                same = [t for m in sm.get_matching_blocks() for t in tail[m.a:m.a + m.size]]
                if sum(t not in L().stutter_words for t in same) < 2:
                    continue
                seen, cut_from = 0, None
                for k in sents[si]:
                    t = norm(words[k]["text"])
                    if t and t not in L().fillers:
                        if seen == p0:
                            cut_from = k
                            break
                        seen += 1
                if cut_from is not None:
                    out.update(words[k]["id"] for k in sents[si] if k >= cut_from)
                    out.update(words[k]["id"] for x in range(si + 1, nj) for k in sents[x])
                    done = True
                break
            if done:
                break
    return out


# Mucanje = ponovljena FUNKCIJSKA reč ("I I think", "the the") ili vrlo brzo ponavljanje (< 80 ms između).
# Sadržajne reči se ponavljaju namerno ("much much better", "please please", "knock knock") — QA 0.8.0, P0.
STUTTER_WORDS = lang.EN.stutter_words  # aktivni jezik: L().stutter_words


# Ćaskanje na ivicama snimka (revizija 24.11., e2e: "All right. I, I, I…" na početku, "Yeah. Okay. Okay. Click." na
# kraju): kratak deo (≤ EDGE_MAX reči) samo od ovih reči, PRE prve prave rečenice ili POSLE poslednje → off-script.
EDGE_CHATTER = lang.EN.edge_chatter  # aktivni jezik: L().edge_chatter
EDGE_MAX = 4
CHATTER_TAIL = lang.EN.chatter_tail  # reč na kraju prekinutog pokušaja; aktivni jezik: L().chatter_tail


def _chatter(toks: list[str]) -> bool:
    t = [x for x in toks if x]
    ch = L().edge_chatter
    return bool(t) and len(t) <= EDGE_MAX and all(x in ch or re.fullmatch(r"(m+|h*m+|u+h+|u+m+|a+h+|e+h+m*|e+m+)", x)
                                                   for x in t)


def _edge_chatter(words: list[dict], utterances: list[dict]) -> set[int]:
    toks = [[norm(w["text"]) for w in words if w["u"] == i] for i in range(len(utterances))]
    has = [i for i, t in enumerate(toks) if any(t)]
    out = set()
    for seq in (has, has[::-1]):
        for i in seq:
            if not _chatter(toks[i]):
                break
            out.add(i)
    return out if len(out) < len(has) else set()  # ceo snimak "ćaskanje" = nije, ništa se ne dira


def auto_removals(words: list[dict], utterances: list[dict]) -> dict[str, str]:
    out: dict[str, str] = {}
    rt = _retakes(words, utterances)
    toks = [[norm(w["text"]) for w in words if w["u"] == i] for i in range(len(utterances))]
    # ćaskanje između pokušaja ("Okay." posle odbačenog pokušaja) ide sa njim
    between = {i for i, t in enumerate(toks) if _chatter(t) and any(k in rt for k in range(max(0, i - 2), i))}
    for ui in _edge_chatter(words, utterances) | between:
        for w in words:
            if w["u"] == ui:
                out[w["id"]] = "off-script"
    for ui in rt:
        for w in words:
            if w["u"] == ui:
                out[w["id"]] = "retake"
    for wid in _sentence_retakes(words):
        out.setdefault(wid, "retake")
    # ćaskanje ("Okay.") kao rečenica uz izbačen pokušaj (do 2 rečenice pre ili posle) ide sa njim
    sents = _sentences(words)
    gone = [all(words[k]["id"] in out for k in ks) for ks in sents]
    # "Okay." / "Sorry." / "Wait." kao CELA rečenica usred monologa je oznaka između pokušaja, nikad sadržaj
    marker = L().markers
    for si, ks in enumerate(sents):
        tk = [t for t in (norm(words[k]["text"]) for k in ks) if t]
        thanks = bool(tk) and set(tk) <= L().thanks  # "Thank you." usred monologa = nekom van kadra (test-24-10)
        if gone[si] or not (_chatter(tk) or thanks):
            continue
        if set(tk) <= marker or thanks or any(gone[x] for x in range(max(0, si - 2), min(len(sents), si + 3)) if x != si):
            for k in ks:
                out[words[k]["id"]] = "off-script"
            gone[si] = True
    for i, w in enumerate(words):
        if w["id"] in out:
            continue
        n = norm(w["text"])
        if n in L().fillers:
            out[w["id"]] = "filler"
        elif i + 1 < len(words):
            nxt = words[i + 1]
            if (n and n == norm(nxt["text"]) and n not in L().repeat_ok and nxt["u"] == w["u"]
                    and not re.search(r"[.,!?;:]$", w["text"]) and nxt["start"] - w["end"] < 0.5
                    and (n in L().stutter_words or nxt["start"] - w["end"] < 0.08)):
                out[w["id"]] = "stutter"
    return out


def resolve(words: list[dict], utterances: list[dict], decisions: list[dict]) -> dict[str, str]:
    """Automatske odluke + ručne (remove/keep). Kasnija odluka pobeđuje."""
    idx = {w["id"]: i for i, w in enumerate(words)}
    removed = auto_removals(words, utterances)
    for d in decisions:
        for i in range(idx[d["from"]], idx[d["to"]] + 1):
            wid = words[i]["id"]
            if d["action"] == "remove":
                removed[wid] = d["reason"]
            else:
                removed.pop(wid, None)
    return removed


# ------------------------------------------------------------------ segmenti
def _subtract(spans: list[tuple[float, float]], holes: list[tuple[float, float]]) -> list[tuple[float, float]]:
    out = []
    for s, e in spans:
        pieces = [(s, e)]
        for hs, he in holes:
            nxt = []
            for ps, pe in pieces:
                if he <= ps or hs >= pe:
                    nxt.append((ps, pe))
                    continue
                if hs > ps:
                    nxt.append((ps, hs))
                if he < pe:
                    nxt.append((he, pe))
            pieces = nxt
        out += pieces  # kratka ostrva se filtriraju u compute (tamo se zna gde su reči)
    return out


MIN_PIECE = 0.04   # s — ostrvo glasa kraće od ovoga (izolovan klik usana, mljackanje) se ne zadržava
BREATH_DB = 8.0    # dah = bar BREATH_FRAMES frejmova iznad +8 dB u rupi bez glasa (isti kriterijum kao provera)
BREATH_FRAMES = 5


def _breathy(voice: Voice, a: float, b: float) -> bool:
    """Rupa između dva dela glasa nije tišina nego dah (zvuk iznad +8 dB, ≥ 50 ms)."""
    ks = range(max(0, int(round(a / HOP))), min(len(voice.rel), int(round(b / HOP))))
    return sum(1 for k in ks if voice.rel[k] > BREATH_DB) >= BREATH_FRAMES


QUIET_DB = 6.0     # ispod ovoga (dB iznad poda) je tišina
RISE_DB = 4.0      # porast iznad najtišeg dela = nov zvuk (udah) → rezerva staje
SAFE_PAD = 0.02    # prvih 20 ms uz glas uvek ostaje (stari standard), i kad nije tišina


def _quiet_edge(voice: Voice, t: float, pad: float, limit: float, plateau: bool = False) -> float:
    """Ivica segmenta: od glasa (t) do `pad` sekundi pre (pad < 0) ili posle (pad > 0). Prolazi kroz rep
    reči i tišinu, a staje kad krene NOV zvuk (udah, šum): nivo poraste > RISE_DB iznad najtišeg dela
    viđenog do tada i pređe QUIET_DB — tako duža rezerva nikad ne uvuče uzdah, a ne seče rep reči."""
    sign, full = (1 if pad > 0 else -1), abs(pad)
    d = min(SAFE_PAD, full)
    # Najtiši deo počinje od frejmova SAFE_PAD-a (uvek zadržani) — inače prvi skenirani frejm udaha
    # postane "najtiši" i porast se ne primeti (test-video-3: udah pre "It never" je prošao).
    safe = [int((t + j * HOP) / HOP) if sign > 0 else int((t - (j + 1) * HOP) / HOP) for j in range(round(d / HOP))]
    low = min((float(voice.rel[k]) for k in safe if 0 <= k < len(voice.rel)), default=float("inf"))
    prev = float(voice.rel[safe[-1]]) if safe and 0 <= safe[-1] < len(voice.rel) else float("inf")
    while d + HOP <= full + 1e-9:
        k = int((t + d) / HOP) if sign > 0 else int((t - d - HOP) / HOP)  # frejm koji bi se dodao
        if not 0 <= k < len(voice.rel):
            break
        r = float(voice.rel[k])
        if r > QUIET_DB and r > low + RISE_DB:
            break
        # Pre reči (unazad): čujan zvuk ostaje samo dok RASTE ka reči (suglasnik na početku); ravan čujan deo je
        # udah pred reč (PLAN §29.34, test 376.06–376.15 pred "Fourth": −73 → −51 dB, ravno 90 ms)
        if plateau and sign < 0 and r > QUIET_DB and r >= prev - 0.5:
            # …ali samo kad je to čujan deo od bar 40 ms (udah); kratak prasak (1–3 frejma) je zatvoreni suglasnik
            # na početku reči ('t' u "talked", actor-dyn 2.20 s) i ostaje
            run_len = 0
            while k - run_len >= 0 and float(voice.rel[k - run_len]) > QUIET_DB and run_len < 4:
                run_len += 1
            if run_len >= 4:
                break
        low = min(low, r)
        prev = r
        d += HOP
    x = t + sign * d
    return min(limit, x) if sign > 0 else max(limit, x)


def blocks(u: dict, w: dict) -> bool:
    """Reč je u isečku (ne samo na njegovoj ivici): takav isečak ne važi dok reč ostaje u videu."""
    if u.get("cutout") == "breath":  # Whisper rastegne reč preko udaha ispred nje: dovoljno je da reči ostane 60 ms
        return max(u["start"] - w["start"], w["end"] - u["end"]) < 0.06 or w["start"] < u["start"] and w["end"] > u["end"]
    return u["start"] < (w["start"] + w["end"]) / 2 < u["end"] or w["start"] <= u["start"] and w["end"] >= u["end"]


def compute(words: list[dict], utterances: list[dict], removed: dict[str, str], voice: Voice,
            fps: float, cfg: dict) -> tuple[list[dict], list[dict]]:
    duration = voice.duration

    # Izbačeni delovi: ceo izgovoreni deo ako su sve reči izbačene, inače raspon izbačenih reči.
    holes: list[tuple[float, float, str]] = []
    for ui, u in enumerate(utterances):
        uw = [w for w in words if w["u"] == ui]
        if not uw:  # Whisper nije čuo reči (dah, šum, kašalj)
            # …osim kad u njemu stoje zadržane reči drugog dela (forbes 26.11.: "So you have" je bio "šum", pa
            # vraćen sa `relisten --replace`, a rez ga je i dalje sekao kao šum)
            # Isečak zadat rukom (ccc cutout) važi i kad samo dodiruje reč (udah pre "But", proba klijenta 23.12.:
            # komanda je pisala ✓, a rez se nije promenio); reč čija je sredina u rasponu i dalje ostaje.
            if any(w["id"] not in removed and w.get("text") and (blocks(u, w) if u.get("cutout") else
                   w["start"] < u["end"] and w["end"] > u["start"]) for w in words):
                continue
            holes.append((u["start"], u["end"], "noise"))
            continue
        if all(w["id"] in removed for w in uw):
            holes.append((u["start"], u["end"], "+".join(dict.fromkeys(removed[w["id"]] for w in uw))))
            continue
        k = 0
        while k < len(uw):
            if uw[k]["id"] not in removed:
                k += 1
                continue
            j = k
            while j + 1 < len(uw) and uw[j + 1]["id"] in removed:
                j += 1
            s = u["start"] if k == 0 else uw[k]["start"]
            e = u["end"] if j == len(uw) - 1 else uw[j]["end"]
            holes.append((s, e, "+".join(dict.fromkeys(removed[w["id"]] for w in uw[k:j + 1]))))
            k = j + 1

    # Glas posle izbačenog dela koji ne pripada NIJEDNOJ zadržanoj reči (CCC 27.11., test 0:51: "Kylie leads,
    # Kylie leads with": Whisper je dao "Kylie" iz prvog pokušaja i "leads" iz drugog, a prvo "leads" je ostalo u rupi
    # između njih i ušlo u rez → u videu "Kylie leads Kylie leads"). Od kraja izbačenog dela do početka sledeće
    # zadržane reči: ako tu ima čujnog glasa (≥ 30 ms), sve do neprekidnog glasa te reči ide napolje (početak reči ostaje).
    kept_sorted = sorted((w for w in words if w["id"] not in removed and str(w.get("text", "")).strip()), key=lambda w: w["start"])
    for hs, he, why in list(holes):
        # samo posle izbačenog POKUŠAJA: posle poštapalice/šuma je glas u razmaku obično početak sledeće reči
        if not any(r in why for r in ("retake", "false-start")):
            continue
        nxt = next((w for w in kept_sorted if w["start"] >= he - 0.01), None)
        if not nxt or nxt["start"] - he < 0.25:
            continue
        # granica = najdublja pauza između kraja izbačenog dela i početka reči (+50 ms, Whisper zna da kasni);
        # glas = ono pre nje što je ≥ 25 dB iznad te pauze (prag "tišine" je relativan: čist snimak ima pod na −107 dBFS)
        i0, i1 = int(he / HOP), min(len(voice.rel), int((nxt["start"] + 0.05) / HOP))
        if i1 - i0 < 5:
            continue
        seg = voice.rel[i0:i1]
        im = min(range(len(seg)), key=lambda i: seg[i])
        onset = (i0 + im) * HOP
        voiced = sum(1 for v in seg[:im] if v > seg[im] + 25) * HOP
        if voiced >= 0.03 and onset > he + 0.05:
            import os
            if os.environ.get('CCC_DEBUG_CUT'):
                print(f'  [rupa posle pokušaja] {he:.2f}–{onset:.2f} ({why}, glas {voiced:.2f} s, pre {nxt["id"]})')
            holes.append((he, round(onset, 3), why))

    # Granice rupe izbačene REČI su Whisper-ove, a on početak reči stavlja kasnije od glasa (test 402.92–403.06:
    # "again, | just" govoreno u jednom dahu, a izbačeno "just" je počinjalo tek na 403.06 → 'j' je ostalo u rezu).
    # Rupa se širi do najdublje tačke glasa između nje i susedne zadržane reči (pauza, ili bar najtiši deo spoja).
    def deepest(a: float, b: float) -> float | None:
        i0, i1 = int(round(a / HOP)), min(len(voice.rel), int(round(b / HOP)))
        if i1 - i0 < 3:
            return None
        seg = voice.rel[i0:i1]
        return (i0 + min(range(len(seg)), key=lambda i: seg[i])) * HOP

    kept_any = sorted((w for w in words if w["id"] not in removed and str(w.get("text", "")).strip()), key=lambda w: w["start"])
    widened = []
    for hs, he, why in holes:
        if why != "noise":
            prev = max((w for w in kept_any if w["end"] <= hs + 0.01), key=lambda w: w["end"], default=None)
            if prev and 0.03 <= hs - prev["end"] <= 0.3:
                x = deepest(prev["end"], hs + 0.02)
                if x is not None and x < hs:
                    hs = round(x, 3)
            nxt = min((w for w in kept_any if w["start"] >= he - 0.01), key=lambda w: w["start"], default=None)
            if nxt and 0.03 <= nxt["start"] - he <= 0.3:
                x = deepest(he - 0.02, nxt["start"])
                if x is not None and x > he:
                    he = round(x, 3)
        widened.append((hs, he, why))
    holes = widened

    hole_spans = [(s, e) for s, e, _ in holes]
    pieces = _subtract(voice.runs, hole_spans)
    # Zadržava se samo glas koji pripada zadržanoj reči. Sve ostalo (dah, šapat, pozadina,
    # zvuk pre/posle snimanja) ispada — i kad ga Silero prepozna kao "govor".
    tol = 0.15
    word_spans = [(w["start"] - tol, w["end"] + tol) for w in words if w["id"] not in removed]
    inner = [(w["start"], w["end"]) for w in words if w["id"] not in removed]
    # Kratko "ostrvo" glasa (< MIN_PIECE) je obično klik usana — ali UNUTAR zadržane reči je suglasnik ('Ch' u
    # "China", 'x' u "exist"): ostaje i spaja se sa susedima (test test: 16 isečenih reči na "fast" tempu).
    pieces = [(s, e) for s, e in pieces
              if (e - s >= MIN_PIECE or any(ws < e and s < we for ws, we in inner))
              and any(ws < e and we > s for ws, we in word_spans)]
    # Komad BEZ ijedne zadržane reči (dah pred rečju, rep izbačenog ponavljanja posle rupe) ulazi u toleranciju
    # reči, ali je zaseban zvuk: ostaje samo kad se naslanja (≤ tol) na komad koji ima reč — tad je to početak
    # ili rep reči koji Whisper nije pokrio (test: tri samostalna komada daha od 0.2–0.4 s u rezu).
    def has_word(s: float, e: float) -> bool:
        return any(ws < e and s < we for ws, we in inner)
    anchored = [(s, e) for s, e in pieces if has_word(s, e)]

    def new_wave(s: float, e: float) -> bool:
        # od kraja reči (pad do tišine može da bude u razmaku pre komada)
        s = max([b for a, b in anchored if 0 <= s - b <= tol], default=s)
        # Komad POSLE reči: rep reči samo opada; kad posle pada ponovo poraste ≥ 4 dB, to je zaseban zvuk (udah)
        # (test 27.11.: udasi 0.16 i 0.25 s odmah posle "up" i "sales." su ostajali kao "rep reči").
        r = voice.rel[int(s / HOP):max(int(s / HOP) + 1, int(e / HOP))]
        m = float("inf")
        for v in r:
            m = min(m, v)
            if v - m >= 4:
                return True
        return False
    def after_phrase(s: float) -> bool:
        """Udah dolazi posle fraze: prethodna reč nosi interpunkciju i zvuk kreće ≥ 50 ms posle njenog kraja. Usred
        reči/fraze talas posle pada je izlaz suglasnika ('p' u "up", "ch" u "pitch." posle zatvaranja) i ostaje."""
        prev = max((w for w in words if w["id"] not in removed and w["end"] <= s + 0.02), key=lambda w: w["end"], default=None)
        return bool(prev) and bool(re.search(r"[.,!?;:]$", str(prev.get("text", "")).strip())) and s - prev["end"] >= 0.05
    pieces = [(s, e) for s, e in pieces
              if has_word(s, e) or any(max(0.0, a - e, s - b) <= tol for a, b in anchored)
              and not (any(0 <= s - b <= tol for a, b in anchored) and after_phrase(s) and new_wave(s, e))]
    if not pieces:
        raise SystemExit("Ništa ne ostaje posle sečenja.")
    # Tih početak reči koji VAD ne vidi (test-r2: "…most | talked-about", 't' na 2.00 s, a VAD kreće od
    # 2.22 → rez od 1.98 do 2.22 je pojeo početak reči, verify: "ne čuje se"). Zadržana reč čiji početak pada u rupu
    # između komada vuče sledeći komad do sebe (samo početak: Whisper krajeve reči često razvuče u tišinu) — najviše EDGE_REACH, nikad preko izbačenog dela.
    EDGE_REACH = 0.25
    pieces = sorted(pieces)
    for w in words:
        if w["id"] in removed or not w.get("text", "").strip():
            continue
        ws = w["start"]
        if any(a <= ws < b for a, b in pieces):
            pass
        else:
            nxt = next((k for k, (a, b) in enumerate(pieces) if a > ws), None)
            # prvi komad ne: početak videa mora da krene tačno sa glasom (provera "početak ≤ 1 frejm")
            if nxt is not None and nxt > 0 and pieces[nxt][0] - ws <= EDGE_REACH and \
                    not any(hs < pieces[nxt][0] and he > ws for hs, he in hole_spans):
                # Samo zvuk koji NEPREKIDNO ulazi u komad (suglasnik na početku reči). Dah pred rečju ima tišinu između
                # sebe i reči → ne vraća se (test-r2: dva daha u gotovom zvuku posle prve verzije ove popravke).
                a = pieces[nxt][0]
                k = int(round(a / HOP)) - 1
                lo_k = max(0, int(round(ws / HOP)))
                while k >= lo_k and k < len(voice.rel) and voice.rel[k] > QUIET_DB:
                    k -= 1
                start = (k + 1) * HOP
                # i nikad toliko da rupa do prethodnog komada padne ispod max_gap: to bi spojilo komade PREKO daha
                # između njih (test-r2: jedan segment je tako narastao 0.69 s i vratio dah)
                if nxt > 0 and a - pieces[nxt - 1][1] > cfg["max_gap"]:
                    start = max(start, pieces[nxt - 1][1] + cfg["max_gap"] + 0.01)
                # najviše 50 ms: dovoljno za zatvoreni suglasnik ("talked": VAD 2.22 → 2.18), premalo za dah
                start = max(start, a - 0.05)
                if start < a - 0.005:
                    pieces[nxt] = (start, pieces[nxt][1])

    def hole_between(a: float, b: float) -> tuple[float, float] | None:
        for s, e in hole_spans:
            if s < b and e > a:
                return s, e
        return None

    # Spajanje: komadi blizu jedan drugom (prirodna mikro-pauza) ostaju zajedno, osim preko izbačenog dela.
    kept_words = [w for w in words if w["id"] not in removed]

    def inside_word(a: float, b: float) -> bool:
        """Rupa je unutar jedne reči (npr. zatvaranje pre 'p' u "ex-plain") — to nije pauza."""
        return any(w["start"] <= a and b <= w["end"] for w in kept_words)

    raw: list[list[float]] = []
    for s, e in pieces:
        if raw and not hole_between(raw[-1][1], s):
            gap = s - raw[-1][1]
            if gap <= cfg["max_gap"] or (gap <= cfg["in_word_gap"] and inside_word(raw[-1][1], s)):
                raw[-1][1] = e
                continue
        raw.append([s, e])

    # Rezerva oko glasa (ne ulazi u izbačene delove ni u susedni segment).
    padded = []
    for i, (s, e) in enumerate(raw):
        lo = raw[i - 1][1] if i else 0.0
        hi = raw[i + 1][0] if i + 1 < len(raw) else duration
        for hs, he in hole_spans:
            if he <= s and he > lo:
                lo = he
            if hs >= e and hs < hi:
                hi = hs
        pre = cfg["lead"] if i == 0 else cfg["pre"]
        post = cfg["tail"] if i == len(raw) - 1 else cfg["post"]
        # Dah između reči: rezerve bi se preklopile i vratile ga (50 + 70 ms > rupa) → samo SAFE_PAD.
        if i and _breathy(voice, raw[i - 1][1], s) and not inside_word(raw[i - 1][1], s):
            pre = min(pre, SAFE_PAD)
        if i + 1 < len(raw) and _breathy(voice, e, raw[i + 1][0]) and not inside_word(e, raw[i + 1][0]):
            post = min(post, SAFE_PAD)
        # udah pred reč se odseca samo pred NOVIM segmentom (pauza duža od obe rezerve, ili početak videa): gde bi se
        # rezerve ionako spojile, skraćena rezerva bi napravila rez od ~10 ms usred govora (regresija 28.11.)
        alone = i == 0 or s - raw[i - 1][1] > cfg["pre"] + cfg["post"] + 0.02 or hole_between(raw[i - 1][1], s)
        padded.append((_quiet_edge(voice, s, -pre, lo, plateau=bool(alone)), _quiet_edge(voice, e, post, hi)))
    segs: list[list[float]] = []
    for s, e in padded:
        if segs and s <= segs[-1][1]:
            segs[-1][1] = max(segs[-1][1], e)
        else:
            segs.append([s, e])

    # Zvuk se seče TAČNO (do uzorka). Slika može samo po frejm, pa frejmove raspoređujemo
    # tako da prate zvuk: kumulativno zaokruživanje + izbor izvornog frejma koji poništava
    # grešku → slika nikad ne odstupa od zvuka više od pola frejma.
    segments, acc, prev_f = [], 0.0, 0
    for s, e in segs:
        out_start_audio = acc
        acc += e - s
        f_end = round(acc * fps)
        frames = f_end - prev_f
        drift = prev_f / fps - out_start_audio  # slika kasni (+) / žuri (−) za zvukom na početku segmenta
        segments.append({"srcStart": round(s, 4), "srcEnd": round(e, 4),
                         "vFrom": max(0, round((s + drift) * fps)), "vFrames": frames})
        prev_f = f_end

    # Izbačeno = sve između segmenata, sa razlogom.
    removed_spans = []
    bounds = [0.0] + [x for sg in segs for x in sg] + [duration]
    for s, e in zip(bounds[0::2], bounds[1::2]):
        if e - s < 0.005:
            continue
        reasons = [r for hs, he, r in holes if hs < e and he > s]
        if not reasons:
            reasons = ["lead-in"] if s == 0 else ["tail"] if e >= duration - 0.01 else ["pause"]
        ids = [w["id"] for w in words if w["start"] >= s - 0.05 and w["end"] <= e + 0.05]
        removed_spans.append({"srcStart": round(s, 3), "srcEnd": round(e, 3),
                              "reason": "+".join(dict.fromkeys("+".join(reasons).split("+"))), "words": ids})
    return segments, removed_spans
