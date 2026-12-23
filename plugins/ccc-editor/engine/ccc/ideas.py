"""Raspodela i pamćenje ideja (PLAN §30.4: STIL × IDEJA × RASPODELA): da dva videa ne liče, ni kod istog klijenta ni između klijenata.

Klijent bira stil; Claude smišlja ideju iz govora; engine deli karte (svet, prikaz koraka, otvaranje, kretanje) koje ovaj
klijent najduže nije dobio, a početni redosled zavisi od samog govora, pa ni dva klijenta ne kreću od iste karte.
"""
from __future__ import annotations

import datetime
import hashlib
import json

from .formats import DEFAULT_STYLE
from .project import HOME

HISTORY = HOME / "history" / "ideas.json"
STYLES = ("editorial", "interface", "classic")
BLEND = {"classic": 0.35}  # pretapanje između scena u s (ostali stilovi imaju čist rez)

DECK: dict[str, dict[str, dict[str, str]]] = {
    "editorial": {
        "world": {
            "newspaper": "a newspaper: front page, columns, engraving, a clipping",
            "magazine": "a magazine: cover, contents page, open spread, pull quote",
            "contact-sheet": "photographer's desk: contact sheet, prints, grease pencil, loupe",
            "archive": "an archive: folders with tabs, index cards, stamps, paper clips",
            "letters": "correspondence: letters, envelopes, postmarks, seals, sorting tray",
            "gallery": "an exhibition: framed pieces on a wall, wall labels, one spotlight, a long wall the camera walks along",
            "atlas": "an atlas plate: map, route line, legend, scale, pins",
            "ledger": "a ledger: ruled columns, receipts, a total that adds up, a stamp",
            "poster": "posters: one huge printed sheet per thought, pasted over each other, torn edges",
            "field-guide": "a field guide: specimen drawings, numbered callouts, cross section, thin leader lines",
            "playbill": "a programme or ticket: perforation, seat, act one / act two, torn stub",
            "cookbook": "a recipe or manual page: ingredients in the margin, numbered method, figures",
        },
        "steps": {
            "one-object": "one printed object that gets a new part at every step and is whole at the last one",
            "folio": "page numbers: every step is a turned page, the number sits where a page number sits",
            "tabs": "tabs of one folder: the current tab comes forward, the finished ones stay behind it",
            "long-sheet": "one very long sheet: the camera travels to the next part, a line connects the parts",
            "margin": "the number is written by hand in the margin next to the line it belongs to",
            "stamps": "every finished step gets stamped on the same card",
            "cropped-numeral": "a numeral so large that the sheet shows only part of it, the content sits inside its shape",
            "strips": "the page is divided into horizontal strips, each step fills the next strip",
        },
        "opening": {
            "in-the-middle": "starts in the middle of an action on the object (cutting, circling, turning), no title page",
            "pull-back": "starts on one detail that fills the screen, pulls back and shows what it belongs to",
            "missing-piece": "the object is there with one visible hole, and the hook is what goes into it",
            "portrait": "the speaker's cutout is part of the printed object from the first frame",
            "stack": "a pile, and the one that matters slides out of it",
            "headline-print": "the claim is printed onto the sheet word by word as it is spoken",
        },
        "motion": {
            "desk-camera": "one camera over a desk: long moves between objects, objects hardly move",
            "page": "page turns, folds and slides, camera still",
            "hand": "marks made by a hand (pencil, marker, scissors) carry the motion",
            "light": "still sheets, light and shadow travel, small slides",
        },
        "ground": {"warm-paper": "warm off-white desk", "brand-flood": "a full field of the brand color behind the paper", "ink": "deep ink black desk, paper glows", "stone": "cool grey stone",
                   "linen": "muted linen or clay tone that fits the brand color"},
    },
    "interface": {
        "world": {
            "desktop": "a desktop: overlapping windows, dock, a cursor that does the work",
            "phone": "one phone held large: the screens inside it change, the phone stays",
            "thread": "a conversation: the video is one chat that keeps growing",
            "table": "a table or CRM: rows get filled, sorted, filtered, one row opens",
            "inbox": "an inbox: messages arrive, get sorted, one opens",
            "calendar": "a calendar or week view: blocks move, fill and free up",
            "search": "search: a query, suggestions, results that narrow down",
            "timeline": "an editor timeline: clips, playhead, tracks",
            "canvas": "a node canvas or whiteboard: cards linked by lines, a signal travels along them",
            "files": "files and folders: drag, drop, stack, open",
            "map": "a map view: pins, a route, zoom from country to street",
            "dashboard": "a dashboard built live: one number, one line, one filter at a time",
            "device-settings": "settings and controls: toggles, sliders, dials that change what is shown",
        },
        "steps": {
            "one-screen": "one screen that gets a new part at every step and is a working product at the last one",
            "progress": "a progress element that belongs to the interface (upload bar, stepper in a form) and moves on",
            "sidebar": "items in a sidebar: the current one is open on the right",
            "breadcrumb": "going deeper: each step opens inside the previous one",
            "checklist": "tasks in a list that get done one after the other, the open task expands",
            "cards": "a stack of cards: the finished card moves away, the next one is on top",
            "canvas-stops": "stops on one canvas: the camera flies along the connection to the next one",
            "tabs": "browser or app tabs: the next tab opens",
        },
        "opening": {
            "in-the-middle": "starts in the middle of an action (typing, dragging, a call ringing)",
            "pull-back": "starts on one control that fills the screen, pulls back and shows the product",
            "overload": "too much at once (messages, tabs, rows), then one action clears it",
            "before-after": "the same screen before, one click, after",
            "notification": "one incoming thing starts everything",
            "number": "one live number that is already moving",
        },
        "motion": {
            "cursor": "the cursor leads: everything reacts to it",
            "camera": "a camera over the interface: push in to the control, back out to the result",
            "morph": "one element becomes the next (button to panel, row to card)",
            "flow": "content streams through a still frame (scroll, arrive, sort)",
        },
        "ground": {"night": "dark out-of-focus ground (wall-dark.jpg), white and near black app surfaces", "day": "light out-of-focus ground (wall-light.jpg), white surfaces",
                   "alternate": "dark and light out-of-focus ground change from scene to scene", "footage": "a dimmed still or clip of the speaker behind glass surfaces"},
    },
    "classic": {
        "world": {
            "full-frame": "pictures fill the frame edge to edge, the camera moves slowly over them",
            "framed": "every picture stands whole in the same calm frame on a plain ground, with wide margins",
            "sources": "the real pages and posts lead: a sentence is marked, the rest fades, then the photo it talks about",
            "footage": "real clips lead, stills only where no clip exists",
            "pairs": "two pictures share the frame whenever two things are named, the one being talked about is lit",
            "strip": "pictures stand in one long row that runs off both edges, the row moves to the next one",
        },
        "steps": {
            "light-up": "all pictures are there from the start, dimmed; the current one is lit",
            "same-place": "one frame that stays, the picture in it dissolves into the next",
            "one-picture": "one large picture, the light moves to the part that is being named",
            "one-page": "one page, the marker goes from line to line",
            "row-moves": "a row of pictures, the current one moves to the middle",
        },
        "opening": {
            "subject-whole": "the subject itself, large and whole, from the first frame",
            "detail-out": "a detail of the subject that slowly opens to the whole picture",
            "in-action": "a clip that starts in the middle of the action",
            "two-states": "one picture dissolves into the other state of the same thing on the key word",
            "headline": "the real headline, the claim marked on the word",
        },
        "motion": {
            "push": "one slow push in for the whole scene",
            "travel": "one slow move from one part of a picture to another",
            "light": "the camera holds still, only light and opacity change",
        },
        "ground": {"plain-light": "warm white, only where the picture does not fill the frame", "plain-dark": "near black, only where the picture does not fill the frame",
                   "haze": "the same picture out of focus behind itself"},
    },
}


