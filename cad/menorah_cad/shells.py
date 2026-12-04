"""Front and back halves of the body, each a shell plus a face inlay.

Cuts that open onto the parting plane extend 0.6 mm past it (centre offset
0.3 mm) so the boolean never meets coplanar faces.
"""

import manifold3d as m3d

from . import params as P
from .body import candle_bays, inlay_cuts, lug, rim_channel, silhouette
from .primitives import box, hull

Manifold = m3d.Manifold

_SPAN_X = 238.0  # length of the pixel wire chamber across the top bar
_KNUCKLE_Y0 = -12.4  # deeper wire pocket at each candle


def front_half() -> tuple[Manifold, Manifold]:
    """Front (shell, inlay) in the assembled frame."""
    shell = silhouette(P.Y_FRONT, P.Y_SPLIT)
    inlay, window, cavity = inlay_cuts(P.Y_FRONT, front=True)
    shell = shell - window - cavity
    inlay = inlay ^ window
    ys = P.Y_SPLIT

    # Flared groove for the back half's deck tongue.
    g_open = box(216.8, 0.1, P.TG_GROOVE_H + 3.6, 0.0, ys + 0.05, P.Z_TG_C)
    g_mid = box(216.8, 0.1, P.TG_GROOVE_H + 0.20, 0.0, ys - 1.45, P.Z_TG_C)
    g_bot = box(216.8, 0.1, P.TG_GROOVE_H + 0.20, 0.0, ys - (P.TG_GROOVE_D + 0.25), P.Z_TG_C)
    shell -= hull(g_open, g_mid) + hull(g_mid, g_bot)

    # Wire chamber relief across the top bar, deeper pockets at each candle,
    # and taller turnaround pockets at both ends.
    y0 = P.FRONT_CHAMBER_Y0
    h = (P.CHAMBER_Z1 + 0.1) - P.CHAMBER_Z0
    zc = 0.5 * (P.CHAMBER_Z0 + P.CHAMBER_Z1 + 0.1)
    shell -= box(_SPAN_X, (ys - y0) + 0.6, h, 0.0, 0.5 * (y0 + ys) + 0.3, zc)
    for x in P.CANDLE_XS:
        shell -= box(10.0, (ys - _KNUCKLE_Y0) + 0.6, h, x, 0.5 * (_KNUCKLE_Y0 + ys) + 0.3, zc)
    for sx in (-1.0, +1.0):
        shell -= box(8.0, (ys - y0) + 0.6, 22.0, sx * 116.5, 0.5 * (y0 + ys) + 0.3, 186.5)

    # Reliefs matching the back half's jumper notches, rim channel and neck exit.
    for x1, x2 in P.JUMPER_SPANS:
        shell -= box(
            abs(x2 - x1) + 0.6,
            5.5 + 0.6,
            6.3,
            0.5 * (x1 + x2),
            ys - 2.75 + 0.3,
            P.Z_DECK_BOT - 3.35,
        )
    shell -= rim_channel(-11.0, ys + 0.5)
    for sx in (-1.0, +1.0):
        shell -= box(14.0, 6.0, 9.5, sx * P.RIM_JOIN_X, -8.0, 180.25)
    z_exit0 = P.Z_BODY_BOT - 1.0
    shell -= box(
        P.NECK_EXIT_W,
        5.0 + 0.6,
        P.NECK_EXIT_Z1 - z_exit0,
        0.0,
        ys - 2.5 + 0.3,
        0.5 * (P.NECK_EXIT_Z1 + z_exit0),
    )

    shell = candle_bays(shell, back=False)

    # Lug sockets with a 45-degree lead-in funnel.
    for lx, lz in P.LUG_POS:
        shell -= lug(P.LUG_SOCKET_R, 1.85, 5.0, ys + 0.1, lx, lz, ribs=False)
        shell -= (
            Manifold.cylinder(0.95, P.LUG_SOCKET_R + 0.85, P.LUG_SOCKET_R, circular_segments=48)
            .rotate([90, 0, 0])
            .translate([lx, ys + 0.15, lz])
        )
    return shell, inlay


