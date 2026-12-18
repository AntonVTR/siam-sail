#!/usr/bin/env python3
"""Export the hull wire geometry for the landing page's 3D card.

  python3 make_wire.py   ->  assets/boat-wire.json

Reads the same CAD body cache as the CNC kit web viewer (read-only) and
writes each flat panel's outer contour, jittered exactly like the viewer
serves it, so the public page never carries true dimensions. Inner holes,
the second skin and thickness lines are dropped: one closed line per panel.

Standard library only; needs ../source/cache/bodydetails_*.json.
"""
import importlib.util
import json
from pathlib import Path

BASE = Path(__file__).resolve().parent
OUT = BASE / "assets" / "boat-wire.json"
# nothing internal may reach the public site (INSTRUCTIONS.md §5)
FORBIDDEN = ("onshape", "bodydetails", "source/", "7a8eb9c", "element")


def load_viewer():
    spec = importlib.util.spec_from_file_location(
        "kit_service_web", BASE.parent / "scripts" / "kit_service_web.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main():
    model = load_viewer().boat_model()
    assert not model.get("error"), model.get("error")
    parts = [p["outline"] for p in model["parts"] if p.get("outline")]
    assert parts, "no panels in boat model"

    text = json.dumps({"parts": parts}, separators=(",", ":"))
    low = text.lower()
    for bad in FORBIDDEN:
        assert bad not in low, f"internal string {bad!r} in public geometry"
    pts = sum(len(p) // 3 for p in parts)
    OUT.write_text(text, encoding="utf-8")
    print(f"{OUT.relative_to(BASE.parent)}: {len(parts)} panels, {pts} points, "
          f"{len(text) // 1024} KB")


if __name__ == "__main__":
    main()
