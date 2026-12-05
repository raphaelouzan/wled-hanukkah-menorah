# WLED setup for the walnut and marble menorah

Tested on WLED 0.15.4 (Gledopto build) running on a Gledopto GL-C-017WL-D. The presets use stock WLED effects only: Solid, Wipe, Colorwaves, Breathe, Candle Multi, Plasma and the audio-reactive DJ Light. No custom firmware is needed.

## 1. LED preferences (Config → LED Preferences)

| | Output 1: arches and trunk | Output 2: candles |
|---|---|---|
| LED type | WS281x | SK6812/WS2814 RGBW |
| Color order | GRB | GRB (the white channel is separate) |
| Data pin | GPIO 16 on the GL-C-017WL-D | GPIO 2 on the GL-C-017WL-D |
| Start | 0 | 160 |
| Length | 160 | 33 |
| LED current (power model) | 12 mA, or Custom 10–12 mA | 55 mA (typical) |
| Max current (per output) | 1500 mA | 800 mA (1000 mA at most) |

- **White management:** set to *None*. The presets send their own white values, which warm the natural-white LED up to candle color.
- **Current model:** WLED estimates current from a per-LED figure. The FCOB strip is rated about 8 W/m, roughly 10 mA per LED at full white. With the default 55 mA, WLED overestimates it about 5× and dims the arches for no reason.
- **Candle limit:** this one is set by heat, not by the supply. The LEDs sit right under thin PLA flames. If you raise it, run Night 8 for 30 minutes and touch the top bar: warm is fine, hot is not.
- **Supply:** use a 5 V supply rated 3 A or more with a barrel plug, and keep the two limits added together below what it can deliver. USB phone chargers and USB-to-DC cables sag under load: on the original menorah a 2.4 A one made the controller crash in a loop and lose its settings and presets.
- Other boards use different pins. Use whichever two outputs your board exposes.

## 2. Load the presets

Go to Config → Security & Updates → **Restore presets** and choose `wled/presets.json`.

This **replaces** any presets you already have. Back yours up first with *Backup presets* on the same page.

## 3. Choose the night

| Preset | Name |
|---|---|
| 41–48 | Living Night 1 … Living Night 8: the default look. Waves of colour rise up the trunk and from each arch's bottom up both arms; at the candles a slow swell spreads out from the shamash, carrying the arches' colour and settling to warm candlelight. Every 35–85 seconds the trunk surges: bright gold pulses rise up the trunk and spread through the arches, then the candles flare for a few seconds and everything settles back. Unlit bowls keep a faint ember. Each is a playlist that loops forever |
| 30 | Night 1 opening (plays the opening, then holds Living Night 1) |
| 52–57 | Night 2 … Night 7 openings (each plays the opening, then holds that night's Living preset) |
| 31 | Night 8 opening (plays the opening, then holds Living Night 8) |
| 11–18 | Classic Night 1 … Classic Night 8: the alternative look, with Colorwaves across the body and breathing flames |
| 81–88, 91–94 | The calm Living hold for each night, and the four surge stages the Living playlists use. Don't delete them. |
| 21–29, 60–80 | Opening frames used by the opening presets. Don't delete them. |
| 32 / 33 | Plasma: Classic Night 8 / Plasma: Living Flames |
| 9 | DJ Light (audio-reactive, needs a WLED build with the AudioReactive usermod and a mic) |

Each opening lights the shamash first, then kindles the newest (leftmost) candle and moves right, as candles are lit by hand, then settles into that night's Living preset.

**Startup preset:** Config → LED Preferences → *Apply preset at boot*. Change it each evening to that night's opening (30, 52–57, 31) or hold, or set it to 0 so the menorah starts with its last state. If you leave it on Night 8, the menorah will show eight candles whenever it powers on.

A master brightness of about 128–190 looks best in a living room. At full brightness the current limiter takes over and dims everything on its own.

## 4. Address map (if your strip runs differently)

**Output 1 (FCOB, 160 addresses)**

- 0–9: inside the pedestal, kept dark
- 10–27: up the trunk and into the innermost arch's left arm
- 28–54: 2nd arch, left to right · 55–62: across to the 3rd arch
- 63–96: 3rd arch, right to left · 97–151: outer arch, left to right · 152–159: end of the strip

Each arch range is centred on that arch's bottom, which is what lets Living's waves rise evenly up both arms. These were measured on the original menorah with test patterns. If your strip sits differently, light one range at a time and adjust `ARCHES` in `animation/src/layout.js`.

If more or less of your strip ends up in the pedestal, change where segment 0 ends and where segment 1 starts in each preset.

**Output 2 (RGBW crown, addresses 160–192)**

Crown LED 0, the strip's input end, sits under the **rightmost** candle as you face the front (the מעוז צור side). The numbers run right to left:

| Candle, from the right as you face it | 1st (Night 1) | 2nd | 3rd | 4th | Shamash | 5th | 6th | 7th | 8th (leftmost) |
|---|---|---|---|---|---|---|---|---|---|
| Crown LEDs | 0–2 | 3–5 | 7–9 | 11–13 | 14–17 | 18–20 | 22–24 | 26–28 | 29–31 |

Crown LEDs 6, 10, 21 and 25 sit under the dividers between candles, and 32 is a spare. All five stay dark. To get the WLED address, add 160 to the crown LED number.

Night *n* lights the *n* candles on the right, as you face the menorah, plus the shamash. That is how the candles are placed. The opening animation kindles the newest (leftmost) candle first, as is traditional.
