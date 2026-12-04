"""Features shared by the front and back halves of the body."""

import manifold3d as m3d
import numpy as np

from . import params as P
from .primitives import annulus_arc_xz, arc_points, box, cyl_z, extrude_xz, union

Manifold = m3d.Manifold


def silhouette(y0, y1) -> Manifold:
    """Solid arch outline with the raised shamash cup and the tenon, from y0 to y1."""
    r, top, cup = P.R_OUTER, P.Z_BODY_TOP, P.Z_SHAMASH_TOP
    pts = [(-r, top), *arc_points(r, np.pi, 2.0 * np.pi, 160, P.Z_ARCH_C)]
    pts += [(+r, top), (+14.5, top), (+12.4, cup), (-12.4, cup), (-14.5, top)]
    w, z0 = P.TENON_HALF_W, P.Z_BODY_BOT
    tenon = [  # 1 mm lead-in chamfer at the bottom, flared shoulder at the top
        (-(w - 1.0), z0),
        (w - 1.0, z0),
        (w, z0 + 1.0),
        (w, 53.0),
        (40.0, 61.0),
        (-40.0, 61.0),
        (-w, 53.0),
        (-w, z0 + 1.0),
    ]
    return extrude_xz(pts, y0, y1) + extrude_xz(tenon, y0, y1)


def rim_channel(y0, y1) -> Manifold:
    """Curved wire channel inside the outer rim, open at both top ends."""
    a0, a1, n, zc = np.pi, 2.0 * np.pi, 144, P.Z_ARCH_C
    outer = [
        (-P.RIM_R_OUT, P.RIM_Z_TOP),
        *arc_points(P.RIM_R_OUT, a0, a1, n, zc),
        (+P.RIM_R_OUT, P.RIM_Z_TOP),
    ]
    inner = [
        (+P.RIM_R_IN, P.RIM_Z_TOP),
        *arc_points(P.RIM_R_IN, a0, a1, n, zc, reverse=True),
        (-P.RIM_R_IN, P.RIM_Z_TOP),
    ]
    return extrude_xz(outer + inner, y0, y1)


def inlay_cuts(y_face, front: bool):
    """Return (inlay, window, cavity) for one half.

    The inlay is a thin arched tree flush with the outer face. The window is the
    inlay footprint cut through the shell; the cavity is the wider LED chamber
    behind it, leaving a 1.6 mm bezel that retains the inlay.
    """
    y_split = P.Y_SPLIT
    if front:
        y_m0, y_m1 = y_face, y_face + P.INLAY_T
        y_w0, y_w1 = y_face - 1.0, y_split + 1.0
        y_c0, y_c1 = y_face + 1.6, y_split + 1.0
    else:
        y_m0, y_m1 = y_face - P.INLAY_T, y_face
        y_w0, y_w1 = y_split - 1.0, y_face + 1.0
        y_c0, y_c1 = y_split - 1.0, y_face - 1.6

    arcs = []
    for r_mi, r_mo, r_ci, r_co in zip(
        P.INLAY_R_IN, P.INLAY_R_OUT, P.ARCH_R_IN, P.ARCH_R_OUT, strict=True
    ):
        pad = np.rad2deg(np.arcsin(min(0.9, 3.5 / r_mo)))  # keep 3.5 mm clear of the trunk
        a0, a1 = 180.0 + pad, 360.0 - pad
        arcs.append(
            (
                annulus_arc_xz(r_mi, r_mo, a0, a1, y_m0, y_m1, P.Z_ARCH_C),
                annulus_arc_xz(r_mi, r_mo, a0, a1, y_w0, y_w1, P.Z_ARCH_C),
                annulus_arc_xz(
                    r_ci, r_co, max(181.5, a0 - 1.0), min(358.5, a1 + 1.0), y_c0, y_c1, P.Z_ARCH_C
                ),
            )
        )
    z0, z1 = P.TRUNK_Z0, P.TRUNK_Z1
    h, zc = z1 - z0, 0.5 * (z1 + z0)
    trunks = (
        box(P.TRUNK_W, P.INLAY_T, h, 0.0, 0.5 * (y_m0 + y_m1), zc),
        box(P.TRUNK_W, abs(y_w1 - y_w0), h, 0.0, 0.5 * (y_w0 + y_w1), zc),
        box(P.TRUNK_W + 0.8, abs(y_c1 - y_c0), h, 0.0, 0.5 * (y_c0 + y_c1), zc),
    )
    columns = zip(*arcs, strict=True)
    return tuple(union([t, *col]) for t, col in zip(trunks, columns, strict=True))


