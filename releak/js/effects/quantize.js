// =====================================================================
// effects/quantize.js — render mode "Quantization".
//
// An ADC (analog-to-digital converter) measures a signal with a fixed
// number of bits: 1 bit = 2 levels, 2 bits = 4 levels, 3 bits = 8 …
// Fewer bits → visible steps (banding). Dithering hides the steps with
// a pattern of dots, the way halftone and old screens do.
//
// Here the bit depth follows the SNR: weak signal → fewer bits (coarse),
// clear signal → more bits (fine). The image "snaps" between resolutions.
// =====================================================================

// Ordered-dither threshold matrices, built recursively:
// M(2n) = [ 4M   4M+2 ]
//         [ 4M+3 4M+1 ]
function bayer(n) {
  let m = [[0]];
  while (m.length < n) {
    const s = m.length, next = [];
    for (let y = 0; y < s * 2; y++) {
      next.push([]);
      for (let x = 0; x < s * 2; x++) {
        const base = 4 * m[y % s][x % s];
        next[y].push(base + [[0, 2], [3, 1]][Math.floor(y / s)][Math.floor(x / s)]);
      }
    }
    m = next;
  }
  return m.flat().map((v) => (v + 0.5) / (n * n));
}
const BAYER4 = bayer(4);
const BAYER8 = bayer(8);

Effects.registerMode('quantize', {
  label: 'Quantization (ADC)',
  params: {
    pixel:    { label: 'Pixel size', type: 'range', min: 1, max: 16, step: 1, default: 3, heavy: true },
    bitsMin:  { label: 'Bits at low SNR', type: 'range', min: 1, max: 6, step: 1, default: 1 },
    bitsMax:  { label: 'Bits at high SNR', type: 'range', min: 1, max: 6, step: 1, default: 3 },
    dither:   { label: 'Dither', type: 'select',
                options: { 'Bayer 4×4': 'bayer4', 'Bayer 8×8': 'bayer8', 'Error diffusion': 'fs', 'None': 'none' },
                default: 'bayer4' },
    contrast: { label: 'Contrast', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1.2 },
    autoLevel: { label: 'Auto level', type: 'check', default: true },

  },

  draw(L, fx) {
    const p = L.params.quantize;
    const { ctx, snrNorm } = fx;
    const b = Layers.bounds(L);
    const cols = Math.max(1, Math.round(b.w / p.pixel)), rows = Math.max(1, Math.round(b.h / p.pixel));
    const g = sampleGrid(L, 'quantize', cols, rows);
    const lo = Math.min(p.bitsMin, p.bitsMax), hi = Math.max(p.bitsMin, p.bitsMax);
    const bits = Math.round(lo + (hi - lo) * snrNorm);

    // Each bit depth is computed once and kept until settings change
    const key = `${g.key}|${bits}|${p.dither}|${p.contrast}|${p.autoLevel}|${Palette.version}`;
    const cache = L.cache.quantizeOut || (L.cache.quantizeOut = new Map());
    let canvas = cache.get(key);
    if (!canvas) {
      if (cache.size > 12) cache.clear();
      canvas = this.build(g, bits, p);
      cache.set(key, canvas);
    }

    ctx.save();
    ctx.globalAlpha = L.opacity;
    ctx.imageSmoothingEnabled = false;          // keep the pixels hard-edged
    ctx.drawImage(canvas, b.x, b.y, b.w, b.h);
    ctx.restore();
  },

  build(g, bits, p) {
    const { cols, rows, lum, cov } = g;
    const levels = Math.pow(2, bits) - 1;       // e.g. 2 bits → values 0, 1/3, 2/3, 1
    const v = new Float32Array(cols * rows);
    for (let i = 0; i < v.length; i++) v[i] = Math.pow(cellLevel(g, i, p.autoLevel), 1 / p.contrast);

    const out = new Uint8ClampedArray(cols * rows);
    if (p.dither === 'fs') {
      // Floyd–Steinberg error diffusion: push each pixel's rounding error to its neighbours
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const old = Math.min(1, Math.max(0, v[i]));
          const q = Math.round(old * levels) / levels;
          out[i] = Math.round(q * 255);
          const e = old - q;
          if (x + 1 < cols) v[i + 1] += e * 7 / 16;
          if (y + 1 < rows) {
            if (x > 0) v[i + cols - 1] += e * 3 / 16;
            v[i + cols] += e * 5 / 16;
            if (x + 1 < cols) v[i + cols + 1] += e * 1 / 16;
          }
        }
      }
    } else {
      const M = p.dither === 'bayer8' ? BAYER8 : p.dither === 'bayer4' ? BAYER4 : null;
      const n = p.dither === 'bayer8' ? 8 : 4;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const th = M ? M[(y % n) * n + (x % n)] : 0.5;   // ordered threshold pattern
          const q = Math.min(levels, Math.floor(v[i] * levels + th)) / levels;
          out[i] = Math.round(q * 255);
        }
      }
    }

    const c = document.createElement('canvas');
    c.width = cols; c.height = rows;
    const cx = c.getContext('2d');
    const img = cx.createImageData(cols, rows);
    const lut = Palette.lut;
    for (let i = 0; i < out.length; i++) {
      const col = lut[out[i]], j = i * 4;
      img.data[j] = col[0]; img.data[j + 1] = col[1]; img.data[j + 2] = col[2];
      img.data[j + 3] = Math.round(cov[i] * 255);       // keep the layer's transparency
    }
    cx.putImageData(img, 0, 0);
    return c;
  },
});