def history() -> list[dict]:
    try:
        return json.loads(HISTORY.read_text()) if HISTORY.exists() else []
    except (OSError, json.JSONDecodeError):
        return []


def _others(job, p: dict) -> list[dict]:
    """Prošli videi klijenta, bez ovog i bez drugih montaža istog snimka (isti video u drugom formatu nije "prošli video")."""
    said = _said(p)
    return [h for h in history() if h.get("name") != job.name and not (said and h.get("said") == said)]


def _said(p: dict) -> str:
    w = " ".join(str(x.get("text", "")).lower().strip(".,!?") for x in (p.get("words") or [])[:40])
    return hashlib.sha1(w.encode()).hexdigest()[:12] if w else ""


def _seed(job, p: dict, salt: str) -> int:
    said = " ".join(w.get("text", "") for w in (p.get("words") or [])[:60])
    return int(hashlib.sha1(f"{job.name}|{said}|{salt}".encode()).hexdigest()[:8], 16)


def style_of(job, p: dict) -> str:
    st = str((p.get("choices") or {}).get("visual_style") or "")
    return st if st in STYLES else DEFAULT_STYLE  # stari izbor "auto" („Surprise me”, izbačen 22.12.) ili bez izbora


def deal(job, p: dict) -> dict:
    """Karte za ovaj video: za svaku osobinu tri predloga (svet) ili dva, najduže nekorišćeni prvi."""
    hist = _others(job, p)
    st = style_of(job, p)
    out: dict = {"style": st}
    for key, cards in DECK[st].items():
        last = {str(h.get(key)): i for i, h in enumerate(hist) if h.get("style") == st}
        order = sorted(cards, key=lambda c: (last.get(c, -1), _seed(job, p, key + c)))
        out[key] = order[:3 if key == "world" else 2]
    return out


