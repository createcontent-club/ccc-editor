"""Transkripcija po izgovorenim delovima.

Whisper nad celim snimkom "sakriva" ponovljene pokušaje (razvuče reči preko njih i vrati
jednu čistu rečenicu). Zato snimak prvo delimo na izgovorene delove po energiji zvuka, a
Whisper svaki deo transkribuje NEZAVISNO (u paketu) — svaki pokušaj dobija svoj tekst.
"""
from __future__ import annotations

import difflib
import os
import re
import time

from .energy import Energy
from .media import decode_mono
from .project import MODELS

# Whisper inače "počisti" poštapalice iz teksta; ovaj prompt ga tera da ih zapiše.
from . import lang

FILLER_PROMPT = lang.EN.filler_prompt  # podsetnik za poštapalice; po jeziku: lang.pack(code).filler_prompt
PAD = 0.15  # malo tišine oko svakog dela da Whisper ne odseče prvu/poslednju reč
LONG_PART = 28.0  # s: duži deo paket ne transkribuje do kraja (limit 30 s) → pojedinačna transkripcija


class _Shift:
    """Segment pojedinačne transkripcije pomeren na vreme celog snimka (isti oblik kao segmenti iz paketa)."""
    class _W:
        def __init__(self, w, d):
            self.word, self.start, self.end, self.probability = w.word, w.start + d, w.end + d, w.probability

    def __init__(self, sg, d: float):
        self.text, self.start, self.end = sg.text, sg.start + d, sg.end + d
        self.words = [self._W(w, d) for w in sg.words or []]


