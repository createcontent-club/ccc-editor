"""Materijal za scene pisane za video (kind "custom") → remotion/public/jobs/<ime>/custom + spisak i pregledna slika.

Bez ručnog rada (test i stilovi 22.12.: Claude je papir, portret i kontakt-tabak pravio skriptama svaki put):
  paper.png, noise.png        zrno papira i ekrana
  me-1..3.png / mec-1..3.png  govornik isečen iz snimka (crno-belo / u boji, providna pozadina)
  f00..f11.jpg                lice kroz video, crno-beli kadrovi (filmska traka, kontakt-tabak)
  shot-1..4.jpg               uspravni kadrovi 9:16 iz snimka, u boji (sličice videa u aplikacijama)
  wall-dark/light.jpg         zamućena pozadina iz istog snimka i boje brenda (stil Interface)
  <ime fajla>                 logotipi, slike i klipovi iz work/<ime>/assets (klijentovi i sa interneta)
  cut-<ime>.png / -rim.png    osoba sa fotografije isečena iz pozadine (bez ivice / sa belom ivicom)
  talk-<reč>-NN.webp          portret koji IZGOVARA deo teksta (--talk w12-w20), usne prate glas
Pokreće se kao zaseban proces (OpenCV i PyAV ne idu u isti).
"""
from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

from .project import MODELS, Job

TALK_FPS = 12
SIDE = 900


def _dir(job: Job) -> Path:
    d = job.public / "custom"
    d.mkdir(parents=True, exist_ok=True)
    return d


def textures(d: Path) -> None:
    import numpy as np
    from PIL import Image
    if not (d / "paper.png").exists():
        r = np.random.default_rng(4)
        n = r.normal(0, 1, (512, 512))
        f = np.fft.fftfreq(512)
        n2 = np.real(np.fft.ifft2(np.fft.fft2(n) * np.exp(-((f[:, None] ** 2 + f[None] ** 2) * 900))))
        q = np.clip(128 + n * 5 + n2 / n2.std() * 1.6, 0, 255)
        a = np.clip(np.abs(q - 128) * 2.2, 0, 60)
        Image.fromarray(np.dstack([(q > 128) * 255] * 3 + [a]).astype(np.uint8)).save(d / "paper.png")
    if not (d / "noise.png").exists():
        z = np.random.default_rng(3).normal(0, 1, (512, 512))
        v = np.where(z > 0, 255, 20)
        Image.fromarray(np.dstack([v, v, v, (np.abs(z) * 7).clip(0, 26)]).astype(np.uint8)).save(d / "noise.png")


