# Menorah animation

Lighting for a 3D-printed walnut-and-marble Hanukkah menorah, driven by one
[WLED](https://kno.wled.ge) controller. It has three parts:

- **Native presets** that run on the controller by themselves: a hold for each night, plus an opening
  that lights the shamash and kindles the candles in order.
- **A streamed show** that a computer sends frame by frame over WLED's JSON API. A pump beats in the
  trunk. In the opening it speeds up until the shamash catches, then one pulse runs out along an arch to
  kindle each candle. Through the evening every beat flows out through the arches: arms under lit candles
  carry the full flow and keep their flames high, the others gather energy for the nights to come. The
  beat swells into surges about once a minute, and the colours drift through four palettes.
- **A browser preview** of that show, drawn to the menorah's real proportions.

Night *n* lights the *n* rightmost candles (as you face the menorah) plus the shamash. Candles are kindled
newest first: the leftmost of the night's candles, then moving right.

Requires Node 18 or newer. There are no dependencies.

## Preview

```sh
npm run preview          # then open http://localhost:8000/preview/
```

Choose a night and press **Light / Replay**. The page runs the same frame code that `menorah-stream`
sends to the controller. It is served from this computer and makes no other network requests.

## Generate presets

```sh
curl http://<controller>/json/eff > effects.json        # effect IDs differ between WLED builds
curl http://<controller>/presets.json > mine.json       # optional: keep your existing presets
node bin/presets.js effects.json mine.json > presets.json
```

Install `presets.json` with WLED → Config → Security & Updates → **Restore presets**. It refuses to
overwrite a preset of yours that sits on one of the IDs below.

| ID | Preset |
|---|---|
| 41–48 | Living Night 1–8, the default: an endless playlist of the calm hold (81–88) with a surge every 35–85 s. Calm: waves rise up the trunk and, in each mirrored arch, from its bottom up both arms. The shamash sits mid-strip, so one mirrored crown wave swells out from it to both ends, carrying the arches' palette and settling to candlelight. Solid segments layered on top keep unlit bowls at an ember and dividers dark |
| 81–88 · 91–94 | Calm Living holds · surge stages shared by every night: the trunk, then the arches, switch to Saw with a hot gold crest over a raised floor (WLED crossfades only effect changes, and a faster Running would jump), then the candles flare to a steady gold-white, then all settle |
| 30, 52–57, 31 | Opening for Night 1, Nights 2–7 and Night 8. Each ends on that night's Living hold |
| 11–18 | Classic Night 1–8, the alternative: Colorwaves across the body; the flames breathe, the shamash slowest |
| 21–29, 60–80 | Opening stages used by the openings |

To start with tonight's opening at power-on, set Config → LED Preferences → *Apply preset at boot* to that
night's opening.

## Stream the show

The Living holds run on the controller by themselves at full frame rate. The streamed show is an alternative
that needs a computer running. Select a Classic or Living preset in WLED (a Living stream plays over that night's Classic hold and restarts the Living playlist after), then run:

```sh
WLED_HOST=<controller> npm run stream -- --night 4 --play          # one performance
WLED_HOST=<controller> npm run stream -- --night 4 --minutes 30 --play
```

Without `--play` the show renders offline. Playback stops as soon as anyone changes the controller. When it
finishes, or on Ctrl-C, it restores the hold you started from. Each frame is one HTTP request, so the
frame rate depends on the controller: an ESP32 on Wi-Fi manages about 12 frames per second.

## Address map

| Output | Addresses | Strip |
|---|---|---|
| GPIO 16 | 0–9 dark inside the pedestal · 10–27 trunk and the innermost arch's left arm · 28–159 the other three arches (see `ARCHES` in `src/layout.js`) | FCOB WS2812B, GRB, 160 LEDs/m |
| GPIO 2 | 160–191 candles · 192 reserved, dark | SK6812 RGBW, 144 LEDs/m |

Candle pixels, counted from the rightmost candle (crown index 0 = address 160):

| Candle | 1st | 2nd | 3rd | 4th | Shamash | 5th | 6th | 7th | 8th |
|---|---|---|---|---|---|---|---|---|---|
| Crown index | 0–2 | 3–5 | 7–9 | 11–13 | 14–17 | 18–20 | 22–24 | 26–28 | 29–31 |

Indices 6, 10, 21 and 25 sit under the dividers and stay dark. If your strip is wired differently, edit
`src/layout.js`. It is the only place the map lives, including the measured arch ranges. Don't use WLED's bus *reverse* option on the candle
strip: with the reserved 33rd address it shifts every candle by one.

## Layout

```
src/layout.js     address map, which candles light each night, kindling order
src/geometry.js   where each body address sits on the menorah, and which arm feeds which candle
src/math.js       easing, blending and hash noise
src/palette.js    the sequence of palettes the evening drifts through
src/pump.js       the heartbeat: opening, kindling pulses, beats and surges
src/energy.js     light in the trunk and arches
src/flames.js     flame brightness, colour and lean per bowl
src/frame.js      one full frame for the controller (createShow)
src/holds.js      native WLED hold presets
src/openings.js   native WLED opening playlists
src/presets.js    preset IDs and the full set
src/wled.js       JSON-API streaming with ownership checks
bin/              menorah-presets, menorah-stream, menorah-preview
preview/          the browser preview
test/             node --test suites and fixtures
```

## Tests

```sh
npm test
```

The tests check the night-to-candle mapping and the kindling order, and that each arch arm rises to the
candle it feeds. They check that the pedestal, dividers and reserved address stay dark in every preset and
frame, that no arch goes dark during the show, and that every preset fits in WLED's 32 segments. They check that each opening ends on the right hold, and that streaming restores the hold
(against a fake controller). `test/fixtures/presets.json` is the verified preset set: any change to the
output shows up as a fixture diff.
