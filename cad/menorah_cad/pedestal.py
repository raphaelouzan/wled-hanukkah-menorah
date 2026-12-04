"""Pedestal: lofted base with a mortise for the body, a controller bay and Hebrew deboss."""

from itertools import pairwise
from pathlib import Path

import manifold3d as m3d
import numpy as np
from matplotlib.font_manager import FontProperties
from matplotlib.textpath import TextPath

from . import params as P
from .primitives import box, cyl_z, hull, rounded_rect, slab, union

Manifold = m3d.Manifold

_Z_WAIST = 22.5  # the loft tapers linearly below this height, then eases in
_WALL_SLOPE = np.arctan2(3.0, 21.5)  # inward lean of the long faces


def _section(z):
    """Outer (width, depth, corner radius) of the pedestal at height z."""
    if z <= _Z_WAIST:
        u = (z - P.Z_PED_BOT) / (_Z_WAIST - P.Z_PED_BOT)
        return 166.0 - 12.0 * u, 62.0 - 6.0 * u, 14.0 - 2.0 * u
    u = (z - _Z_WAIST) / (P.Z_PED_TOP - _Z_WAIST)
    s = 0.5 * (1.0 + np.cos(np.pi * u))
    return 68.0 + (154.0 - 68.0) * (s**1.15), 39.0 + (56.0 - 39.0) * (s**1.15), 6.0 + 6.0 * s


def _shell() -> Manifold:
    zs = np.linspace(P.Z_PED_BOT, P.Z_PED_TOP, 24)
    return union(
        hull(
            slab(rounded_rect(*_section(z0)), 0.1, z0),
            slab(rounded_rect(*_section(z1)), 0.1, z1 - 0.1),
        )
        for z0, z1 in pairwise(zs)
    )


def _mortise(ped: Manifold) -> Manifold:
    """Socket for the body tenon, with a lead-in chamfer and six crush ribs."""
    w, d, top = P.MORTISE_W, P.MORTISE_D, P.Z_PED_TOP
    ped -= box(w, d, (top - P.Z_BODY_BOT) + 0.6, 0.0, 0.0, 0.5 * (P.Z_BODY_BOT + top) + 0.3)
    ped -= hull(
        box(w, d, 0.1, 0.0, 0.0, top - 1.0), box(w + 2.0, d + 2.0, 0.1, 0.0, 0.0, top + 0.1)
    )
    for rx, ry in [
        (-w / 2.0, 0.0),
        (+w / 2.0, 0.0),
        (-16.0, -d / 2.0),
        (+16.0, -d / 2.0),
        (-16.0, +d / 2.0),
        (+16.0, +d / 2.0),
    ]:
        ped = ped + cyl_z(0.30, 0.30, 11.0, rx, ry, P.Z_BODY_BOT + 2.0, segs=16)
        ped = ped + cyl_z(0.01, 0.30, 0.5, rx, ry, P.Z_BODY_BOT + 1.5, segs=16)
    return ped


def _bay() -> Manifold:
    """Controller bay: open floor, a 45-degree vault, side alcoves, cable ports."""
    floor = P.BAY_W, P.BAY_D, P.BAY_R
    lower = slab(rounded_rect(*floor), 16.65, 3.0)
    vault = hull(
        slab(rounded_rect(*floor), 0.10, 19.55), slab(rounded_rect(115.0, 25.0, 3.5), 0.10, 31.10)
    )
    alcoves = union(
        hull(
            slab(rounded_rect(20.0, 25.0, 4.0), 0.15).translate([sx * 42.5, 0.0, 31.00]),
            slab(rounded_rect(13.6, 13.4, 3.0), 0.10).translate([sx * 39.8, 0.0, 36.85]),
        )
        for sx in (-1.0, +1.0)
    )
    wire_chase = box(22.0, 16.0, 5.5, 0.0, +1.5, 31.8)  # tenon cable into the bay
    cable_port = box(13.6, 26.0, 8.5, +48.8, +24.0, 5.25)  # rear power cable
    cable_peak = hull(
        box(13.6, 26.0, 0.1, +48.8, +24.0, 9.45), box(0.4, 26.0, 0.1, +48.8, +24.0, 16.25)
    )
    vent = cyl_z(1.4, 1.4, 5.0, 0.0, +23.2, 0.8, segs=24)
    return lower + vault + alcoves + wire_chase + cable_port + cable_peak + vent