def transcribe(audio_path, utterance_gap: float, language: str | None = None) -> dict:
    """language=None: jezik se prepoznaje iz govora (podržani u lang.SUPPORTED; nesiguran uzorak → engleski)."""
    from faster_whisper import BatchedInferencePipeline, WhisperModel

    audio = decode_mono(audio_path)
    energy = Energy(audio)
    utts = energy.utterances(utterance_gap)
    dur = len(audio) / 16000
    t0 = time.time()
    model = WhisperModel(str(MODELS / "whisper" / "large-v3-turbo"), device="cpu", compute_type="int8",
                         cpu_threads=os.cpu_count() or 4)
    if not utts:
        raise SystemExit("CCC_NO_SPEECH: no speech was found in this video's sound (silent, or only music/noise).")
    # Jezik se proverava PRE transkripcije: Whisper je zaključan na engleski, pa bi nemački/srpski govor dao
    # besmislene engleske titlove, a sve provere bi prošle (QA 0.8.0, P0). Uzorak = prvih ~30 s samog govora.
    sample, n = [], 0
    for s, e in utts:
        seg = audio[int(s * 16000):int(e * 16000)]
        sample.append(seg)
        n += len(seg)
        if n >= 30 * 16000:
            break
    import numpy as np
    from . import lang as L
    lang, prob, _ = model.detect_language(audio=np.concatenate(sample)[:30 * 16000])
    detected = {"language": lang, "probability": round(float(prob), 3)}
    if language is None:  # 3.12.: klijent ne bira jezik; plugin ga prepozna (engleski, italijanski)
        if prob >= L.MIN_PROB and not L.supported(lang):
            names = ", ".join(L.NAMES[c] for c in L.SUPPORTED)
            raise SystemExit(f"CCC_LANGUAGE_NOT_SUPPORTED:{lang}:{prob:.2f}: the speech in this video is '{lang}' "
                             f"({prob:.0%} sure). The editor supports: {names}.")
        language = lang if prob >= L.MIN_PROB else "en"
    L.use(language)
    FP = L.pack(language).filler_prompt
    pipe = BatchedInferencePipeline(model)
    clips = [{"start": max(0.0, s - PAD), "end": min(dur, e + PAD)} for s, e in utts]
    segs, _ = pipe.transcribe(audio, language=language, clip_timestamps=clips, word_timestamps=True,
                              batch_size=8, initial_prompt=FP, condition_on_previous_text=False)
    segs = list(segs)

    # Paket (BatchedInferencePipeline) transkribuje SAMO prvih 30 s svakog dela, a reči posle toga nestanu ili dobiju
    # "slepljena" vremena; deo segmenta može i da "ispadne" u susedni kratak deo (aazar-trial-1: u41 od 0.35 s sa 58
    # reči). Takve delove ponovo transkribujemo pojedinačno (bez paketa, Whisper sam ide kroz ceo deo).
    redo: dict[int, list] = {}
    for ui, (us, ue) in enumerate(utts):
        inside = [sg for sg in segs if us - PAD <= (sg.start + sg.end) / 2 <= ue + PAD]
        nw = sum(len(sg.words or []) for sg in inside)
        glued = sum(1 for sg in inside for w in sg.words or [] if w.end - w.start < 0.03)
        if ue - us > LONG_PART or (nw and nw / max(0.2, ue - us) > 7.0) or glued > 2:
            s0 = max(0.0, us - PAD)
            clip = audio[int(s0 * 16000):int(min(dur, ue + PAD) * 16000)]
            rs, _ = model.transcribe(clip, language=language, word_timestamps=True, vad_filter=False,
                                     condition_on_previous_text=False, initial_prompt=FP)
            redo[ui] = [_Shift(sg, s0) for sg in rs]
    # Reč presečena pauzom u sredini (forbes 26.11.: "topic" → "…your time." od 20 ms + novi deo "I'll pick."):
    # deo se završava "slepljenom" reči (< 40 ms), a sledeći kratak deo (≤ 3 reči) kreće odmah → oba dela zajedno
    # ponovo; segment pripada delu u kom mu je sredina, pa drugi deo ostaje prazan (šum) i rez ga izbaci.
    def _words_in(ui):
        us, ue = utts[ui]
        src = redo[ui] if ui in redo else segs
        return [w for sg in src if us - PAD <= (sg.start + sg.end) / 2 <= ue + PAD for w in sg.words or []]
    split = 0
    for ui in range(len(utts) - 1):
        a, b = _words_in(ui), _words_in(ui + 1)
        if not a or not b or len(b) > 3 or utts[ui + 1][0] - utts[ui][1] > 0.45:
            continue
        if a[-1].end - a[-1].start >= 0.04:
            continue
        s0, e0 = max(0.0, utts[ui][0] - PAD), min(dur, utts[ui + 1][1] + PAD)
        rs, _ = model.transcribe(audio[int(s0 * 16000):int(e0 * 16000)], language=language, word_timestamps=True,
                                 vad_filter=False, condition_on_previous_text=False, initial_prompt=FP)
        joined = [_Shift(sg, s0) for sg in rs]
        redo[ui] = joined
        redo[ui + 1] = [sg for sg in joined if (sg.start + sg.end) / 2 > utts[ui][1] + PAD]  # bez duplih reči
        split += 1
    if split:
        print(f"  reč presečena pauzom → dva dela ponovo zajedno: {split}")
    if redo:
        print(f"  ponovo transkribovano bez paketa (dugi/slepljeni delovi): {len(redo)}")

    words: list[dict] = []
    utterances: list[dict] = []
    for ui, (us, ue) in enumerate(utts):
        first = len(words)
        texts = []
        for sg in (redo[ui] if ui in redo else segs):
            mid = (sg.start + sg.end) / 2
            if not (us - PAD <= mid <= ue + PAD):
                continue
            texts.append(sg.text.strip())
            for w in sg.words or []:
                text = w.word.strip()
                if not text:
                    continue
                # Whisper cepa brojeve i složenice ("$3" ",600", "12" "-year") — spajamo ih. Isto i elizija
                # ("l" "'attenzione", "all" "'azione" → l'attenzione; "Kevin" "'s"), inače titl: "l attenzione" (3.12.).
                elided = text[0] in "'’" and len(text) > 1 and words[-1]["text"][-1:].isalpha() if len(words) > first else False
                if len(words) > first and (text[0] in ",.%-" or words[-1]["text"].endswith("-") or elided):
                    words[-1]["text"] += text
                    words[-1]["end"] = round(min(w.end, ue), 3)
                    continue
                words.append({"id": f"w{len(words)}", "text": text, "u": ui,
                              "start": round(max(w.start, us), 3), "end": round(min(w.end, ue), 3),
                              "prob": round(w.probability, 3)})
        # Halucinacija na kratkom šumu: Whisper "čuje" celu frazu ("Okay, here we go.", "We'll be right back.") u
        # delu od 0.1–0.3 s — više od 8 reči u sekundi to ne može da bude govor → deo ostaje bez reči (šum).
        n_new = len(words) - first
        if n_new >= 3 and n_new / max(0.05, ue - us) > 8.0 and ue - us < 1.0:
            del words[first:]
            texts = []
        utterances.append({"id": f"u{ui}", "start": us, "end": ue, "text": " ".join(texts),
                           "from": words[first]["id"] if len(words) > first else None,
                           "to": words[-1]["id"] if len(words) > first else None})
    filled = fill_gaps(audio, words, model, language)
    if filled:
        print(f"  ispuštene reči vraćene (glas bez reči između reči): {len(filled)} · " + " · ".join(filled))
    retime_numbers(audio_path, words, utterances, model, language)
    return {"language": language, "detected": detected, "words": words, "utterances": utterances,
            "seconds": round(time.time() - t0, 1)}


