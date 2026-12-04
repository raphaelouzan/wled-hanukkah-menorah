# WLED Hanukkah Menorah

<p align="center"><img src="docs/menorah.jpg" alt="The printed menorah lit for the eighth night: walnut body, glowing marble arches and nine flames" width="420"></p>

A 3D-printed Hanukkah menorah with backlit marble-effect arches and nine glowing flames, driven by a
single [WLED](https://kno.wled.ge) controller. Pick the night on your phone and the right candles light,
placed from the right with the shamash raised in the middle. An opening animation lights the
shamash, then kindles the candles newest first.

The body is a walnut-PLA shell with a 0.6 mm marble-PLA window fused into each face. One uncut 1 m
addressable strip threads through the arches behind those windows, and a short RGBW strip sits under
the flames. The parts snap and twist together, with no screws, glue or soldering.

## What's here

| Folder | Contents |
|---|---|
| [`models/`](models) | Printed STLs and a six-plate Bambu Studio project (X2D, 0.4 mm) |
| [`wled/`](wled) | Ready-made presets and the [setup guide](wled/SETUP.md) |
| [`cad/`](cad) | Parametric Python source that generates every STL, with tests against the printed parts |
| [`animation/`](animation) | Preset generator, the streamed show, and a browser preview (Node 18+, no dependencies) |
| [`docs/diagrams/`](docs/diagrams) | Wiring and threading maps (`current/`), plus earlier iterations (`design-history/`) |

## Build one

**Print** (no supports; about 12 h and 355 g in total):

| Plate | Parts | Filament |
|---|---|---|
| 1, 2 | Front and back halves with their 0.6 mm marble windows | Wood PLA + Marble PLA (multi-material) |
| 3 | Pedestal (sans or serif Hebrew) + base hatch | Wood PLA |
| 4 | 9 flames at 0.12 mm layers, 2 walls, 0% infill | White PLA |
| 5 | *Optional:* candle-strip light tray | White PLA |

The halves are 247 mm wide, so you need a 256 mm-class bed.

**Parts** (about $65):

| Part | Notes |
|---|---|
| ESP32 WLED controller with two level-shifted outputs | Built with a Gledopto GL-C-017WL-D |
| 1 m FCOB strip, WS2812B IC, 160 LEDs/m, 5 V | 5 mm wide is ideal; 10 mm fits. Used uncut |
| SK6812 RGBW strip, 144 LEDs/m, 5 V | Cut 32 LEDs. The presets are mapped for 144/m |
| 5 V supply, 3 A or more | |

**Wire and set up:** follow [`wled/SETUP.md`](wled/SETUP.md) for LED settings, presets, the address map
and the startup preset.

## Develop

```sh
# CAD: regenerate the STLs (Python 3.11+)
cd cad && pip install -e '.[test]' && python -m menorah_cad --out build/
MENORAH_GOLDEN_DIR=../models pytest

# Animation: preview, generate presets, stream (Node 18+)
cd animation && npm test && npm run preview
```

See [`cad/README.md`](cad/README.md) for the Hebrew fonts and [`animation/README.md`](animation/README.md)
for the address map and streaming.

## License

Code is [MIT](LICENSE). Models, diagrams and docs are [CC BY 4.0](LICENSE-MODELS.md): remix them and sell
prints freely, with credit.

חג אורים שמח