class Speaker:
    """Kadrovi gotovog reza + lice + obris osobe."""

    def __init__(self, job: Job, p: dict):
        import cv2
        import onnxruntime as ort
        self.cv2, self.p, self.fps = cv2, p, float(p["fps"])
        self.cap = cv2.VideoCapture(str(job.public / "video.mp4"))
        if not self.cap.isOpened():
            raise FileNotFoundError("video.mp4 projekta nije spreman (ccc prepare)")
        m = MODELS / "person" / "modnet.onnx"
        self.matte = ort.InferenceSession(str(m), providers=["CPUExecutionProvider"]) if m.exists() else None
        self.det = None
        self.total = sum(s["vFrames"] for s in p["segments"]) / self.fps

    def frame(self, t: float):
        f = int(round(t * self.fps))
        for s in self.p["segments"]:
            if f < s["vFrames"]:
                break
            f -= s["vFrames"]
        else:
            s = self.p["segments"][-1]
            f = s["vFrames"] - 1
        self.cap.set(self.cv2.CAP_PROP_POS_FRAMES, s["vFrom"] + f)
        ok, im = self.cap.read()
        return im if ok else None

    def face(self, im):
        """(x, y, w, h, uspravnost 0..1) najvećeg lica u px kadra, ili None."""
        h, w = im.shape[:2]
        k = min(1.0, 960 / max(h, w))
        q = self.cv2.resize(im, (round(w * k), round(h * k)))
        if self.det is None:
            self.det = self.cv2.FaceDetectorYN.create(str(MODELS / "face" / "face_detection_yunet_2023mar.onnx"), "", (q.shape[1], q.shape[0]), 0.7)
        self.det.setInputSize((q.shape[1], q.shape[0]))
        _, fs = self.det.detect(q)
        if fs is None or not len(fs):
            return None
        f = max(fs, key=lambda v: v[2] * v[3])
        x, y, fw, fh = [float(v) / k for v in f[:4]]
        eye_mid, nose = (f[4] + f[6]) / 2, f[8]  # gleda pravo: nos je između očiju
        return x, y, fw, fh, max(0.0, 1 - abs(float(nose - eye_mid)) / max(1.0, float(f[2])) * 5)

    def alpha(self, im):
        import numpy as np
        h, w = im.shape[:2]
        k = 736 / max(h, w)
        sw, sh = [max(32, round(v * k / 32) * 32) for v in (w, h)]
        r = self.cv2.cvtColor(self.cv2.resize(im, (sw, sh)), self.cv2.COLOR_BGR2RGB).astype(np.float32) / 255
        a = self.matte.run(None, {self.matte.get_inputs()[0].name: ((r - 0.5) / 0.5).transpose(2, 0, 1)[None]})[0][0, 0]
        a = self.cv2.resize(a, (w, h), interpolation=self.cv2.INTER_CUBIC)
        a = ((a - 0.08) / 0.84).clip(0, 1)
        # samo najveća celina (osoba): mrlje pozadine i komad stolice su ostajali pored glave (22.12.)
        n, lab, st, _ = self.cv2.connectedComponentsWithStats((a > 0.35).astype(np.uint8))
        if n > 2:
            keep = (lab == 1 + int(st[1:, self.cv2.CC_STAT_AREA].argmax())).astype(np.uint8)
            a = a * self.cv2.dilate(keep, np.ones((9, 9), np.uint8))
        return a


def square(face, im) -> tuple[int, int, int]:
    """Kvadrat glava + ramena oko lica, u kadru (x, y, stranica)."""
    h, w = im.shape[:2]
    x, y, fw, fh, _ = face
    side = int(min(w, h, fh * 3.1))
    return int(min(max(0, x + fw / 2 - side / 2), w - side)), int(min(max(0, y - fh * 0.75), h - side)), side


def bw(cv2, im, a, lohi=None):
    import numpy as np
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    if lohi is None:
        lohi = np.percentile(g[a > 0.8] if (a > 0.8).sum() > 500 else g, [1, 99])
    b = ((g - lohi[0]) / max(0.05, lohi[1] - lohi[0])).clip(0, 1) ** 0.9
    return b * b * (3 - 2 * b) * 0.55 + b * 0.45, lohi


