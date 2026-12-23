"""CI: a plan with two scenes written for the video, one of them broken on purpose."""
import json
import sys
from pathlib import Path

work = Path(sys.argv[1])
p = json.loads((work / "project.json").read_text(encoding="utf-8"))
gone = {w for r in p.get("removed", []) for w in r.get("words", [])}
kept = [w["id"] for w in p["words"] if w["id"] not in gone and (w.get("text") or "").strip()]
mid = kept[len(kept) // 2]
plan = {"idea": {"line": "one card fills up while the editor is explained", "style": "interface"},
        "items": [
            {"from": kept[0], "kind": "custom", "why": "the edit is one card", "look": "white card", "data": {"scene": "Good", "cues": {"hit": {"at": kept[2]}}},
             "fallback": {"kind": "headline", "data": {"words": ["The editor", "works"]}}},
            {"from": mid, "kind": "custom", "why": "breaks on purpose", "look": "none", "data": {"scene": "Broken"},
             "fallback": {"kind": "headline", "data": {"words": ["It always", "finishes"]}}}]}
(Path(sys.argv[2]) / "plan.json").write_text(json.dumps(plan), encoding="utf-8")
