// =====================================================================
// effects/particles.js — render mode "Particles / SNR".
//
// The layer becomes a cloud of particles that behaves like a signal:
//   low SNR  → particles drift and some disappear (weak signal)
//   high SNR → particles settle into the image (clear signal)
// Drift amplitude = Max drift × 10^(−SNR/20)  (amplitude definition of SNR).
// =====================================================================

const PARTICLE_BUCKETS = 24;

Effects.registerMode('particles', {
  label: 'Particles / SNR',
  blend: 'lighter',     // when a modifier is on, the layer is added as light (black = see-through)
  params: {
    shape:      { label: 'Shape', type: 'select', options: { 'Dot': 'dot', 'Line (scan)': 'line' }, default: 'dot' },
    step:       { label: 'Spacing', type: 'range', min: 1, max: 6, step: 0.5, default: 1.5, heavy: true },
    threshold:  { label: 'Threshold', type: 'range', min: 0.02, max: 0.5, step: 0.01, default: 0.08, heavy: true },
    size:       { label: 'Size', type: 'range', min: 0.6, max: 4, step: 0.1, default: 1.6 },
    maxDrift:   { label: 'Max drift', type: 'range', min: 0, max: 100, step: 1, default: 40 },
    coherence:  { label: 'Coherence', type: 'range', min: 0, max: 1, step: 0.05, default: 0.75 },
    baseImage:  { label: 'Base image', type: 'range', min: 0, max: 1, step: 0.05, default: 0.7 },
    noiseFloor: { label: 'Noise floor', type: 'range', min: 0, max: 1, step: 0.05, default: 0.5 },
  },

  // --- Sampling: image pixels → particles (cached, rebuilt when needed) ----
  prepare(L, p) {
    const key = `${p.step}|${p.threshold}|${L.scale.toFixed(3)}|${L.brightness}|${L.pxVersion}`;
    const c = L.cache.particles;
    if (c && c.key === key) return c;
    // While a slider is being dragged, rebuild at most ~3× per second
    if (c && performance.now() - c.time < 300) return c;

    const iw = L.src.width, ih = L.src.height, px = L.srcPx;
    const sp = p.step / L.scale;                 // spacing in image pixels
    const rnd = makeRng(7);
    const tmp = [];
    for (let y = 0; y < ih; y += sp) {
      for (let x = 0; x < iw; x += sp) {
        const jx = Math.min(iw - 1, x + rnd() * sp), jy = Math.min(ih - 1, y + rnd() * sp);
        const i = (Math.floor(jy) * iw + Math.floor(jx)) * 4;
        const l = Math.min(1, (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255
                              * (px[i + 3] / 255) * L.brightness);
        if (l < p.threshold) continue;
        if (rnd() > Math.pow(l, 0.8)) continue;  // brighter = more particles
        tmp.push([jx - iw / 2, jy - ih / 2, l, rnd()]);
      }
    }
    tmp.sort((a, b) => a[2] - b[2]);             // group by brightness → by color

    const n = tmp.length;
    const out = { key, time: performance.now(), n,
                  xs: new Float32Array(n), ys: new Float32Array(n), keep: new Float32Array(n),
                  starts: [], ends: [], levels: [] };
    let cur = -1;
    for (let i = 0; i < n; i++) {
      const [x, y, l, k] = tmp[i];
      out.xs[i] = x; out.ys[i] = y; out.keep[i] = k;
      const b = Math.min(PARTICLE_BUCKETS - 1, Math.floor(l * PARTICLE_BUCKETS));
      if (b !== cur) {
        if (cur >= 0) out.ends.push(i);
        cur = b;
        out.starts.push(i);
        // dimmest particles stay visible: 35%–100% of the palette ramp
        out.levels.push(Math.round((0.35 + 0.65 * (b + 0.5) / PARTICLE_BUCKETS) * 255));
      }
    }
    if (cur >= 0) out.ends.push(n);
    L.cache.particles = out;
    return out;
  },

  draw(L, fx) {
    const p = L.params.particles;
    const data = this.prepare(L, p);
    const { ctx, g, k, snr, snrNorm, t } = fx;
    const b = Layers.bounds(L);

    // (a) Base image, added as light ('lighter'): black stays see-through
    if (p.baseImage > 0) {
      ctx.save();
      ctx.globalCompositeOperation = glowBlend();
      ctx.globalAlpha = p.baseImage * (0.15 + 0.85 * snrNorm) * L.opacity;
      g.image(Layers.imageFor(L, k), b.x, b.y, b.w, b.h);
      ctx.restore();
    }

    // (b) Noise floor: random specks inside the layer area, more at low SNR
    const floor = Math.round(5000 * p.noiseFloor * Math.pow(10, -snr / 20) * (b.w * b.h) / (1080 * 1350));
    ctx.fillStyle = Palette.css[128];
    ctx.globalAlpha = 0.45 * L.opacity;
    for (let i = 0; i < floor; i++) {
      ctx.fillRect(b.x + Math.random() * b.w, b.y + Math.random() * b.h, 1, 1);
    }

    // (c) Particles
    const amp = p.maxDrift * Math.pow(10, -snr / 20);
    const keepTh = 0.3 + 0.7 * snrNorm;
    const coh = p.coherence, jit = 1 - p.coherence;
    const nx = Math.cos(Math.PI * 2 * t) * 1.2, ny = Math.sin(Math.PI * 2 * t) * 1.2;  // seamless loop
    const f = 0.006;
    const isLine = p.shape === 'line';
    const snap = (v) => Math.round(v * k) / k;   // whole output pixels → crisp edges
    const lw = Math.max(1 / k, snap(isLine ? p.size * 4 : p.size));
    const lh = Math.max(1 / k, snap(isLine ? p.size * 0.45 : p.size));
    const ax = isLine ? 1.6 : 1, ay = isLine ? 0.25 : 1;
    const s = L.scale;

    ctx.globalAlpha = L.opacity;
    for (let bi = 0; bi < data.starts.length; bi++) {
      ctx.fillStyle = Palette.css[data.levels[bi]];
      const end = data.ends[bi];
      for (let i = data.starts[bi]; i < end; i++) {
        if (data.keep[i] > keepTh) continue;
        const x = L.x + data.xs[i] * s, y = L.y + data.ys[i] * s;
        let dx = 0, dy = 0;
        if (amp > 0.05) {
          dx = ((noise(x * f + nx, y * f + ny) - 0.5) * 2 * coh + (Math.random() - 0.5) * jit) * amp * ax;
          dy = ((noise(x * f + nx + 40, y * f + ny + 40) - 0.5) * 2 * coh + (Math.random() - 0.5) * jit) * amp * ay;
        }
        ctx.fillRect(snap(x + dx - lw / 2), snap(y + dy - lh / 2), lw, lh);
      }
    }
    ctx.globalAlpha = 1;
  },
});