def portraits(job: Job, p: dict, d: Path) -> list[str]:
    import numpy as np
    from PIL import Image
    s = Speaker(job, p)
    if s.matte is None:
        return []
    cand = []
    for t in np.linspace(0.4, max(0.5, s.total - 0.4), 36):
        im = s.frame(float(t))
        f = im is not None and s.face(im)
        if not f:
            continue
        x, y, w, h = [int(max(0, v)) for v in f[:4]]
        sharp = s.cv2.Laplacian(s.cv2.cvtColor(im[y:y + h, x:x + w], s.cv2.COLOR_BGR2GRAY), s.cv2.CV_64F).var()
        cand.append((float(t), im, f, sharp))
    if not cand:
        return []
    top = max(c[3] for c in cand)
    # kadrovi za traku: 12 ravnomerno raspoređenih
    for i, j in enumerate(np.linspace(0, len(cand) - 1, 12).round().astype(int)):
        _, im, f, _ = cand[j]
        x, y, w, h, _ = f
        cw = w * 2.0
        ch = cw * 400 / 430
        x0, y0 = int(max(0, x + w / 2 - cw / 2)), int(max(0, y + h / 2 - ch * 0.52))
        c = im[y0:int(y0 + ch), x0:int(x0 + cw)]
        g, _ = bw(s.cv2, c, np.ones(c.shape[:2]))
        Image.fromarray((g * 255).astype(np.uint8)).resize((430, 400), Image.LANCZOS).save(d / f"f{i:02d}.jpg", quality=88)
    best = sorted(cand, key=lambda c: -(c[3] / top + 0.9 * c[2][4]))
    pick: list = []
    for c in best:
        if all(abs(c[0] - q[0]) > 3 for q in pick):
            pick.append(c)
        if len(pick) == 3:
            break
    out = []
    for i, (t, im, f, _) in enumerate(pick, 1):
        a = s.alpha(im)
        x, y, n = square(f, im)
        im, a = im[y:y + n, x:x + n], a[y:y + n, x:x + n]
        g, _ = bw(s.cv2, im, a)
        al = (a * 255).astype(np.uint8)
        G = (g * 255).astype(np.uint8)
        for name, rgb in ((f"me-{i}.png", np.dstack([G, G, G])), (f"mec-{i}.png", s.cv2.cvtColor(im, s.cv2.COLOR_BGR2RGB))):
            Image.fromarray(np.dstack([rgb, al])).resize((SIDE, SIDE), Image.LANCZOS).save(d / name)
        out.append(f"{t:.1f}")
    shutil.copyfile(d / "me-1.png", d / "me-bw.png")  # Portrait u kit-u
    return out


def brand(p: dict) -> str:
    """Boja koju je klijent izabrao (scenes.look je upisuje pre pripreme materijala)."""
    for c in ((p.get("choices") or {}).get("color"), p.get("caption_accent"), (p.get("hook") or {}).get("bg")):
        if isinstance(c, str) and re.fullmatch(r"#?[0-9A-Fa-f]{6}", c):
            return c
    return "#0066FF"


def walls(job: Job, p: dict, d: Path) -> None:
    """Pozadina ekrana: kadar iz snimka van fokusa + boja brenda, tamna i svetla. Svaki video ima svoju, a ekrani na njoj deluju kao snimljeni."""
    import numpy as np
    from PIL import Image
    s = Speaker(job, p)
    im = s.frame(s.total * 0.3)
    if im is None:
        raise ValueError("nema kadra")
    cv2 = s.cv2
    small = cv2.resize(im, (108, 108), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    b = cv2.GaussianBlur(small, (0, 0), 15, borderType=cv2.BORDER_REFLECT)[..., ::-1]
    b = b / max(0.05, float(b.mean()))                       # samo raspored svetla i boje, bez ekspozicije
    g = b.mean(axis=2, keepdims=True)
    b = (g + (b - g) * 0.75).clip(0.35, 1.9)
    h = brand(p).lstrip("#")
    acc = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32) if re.fullmatch(r"[0-9A-Fa-f]{6}", h) else np.array([0, 0.4, 1], np.float32)
    y, x = np.mgrid[0:108, 0:108] / 107.0
    glow = np.exp(-(((x - 0.80) / 0.42) ** 2 + ((y - 0.16) / 0.40) ** 2))[..., None].astype(np.float32)
    glow2 = np.exp(-(((x - 0.08) / 0.40) ** 2 + ((y - 0.92) / 0.36) ** 2))[..., None].astype(np.float32)
    dark = 0.105 * b * np.array([0.93, 0.98, 1.12], np.float32) + acc * (0.34 * glow + 0.13 * glow2)
    light = 1 - (1 - (0.80 + 0.085 * b)) * np.array([1.06, 1.0, 0.86], np.float32)
    light = light * (1 - 0.30 * glow - 0.12 * glow2) + (0.45 + 0.55 * acc) * (0.30 * glow + 0.12 * glow2)
    n = np.random.default_rng(5).normal(0, 0.0055, (1440, 1440, 1)).astype(np.float32)  # zrno: bez pruga u prelazima
    for name, a in (("dark", dark), ("light", light)):
        q = cv2.resize(cv2.GaussianBlur(a, (0, 0), 5), (1440, 1440), interpolation=cv2.INTER_CUBIC) + n
        Image.fromarray((q.clip(0, 1) * 255).astype(np.uint8)).save(d / f"wall-{name}.jpg", quality=93)


