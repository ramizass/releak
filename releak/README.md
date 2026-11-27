# releak — signal effects for artwork (v1.2)

![releak screenshot](docs/screenshot.jpg)
▶ [Watch the demo](docs/releak-demo.mp4)

releak turns layered artwork into signal-driven motion posters, using ideas from
telecommunications: SNR, SSTV, radar phosphor, spectrum waterfalls, QAM, multipath.

**The name.** *Relic radiation* is the faint glow left over from the Big Bang, first
found in 1964 as stubborn noise in a Bell Labs radio antenna. *Spectral leakage* is
signal energy spilling where it shouldn't be. releak sits between the two: images
that leak back out of the noise.

Import images, give each layer its own effect, export PNG or MP4. No coding needed.

## How to run (Windows + VS Code)

1. VS Code → **File → Open Folder** → select the `releak` folder.
2. Right-click `index.html` → **Open with Live Server** (extension by Ritwick Dey).
3. Use **Chrome or Edge** (needed for MP4 export).

> Don't double-click `index.html` (a `file://` address): the browser blocks reading
> image pixels from local files and the effects won't work.

## Workflow

1. **Import** — drop PNG / JPG files anywhere on the page, or click *Import images*.
   Each file becomes a layer. Transparent PNGs work best (one element per file).
2. **Arrange** — in the left list: show/hide, ↑ ↓ to reorder (top = front), × to delete.
   Click a layer on the canvas to select it, drag to move it.
3. **Edit the layer** (right panel, top): position, scale, opacity, brightness,
   *Map to palette* (on = recolor with the palette, off = keep original colors),
   *Invert* (swap dark and light, for artwork made on white),
   *Black → transparent* (dark pixels become see-through, so artwork made on black
   works on any background color) and *Blend* (Normal, Screen, Multiply, Add, …).
4. **Render mode** — each layer picks one:
   - *Plain*: the image as is.
   - *Particles / SNR*: the layer becomes a particle signal that breaks up and resolves.
   - *SSTV scan*: the layer is received line by line, like Slow-Scan TV over radio.
     Fresh lines glow then fade; sync jitter and slant grow when the SNR is low.
   - *Waterfall*: the layer hidden in a radio spectrum display; the noise floor
     streams downward while the image stays as a steady carrier.
   - *ASCII / teletype*: characters by brightness (Density) or as a data stream
     (Hex, Binary, Morse, Telemetry). Low SNR → faster flicker and bit errors.
   - *Constellation (QAM)*: a grid of symbol dots sized by brightness (like halftone);
     low SNR scatters noisy symbols around each point.
   - *Quantization (ADC)*: fewer bits = fewer tones, with Bayer or error-diffusion
     dithering. The bit depth follows the SNR, so the image snaps between resolutions.
   - *Radar sweep (PPI)*: a rotating beam lights the layer, which fades behind it like
     radar phosphor. Range rings and beam line optional; clutter appears at low SNR.
   Grid modes have *Auto level*: stretches dim artwork so its brightest parts reach full color.
   **Modifiers** (stackable, below the render mode):
   - *Multipath ghosting*: faint delayed copies, like reflected TV signals.
     They get stronger and drift further at low SNR (*SNR link*).
   - *Packet loss*: missing, smeared or misplaced blocks, in bursts like real networks.
     Only appears when the SNR drops, so a clear signal stays clean.
5. **Global settings** (right panel, below):
   - *Canvas*: 4:5, 1:1, 9:16, 16:9, and the background: palette shadow, a custom
     color, or transparent (PNG keeps transparency; MP4 uses the shadow color).
   - *Signal*: SNR min/max and loop length, shared by every effect so they move together.
   - *Palette*: shadow → mid → high → peak, with presets. A brighter *Peak* keeps
     highlights sharp after video compression.
   - *Overlays*: Halo (antenna radiation pattern), Interference / moiré (two wave
     sources, as line rings or fringes) and Grain, behind or in front of layers.
6. **Export** — PNG (1× or 2×) and MP4 (1× or 2×, 1–4 seamless loops).
7. **Save project** — downloads a `.releak.json` file with all settings *and* the images.
   Open it later with *Open project* or by dropping it onto the page.

## Demo

`projects/divine-interference.releak.json` rebuilds DIVINE INTERFERENCE. Open it with
*Open example project* (left panel or the ? window). Projects from earlier versions
(`.techdes.json`, `.afterglow.json`) open normally.
Click *Open project* and select it.

## Panel tips

- **Undo / redo**: ↶ ↷ in the top bar, or Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y).
- **?** opens help: quick start, shortcuts, the idea behind the name.
- **Motion** (Signal section): *Low motion* for a living poster, *Experimental* for more movement.
- The tab warns you before closing if there are unsaved changes.

- Click any section title to fold it away; *reset* (right of the title) restores defaults.
- ⧉ in the layer list duplicates a layer with all its settings.
- *Preview: half* in the top bar makes the preview faster on slow laptops.
  Exports are always rendered at full quality.

## Keyboard

| Key | Action |
|---|---|
| Space | pause / play |
| ← / → | step one frame (while paused) |
| S | save PNG |
| R | record MP4 |
| Ctrl + Z | undo |
| Ctrl + Shift + Z / Ctrl + Y | redo |
| ? | help |

## File structure

```
index.html              page layout
css/app.css             styling
js/state.js             the project data (canvas, palette, signal, layers)
js/color.js             palette ramp + layer tinting
js/layers.js            create / move / fit layers
js/renderer.js          draws one frame (same code for preview and export)
js/effects/registry.js  where effects register; shared SNR signal
js/effects/plain.js     render mode: Plain
js/effects/particles.js render mode: Particles / SNR
js/effects/sstv.js      render mode: SSTV scan
js/effects/waterfall.js render mode: Waterfall
js/effects/ascii.js     render mode: ASCII / teletype
js/effects/constellation.js  render mode: Constellation (QAM)
js/effects/quantize.js  render mode: Quantization (ADC)
js/effects/radar.js     render mode: Radar sweep (PPI)
js/effects/packetloss.js modifier: Packet loss
js/effects/interference.js overlay: Interference / moiré
js/effects/ghosting.js  modifier: Multipath ghosting
js/effects/halo.js      overlay: Halo
js/effects/grain.js     overlay: Grain
js/io.js                import images, save / open projects
js/export.js            PNG + MP4 export
js/ui/controls.js       slider / select / color helpers
js/ui/panels.js         layer list, inspector, global panel
js/history.js           undo / redo
js/ui/help.js           help window, small-screen notice
js/splash.js            opening screen
js/main.js              app start, mouse, keyboard, drag & drop
libs/                   p5.js 1.11.13, mp4-muxer 5.2.2 (MIT)
projects/               example projects
```

Adding an effect = one new file in `js/effects/` that calls `Effects.registerMode(...)`,
`Effects.registerModifier(...)` or `Effects.registerOverlay(...)` with a params list; the panel builds its sliders automatically.

## Effects overview

| Kind | Effects |
|---|---|
| Render modes (one per layer) | Plain, Particles / SNR, SSTV scan, Waterfall, ASCII / teletype, Constellation (QAM), Quantization (ADC), Radar sweep (PPI) |
| Modifiers (stackable per layer) | Multipath ghosting, Packet loss |
| Overlays (global) | Halo, Interference / moiré, Grain |

## Known limits

- Particles always use the palette colors (even when *Map to palette* is off).
- Very large images (above ~4000 px) make sampling and tinting slower.
- Many heavy effects at once can slow the preview; exports stay smooth.
