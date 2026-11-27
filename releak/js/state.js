// =====================================================================
// state.js — the whole project lives in one object: State.
// Everything the user changes (canvas, palette, signal, overlays, layers)
// is stored here. Saving a project = writing this object to a .json file.
// =====================================================================

const CANVAS_PRESETS = {
  '4:5 — 1080 × 1350':  [1080, 1350],
  '1:1 — 1080 × 1080':  [1080, 1080],
  '9:16 — 1080 × 1920': [1080, 1920],
  '16:9 — 1920 × 1080': [1920, 1080],
};

const PALETTE_PRESETS = {
  'Crimson':       { shadow: '#000000', mid: '#A40000', high: '#D20000', peak: '#D20000' },
  'Crimson sharp': { shadow: '#000000', mid: '#A40000', high: '#D20000', peak: '#FF4630' },
  'Navy ivory':    { shadow: '#05070D', mid: '#24365C', high: '#8FA6C9', peak: '#EDE6D3' },
  'Mono':          { shadow: '#000000', mid: '#6E6E6E', high: '#CFCFCF', peak: '#FFFFFF' },
};

const State = {
  version: 1,

  canvas: { w: 1080, h: 1350 },

  // Canvas background:
  //   'palette'     = the palette's shadow color (default)
  //   'custom'      = any color you pick
  //   'transparent' = no background (PNG keeps transparency; MP4 can't, it uses the shadow color)
  background: { mode: 'palette', color: '#000000' },

  // 4-stop color ramp: dark → mid → high → peak (brightest highlights)
  palette: { ...PALETTE_PRESETS['Crimson'] },

  // The "signal" is shared by every layer and overlay, so they move together
  signal: {
    fps: 30,
    loopSeconds: 8,      // one full cycle; the loop is seamless
    snrMin: 3,           // dB, weakest point of the loop
    snrMax: 24,          // dB, clearest point of the loop
  },

  // Global overlays: { key: { enabled, ...params } }, filled from the registry
  overlays: {},

  // Layers: index 0 = bottom, last = top
  layers: [],
  selectedId: null,

  // Runtime only (not saved)
  frame: 0,
  playing: true,
};

function loopFrames() {
  return Math.max(1, Math.round(State.signal.loopSeconds * State.signal.fps));
}

function selectedLayer() {
  return State.layers.find((l) => l.id === State.selectedId) || null;
}