def look(p: dict) -> dict:
    ch = p.get("choices") or {}
    return {"tone": ch.get("top_style") or "light", "motion": ch.get("visual_motion") or "punchy", "color": ch.get("color") or p.get("caption_accent") or "#0066FF"}


def brief(job, p: dict) -> str:
    d, lk = deal(job, p), look(p)
    cards = DECK[d["style"]]
    pace = {"calm": "calm: moves of 0.7 to 1.2 s, soft curves, fewer things move at once",
            "punchy": "punchy: moves of 0.3 to 0.6 s that start fast and settle long, cuts on the word"}
    if d["style"] == "classic":  # miran stil: tempo se vidi samo u dužini pokreta
        pace = {"calm": "calm: one move per scene, 1.4 to 2 s, dissolves of 0.6 s", "punchy": "quiet but awake: moves of 0.9 to 1.3 s, dissolves of 0.4 s, a new picture or light on the word"}
    rows = [f"style: {d['style']} · {lk['tone']} · {pace.get(lk['motion'], lk['motion'])} · brand color {lk['color']}",
            "cards dealt for this video (least used by this client first). Pick ONE of each; leave a card only when the speech clearly asks for something else:"]
    for key in ("world", "steps", "opening", "motion", "ground"):
        rows.append(f"  {key}:")
        rows += [f"    {c}: {cards[key][c]}" for c in d[key]]
    prev = _others(job, p)[-5:]
    if prev:
        rows.append("the client's last videos (do not repeat their object, opening or way of showing steps):")
        rows += [f"  {h.get('date')} {h.get('style')}: {h.get('line')} [world {h.get('world')}, steps {h.get('steps')}, opening {h.get('opening')}]"
                 + (f" scenes: {'; '.join(h.get('looks') or [])[:400]}" if h.get("looks") else "") for h in prev]
    return "\n".join(rows)


def problems(job, p: dict) -> list[str]:
    """Upozorenja plana: nema ideje, ili je ista kao u prošlom videu."""
    plan = p.get("visuals") or {}
    if not any(x.get("kind") == "custom" for x in plan.get("items") or []):
        return []
    idea = plan.get("idea") or {}
    if not str(idea.get("line") or "").strip():
        return ['plan nema "idea": {"line", "world", "steps", "opening", "motion", "ground"} (ccc idea <ime>): bez jedne ideje scene su nepovezane']
    out = []
    prev = _others(job, p)
    if prev:
        h = prev[-1]
        same = [k for k in ("world", "steps", "opening") if idea.get(k) and idea.get(k) == h.get(k)]
        if same:
            out.append(f"ideja ponavlja prošli video klijenta ({', '.join(same)}): izaberi drugu kartu (ccc idea <ime>)")
    return out


def remember(job, p: dict) -> None:
    plan = p.get("visuals") or {}
    its = [x for x in plan.get("items") or [] if x.get("kind") == "custom"]
    if not its:
        return
    idea = plan.get("idea") or {}
    hist = [h for h in history() if h.get("name") != job.name]
    hist.append({"name": job.name, "said": _said(p), "date": datetime.date.today().isoformat(), "style": idea.get("style") or style_of(job, p),
                 **{k: idea.get(k) for k in ("line", "world", "steps", "opening", "motion", "ground")},
                 "looks": [str(x.get("look") or x.get("why") or "")[:80] for x in its]})
    try:
        HISTORY.parent.mkdir(parents=True, exist_ok=True)
        HISTORY.write_text(json.dumps(hist[-30:], ensure_ascii=False, indent=1))
    except OSError:
        pass
