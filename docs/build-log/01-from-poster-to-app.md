# 01 — From a poster to a web app

**Dates:** 16–27 Nov 2026 · **Result:** relic v1.2 (then called *releak*)

## Goal

Combine my visual style (dark, "sacred surrealism" artwork) with telecommunications
concepts, using creative coding. Start with one motion poster, then turn the effects
into a tool anyone can use on their own artwork.

## How the work was split

- **Me:** concept, artwork (Photoshop), art direction, every visual decision, testing.
- **Claude:** writing the code from those decisions, explaining it, debugging.

## Steps

### 1. Prototype: DIVINE INTERFERENCE

A single poster built in p5.js: a military unit detects a celestial entity.
The artwork was prepared in Photoshop as separate layers (sky, hill, entity, soldiers)
so each one could get its own effect.

The key idea that came out of the prototype: **SNR (signal-to-noise ratio)** drives
everything. When the SNR is low the image breaks up; when it is high the image is clear.
The SNR follows a smooth curve over the loop, so the motion poster loops seamlessly.

```text
noise amplitude = max_drift × 10^(−SNR / 20)
```

### 2. From poster to tool

The poster's effects were turned into a general web app:

- import any PNG / JPG, each file becomes a layer
- one **effect per layer** (render mode), plus **modifiers** stacked on top
- **overlays** for the whole poster (halo, interference, grain)
- palette mapping, canvas sizes, motion presets
- export PNG, and MP4 rendered in the browser (WebCodecs + mp4-muxer)
- undo / redo, project files (`.json` with the images inside), built-in help

13 effects in total, each inspired by a telecom concept:

| Effect | Telecom idea |
|---|---|
| Particles | SNR, noise |
| SSTV | Slow-Scan TV, line-by-line reception |
| Waterfall | spectrum waterfall display |
| ASCII | teletype, data streams (hex, binary, Morse) |
| Constellation | QAM symbol constellation |
| Quantize | ADC bit depth |
| Radar | PPI radar sweep, phosphor decay |
| Multipath ghosting | multipath propagation |
| Packet loss | burst packet loss |
| Halo | antenna radiation pattern (array factor) |
| Interference | moiré / interference |
| Grain | thermal noise |

### 3. Tech stack

| Part | Choice | Why |
|---|---|---|
| Drawing | p5.js 1.11 (Canvas 2D) | simple, made for creative coding |
| Video export | WebCodecs (H.264) + mp4-muxer | MP4 straight from the browser, no server |
| Fonts | Space Grotesk, IBM Plex Mono, Barlow Condensed, Instrument Serif | bundled locally (OFL) |
| Backend | none | everything runs in the browser; images never leave the computer |

No build step and no npm: the app is plain HTML, CSS and JavaScript files.

### 4. Run it locally

```text
1. Open the relic folder in VS Code
2. Right-click index.html → "Open with Live Server"
3. The browser opens http://127.0.0.1:5500
```

Opening `index.html` by double-click does not work fully, because the browser blocks
`fetch()` of local files (the example project). A local web server is needed —
Live Server now, Nginx in a container later (stage 04).

## Problems I hit

| Problem | Cause | Fix |
|---|---|---|
| Exported video looked soft | H.264 uses 4:2:0 chroma subsampling; pure red edges blur | brighter peak colour preset ("Crimson sharp"), higher bitrate, pixel-snapped drawing |
| Packet loss effect ran at <1 fps | effect copied the canvas onto itself every block | take one snapshot per frame first |
| Halo hidden behind the entity | drawn with normal blending | additive ("lighter") blending on dark backgrounds |

## Result

A working app in one folder, first committed to GitHub on 27 Nov 2026 as *releak v1.2*.
