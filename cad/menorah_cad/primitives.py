"""Small solid-modelling helpers on top of manifold3d."""

from functools import reduce
from operator import add

import manifold3d as m3d
import numpy as np
import trimesh

Manifold = m3d.Manifold


def union(parts) -> Manifold:
    """Left-to-right union, so results match an explicit `a + b + c` chain."""
    return reduce(add, parts)


def hull(*parts: Manifold) -> Manifold:
    return Manifold.hull(union(parts))


def box(sx, sy, sz, cx=0.0, cy=0.0, cz=0.0) -> Manifold:
    """Axis-aligned box of size (sx, sy, sz) centred on (cx, cy, cz)."""
    return Manifold.cube([sx, sy, sz], center=True).translate([cx, cy, cz])


def cyl_z(r_bot, r_top, h, cx=0.0, cy=0.0, z0=0.0, segs=72) -> Manifold:
    """Vertical cylinder or cone standing on z0."""
    return Manifold.cylinder(h, r_bot, r_top, circular_segments=segs).translate([cx, cy, z0])


def slab(section: m3d.CrossSection, h, z0=0.0) -> Manifold:
    """Extrude a 2D section upward from z0."""
    return Manifold.extrude(section, h).translate([0, 0, z0])


def extrude_xz(pts_xz, y0, y1) -> Manifold:
    """Extrude a polygon drawn in the XZ plane along Y, from y0 to y1."""
    cs = m3d.CrossSection([[(float(x), float(z)) for x, z in pts_xz]])
    return Manifold.extrude(cs, float(y1 - y0)).rotate([90, 0, 0]).translate([0.0, float(y1), 0.0])


def arc_points(r, a0, a1, n, zc, reverse=False):
    """Points on an XZ-plane arc of radius r about (0, zc), angles in radians."""
    angs = np.linspace(a0, a1, n)
    if reverse:
        angs = angs[::-1]
    return [(float(r * np.cos(a)), float(zc + r * np.sin(a))) for a in angs]


def annulus_arc_xz(r_in, r_out, a0_deg, a1_deg, y0, y1, zc, n=96) -> Manifold:
    """Arched band between two radii, in the XZ plane, extruded along Y."""
    a0, a1 = np.deg2rad(a0_deg), np.deg2rad(a1_deg)
    outer = arc_points(r_out, a0, a1, n, zc)
    inner = arc_points(r_in, a0, a1, n, zc, reverse=True)
    return extrude_xz(outer + inner, y0, y1)


def revolve(pts_rz, segs=96) -> Manifold:
    """Solid of revolution about Z from a polygon in the (r, z) half-plane."""
    cs = m3d.CrossSection([[(float(r), float(z)) for r, z in pts_rz]])
    return Manifold.revolve(cs, circular_segments=segs)


def rounded_rect(wx, wy, r, n_corner=12) -> m3d.CrossSection:
    """Rectangle of size wx by wy with corner radius r, centred on the origin."""
    hw, hd = wx / 2.0 - r, wy / 2.0 - r
    pts = []
    corners = [(hw, hd, 0), (-hw, hd, np.pi / 2), (-hw, -hd, np.pi), (hw, -hd, 1.5 * np.pi)]
    for cx, cy, a0 in corners:
        for a in np.linspace(a0, a0 + np.pi / 2, n_corner):
            pts.append((float(cx + r * np.cos(a)), float(cy + r * np.sin(a))))
    return m3d.CrossSection([pts])


def ellipse_prism(ax, by, h, cx, cy, z0, segs=48) -> Manifold:
    """Vertical prism with an elliptical section of semi-axes ax, by."""
    angs = np.linspace(0.0, 2.0 * np.pi, segs, endpoint=False)
    pts = [[float(ax * np.cos(a)), float(by * np.sin(a))] for a in angs]
    return Manifold.extrude(m3d.CrossSection([pts]), h).translate([cx, cy, z0])


def to_trimesh(m: Manifold) -> trimesh.Trimesh:
    mesh = m.to_mesh()
    tm = trimesh.Trimesh(
        vertices=np.asarray(mesh.vert_properties[:, :3], dtype=np.float64),
        faces=np.asarray(mesh.tri_verts, dtype=np.int64),
        process=True,
    )
    trimesh.repair.fix_normals(tm)
    return tm
