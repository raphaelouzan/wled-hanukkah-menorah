"""Small parts: flame vessel, base hatches and the optional candle tray."""

import manifold3d as m3d
import numpy as np

from . import params as P
from .primitives import box, cyl_z, ellipse_prism, hull, revolve, rounded_rect, slab, union

Manifold = m3d.Manifold


def flame_vessel(wall: float = 0.55) -> Manifold:
    """Hollow flame with a bayonet neck, standing on Z = 0.

    The neck (Z 0 to 5.8) is a two-perimeter collar; above Z 7.0 the wall thins
    from `wall` to 0.43 mm at the tip so it prints as a single perimeter.
    """
    r_neck, r_tip, z_dome, peak_wall = 8.80, 1.48, 40.92, 0.43
    outer = [(8.30, 0.0), (r_neck, 0.55), (r_neck, 5.80), (r_neck, 7.0)]
    for t in np.linspace(0.0, 1.0, 72)[1:]:
        z = 7.0 + (z_dome - 7.0) * t
        r_b = r_neck + (9.0 - r_neck) * min(1.0, t / 0.08)
        bulge = 5.6 * (np.sin(np.pi * (t**0.78)) ** 1.15) * ((1.0 - t) ** 0.55)
        outer.append((float(r_tip + (r_b - r_tip) * ((1.0 - t) ** 1.15) + bulge), float(z)))
    dome = np.linspace(0.0, np.pi / 2.0, 24)[1:]
    last = len(dome) - 1
    outer += [
        (0.0 if i == last else float(r_tip * np.cos(a)), float(z_dome + r_tip * np.sin(a)))
        for i, a in enumerate(dome)
    ]

    r_in = r_tip - peak_wall
    inner = [
        (0.0 if i == 0 else float(r_in * np.cos(a)), float(z_dome + r_in * np.sin(a)))
        for i, a in enumerate(reversed(dome))
    ]
    for r, z in reversed(outer):
        if z > z_dome + 1e-6 or z <= 0.55 + 1e-6:
            continue
        if z >= 7.0:  # visible flame: wall grades thinner toward the tip
            u = float(np.clip((z - 7.0) / (z_dome - 7.0), 0.0, 1.0))
            ri = r - (wall * (1.0 - u) + peak_wall * u)
        elif z >= 5.8:  # taper from the neck bore to the flame wall
            ri = 7.70 + ((r_neck - wall) - 7.70) * ((z - 5.8) / (7.0 - 5.8))
        else:
            ri = 7.70
        inner.append((float(ri), float(z)))
    inner += [(7.70, 0.55), (7.20, 0.0)]
    shell = revolve(outer + inner)

    ear = [(8.1, 0.45), (r_neck, 0.45), (P.BAYO_EAR_R, 1.35), (P.BAYO_EAR_R, 2.38), (9.9, 2.5)]
    ear_ring = revolve([*ear, (8.1, 2.50)])
    return shell + (ear_ring ^ box(24.0, 3.88, 4.0, 0.0, 0.0, 1.5))  # two opposed ears


def _hatch_foot(edge_w, edge_d) -> Manifold:
    """Chamfered 1 mm foot that sits flush with the pedestal underside."""
    return hull(
        slab(rounded_rect(144.0, 48.0, 9.5), 0.2),
        slab(rounded_rect(edge_w, edge_d, 9.8), 0.1).translate([0, 0, 0.95]),
    )


def _hatch_plug(clear) -> Manifold:
    w, d = P.HATCH_W - 2 * clear, P.HATCH_D - 2 * clear
    return slab(rounded_rect(w, d, 9.8), P.HATCH_T).translate([0, 0, P.Z_PED_BOT])


def hatch_tpu() -> Manifold:
    """Press-fit TPU hatch with six retention beads."""
    plug = _hatch_plug(P.HATCH_CLEAR_TPU)
    for bx in (-42.0, 0.0, +42.0):
        for sy in (-1, 1):
            plug = plug + cyl_z(0.9, 0.9, 1.5, bx, sy * (24.8 - 0.48), P.Z_PED_BOT + 0.25, segs=24)
    return _hatch_foot(145.6, 49.6) + plug