def _hatch_pocket() -> Manifold:
    """Recess for the base hatch, chamfered up to the bay floor."""
    pocket_cs = rounded_rect(P.HATCH_W, P.HATCH_D, P.HATCH_R)
    pocket = slab(pocket_cs, 2.05, P.Z_PED_BOT - 0.05)
    chamfer = hull(
        slab(pocket_cs, 0.1, 2.95), slab(rounded_rect(P.BAY_W, P.BAY_D, P.BAY_R), 0.1, 7.05)
    )
    pry = hull(
        box(14.0, 6.0, 0.1, 0.0, +25.0, P.Z_PED_BOT - 0.05),
        box(8.0, 2.0, 0.1, 0.0, +25.0, P.Z_PED_BOT + 2.6),
    )
    return pocket + chamfer + pry


def deboss(
    text: str,
    font: Path,
    height: float,
    back: bool,
    z_center: float = 12.0,
    depth: float = P.LETTER_DEPTH,
    steps: int = 26,
) -> Manifold:
    """Cutter for text on the front face (or, rotated 180 degrees, the back face).

    The letters are stacked as slabs that shrink with depth, giving bevelled walls
    that print without support. The cutter is tilted to follow the sloped face.
    """
    paths = TextPath((0, 0), text, prop=FontProperties(fname=str(font), size=24.0))
    polys = paths.to_polygons(closed_only=True)
    pts = np.vstack(polys)
    (xmin, zmin), (xmax, zmax) = pts.min(axis=0), pts.max(axis=0)
    scale = height / (zmax - zmin)
    cx, cz = 0.5 * (xmin + xmax), 0.5 * (zmin + zmax)
    rings = [
        [(float(x - cx) * scale, float(z - cz) * scale + z_center) for x, z in p[:-1]]
        for p in polys
    ]
    outline = m3d.CrossSection([r for r in rings if len(r) >= 3], m3d.FillRule.EvenOdd)

    slabs = []
    ys = np.linspace(-1.5, depth, steps + 2)
    for y0, y1 in pairwise(ys.tolist()):
        shrink = max(0.0, 0.5 * (y0 + y1) * 0.65)
        cs = outline.offset(-shrink, m3d.JoinType.Round) if shrink > 1e-4 else outline
        if cs.area() < 1e-3:
            continue
        flipped = m3d.CrossSection(
            [[(x, -z) for x, z in poly] for poly in cs.to_polygons()], m3d.FillRule.EvenOdd
        )
        slabs.append(
            Manifold.extrude(flipped, (y1 - y0) + 0.03)
            .rotate([-90, 0, 0])
            .translate([0.0, y0, 0.0])
        )

    y_wall = -(31.0 - 3.0 * (z_center - 1.0) / 21.5)  # front face at z_center
    cutter = (
        union(slabs)
        .translate([0.0, 0.0, -z_center])
        .rotate([-float(np.degrees(_WALL_SLOPE)), 0.0, 0.0])
        .translate([0.0, y_wall, z_center])
    )
    return cutter.rotate([0.0, 0.0, 180.0]) if back else cutter


def pedestal(font: Path, letter_height: float) -> Manifold:
    """Pedestal in the assembled frame, debossed with TEXT_FRONT and TEXT_BACK."""
    ped = _mortise(_shell())
    ped -= _bay()
    ped -= _hatch_pocket()
    ped -= deboss(P.TEXT_FRONT, font, letter_height, back=False)
    return ped - deboss(P.TEXT_BACK, font, letter_height, back=True)


def pedestal_print(font: Path, letter_height: float) -> Manifold:
    return pedestal(font, letter_height).translate([0, 0, -P.Z_PED_BOT])