def shots(job: Job, p: dict, d: Path) -> None:
    from PIL import Image
    s = Speaker(job, p)
    n = 0
    for q in (0.12, 0.34, 0.58, 0.8, 0.22, 0.46, 0.7, 0.9):
        im = s.frame(s.total * q)
        f = im is not None and s.face(im)
        if not f:
            continue
        H, W = im.shape[:2]
        x, y, w, h = f[:4]
        ch = min(H, h * 3.4, W * 16 / 9)
        cw = ch * 9 / 16
        x0 = int(min(max(0, x + w / 2 - cw / 2), W - cw)); y0 = int(min(max(0, y + h / 2 - ch * 0.40), H - ch))
        n += 1
        Image.fromarray(im[y0:int(y0 + ch), x0:int(x0 + cw), ::-1]).resize((540, 960), Image.LANCZOS).save(d / f"shot-{n}.jpg", quality=88)
        if n == 4:
            break


def talk(job: Job, p: dict, d: Path, span: str) -> tuple[str, int]:
    """Portret koji izgovara reči span-a: belo „isečeno makazama”, 12 kadrova/s, tačno iz tog dela gotovog videa."""
    import cv2
    import numpy as np
    from PIL import Image

    from .scenes import word_times
    a_id, _, b_id = span.partition("-")
    ts = word_times(p)
    at = {i: t for i, _, t in ts}
    if a_id not in at or (b_id or a_id) not in at:
        raise SystemExit(f"Reč iz '{span}' nije u videu.")
    last = [i for i, *_ in ts].index(b_id or a_id)
    t0, t1 = at[a_id], min(ts[last + 1][2] + 0.15 if last + 1 < len(ts) else at[b_id or a_id] + 0.8, at[b_id or a_id] + 1.2)
    s = Speaker(job, p)
    if s.matte is None:
        raise SystemExit("Nema modela za isecanje osobe (ccc setup).")
    for old in d.glob(f"talk-{a_id}-*.webp"):
        old.unlink(missing_ok=True)
    box = lohi = None
    i = 0
    while t0 + i / TALK_FPS < min(t1, t0 + 8):
        im = s.frame(t0 + (i + 0.5) / TALK_FPS)
        if im is None:
            break
        if box is None:
            f = s.face(im)
            if not f:
                raise SystemExit("Na tom delu nema lica: izaberi druge reči ili običan portret (me-1.png).")
            box = square(f, im)
        x, y, n = box
        a, im = s.alpha(im)[y:y + n, x:x + n], im[y:y + n, x:x + n]
        g, lohi = bw(cv2, im, a, lohi)
        r = max(5, round(n * 0.018)) | 1
        o = cv2.dilate((a > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))).astype(np.float32)
        o = cv2.GaussianBlur((cv2.GaussianBlur(o, (0, 0), 5) >= 0.5).astype(np.float32), (0, 0), 1.1)
        al, G = np.maximum(o, a), g * a + 0.985 * (1 - a)
        Image.fromarray(np.dstack([(G * 255).astype(np.uint8)] * 3 + [(al * 255).astype(np.uint8)])).resize((SIDE, SIDE), Image.LANCZOS) \
            .save(d / f"talk-{a_id}-{i:02d}.webp", quality=86, method=4)
        i += 1
    return a_id, i


