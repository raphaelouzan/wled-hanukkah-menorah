"""Dimensions of the menorah, in millimetres.

Assembled frame: X runs along the candle row, Y from the front face (negative)
to the back face (positive), Z up from the table. The body is split into a
front and a back half at Y = Y_SPLIT.
"""

import numpy as np

# --- Print-fit clearances -------------------------------------------------
INLAY_T = 0.60  # translucent face inlay: three 0.20 mm layers
TG_SLIP = 0.15  # deck tongue-and-groove, per side
VESSEL_CLEAR = 0.12  # bayonet socket bore over the 18.0 mm vessel neck, radial
MORTISE_CLEAR = 0.20  # pedestal mortise over the body tenon, per side
HATCH_CLEAR_TPU = 0.20  # base hatch inset in its pocket, per side
HATCH_CLEAR_PLA = 0.22

# --- Body envelope ----------------------------------------------------------
R_OUTER = 123.4  # outer arch radius
Y_FRONT = -14.0
Y_SPLIT = -5.5  # parting plane between front and back halves
Y_BACK = +14.0
Y_LED_BACK = +5.2  # rear wall of the LED strip cavity

# --- Vertical stack ---------------------------------------------------------
Z_PED_BOT = 1.0
Z_PED_TOP = 48.0
Z_BODY_BOT = 33.0  # bottom of the tenon, 15 mm inside the pedestal
Z_ARCH_C = 171.0  # common centre of the arches
Z_BODY_TOP = 208.5
Z_SHAMASH_TOP = 220.5  # raised centre cup
Z_SOCKET_BOT = 201.5
SOCKET_DEPTH = Z_BODY_TOP - Z_SOCKET_BOT  # 7.0

# --- Candles and arches -----------------------------------------------------
PITCH = 26.0
CANDLE_XS = tuple(i * PITCH for i in range(-4, 5))
SHAMASH = 4  # index of the centre candle
ARCH_R_IN = (17.0, 43.0, 69.0, 95.0)  # LED cavity bands
ARCH_R_OUT = (35.3, 61.3, 87.3, 113.3)
INLAY_R_IN = (17.5, 43.5, 69.5, 95.5)  # visible inlay bands
INLAY_R_OUT = (34.8, 60.8, 86.8, 112.8)
TRUNK_Z0, TRUNK_Z1 = 58.5, 167.5  # vertical centre stem
TRUNK_W = 16.8

# --- Tenon (bottom of the body, sits in the pedestal mortise) ---------------
TENON_HALF_W = 28.0
TENON_D = 28.0

# --- Wire routing -----------------------------------------------------------
RIM_R_IN, RIM_R_OUT = 115.3, 120.8  # curved channel inside the outer rim
RIM_Y1 = +6.0  # channel depth into the back half
RIM_Z_TOP = 185.0
RIM_JOIN_X = 114.0  # doorways from the rim channel into the pixel chamber
# Notches through the arch ribs for strip jumpers, as (x_left, x_right).
JUMPER_SPANS = (
    (-18.5, -8.0),
    (+8.0, +18.5),
    (-44.5, -34.0),
    (+34.0, +44.5),
    (-70.5, -60.0),
    (+60.0, +70.5),
    (-96.5, -86.0),
    (+86.0, +96.5),
)
NECK_EXIT_W = 19.0  # cable exit through the tenon
NECK_EXIT_Z1 = 59.5

# --- Deck tongue and groove (seals the LED cavity from the pixel chamber) ---
Z_DECK_BOT = 171.0
Z_TG_C = 173.25
TG_GROOVE_H = 2.2
TG_GROOVE_D = 2.2
TG_TONGUE_H = TG_GROOVE_H - 2.0 * TG_SLIP
TG_TONGUE_D = 1.95

# --- Pixel bays (Adafruit #738 pixels, one per candle) ----------------------
CHAMBER_Z0, CHAMBER_Z1 = 175.5, 190.5  # wire chamber below the collars
CHAMBER_Y1 = +9.5
FRONT_CHAMBER_Y0 = -11.8  # matching relief in the front half
POCKET_W_X = 17.4
SHELF_Z0, SHELF_Z1 = 190.5, 194.5  # collar jaws
FLANGE_Z0, FLANGE_Z1 = 191.4, 193.6  # flange groove between the jaws
PIXEL_NECK_R = 6.05
PIXEL_FLANGE_R = 7.40
FRONT_COLLAR_EXTRA = 0.45  # extra radial room in the front-half collar
FRONT_COLLAR_SHIFT = 1.45  # front-half collar elongated toward -Y
WELL_Z0 = 194.5  # light funnel from pixel to socket

# --- Bayonet socket and vessel ----------------------------------------------
NECK_R = 9.0 + VESSEL_CLEAR
THROAT_R = 8.00
BAYO_EAR_R = 10.20  # vessel ear tip radius
BAYO_SLOT_R = 10.55  # socket keyway and locking undercut radius
BAYO_SLOT_W = 4.80
BAYO_GROOVE_H = 3.00

# --- Alignment lugs (pins on the back half, sockets in the front half) -----
_MID = np.deg2rad(48)
LUG_POS = (
    (-91.0, 198.0),
    (-39.0, 198.0),
    (+39.0, 198.0),
    (+91.0, 198.0),
    (-91.15 * np.sin(_MID), Z_ARCH_C - 91.15 * np.cos(_MID)),
    (+91.15 * np.sin(_MID), Z_ARCH_C - 91.15 * np.cos(_MID)),
)
LUG_PIN_R = 2.15
LUG_SOCKET_R = 2.25

# --- Pedestal -------------------------------------------------------------
MORTISE_W = 2.0 * TENON_HALF_W + 2.0 * MORTISE_CLEAR
MORTISE_D = TENON_D + 2.0 * MORTISE_CLEAR
BAY_W, BAY_D, BAY_R = 138.0, 48.0, 4.0  # controller bay floor
HATCH_W, HATCH_D, HATCH_R = 146.0, 50.0, 10.0  # base hatch pocket
HATCH_T = 2.0
LETTER_DEPTH = 1.25  # deboss depth
LETTER_H_SERIF = 12.2
LETTER_H_SANS = 11.8
TEXT_FRONT = "מעוז צור"
TEXT_BACK = "אור חדש"

# --- Candle tray (optional SK6812 strip carrier) ----------------------------
TRAY_Z0 = 175.70  # tray underside in the assembled frame
