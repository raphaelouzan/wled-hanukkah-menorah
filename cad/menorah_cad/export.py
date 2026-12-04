"""Build printable parts, check their meshes and write STLs.

python -m menorah_cad --out DIR [--part NAME]... [--font-dir DIR]
"""

import argparse
import os
import sys
from pathlib import Path

import manifold3d as m3d
import trimesh

from . import params as P
from .parts import candle_tray_print, flame_vessel, hatch_pla, hatch_tpu
from .pedestal import pedestal_print
from .primitives import to_trimesh
from .shells import back_print, front_print

FONT_ENV = "MENORAH_FONT_DIR"
SYSTEM_FONT_DIR = Path("/usr/share/fonts/truetype/noto")  # Debian/Ubuntu fonts-noto-core
FONT_FILES = {"serif": "NotoSerifHebrew-Bold.ttf", "sans": "NotoSansHebrew-Bold.ttf"}

BED_XY = 256.0  # printable square
MULTI_MATERIAL_X = 235.5  # narrower zone reachable by both nozzles
MULTI_MATERIAL = {"front_shell", "front_inlay", "back_shell", "back_inlay"}


class FontNotFoundError(FileNotFoundError):
    pass


def find_font(style: str, font_dir: Path | None = None) -> Path:
    """Locate the Noto Hebrew font for `style` ("serif" or "sans").

    Search order: font_dir, $MENORAH_FONT_DIR, the Debian/Ubuntu Noto directory.
    """
    name = FONT_FILES[style]
    env = os.environ.get(FONT_ENV)
    dirs = [d for d in (font_dir, Path(env) if env else None, SYSTEM_FONT_DIR) if d]
    for d in dirs:
        if (d / name).is_file():
            return d / name
    raise FontNotFoundError(
        f"{name} not found in: {', '.join(map(str, dirs))}.\n"
        f"Pass --font-dir or set {FONT_ENV} to a directory holding "
        f"{' and '.join(FONT_FILES.values())} (SIL OFL fonts from "
        "https://github.com/notofonts/hebrew or the fonts-noto-core package)."
    )


# Parts built together share one builder; each builder takes the font directory.
_BUILDERS = (
    (("front_shell", "front_inlay"), lambda fd: front_print()),
    (("back_shell", "back_inlay"), lambda fd: back_print()),
    (("pedestal_serif",), lambda fd: (pedestal_print(find_font("serif", fd), P.LETTER_H_SERIF),)),
    (("pedestal_sans",), lambda fd: (pedestal_print(find_font("sans", fd), P.LETTER_H_SANS),)),
    (("hatch_tpu",), lambda fd: (hatch_tpu(),)),
    (("hatch_pla",), lambda fd: (hatch_pla(),)),
    (("flame_vessel",), lambda fd: (flame_vessel(),)),
    (("candle_tray",), lambda fd: (candle_tray_print(),)),
)
PART_NAMES = tuple(name for group, _ in _BUILDERS for name in group)


def build(names=PART_NAMES, font_dir: Path | None = None) -> dict[str, m3d.Manifold]:
    """Build the named parts in print orientation."""
    unknown = set(names) - set(PART_NAMES)
    if unknown:
        raise ValueError(f"unknown parts: {sorted(unknown)}")
    built = {}
    for group, make in _BUILDERS:
        if any(n in names for n in group):
            built.update(zip(group, make(font_dir), strict=True))
    return {n: built[n] for n in names}


def mesh_problems(name: str, mesh: trimesh.Trimesh) -> list[str]:
    """Return reasons the mesh is not printable as a single solid; empty if fine."""
    problems = []
    if not mesh.is_watertight:
        problems.append("not watertight")
    if not mesh.is_volume:
        problems.append("not a valid volume")
    bodies = len(mesh.split(only_watertight=False))
    if bodies != 1:
        problems.append(f"{bodies} separate bodies")
    x, y, _ = mesh.extents
    max_x = MULTI_MATERIAL_X if name in MULTI_MATERIAL else BED_XY
    if x > max_x or y > BED_XY:
        problems.append(f"footprint {x:.1f} x {y:.1f} mm exceeds {max_x} x {BED_XY} mm")
    return problems


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="menorah_cad", description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, required=True, help="output directory")
    ap.add_argument("--part", action="append", choices=PART_NAMES, help="repeatable; default all")
    ap.add_argument("--font-dir", type=Path, help=f"Noto Hebrew fonts (default ${FONT_ENV})")
    args = ap.parse_args(argv)

    try:
        parts = build(args.part or PART_NAMES, args.font_dir)
    except FontNotFoundError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    args.out.mkdir(parents=True, exist_ok=True)
    failed = False
    for name, solid in parts.items():
        mesh = to_trimesh(solid)
        problems = mesh_problems(name, mesh)
        x, y, z = mesh.extents
        status = "ok" if not problems else "FAIL: " + "; ".join(problems)
        print(f"{name:16s} {x:6.1f} x {y:6.1f} x {z:5.1f} mm  {mesh.volume:10.1f} mm3  {status}")
        if problems:
            failed = True
        else:
            mesh.export(args.out / f"{name}.stl")
    return 1 if failed else 0
