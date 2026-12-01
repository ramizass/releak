# 02 — Interface v2 and the name *relic*

**Date:** 29–30 Nov 2026 · **Result:** relic v2.0

## Goal

The first interface looked like many AI-generated dark dashboards and was hard to
navigate. Redesign it so it is clear what you are editing at every moment.

## Steps

### 1. Explore directions

Three directions were mocked up first (instrument rack, classified dossier, radio
receiver), then a "Figma-like" direction: a wide canvas with pop-ups.

**Lesson:** putting *every* feature in a pop-up made the app confusing — settings you
change often should not be hidden behind clicks.

### 2. List every feature, group it by scope

| Scope | Features |
|---|---|
| Project | import, open / save project, undo / redo, help |
| Layers | list, show / hide, reorder, rename, duplicate, delete |
| One layer | effect, modifiers, position, scale, opacity, brightness, blend, palette mapping |
| Whole poster | size, background, palette, motion (loop, SNR range), overlays |
| Output | play / pause, timeline, PNG, MP4 |

### 3. Design one frame per feature in Figma

File: *releak — UI redesign*, page *v2 — per feature*, built from reusable components
(Slider, Toggle, Select, Section header, Layer row). Every frame has a short UX note.

Rules that came out of it:

- The right panel has two tabs that always say what you are editing:
  **Layer** (the selected layer) and **Canvas** (settings for every layer).
  Clicking empty canvas opens the Canvas tab.
- Pop-ups only for one-off choices: effect picker, palette, export, project menu, shortcuts.
- Plain sliders with typed values, not knobs.
- One sentence of help under each group ("Lower = noisier").
- Effects are chosen from tiles with a small picture and one sentence, not by name.

> Note: the Figma MCP connection on the free Starter plan allows 20 tool calls per
> month, so frames 4–9 were generated with a script run in the free *Scripter* plugin.

### 4. Build it in code

New and changed files:

```text
index.html             new layout: top bar, layers, canvas, inspector
css/app.css            new styling, bundled fonts
js/ui/controls.js      slider / toggle / select / colour / segmented controls
js/ui/thumbs.js        effect names, one-line descriptions, small SVG pictures
js/ui/popovers.js      effect picker, palette, export dialog, menus
js/ui/panels.js        layer list, inspector (Layer / Canvas tabs)
js/main.js             input handling, playback bar, keyboard shortcuts
js/splash.js           opening screen: the name fades in
fonts/                 woff2 files + LICENSE.txt
```

Tested in a headless browser (Playwright): import, effect picker, rename, drag reorder,
undo, PNG / MP4 export, save, new project — no console errors.

### 5. Rename: releak → relic

*Relic radiation* is the faint glow left over from the Big Bang, first detected in 1964
as noise in a radio antenna — every image in the app is a signal that survives the noise.

Changed: logo, splash, page title, help text, export file names (`relic_….mp4`),
project files (`.relic.json`). Old `.releak.json` files still open.

## Result

relic v2.0 with a new interface, screenshot and demo video in the main README.