def hatch_pla() -> Manifold:
    """Rigid hatch; four slots leave flexible beams that carry snap bumps."""
    hatch = _hatch_foot(145.56, 49.56) + _hatch_plug(P.HATCH_CLEAR_PLA)
    for bx in (-36.0, +36.0):
        for sy in (-1, 1):
            hatch -= box(22.0, 1.8, 5.0, bx, sy * (24.78 - 2.5), 1.5)
            bump = cyl_z(0.9, 0.9, 1.4, bx, sy * (24.78 - 0.48), P.Z_PED_BOT + 0.3, segs=24)
            hatch = hatch + bump
    return hatch


def _pointed_arch_x(length, width, h_wall, rise, cx, z0) -> Manifold:
    """Tunnel along X with a pointed (gabled) section, so its roof prints unsupported."""
    hy = width * 0.5
    cs = m3d.CrossSection(
        [[(-hy, 0.0), (+hy, 0.0), (+hy, h_wall), (0.0, h_wall + rise), (-hy, h_wall)]]
    )
    return (
        Manifold.extrude(cs, length)
        .translate([0.0, 0.0, -length * 0.5])
        .rotate([90, 0, 90])
        .translate([cx, 0.0, z0])
    )


def _cone(x, z_top, z0) -> tuple[Manifold, Manifold]:
    """(outer, bore) of one light cone: elliptical mouth over the strip, round collar on top."""
    clip = box(223.2, 17.10, 40.0, 0.0, 0.0, z0 + 19.0)
    s1_bot = ellipse_prism(12.2, 8.52, 0.15, x, 0.0, 178.10)
    s1_top = ellipse_prism(8.20, 7.40, 0.15, x, 0.0, 182.75)
    outer = (
        (ellipse_prism(12.2, 8.52, 2.55, x, 0.0, z0) ^ clip)
        + (hull(s1_bot, s1_top) ^ clip)
        + hull(s1_top, cyl_z(5.80, 5.80, 0.20, x, 0.0, 190.05, segs=48))
        + cyl_z(5.80, 5.80, z_top - 189.8, x, 0.0, 189.8, segs=48)
    )

    inner_clip = box(219.6, 16.0, 40.0, 0.0, 0.0, z0 + 19.0)
    b1_bot = ellipse_prism(11.25, 6.42, 0.20, x, 0.0, 177.95) ^ inner_clip
    b1_top = ellipse_prism(6.95, 6.05, 0.20, x, 0.0, 182.75)
    bore = (
        hull(b1_bot, b1_top)
        + hull(b1_top, cyl_z(4.60, 4.60, 0.30, x, 0.0, 190.00, segs=48))
        + cyl_z(4.60, 4.60, z_top - 189.7 + 0.5, x, 0.0, 189.7, segs=48)
    )
    return outer, bore


def candle_tray() -> Manifold:
    """Optional carrier for a straight SK6812 strip under the nine candles, assembled frame.

    Two rails and baffles straddle the strip; a cone over each candle funnels
    its LEDs into the light well above.
    """
    z0 = P.TRAY_Z0
    tray = box(223.2, 2.0, 6.9, 0.0, -7.50, z0 + 3.45) + box(223.2, 2.0, 6.9, 0.0, +7.50, z0 + 3.45)
    for dx in (-91.0, -65.0, -39.0, -13.0, +13.0, +39.0, +65.0, +91.0):
        tray += box(1.8, 16.96, 6.9, dx, 0.0, z0 + 3.45)
    ends = box(1.8, 16.96, 6.9, -110.7, 0.0, z0 + 3.45) + box(
        1.8, 16.96, 6.9, +110.7, 0.0, z0 + 3.45
    )
    tray += ends

    bores = []
    for i, x in enumerate(P.CANDLE_XS):
        outer, bore = _cone(x, 206.2 if i == P.SHAMASH else 194.2, z0)
        tray += outer
        bores.append(bore)

    tunnel = _pointed_arch_x(230.0, 12.92, 2.45, 7.60, 0.0, z0 - 0.10)  # strip channel
    boots = [_pointed_arch_x(14.0, 12.92, 5.00, 7.60, sx * 110.5, z0 - 0.10) for sx in (-1, +1)]
    return tray - tunnel - boots[0] - boots[1] - union(bores)


def candle_tray_print() -> Manifold:
    return candle_tray().translate([0.0, 0.0, -P.TRAY_Z0])