def cutouts(d: Path, fl: list[dict]) -> list[dict]:
    """Osobe sa fotografija (klijentovih i sa interneta) isečene kao govornik: cut-<ime>.png i cut-<ime>-rim.png
    (belo „isečeno makazama”). Samo slike sa dovoljno velikim licem; snimci ekrana (shot) se ne diraju."""
    import cv2
    import numpy as np
    import onnxruntime as ort
    from PIL import Image
    m = MODELS / "person" / "modnet.onnx"
    todo = [x for x in fl if x["kind"] == "image" and not re.search(r"(^|-)(shot|logo|post)-", x["file"])
            and (not x["file"].startswith("web-") or "photo-" in x["file"]) and (x.get("h") or 1) < 1.9 * (x.get("w") or 1)][:24]
    if not m.exists() or not todo:
        return []
    s = Speaker.__new__(Speaker)
    s.cv2, s.det, s.matte = cv2, None, ort.InferenceSession(str(m), providers=["CPUExecutionProvider"])
    out = []
    for x in todo:
        name = "cut-" + re.sub(r"^(web-)?(photo-)?", "", Path(x["file"]).stem)
        info = {"file": name + ".png", "kind": "cutout", "from": x["file"]}
        if (d / f"{name}-rim.png").exists():
            q = Image.open(d / f"{name}.png")
            out.append({**info, "w": q.width, "h": q.height})
            continue
        im = cv2.cvtColor(np.asarray(Image.open(d / x["file"]).convert("RGB")), cv2.COLOR_RGB2BGR)
        f = s.face(im)
        H, W = im.shape[:2]
        if not f or f[3] < 0.10 * H or f[3] < 70:
            continue
        a = s.alpha(im)
        fx, fy, fw, fh = [int(max(0, v)) for v in f[:4]]
        on = a > 0.5
        if on[fy:fy + fh, fx:fx + fw].mean() < 0.85 or not 0.04 < on.mean() < 0.92:
            continue  # maska nije uhvatila tu osobu (ili je uzela celu sliku)
        r = max(5, round(max(fh, 90) * 0.05)) | 1
        ys, xs = np.where(a > 0.1)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        rgb, al = cv2.cvtColor(im, cv2.COLOR_BGR2RGB)[y0:y1, x0:x1], a[y0:y1, x0:x1]
        pad = r + 3
        rgb, al = cv2.copyMakeBorder(rgb, pad, pad, pad, pad, cv2.BORDER_REPLICATE), cv2.copyMakeBorder(al, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
        o = cv2.dilate((al > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))).astype(np.float32)
        o = np.maximum(cv2.GaussianBlur((cv2.GaussianBlur(o, (0, 0), r * 0.5) >= 0.5).astype(np.float32), (0, 0), 1.0), al)
        Image.fromarray(np.dstack([rgb, (al * 255).astype(np.uint8)])).save(d / f"{name}.png")
        rim = rgb * al[..., None] + 251 * (1 - al[..., None])
        Image.fromarray(np.dstack([rim.astype(np.uint8), (o * 255).astype(np.uint8)])).save(d / f"{name}-rim.png")
        out.append({**info, "w": int(rgb.shape[1]), "h": int(rgb.shape[0])})
    return out


def files(job: Job, d: Path) -> list[dict]:
    """Pripremljeni fajlovi projekta (logotipi, slike, klipovi) pod čitljivim imenima."""
    from .assets import prepare
    from .visuals import assets_dir
    src = assets_dir(job)
    if not src.exists():
        return []
    from .web import sources
    shots = {n: x for n, x in sources(job).items() if x.get("kind") == "screenshot"}
    out = []
    for name, m in prepare(job).items():
        if not m.get("ready"):
            continue
        r = src / "_ready" / m["ready"]
        to = d / (re.sub(r"[^a-z0-9]+", "-", Path(name).stem.lower()).strip("-")[:60] + r.suffix)
        if r.exists() and (not to.exists() or to.stat().st_size != r.stat().st_size):
            shutil.copyfile(r, to)
        out.append({"file": to.name, "kind": m.get("kind"), "w": m.get("w"), "h": m.get("h"), **({"s": m["duration"]} if m.get("duration") else {}),
                    **_marks(shots.get(name), m)})
    return out


def _marks(src: dict | None, m: dict) -> dict:
    """Mesta obeleženih rečenica na snimku stranice (`ccc shot --mark`), u pikselima PRIPREMLJENE slike: za Hi i Lines."""
    if not src or not src.get("marks") or not src.get("w") or not m.get("w"):
        return {}
    q = m["w"] / src["w"]
    return {"marks": [(x["text"], [[round(ln[k] * q) for k in "xywh"] for ln in x.get("lines") or [x["rect"]]]) for x in src["marks"]]}


