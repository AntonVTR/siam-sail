#!/usr/bin/env python3
"""Export the hull wire geometry for the landing page's 3D card.

  python3 make_wire.py   ->  assets/boat-wire.json
                             assets/wire-light.svg, assets/wire-dark.svg

Reads the same CAD body cache as the CNC kit web viewer (read-only) and
writes each flat panel's outer contour, jittered exactly like the viewer
serves it, so the public page never carries true dimensions. Inner holes,
the second skin and thickness lines are dropped: one closed line per panel.

boat-wire.json feeds the interactive canvas; the two SVGs are the static
fallback it swaps in when the 3D view cannot run (no JS, no canvas, data
unreachable) — same camera, same framing, transparent background.

Standard library only; needs ../source/cache/bodydetails_*.json.
"""
import importlib.util
import json
import math
from pathlib import Path

BASE = Path(__file__).resolve().parent
OUT = BASE / "assets" / "boat-wire.json"
SVG_LIGHT = BASE / "assets" / "wire-light.svg"
SVG_DARK = BASE / "assets" / "wire-dark.svg"
# nothing internal may reach the public site (INSTRUCTIONS.md §5)
FORBIDDEN = ("onshape", "bodydetails", "source/", "7a8eb9c", "element")

# same camera as assets/wire.js: 45° fov, start angle of the kit viewer,
# 16:9 frame (the CSS aspect-ratio of the .wire box)
W, H = 1600, 900
YAW0 = math.atan2(3.8, 3.6)
PITCH0 = 0.42


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _norm(a):
    m = math.sqrt(_dot(a, a)) or 1.0
    return (a[0] / m, a[1] / m, a[2] / m)


def _bounds(parts):
    xs, ys, zs = [], [], []
    for p in parts:
        xs += p[0::3]
        ys += p[1::3]
        zs += p[2::3]
    c = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2,
         (min(zs) + max(zs)) / 2)
    r = math.sqrt(sum(((max(v) - min(v)) / 2) ** 2
                      for v in (xs, ys, zs))) or 1.0
    return c, r


def _project(parts, centre, dist, direction, f, rt, up, focal):
    """Screen box + per-panel depth at one eye distance, None if inside."""
    eye = tuple(centre[i] + direction[i] * dist for i in range(3))
    polys, x0, x1, y0, y1 = [], math.inf, -math.inf, math.inf, -math.inf
    for p in parts:
        pts, zsum = [], 0.0
        for j in range(0, len(p), 3):
            u = (p[j] - eye[0], p[j + 1] - eye[1], p[j + 2] - eye[2])
            z = _dot(u, f)
            if z <= 0.05:
                return None
            x = W / 2 + _dot(u, rt) * focal / z
            y = H / 2 - _dot(u, up) * focal / z
            pts.append((x, y))
            zsum += z
            x0, x1 = min(x0, x), max(x1, x)
            y0, y1 = min(y0, y), max(y1, y)
        polys.append((pts, zsum / (len(p) // 3)))
    return polys, x0, x1, y0, y1


def render_svg(parts, stroke):
    """Static fallback picture: same fit + centring as the live canvas."""
    centre, radius = _bounds(parts)
    cp, sp = math.cos(PITCH0), math.sin(PITCH0)
    direction = (cp * math.cos(YAW0), cp * math.sin(YAW0), sp)
    f = tuple(-v for v in direction)
    rt = _norm(_cross(f, (0.0, 0.0, 1.0)))
    up = _cross(rt, f)
    focal = (H / 2) / math.tan(math.radians(45) / 2)

    # bisect the eye distance: the projected box shrinks monotonically
    lo, hi, res = radius * 1.02, radius * 8, None
    for _ in range(22):
        mid = (lo + hi) / 2
        pr = _project(parts, centre, mid, direction, f, rt, up, focal)
        if pr is None:
            lo = mid
        elif (pr[2] - pr[1]) <= W * 0.9 and (pr[4] - pr[3]) <= H * 0.9:
            hi, res = mid, pr
        else:
            lo = mid
    if res is None:
        res = _project(parts, centre, hi, direction, f, rt, up, focal)
    polys, x0, x1, y0, y1 = res

    # perspective magnifies the near end, so re-centre the projected box
    dx, dy = W / 2 - (x0 + x1) / 2, H / 2 - (y0 + y1) / 2
    zs = [z for _, z in polys]
    zmin, zmax = min(zs), max(zs)
    polys.sort(key=lambda t: -t[1])                # far panels first

    rows = []
    for pts, z in polys:
        t = (z - zmin) / (zmax - zmin) if zmax > zmin else 0.0
        points = " ".join(f"{x + dx:.1f},{y + dy:.1f}" for x, y in pts)
        rows.append(
            f'  <polyline points="{points}" stroke-opacity="{1 - 0.5 * t:.2f}"/>'
        )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">\n'
        "  <title>SIAM Skiff hull — flat panels, outer contours</title>\n"
        f'  <g fill="none" stroke="{stroke}" stroke-width="1.6" '
        'stroke-linejoin="round" stroke-linecap="round">\n'
        + "\n".join(rows) + "\n  </g>\n</svg>\n"
    )


def main():
    model = load_viewer().boat_model()
    assert not model.get("error"), model.get("error")
    parts = [p["outline"] for p in model["parts"] if p.get("outline")]
    assert parts, "no panels in boat model"

    text = json.dumps({"parts": parts}, separators=(",", ":"))
    OUT.write_text(text, encoding="utf-8")

    svgs = ""
    for path, stroke in ((SVG_LIGHT, "#14324f"), (SVG_DARK, "#e9edf3")):
        svg = render_svg(parts, stroke)
        path.write_text(svg, encoding="utf-8")
        svgs += f" {path.name} {len(svg) // 1024} KB"

    pts = sum(len(p) // 3 for p in parts)
    public = text + "".join(p.read_text(encoding="utf-8")
                            for p in (SVG_LIGHT, SVG_DARK))
    for bad in FORBIDDEN:
        assert bad not in public.lower(), f"internal string {bad!r} shipped"
    print(f"boat-wire.json: {len(parts)} panels, {pts} points, "
          f"{len(text) // 1024} KB;{svgs}")


def load_viewer():
    spec = importlib.util.spec_from_file_location(
        "kit_service_web", BASE.parent / "scripts" / "kit_service_web.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


if __name__ == "__main__":
    main()
