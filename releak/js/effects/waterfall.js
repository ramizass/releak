// =====================================================================
// effects/waterfall.js — render mode "Waterfall".
//
// A waterfall display shows a radio spectrum over time: frequency left → right,
// time flowing downward, color = signal strength. Here the layer is "hidden"
// in that spectrum: a steady carrier that draws the image, while the noise
// floor keeps streaming down. Low SNR → the image sinks into the noise.
//
// The grid is drawn into a tiny bitmap (one pixel per cell) and scaled up
// with smoothing off, which keeps it fast and gives crisp blocky cells.
// =====================================================================

Effects.registerMode('waterfall', {
  label: 'Waterfall',
  params: {
    bins:      { label: 'Freq. bins', type: 'range', min: 32, max: 480, step: 8, default: 180, heavy: true },
    rows:      { label: 'Time rows', type: 'range', min: 32, max: 480, step: 8, default: 220, heavy: true },
    gain:      { label: 'Signal gain', type: 'range', min: 0.2, max: 3, step: 0.05, default: 1.3 },
    noise:     { label: 'Noise floor', type: 'range', min: 0, max: 1, step: 0.05, default: 0.25 },
    speed:     { label: 'Flow speed', type: 'range', min: 1, max: 4, step: 1, default: 1 },
    contrast:  { label: 'Contrast', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1.4 },
    rowLines:  { label: 'Row lines', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35 },
  },

  // Average brightness of the layer per grid cell (cached)
  prepare(L, p) {
    const key = `${p.bins}|${p.rows}|${L.brightness}|${L.pxVersion}`;
    const c = L.cache.waterfall;
    if (c && c.key === key) return c;
    const iw = L.src.width, ih = L.src.height, px = L.srcPx;
    const B = p.bins, R = p.rows;
    const level = new Float32Array(B * R);
    const sx = iw / B, sy = ih / R;
    const step = Math.max(1, Math.floor(Math.min(sx, sy) / 3));   // sample a few pixels per cell
    for (let r = 0; r < R; r++) {
      for (let b = 0; b < B; b++) {
        let sum = 0, cnt = 0;
        for (let y = Math.floor(r * sy); y < Math.floor((r + 1) * sy); y += step) {
          for (let x = Math.floor(b * sx); x < Math.floor((b + 1) * sx); x += step) {
            const i = (y * iw + x) * 4;
            sum += (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255 * (px[i + 3] / 255);
            cnt++;
          }
        }
        level[r * B + b] = cnt ? Math.min(1, (sum / cnt) * L.brightness) : 0;
      }
    }
    // Noise texture that repeats every R rows → the stream loops seamlessly
    const rnd = makeRng(5);
    const noise = new Float32Array(B * R);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.pow(rnd(), 2.2);
    const canvas = document.createElement('canvas');
    canvas.width = B; canvas.height = R;
    const out = { key, level, noise, canvas, cctx: canvas.getContext('2d'), img: null };
    out.img = out.cctx.createImageData(B, R);
    L.cache.waterfall = out;
    return out;
  },

  draw(L, fx) {
    const p = L.params.waterfall;
    const d = this.prepare(L, p);
    const { ctx, t, snrNorm, k } = fx;
    const B = p.bins, R = p.rows;
    const weak = 1 - snrNorm;
    const shift = Math.floor(t * R * p.speed) % R;     // how far the noise has streamed down
    const sig = p.gain * (0.35 + 0.65 * snrNorm);       // carrier strength follows the SNR
    const nAmp = p.noise * (0.4 + 0.9 * weak);
    const data = d.img.data, lut = Palette.lut;

    for (let r = 0; r < R; r++) {
      const nr = ((r - shift) % R + R) % R;              // noise row, streaming downward
      for (let b = 0; b < B; b++) {
        let v = d.level[r * B + b] * sig + d.noise[nr * B + b] * nAmp;
        v = Math.min(1, Math.pow(Math.min(1, v), 1 / p.contrast));
        const c = lut[Math.round(v * 255)];
        const i = (r * B + b) * 4;
        data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
        data[i + 3] = Math.min(255, v * 3 * 255);         // weak cells stay see-through
      }
    }
    d.cctx.putImageData(d.img, 0, 0);

    const bx = Layers.bounds(L);
    ctx.save();
    ctx.globalAlpha = L.opacity;
    ctx.imageSmoothingEnabled = false;                     // crisp cells
    ctx.drawImage(d.canvas, bx.x, bx.y, bx.w, bx.h);
    // thin dark lines between time rows
    if (p.rowLines > 0) {
      ctx.globalAlpha = p.rowLines * L.opacity;
      ctx.fillStyle = State.background.mode === 'custom' ? State.background.color : State.palette.shadow;
      const rh = bx.h / R, lh = Math.max(1 / k, rh * 0.25);
      ctx.beginPath();
      for (let r = 1; r < R; r++) ctx.rect(bx.x, bx.y + r * rh - lh / 2, bx.w, lh);
      ctx.fill();
    }
    ctx.restore();
  },
});