def back_half() -> tuple[Manifold, Manifold]:
    """Back (shell, inlay) in the assembled frame."""
    shell = silhouette(P.Y_SPLIT, P.Y_BACK)
    inlay, window, cavity = inlay_cuts(P.Y_BACK, front=False)
    shell = shell - window - cavity
    inlay = inlay ^ window
    ys = P.Y_SPLIT

    # Jumper notches through the arch ribs, hidden behind the deck.
    for x1, x2 in P.JUMPER_SPANS:
        shell -= box(
            abs(x2 - x1),
            (P.Y_LED_BACK - (ys - 0.5)),
            6.0,
            0.5 * (x1 + x2),
            0.5 * (ys - 0.5 + P.Y_LED_BACK),
            P.Z_DECK_BOT - 3.5,
        )

    # Rim channel, with doorways into the pixel wire chamber.
    depth = P.RIM_Y1 - (ys - 0.5)
    yc = 0.5 * (ys - 0.5 + P.RIM_Y1)
    shell -= (
        rim_channel(ys - 0.5, P.RIM_Y1)
        + box(14.0, depth, 9.5, -P.RIM_JOIN_X, yc, 180.25)
        + box(14.0, depth, 9.5, +P.RIM_JOIN_X, yc, 180.25)
    )

    # Cable exit through the tenon, sized for a 4-pin JST-SM plug.
    z_exit0 = P.Z_BODY_BOT - 1.0
    shell -= box(
        P.NECK_EXIT_W,
        (9.0 - (ys - 0.5)),
        P.NECK_EXIT_Z1 - z_exit0,
        0.0,
        0.5 * (ys - 0.5 + 9.0),
        0.5 * (P.NECK_EXIT_Z1 + z_exit0),
    )

    # Deck tongue, tapered at its root so it prints without support face-down.
    t_root = box(214.0, 0.1, P.TG_TONGUE_H + 3.2, 0.0, ys + 0.05, P.Z_TG_C)
    t_mid = box(214.0, 0.1, P.TG_TONGUE_H, 0.0, ys - 1.35, P.Z_TG_C)
    t_tip = box(214.0, 0.1, P.TG_TONGUE_H - 0.7, 0.0, ys - P.TG_TONGUE_D, P.Z_TG_C)
    shell = shell + (hull(t_root, t_mid) + hull(t_mid, t_tip))

    for lx, lz in P.LUG_POS:
        shell = shell + lug(P.LUG_PIN_R, 1.75, 4.4, ys + 0.5, lx, lz, ribs=True)

    # Pixel pockets and the wire chamber that links them.
    d = (P.CHAMBER_Y1 - ys) + 0.6
    yc = 0.5 * (ys + P.CHAMBER_Y1) - 0.3
    for x in P.CANDLE_XS:
        shell -= box(
            P.POCKET_W_X, d, P.CHAMBER_Z1 - P.CHAMBER_Z0, x, yc, 0.5 * (P.CHAMBER_Z0 + P.CHAMBER_Z1)
        )
    shell -= box(236.0, d, 7.5, 0.0, yc, P.CHAMBER_Z0 + 3.75)

    shell = candle_bays(shell, back=True)
    return shell, inlay


def _lay_flat(shell: Manifold, inlay: Manifold, tilt: float) -> tuple[Manifold, Manifold]:
    """Tip a half onto its outer face, turn it 90 degrees about Z to fit the
    dual-nozzle zone, and centre both parts on the shell's footprint from Z = 0."""
    posed = [m.rotate([tilt, 0, 0]).rotate([0, 0, 90]) for m in (shell, inlay)]
    lo, hi = posed[0].bounding_box()[:3], posed[0].bounding_box()[3:]
    shift = [-0.5 * (lo[0] + hi[0]), -0.5 * (lo[1] + hi[1]), -lo[2]]
    return tuple(m.translate(shift) for m in posed)


def front_print() -> tuple[Manifold, Manifold]:
    return _lay_flat(*front_half(), tilt=90)


def back_print() -> tuple[Manifold, Manifold]:
    return _lay_flat(*back_half(), tilt=-90)
