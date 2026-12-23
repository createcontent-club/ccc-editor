"""Putanje i project.json — jedini izvor istine za jedan video."""
from __future__ import annotations

import json
import os
import re
import shutil
import unicodedata
from pathlib import Path

# CODE: gde je kod (razvoj: ovaj folder; kod klijenta: folder plugina — menja se pri svakom ažuriranju).
# HOME: gde su teški i trajni podaci (Python, Node, modeli, fontovi, Remotion, projekti). Kod klijenta je to
# ${CLAUDE_PLUGIN_DATA} (preživljava ažuriranja), koji wrapper `ccc` prosleđuje kao CCC_HOME.
CODE = Path(__file__).resolve().parents[2]
ROOT = CODE  # PYTHONPATH za pod-procese = ROOT / "engine"
HOME = Path(os.environ.get("CCC_HOME") or CODE).expanduser()
WORK = HOME / "work"
REMOTION = HOME / "remotion"
PUBLIC_JOBS = REMOTION / "public" / "jobs"
MODELS = HOME / "tools" / "models"
FONTS = HOME / "tools" / "fonts"

# DESK: folder u koji CLAUDE piše svoje fajlove (research.json, plan.json, critic.json, scenes/*.tsx). Podaci plugina su u
# ~/.claude, a Claude Code taj folder smatra zaštićenim: Write/Edit tamo traži "Allow?" i kad ga naš hook odobri (proba
# pravog klijenta 23.12.: montaža je stala na research.json). Zato Claude piše u ~/.ccc-editor/<ime>/, a engine odatle
# preuzima (Job.sync) pre svake komande. Razvoj i CI (podaci van ~/.claude): bez posebnog foldera.
_CFG = os.environ.get("CLAUDE_CONFIG_DIR")
_PROTECTED = ".claude" in HOME.parts or bool(_CFG and Path(_CFG).expanduser().resolve() in HOME.resolve().parents)
DESK = Path.home() / ".ccc-editor" if _PROTECTED else None
OWN = ("research.json", "plan.json", "critic.json")


def remotion_cli(*args: str) -> list[str]:
    """Remotion preko Node-a direktno (ne `npm run` — na Windows-u se `npm` ne pokreće isto iz Python-a)."""
    return ["node", str(REMOTION / "node_modules" / "@remotion" / "cli" / "remotion-cli.js"), *args]


def ff_path(p) -> str:
    """Putanja kao argument ffmpeg filtera: kose crte i escape-ovana dvotačka (Windows 'C:')."""
    return str(Path(p)).replace("\\", "/").replace(":", "\\:")

DEFAULT_CUT = {
    "utterance_gap": 0.25,  # tišina koja deli izgovorene delove (za transkripciju i retake-ove)
    "max_gap": 0.04,        # rupa bez glasa duža od ovoga nestaje (uzdah, pauza)…
    "in_word_gap": 0.12,    # …osim unutar jedne reči (zatvaranje suglasnika), do 120 ms
    "pre": 0.05,            # …ostaje 50 ms pre glasa (meki počeci reči: h, f, s — 20 ms je znao da ih iseče)
    "post": 0.07,           # …i 70 ms posle glasa → između rečenica ~0.12 s
    "lead": 0.01,           # video kreće 10 ms pre prvog sloga (provera: glas ≤ 1 frejm od početka)
    "tail": 0.03,           # i završava 30 ms posle poslednjeg (≤ 1 frejm, bez pauze na kraju)
    "fade": 0.012,          # mikro-fade zvuka na svakom rezu (s) — 5 ms je ostavljao čujne klikove (test test)
}

SPLIT_LINE = 960  # Split Screen: linija podele (px na 1920) — sadržaj gore, govornik dole

# Pacing (izbor klijenta `pacing`): razlika u odnosu na DEFAULT_CUT (= "fast").
# Oba: bez pauze na početku/kraju, svi loši take-ovi isečeni; chill samo ostavlja malo više vazduha.
PACING = {
    "fast": {},
    "chill": {"max_gap": 0.15,   # kratke pauze u rečenici (≤ 150 ms) ostaju prirodne
              "pre": 0.10, "post": 0.15},  # duže pauze se skraćuju na ~0.25 s
}