def _candle_bay(body: Manifold, x, z_floor, z_top, back: bool) -> Manifold:
    """Cut one candle stack: bayonet socket, light funnel and pixel collar."""
    depth = (z_top - z_floor) + 0.8
    body -= cyl_z(P.NECK_R, P.NECK_R, depth, x, 0.0, z_floor)
    body -= cyl_z(P.NECK_R, P.NECK_R + 0.5, 0.6, x, 0.0, z_top - 0.5)  # mouth chamfer
    body -= box(2.0 * P.BAYO_SLOT_R, P.BAYO_SLOT_W, depth, x, 0.0, 0.5 * (z_floor + z_top) + 0.2)
    body -= cyl_z(P.BAYO_SLOT_R, P.BAYO_SLOT_R, P.BAYO_GROOVE_H, x, 0.0, z_floor)  # twist undercut
    body -= cyl_z(P.THROAT_R, P.THROAT_R, (z_floor - P.WELL_Z0) + 0.6, x, 0.0, P.WELL_Z0 - 0.1)

    # Pixel collar. The front half gets extra room so closing the shell does not
    # squeeze the rubber pixels; the back half sets their position.
    extra = 0.0 if back else P.FRONT_COLLAR_EXTRA
    r_neck, r_flange = P.PIXEL_NECK_R + extra, P.PIXEL_FLANGE_R + extra
    h_groove = (P.FLANGE_Z1 - P.FLANGE_Z0) if back else (P.FLANGE_Z1 - P.FLANGE_Z0 + 0.35)
    z_groove = P.FLANGE_Z0 if back else (P.FLANGE_Z0 - 0.175)
    h_neck = (P.SHELF_Z1 - P.SHELF_Z0) + 0.6
    ys = (0.0,) if back else (0.0, -P.FRONT_COLLAR_SHIFT)
    for y in ys:
        body -= cyl_z(r_neck, r_neck, h_neck, x, y, P.SHELF_Z0 - 0.3)
        body -= cyl_z(r_flange, r_flange, h_groove, x, y, z_groove)
    if back:  # open the collar toward the parting plane so pixels drop in
        z_mid = 0.5 * (P.SHELF_Z0 + P.SHELF_Z1)
        body -= box(2.0 * P.PIXEL_NECK_R + 0.08, 6.2, h_neck, x, -3.1, z_mid)
        body -= box(
            2.0 * P.PIXEL_FLANGE_R + 0.08,
            6.2,
            P.FLANGE_Z1 - P.FLANGE_Z0,
            x,
            -3.1,
            0.5 * (P.FLANGE_Z0 + P.FLANGE_Z1),
        )
    return body


def candle_bays(body: Manifold, back: bool) -> Manifold:
    """Cut all nine candle stacks; the shamash socket sits at the raised cup."""
    for i, x in enumerate(P.CANDLE_XS):
        z_top = P.Z_SHAMASH_TOP if i == P.SHAMASH else P.Z_BODY_TOP
        body = _candle_bay(body, x, z_top - P.SOCKET_DEPTH, z_top, back)
    return body


def lug(r_base, r_tip, depth, y_start, cx, cz, ribs: bool) -> Manifold:
    """Tapered pin along -Y from y_start; optional three crush ribs for a press fit."""
    pin = Manifold.cylinder(depth, r_base, r_tip, circular_segments=48)
    if ribs:  # ribs peak 0.08 mm beyond the socket radius
        for deg in (0.0, 120.0, 240.0):
            a = np.deg2rad(deg)
            rx, ry = (r_base - 0.04) * np.cos(a), (r_base - 0.04) * np.sin(a)
            rib = Manifold.cylinder(depth - 1.2, 0.22, 0.10, circular_segments=16)
            pin = pin + rib.translate([rx, ry, 0.0])
    return pin.rotate([90, 0, 0]).translate([cx, y_start, cz])
