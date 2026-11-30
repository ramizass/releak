// =====================================================================
// effects/registry.js — every effect registers itself here.
//
// Three kinds of effects:
//   modes      one per layer   (Plain, Particles/SNR, … more in later stages)
//   modifiers  stackable per layer (added in stage 2)
//   overlays   global, drawn behind or in front of all layers (Halo, Grain, …)
//
// Each effect declares a "params" schema. The UI reads the schema and
// builds the sliders automatically, so adding an effect = one new file.
//
// Schema entry examples:
//   size:  { label: 'Size', type: 'range', min: 0.5, max: 4, step: 0.1, default: 1.6 }
//   shape: { label: 'Shape', type: 'select', options: { Dot: 'dot', Line: 'line' }, default: 'dot' }
//   heavy: true  → the value is applied when the slider is released (expensive rebuilds)
// =====================================================================

const Effects = {
  modes: {},
  modifiers: {},
  overlays: {},

  registerMode(key, def) { this.modes[key] = def; },
  registerModifier(key, def) { this.modifiers[key] = def; },
  registerOverlay(key, def) { this.overlays[key] = def; },

  defaults(schema) {
    const out = {};
    for (const [k, s] of Object.entries(schema || {})) out[k] = s.default;
    return out;
  },
};

// The shared signal: SNR rises and falls once per loop (seamless cosine curve)
const Signal = {
  snrAt(t) {
    const s = State.signal;
    return s.snrMin + (s.snrMax - s.snrMin) * (0.5 - 0.5 * Math.cos(Math.PI * 2 * t));
  },
};

// Average brightness (0–1, includes alpha) and coverage (alpha 0–1) of a layer
// on a cols × rows grid. Used by grid-based modes (ASCII, Constellation, …).
// Result is cached on the layer under `name` and reused until the key changes.
function sampleGrid(L, name, cols, rows) {
  const key = `${cols}|${rows}|${L.brightness}|${L.pxVersion}`;
  const c = L.cache[name];
  if (c && c.key === key) return c;
  const iw = L.src.width, ih = L.src.height, px = L.srcPx;
  const lum = new Float32Array(cols * rows), cov = new Float32Array(cols * rows);
  const sx = iw / cols, sy = ih / rows;
  const step = Math.max(1, Math.floor(Math.min(sx, sy) / 3));
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor(r * sy), y1 = Math.max(y0 + 1, Math.floor((r + 1) * sy));
    for (let q = 0; q < cols; q++) {
      const x0 = Math.floor(q * sx), x1 = Math.max(x0 + 1, Math.floor((q + 1) * sx));
      let sl = 0, sa = 0, n = 0;
      for (let y = y0; y < y1 && y < ih; y += step) {
        for (let x = x0; x < x1 && x < iw; x += step) {
          const i = (y * iw + x) * 4, a = px[i + 3] / 255;
          sl += (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255 * a;
          sa += a;
          n++;
        }
      }
      lum[r * cols + q] = n ? Math.min(1, (sl / n) * L.brightness) : 0;
      cov[r * cols + q] = n ? sa / n : 0;
    }
  }
  // "peak" = 98th percentile brightness → used to auto-level dim artwork
  const vals = [];
  for (let i = 0; i < lum.length; i++) if (lum[i] > 0.01) vals.push(lum[i]);
  vals.sort((a, b) => a - b);
  const peak = vals.length ? Math.max(0.05, vals[Math.floor(vals.length * 0.98)]) : 1;
  const out = { key, cols, rows, lum, cov, peak };
  L.cache[name] = out;
  return out;
}

// Brightness of grid cell i, optionally stretched so the brightest 2% reach full value
function cellLevel(g, i, autoLevel) {
  return autoLevel ? Math.min(1, g.lum[i] / g.peak) : g.lum[i];
}

// Gaussian random number (mean 0, deviation 1)
function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Fast deterministic pseudo-random number in 0–1 from three integers
function hash3(a, b, c) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Small seeded random generator → effects look the same every time
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
