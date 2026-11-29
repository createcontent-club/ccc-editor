"""Posle izvoza otvara folder sa videom (Finder / Explorer, video označen), da klijent ne traži fajl (Petar 29.11.).
Nikad ne ruši izvoz: ako ne može (CI, server bez ekrana), vraća False i engine štampa FOLDER_NOT_OPENED."""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path


def reveal(path: str | Path) -> bool:
    if os.environ.get("CI") or os.environ.get("CCC_NO_REVEAL"):
        return False
    f = Path(path)
    if not f.exists():
        return False
    try:
        if sys.platform == "darwin":
            cmd = ["open", "-R", str(f)]
        elif os.name == "nt" or os.environ.get("MSYSTEM"):
            cmd = ["explorer", f"/select,{os.path.normpath(str(f))}"]
        else:
            cmd = ["xdg-open", str(f.parent)]
        subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        return True
    except Exception:
        return False


def sources_file(video: str | Path, lines: list[str]) -> Path | None:
    """Spisak pravih vizuala sa izvorima pored videa (<video>-sources.txt); poruka klijentu ostaje kratka."""
    if not lines:
        return None
    v = Path(video)
    out = v.with_name(v.stem + "-sources.txt")
    body = [f"Web visuals used in {v.name}", "If you post the video, credit them in your caption.", ""]
    body += [x.strip().lstrip("•").strip() for x in lines]
    try:
        out.write_text("\n".join(body) + "\n", encoding="utf-8")
        return out
    except OSError:
        return None