def sheet(job: Job, d: Path, fl: list[dict]) -> Path | None:
    """Jedna slika sa svim materijalom, da se vidi šta postoji pre nego što se smišljaju scene."""
    from PIL import Image, ImageDraw

    from .review_sheet import _font
    cells = [d / f"me-{i}.png" for i in (1, 2, 3)] + [d / f"mec-{i}.png" for i in (1, 2, 3)] + [d / f"f{i:02d}.jpg" for i in (0, 4, 8)]
    prev = job.dir / "assets" / "_preview"
    from .assets import prepare
    man = prepare(job) if fl else {}
    named = {re.sub(r"[^a-z0-9]+", "-", Path(n).stem.lower()).strip("-")[:60]: m for n, m in man.items()}
    for x in fl:
        m = named.get(Path(x["file"]).stem) or {}
        cells.append(Path(m["preview"]) if x["kind"] == "video" and m.get("preview") and Path(m["preview"]).exists() else d / x["file"])
    labels = [c.name for c in cells[:9]] + [x["file"] for x in fl]
    got = [(c, n) for c, n in zip(cells, labels) if c.exists() and c.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")]
    if not got:
        return None
    cols, S = 5, 300
    im = Image.new("RGB", (cols * S, ((len(got) + cols - 1) // cols) * (S + 26)), "#8A8F98")
    dr = ImageDraw.Draw(im)
    for i, (c, n) in enumerate(got):
        x, y = i % cols * S, i // cols * (S + 26)
        q = Image.open(c).convert("RGBA")
        q.thumbnail((S - 12, S - 12))
        im.paste(q, (x + 6, y + 6), q)
        dr.text((x + 6, y + S), n[:34], fill="white", font=_font(15))
    out = job.dir / "scenes"
    out.mkdir(exist_ok=True)
    im.save(out / "_assets.jpg", quality=86)
    return out / "_assets.jpg"


def cuts(f: Path) -> list[float]:
    """Sekunde na kojima klip menja kadar (rez u izvoru): `from` do `until` treba da ostane unutar jednog kadra."""
    import cv2
    cap = cv2.VideoCapture(str(f))
    fps, prev, out, i = cap.get(cv2.CAP_PROP_FPS) or 30, None, [], 0
    while i < 60 * fps * 3:
        ok, im = cap.read()
        if not ok:
            break
        g = cv2.resize(cv2.cvtColor(im, cv2.COLOR_BGR2HSV), (64, 36), interpolation=cv2.INTER_AREA)
        h = cv2.normalize(cv2.calcHist([g], [0, 2], None, [16, 16], [0, 180, 0, 256]), None).flatten()
        if prev is not None and cv2.compareHist(prev, h, cv2.HISTCMP_CORREL) < 0.6 and (not out or i / fps - out[-1] > 0.25):
            out.append(round(i / fps, 2))
        prev, i = h, i + 1
    cap.release()
    return out


def clip_sheets(job: Job, d: Path, fl: list[dict]) -> list[Path]:
    """Za svaki klip 12 do 30 kadrova sa sekundom (na ~0.7 s, da se ne promaši kratak kadar): iz njih se biraju `from` i izrez (natpisi i znakovi u klipu se vide odmah)."""
    import cv2
    from PIL import Image, ImageDraw

    from .review_sheet import _font
    out = []
    for x in [x for x in fl if x["kind"] == "video"][:8]:
        cap = cv2.VideoCapture(str(d / x["file"]))
        fps, n = cap.get(cv2.CAP_PROP_FPS) or 30, int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        got, many = [], int(min(30, max(12, n / fps / 0.7)))
        for i in range(many):
            f = int((n - 1) * (i + 0.5) / many)
            cap.set(cv2.CAP_PROP_POS_FRAMES, f)
            ok, im = cap.read()
            if ok:
                q = Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2RGB))
                q.thumbnail((400, 400))
                got.append((f / fps, q))
        cap.release()
        if not got:
            continue
        W, H = max(q.width for _, q in got) + 6, max(q.height for _, q in got) + 26
        cols = 4 if len(got) <= 12 else 5
        page = Image.new("RGB", (W * cols, H * -(-len(got) // cols)), "#202020")
        dr = ImageDraw.Draw(page)
        for i, (s, q) in enumerate(got):
            page.paste(q, (i % cols * W, i // cols * H + 22))
            dr.text((i % cols * W + 4, i // cols * H + 2), f"{s:.1f} s", fill="#9CF", font=_font(16))
        f = job.dir / "scenes" / f"_clip-{Path(x['file']).stem}.jpg"
        f.parent.mkdir(exist_ok=True)
        page.save(f, quality=86)
        out.append(f)
    return out


def main(argv: list[str]) -> None:
    job = Job(argv[0])
    p = job.load()
    from .scenes import look
    look(job, p)
    d = _dir(job)
    if len(argv) > 1:
        for span in argv[1:]:
            i, n = talk(job, p, d, span)
            tf = job.dir / "scenes" / "_talk.json"  # posle čišćenja projekta portret se pravi ponovo (scenes.material)
            tf.parent.mkdir(exist_ok=True)
            old = json.loads(tf.read_text()) if tf.exists() else []
            tf.write_text(json.dumps([x for x in old if x.partition("-")[0] != i] + [span]))
            print(f"✓ portret koji govori: <Talker id=\"{i}\" n={{{n}}} at={{cue('{i}')}} t={{t}} w={{700}} />  ({n} kadrova)")
        return
    textures(d)
    print("✓ paper.png, noise.png")
    if not (d / "me-1.png").exists():
        try:
            got = portraits(job, p, d)
        except Exception as err:  # bez portreta se i dalje prave scene
            got = []
            print(f"! portret nije isečen ({type(err).__name__}: {err})")
        print(f"✓ govornik: me-1..{len(got)}.png (crno-belo), mec-1..{len(got)}.png (u boji), f00..f11.jpg" if got
              else "! govornik nije isečen: scene bez portreta")
    for fn, probe, what in ((walls, "wall-dark.jpg", "wall-dark.jpg, wall-light.jpg (pozadina za <Screen>)"), (shots, "shot-1.jpg", "shot-1..4.jpg (sličice videa 9:16)")):
        if not (d / probe).exists():
            try:
                fn(job, p, d)
            except Exception as err:
                print(f"! {probe} nije napravljen ({type(err).__name__}: {err})")
        if (d / probe).exists():
            print(f"✓ {what}")
    fl = files(job, d)
    try:
        fl += cutouts(d, fl)
    except Exception as err:  # bez izreza scene i dalje imaju cele fotografije
        print(f"! osobe sa fotografija nisu isečene ({type(err).__name__}: {err})")
    for x in fl:
        print(f"  {x['file']}  {x['kind']} {x.get('w')}x{x.get('h')}" + (f" {x['s']} s" if x.get("s") else ""))
        if x["kind"] == "video":
            cs = cuts(d / x["file"])
            print(f"      rezovi u klipu (s): {' '.join(map(str, cs)) if cs else 'nema, jedan kadar'}")
        for text, boxes in x.get("marks") or []:
            print(f"      \"{text}\" → {' '.join(str(b) for b in boxes)}")
    # Pune putanje (proba klijenta 23.12.: list ima umanjene sličice, pa je dizajner 5 do 11 puta pogađao gde je slika)
    pics = [x["file"] for x in fl if x["kind"] != "video" and (d / x["file"]).exists()]
    if pics:
        print("cele slike (otvori ih sa Read; u sceni pišeš samo ime fajla):")
        for x in pics:
            print(f"  {d / x}")
    f = sheet(job, d, fl)
    if f:
        print(f"pogledaj prvo, sve na jednom listu: {f}")
    for f in clip_sheets(job, d, fl):
        print(f"klip po sekundama: {f}")


if __name__ == "__main__":
    main(sys.argv[1:])