# ------------------------------------------------------------------ ispuštene reči
GAP_MIN = 0.3      # s: razmak između dve reči koji se proverava
GAP_VOICED = 0.25  # s: najmanje glasa (Silero VAD) u tom razmaku da bi tu morale biti reči
GAP_MAX_FILLS = 12


def fill_gaps(audio, words: list[dict], model, language: str = "en") -> list[str]:
    """Whisper ispusti reči na kraju ili početku dela (forbes 26.11.: "the secret fourth principle is to..." bez
    "keep following up", "…the one who gets..." bez "the column", "So you have" kao šum), a rez taj glas bez reči
    iseče kao pauzu ili šum, pa poenta nestane iz videa, a provera slušanjem je ne vidi (gleda samo zadržan zvuk).
    Razmak između dve reči u kom ima glasa → taj deo se presluša, a čujne reči koje padaju u razmak se umeću posle
    prethodne reči (oznake w12.1, w12.2…). Vraća opise dodatog."""
    from .energy import Voice
    runs = Voice(audio).runs
    dur = len(audio) / 16000
    out: list[str] = []
    k = 0
    while k < len(words) - 1 and len(out) < GAP_MAX_FILLS:
        a, b = words[k], words[k + 1]
        g0, g1 = a["end"], b["start"]
        voiced = sum(max(0.0, min(g1, r1) - max(g0, r0)) for r0, r1 in runs)
        # broj uz razmak: vreme reči broja je razvučeno (actor-dyn: "to … $38,000"), razmak nije ispuštena reč
        numeric = _HAS_NUMBER.search(a["text"] + b["text"])
        if g1 - g0 < GAP_MIN or voiced < GAP_VOICED or "." in a["id"] or numeric:
            k += 1
            continue
        s0, e0 = max(0.0, a["start"] - 1.0), min(dur, b["start"] + 0.15)
        segs, _ = model.transcribe(audio[int(s0 * 16000):int(e0 * 16000)], language=language, word_timestamps=True,
                                   vad_filter=False, condition_on_previous_text=False, beam_size=5)
        heard = [(s0 + w.start, s0 + w.end, w.word.strip(), w.probability) for sg in segs for w in sg.words or []]
        heard = [h for h in heard if h[2]]
        new = [h for h in heard if h[0] >= g0 - 0.05 and h[1] <= g1 + 0.06
               and not (h[0] < g0 + 0.05 and _norm(h[2]) == _norm(a["text"]))]
        new = [h for h in new if not _HAS_NUMBER.search(h[2])]
        # prekinut početak sledeće reči ("sales..." → "Salesforce") je lažni start: ostaje izvan (rez ga seče)
        while new and len(_norm(new[-1][2])) >= 2 and _norm(b["text"]).startswith(_norm(new[-1][2])) \
                and _norm(new[-1][2]) != _norm(b["text"]):
            new.pop()
        if not new:
            k += 1
            continue
        if a["text"].endswith("..."):  # Whisper je odustao usred rečenice — rečenica se nastavlja
            a["text"] = a["text"].rstrip(".") or a["text"]
        ins = []
        for j, (hs, he, ht, hp) in enumerate(new, 1):
            if j == 1 and a["text"].rstrip().endswith((".", "?", "!")):
                ht = ht[:1].upper() + ht[1:]
            ins.append({"id": f"{a['id']}.{j}", "text": ht, "u": a["u"], "start": round(max(hs, g0), 3),
                        "end": round(min(he, g1), 3), "prob": round(hp, 3)})
        # sledeća reč nastavlja umetnuto ("So you have" + "To fit" → "to fit"): veličina slova kao što se čuje
        same = next((h for h in heard if abs(h[0] - b["start"]) < 0.15 and _norm(h[2]) == _norm(b["text"])), None)
        if same and same[2][:1].islower() and b["text"][:1].isupper() and b["text"] != "I" \
                and not ins[-1]["text"].endswith((".", "?", "!")):
            b["text"] = b["text"][:1].lower() + b["text"][1:]
        words[k + 1:k + 1] = ins
        out.append(f"{a['text']} + \"{' '.join(w['text'] for w in ins)}\" ({g0:.1f}s)")
        k += 1 + len(ins)
    return out


