// =====================================================================
// effects/entity.js — the entity as a SIGNAL.
//
// How it works:
// 1. Sampling: entity.png is read on a grid (CONFIG.entity.step).
//    Bright pixel → likely to become a particle. Dark → rarely.
// 2. SNR (signal-to-noise ratio, in dB) rises and falls over one loop.
//    Low SNR → particles drift far and some disappear (weak signal).
//    High SNR → particles return to their original place (clear signal).
// 3. Drift formula: amplitude = maxDisplace × 10^(−SNR/20)
//    (from the amplitude definition of SNR in telecommunications).
// =====================================================================

const Entity = {
  // Particle data is stored in typed arrays for speed
  count: 0,
  xs: null, ys: null, keep: null,
  bucketStart: [], bucketEnd: [], bucketColor: [],
  BUCKETS: 24,

  // --- 1. Sampling --------------------------------------------------------
  build(img, lut) {
    const cfg = CONFIG.entity;
    img.loadPixels();
    const px = img.pixels, iw = img.width;
    const sx = img.width / CONFIG.W;           // full-res → design units (2)
    randomSeed(7);                              // sampling result is always the same

    const tmp = [];                             // [x, y, brightness, keep]
    for (let y = 0; y < CONFIG.H; y += cfg.step) {
      for (let x = 0; x < CONFIG.W; x += cfg.step) {
        const jx = x + random(cfg.step), jy = y + random(cfg.step);
        const ix = Math.floor(jx * sx), iy = Math.floor(jy * sx);
        const i = (iy * iw + ix) * 4;
        const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255 * (px[i + 3] / 255);
        if (l < cfg.threshold) continue;
        if (random() > Math.pow(l, 0.8)) continue;   // brighter = passes more often
        tmp.push([jx, jy, l, random()]);
      }
    }

    // Sort by brightness → grouped per color (bucket)
    tmp.sort((a, b) => a[2] - b[2]);
    const n = tmp.length;
    this.count = n;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.keep = new Float32Array(n);
    this.bucketStart = []; this.bucketEnd = []; this.bucketColor = [];

    let b = -1;
    for (let i = 0; i < n; i++) {
      const [x, y, l, k] = tmp[i];
      this.xs[i] = x; this.ys[i] = y; this.keep[i] = k;
      const bi = Math.min(this.BUCKETS - 1, Math.floor(l * this.BUCKETS));
      if (bi !== b) {
        if (b >= 0) this.bucketEnd.push(i);
        b = bi;
        this.bucketStart.push(i);
        // the dimmest particles stay slightly visible (at least 35% of the ramp)
        const c = lut[Math.round((0.35 + 0.65 * (bi + 0.5) / this.BUCKETS) * 255)];
        this.bucketColor.push(`rgb(${c[0]},${c[1]},${c[2]})`);
      }
    }
    if (b >= 0) this.bucketEnd.push(n);
  },

  // --- 2. Current SNR from the loop position (0–1) -------------------------
  // Cosine curve: starts at low SNR, peaks mid-loop, falls again
  // → the last frame connects seamlessly to the first.
  snrAt(t) {
    const cfg = CONFIG.entity;
    return cfg.snrMin + (cfg.snrMax - cfg.snrMin) * (0.5 - 0.5 * Math.cos(TWO_PI * t));
  },

  // --- 3. Draw the particles --------------------------------------------------
  // px = output pixels per design unit (1 for preview / 1080, 2 for 2160 export)
  draw(g, t, snr, baseImg, px = 1) {
    const cfg = CONFIG.entity;
    const ctx = g.drawingContext;
    const snrNorm = constrain(snr / 30, 0, 1);

    // (a) Original image under the particles, clearer at high SNR.
    //     'lighter' mode = light is added: black areas become see-through,
    //     so the halo behind stays visible (the figure reads as light/signal).
    if (cfg.baseOpacity > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = cfg.baseOpacity * (0.15 + 0.85 * snrNorm);
      g.image(baseImg, 0, 0, CONFIG.W, CONFIG.H);
      ctx.restore();
    }

    // (b) Noise floor: random specks across the sky, many at low SNR
    const floorCount = Math.round(2500 * Math.pow(10, -snr / 20));
    ctx.fillStyle = CONFIG.colors.mid;
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < floorCount; i++) {
      ctx.fillRect(Math.random() * CONFIG.W, Math.random() * CONFIG.H, 1, 1);
    }
    ctx.globalAlpha = 1;

    // (c) Entity particles
    const amp = cfg.maxDisplace * Math.pow(10, -snr / 20);
    const keepTh = 0.3 + 0.7 * snrNorm;                 // share of particles shown
    const coh = cfg.coherence, jit = 1 - cfg.coherence;
    // Circular path through noise space → loop motion without a seam
    const nx = Math.cos(TWO_PI * t) * 1.2, ny = Math.sin(TWO_PI * t) * 1.2;
    const f = 0.006;                                    // wave scale (small = large waves)
    const isLine = cfg.shape === 'line';
    const s = cfg.size;
    // Sizes are rounded to whole output pixels so every particle has hard, crisp edges
    const snap = (v) => Math.round(v * px) / px;
    const lw = Math.max(1 / px, snap(isLine ? s * 4 : s));
    const lh = Math.max(1 / px, snap(isLine ? s * 0.45 : s));
    const ax = isLine ? 1.6 : 1, ay = isLine ? 0.25 : 1; // lines drift mostly horizontally

    for (let b = 0; b < this.bucketStart.length; b++) {
      ctx.fillStyle = this.bucketColor[b];
      const end = this.bucketEnd[b];
      for (let i = this.bucketStart[b]; i < end; i++) {
        if (this.keep[i] > keepTh) continue;
        const x = this.xs[i], y = this.ys[i];
        let dx = 0, dy = 0;
        if (amp > 0.05) {
          dx = ((noise(x * f + nx, y * f + ny) - 0.5) * 2 * coh + (Math.random() - 0.5) * jit) * amp * ax;
          dy = ((noise(x * f + nx + 40, y * f + ny + 40) - 0.5) * 2 * coh + (Math.random() - 0.5) * jit) * amp * ay;
        }
        // Snap to the pixel grid: no half-pixel positions → no blurry anti-aliasing
        ctx.fillRect(snap(x + dx - lw / 2), snap(y + dy - lh / 2), lw, lh);
      }
    }
  },
};
