# menorah-cad

Parametric CAD for a 3D-printed LED Hanukkah menorah: a two-part arched body
with translucent face inlays, nine bayonet-locked flame vessels, and a pedestal
that houses the LED controller.

| Part | Notes |
|---|---|
| `front_shell`, `front_inlay` | Front half and its 0.6 mm inlay, printed together face down |
| `back_shell`, `back_inlay` | Back half: pixel bays, wire channels, alignment pins |
| `pedestal_serif`, `pedestal_sans` | Same pedestal, Hebrew deboss in Noto Serif or Noto Sans |
| `hatch_tpu`, `hatch_pla` | Base hatch: TPU press fit, or rigid PLA with flex beams |
| `flame_vessel` | Print nine |
| `candle_tray` | Optional carrier for a straight SK6812 strip |

All dimensions live in [`menorah_cad/params.py`](menorah_cad/params.py).

## Usage

```sh
pip install -e '.[test]'
python -m menorah_cad --out build/                       # all parts
python -m menorah_cad --out build/ --part flame_vessel   # one part
```

Each STL is checked before it is written: watertight, a valid volume, a single
body, and a footprint that fits a 256 mm bed (235.5 mm for the two-material
halves).

## Fonts

The pedestals need `NotoSerifHebrew-Bold.ttf` and `NotoSansHebrew-Bold.ttf`
(SIL Open Font License). They are looked up in `--font-dir`, then
`$MENORAH_FONT_DIR`, then `/usr/share/fonts/truetype/noto`.

The reference meshes were built with the fonts from Debian/Ubuntu
`fonts-noto-core` 20201225 (Serif 2.000, Sans 3.000). Other releases work
but change the letter outlines slightly, so the pedestal golden tests skip
unless those exact files are found.

Hebrew needs matplotlib 3.11 or later; older releases set the text
left-to-right.

## Tests

```sh
pytest
MENORAH_GOLDEN_DIR=/path/to/reference/stls pytest   # adds a symmetric-difference check
```

`tests/fixtures/golden.json` holds the volume, area, bounds and centroid of
each printed part. `tests/test_fit.py` checks the assembly: vessels drop in and
twist-lock, inlays and the tray clear the shells, press fits stay in range.