# ------------------------------------------------------------------ brojevi
NUMBER_PROMPT = lang.EN.number_prompt  # po jeziku: lang.pack(code).number_prompt
_HAS_NUMBER = re.compile(r"[\d$€£%]")


def _norm(t: str) -> str:
    return lang.norm(t).replace("$", "")  # slova svih jezika (è, perché)


def retime_numbers(audio_path, words: list[dict], utterances: list[dict], model=None,
                   language: str | None = None) -> list[str]:
    """Whisper broj ("$3,600") zapiše kao jedan token i da mu prekratko vreme — pa i susedne reči
    dobiju pogrešna vremena (u test-video-1 je "but" krenuo usred "dollars"). Za svaki izgovoreni deo
    sa brojem ili simbolom radimo drugi prolaz u kom se brojevi pišu rečima ("thirty six hundred
    dollars"), poravnamo ga sa originalnim rečima i preuzmemo vremena. Tekst ostaje originalan."""
    from faster_whisper import WhisperModel

    audio = decode_mono(audio_path)
    if model is None:
        model = WhisperModel(str(MODELS / "whisper" / "large-v3-turbo"), device="cpu", compute_type="int8",
                             cpu_threads=os.cpu_count() or 4)
    changed = []
    for ui, u in enumerate(utterances):
        uw = [w for w in words if w["u"] == ui]
        if not any(_HAS_NUMBER.search(w["text"]) for w in uw):
            continue
        s0 = max(0.0, u["start"] - PAD)
        clip = audio[int(s0 * 16000):int((u["end"] + PAD) * 16000)]
        segs, _ = model.transcribe(clip, language=lang.pack(language).code, word_timestamps=True, vad_filter=False,
                                   condition_on_previous_text=False, initial_prompt=lang.pack(language).number_prompt)
        sp = [(w.word.strip(), s0 + w.start, s0 + w.end) for sg in segs for w in sg.words or [] if w.word.strip()]
        if _HAS_NUMBER.search(" ".join(t for t, _, _ in sp)):
            continue  # drugi prolaz je opet napisao cifre — nema boljeg tajminga
        a = [_norm(w["text"]) for w in uw]
        b = [_norm(t) for t, _, _ in sp]
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if op == "equal":
                for k in range(i2 - i1):
                    uw[i1 + k]["start"], uw[i1 + k]["end"] = round(sp[j1 + k][1], 3), round(sp[j1 + k][2], 3)
            elif op == "replace" and j2 > j1:
                # npr. ["$3,600"] ↔ ["thirty","six","hundred","dollars"]: raspon se deli srazmerno dužini teksta
                t0, t1 = sp[j1][1], sp[j2 - 1][2]
                lens = [max(1, len(w["text"])) for w in uw[i1:i2]]
                acc = t0
                for k, ln in enumerate(lens):
                    end = t1 if k == len(lens) - 1 else acc + (t1 - t0) * ln / sum(lens)
                    uw[i1 + k]["start"], uw[i1 + k]["end"] = round(acc, 3), round(end, 3)
                    acc = end
                changed += [w["text"] for w in uw[i1:i2]]
    return changed


def listen(audio_path, start: float, end: float, language: str | None = None) -> list[tuple[float, float, str, float]]:
    """Ponovo preslušaj deo snimka (izvorno vreme, s) — za nesigurne reči: ime koje Whisper nije čuo, pogrešna reč
    u hook-u (test ai-actor-0: "The first…" je bilo "The most…", a ime "Fang Taozi" je bilo progutano u "And")."""
    from faster_whisper import WhisperModel
    audio = decode_mono(audio_path)
    clip = audio[int(max(0.0, start) * 16000):int(end * 16000)]
    model = WhisperModel(str(MODELS / "whisper" / "large-v3-turbo"), device="cpu", compute_type="int8",
                         cpu_threads=os.cpu_count() or 4)
    segs, _ = model.transcribe(clip, language=lang.pack(language).code, word_timestamps=True,
                               condition_on_previous_text=False)
    return [(round(start + w.start, 2), round(start + w.end, 2), w.word.strip(), round(w.probability, 2))
            for sg in segs for w in sg.words]