_HELD: dict = {}  # brave koje ovaj proces drži (ime projekta → otvoren fajl)


class Job:
    def __init__(self, name: str):
        # Ime je jedan folder — nikad putanja ("../../x" bi pisao van work/), bez razmaka i kontrolnih znakova.
        if not name or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,99}", name) or ".." in name:
            raise SystemExit(f"CCC_BAD_NAME: '{name}' is not a valid project name (use the name `ccc name` printed).")
        self.name = name
        self.dir = WORK / name
        self.public = PUBLIC_JOBS / name
        self.file = self.dir / "project.json"
        self.desk = DESK / name if DESK else self.dir  # ovde piše Claude
        self._lock = None
        self.sync()

    def sync(self) -> None:
        """Preuzmi ono što je Claude napisao (DESK → projekat). Desk je izvor istine; stariji projekat (scene u work/) ga prvo
        napuni. Greška ovde nikad ne ruši komandu: ostaje poslednja preuzeta verzija."""
        if self.desk == self.dir:
            return
        def put(src: Path, dst: Path) -> None:
            data = src.read_bytes()
            if not dst.exists() or dst.read_bytes() != data:
                dst.parent.mkdir(parents=True, exist_ok=True)
                tmp = dst.with_name(f"_{os.getpid()}-{dst.name}.tmp")
                tmp.write_bytes(data)
                os.replace(tmp, dst)
        def scenes(d: Path) -> list[Path]:
            return [f for f in (d / "scenes").glob("*.tsx") if not f.name.startswith((".", "_"))]
        try:
            if not self.desk.exists():
                (self.desk / "scenes").mkdir(parents=True, exist_ok=True)
                for f in [self.dir / n for n in OWN if (self.dir / n).exists()] + scenes(self.dir):
                    put(f, self.desk / f.relative_to(self.dir))
                return
            for n in OWN:
                if (self.desk / n).exists():
                    put(self.desk / n, self.dir / n)
            mine = scenes(self.desk)
            for f in mine:
                put(f, self.dir / "scenes" / f.name)
            for f in scenes(self.dir) if mine else []:  # obrisana ili preimenovana scena ne ostaje u projektu
                if not (self.desk / "scenes" / f.name).exists():
                    f.unlink(missing_ok=True)
        except OSError as e:
            print(f"! radni folder {self.desk}: {e}", flush=True)

    def wipe_desk(self) -> None:
        if self.desk != self.dir:
            shutil.rmtree(self.desk, ignore_errors=True)
            (self.desk / "scenes").mkdir(parents=True, exist_ok=True)

    def own(self, path: str) -> Path:
        """Putanja fajla koji je Claude napisao: kako je data, ili samo ime (`plan.json`) iz radnog foldera."""
        f = Path(path).expanduser()
        return f if f.exists() or not (self.desk / f.name).exists() else self.desk / f.name

    def lock(self, wait_s: float = 1800.0) -> None:
        """Ekskluzivna brava projekta do kraja procesa (OS je otpušta i kad proces pukne).
        QA 0.8.0, P0: tri paralelna `ccc remove` su javila ✓, a sačuvana je samo jedna odluka."""
        import time
        if self.name in _HELD:  # isti proces (build poziva cut/captions/hook…) već drži bravu
            return
        self.dir.mkdir(parents=True, exist_ok=True)
        f = open(self.dir / ".lock", "a+")
        t0, said = time.time(), False
        while True:
            try:
                if os.name == "nt":
                    import msvcrt
                    f.seek(0)
                    msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
                else:
                    import fcntl
                    fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                self._lock = f
                _HELD[self.name] = f  # drži se do kraja procesa
                return
            except OSError:
                if time.time() - t0 > wait_s:
                    raise SystemExit(f"CCC_BUSY: another editor command is still working on '{self.name}'.")
                if not said:
                    print(f"… čekam da se završi druga komanda na projektu '{self.name}'", flush=True)
                    said = True
                time.sleep(0.5)

    @property
    def exists(self) -> bool:
        return self.file.exists()

    def load(self) -> dict:
        p = self._load()
        from . import lang
        lang.use(p.get("language"))  # jezik govora → liste reči za rez, titlove, hook (lang.py, 3.12.)
        return p

    def _load(self) -> dict:
        if not self.exists:
            raise SystemExit(f"Nema projekta '{self.name}'. Prvo: ./ccc prepare <video>")
        try:
            return json.loads(self.file.read_text())
        except (json.JSONDecodeError, UnicodeDecodeError):
            # Oštećen project.json (pun disk, ručna izmena) → poslednja dobra verzija iz .bak (QA 0.8.0, P1-33).
            bak = self.file.with_name("project.json.bak")
            try:
                p = json.loads(bak.read_text())
            except (OSError, json.JSONDecodeError, UnicodeDecodeError):
                raise SystemExit(f"CCC_PROJECT_DAMAGED: {self.file} is damaged and has no usable backup: start over "
                                 "with `ccc prepare <video> --force`.")
            self.file.with_name("project.json.damaged").write_bytes(self.file.read_bytes())
            print("! project.json je bio oštećen — vraćena poslednja dobra verzija (project.json.bak)", flush=True)
            self.save(p)
            return p

    def save(self, p: dict) -> None:
        self.dir.mkdir(parents=True, exist_ok=True)
        tmp = self.file.with_suffix(f".{os.getpid()}.tmp")
        tmp.write_text(json.dumps(p, indent=1, ensure_ascii=False))
        if self.file.exists():  # poslednja dobra verzija (samo ako je ispravna — oštećenu ne čuvamo kao rezervu)
            try:
                cur = self.file.read_bytes()
                json.loads(cur)
                bak = self.file.with_name(f"project.json.{os.getpid()}.baktmp")
                bak.write_bytes(cur)  # kopija, ne premeštanje: project.json ni na trenutak ne nestaje
                bak.replace(self.file.with_name("project.json.bak"))
            except (OSError, json.JSONDecodeError, UnicodeDecodeError):
                pass
        tmp.replace(self.file)

    def public_rel(self, filename: str) -> str:
        """Putanja u odnosu na remotion/public (za staticFile)."""
        return f"jobs/{self.name}/{filename}"


def slug(stem: str) -> str:
    """Ime projekta iz imena fajla: mala slova, cifre i crtice ("My Video (final).MOV" → "my-video-final").
    Ime bez latiničnih slova ("Видео.mov", "视频.mov", "🎬.mov") dobija kratki otisak umesto zajedničkog "video"."""
    s = unicodedata.normalize("NFKD", stem).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60].strip("-")
    if len(s.replace("-", "")) < 2:
        import hashlib
        s = "video-" + hashlib.sha1(stem.encode("utf-8")).hexdigest()[:6]
    return s


def same_source(p: dict, src: Path) -> bool:
    """Da li projekat pripada baš ovom fajlu (putanja + veličina — ponovo snimljen fajl istog imena nije isti)."""
    s = p.get("source") or {}
    try:
        return Path(s.get("path", "")).resolve() == src.resolve() and \
            (not s.get("size") or int(s["size"]) == src.stat().st_size)
    except OSError:
        return False


def unique_name(src: Path) -> str:
    """Ime projekta za ovaj fajl: postojeći projekat istog fajla, ili novo ime koje ne gazi tuđi projekat
    (IMG_0001.MOV iz dva foldera, "final.mp4"…) — QA 0.8.0, P0: dva videa su delila i prepisivala jedan projekat."""
    base = slug(src.stem)
    name, i = base, 2
    while True:
        f = WORK / name / "project.json"
        if not f.exists():
            return name
        try:
            if same_source(json.loads(f.read_text()), src):
                return name
        except (OSError, json.JSONDecodeError):
            pass
        name, i = f"{base}-{i}", i + 1
