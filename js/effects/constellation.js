// =====================================================================
// effects/constellation.js — render mode "Constellation (QAM)".
//
// In digital radio (QAM), every symbol is a point on a grid called a
// constellation diagram. With a clean signal, received symbols land exactly
// on the grid points; with noise they spread into fuzzy clouds.
//
// Here the layer becomes such a grid: each grid point is a dot sized by
// the image brightness (like halftone). As the SNR drops, extra received
// symbols scatter around each point as noisy clouds.
// =====================================================================

Effects.registerMode('constellation', {
  label: 'Constellation (QAM)',
  params: {
    grid:      { label: 'Grid (px)', type: 'range', min: 4, max: 48, step: 1, default: 12, heavy: true },
    dotScale:  { label: 'Dot size', type: 'range', min: 0.1, max: 1.5, step: 0.05, default: 0.85 },
    threshold: { label: 'Threshold', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0.08 },
    autoLevel: { label: 'Auto level', type: 'check', default: true },

    samples:   { label: 'Noise symbols', type: 'range', min: 0, max: 16, step: 1, default: 5 },
    spread:    { label: 'Spread', type: 'range', min: 0, max: 3, step: 0.05, default: 1 },
    marks:     { label: 'Grid marks', type: 'range', min: 0, max: 1, step: 0.05, default: 0.2 },
  },

  draw(L, fx) {
    const p = L.params.constellation;
    const { ctx, k, snr, snrNorm } = fx;
    const b = Layers.bounds(L);
    const cols = Math.max(1, Math.round(b.w / p.grid)), rows = Math.max(1, Math.round(b.h / p.grid));
    const g = sampleGrid(L, 'constellation', cols, rows);
    const gw = b.w / cols, gh = b.h / rows;
    const sigma = p.spread * Math.min(gw, gh) * Math.pow(10, -snr / 20) * 2;   // noise cloud size
    const nSamples = Math.round(p.samples * (1 - snrNorm));
    const SH = 12;                                          // palette shades
    const byShade = Array.from({ length: SH }, () => []);   // group dots by color

    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const v = cellLevel(g, r * cols + q, p.autoLevel);
        if (v < p.threshold) continue;
        byShade[Math.min(SH - 1, Math.floor(v * SH))].push(q, r, v);
      }
    }

    ctx.save();
    ctx.globalAlpha = L.opacity;

    // Faint marks on every grid point ("+" like a diagram)
    if (p.marks > 0) {
      ctx.globalAlpha = L.opacity * p.marks;
      ctx.fillStyle = Palette.css[110];
      const m = Math.max(1 / k, 1), len = Math.min(gw, gh) * 0.18;
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          if (g.cov[r * cols + q] < 0.05) continue;
          const cx = b.x + (q + 0.5) * gw, cy = b.y + (r + 0.5) * gh;
          ctx.rect(cx - len, cy - m / 2, len * 2, m);
          ctx.rect(cx - m / 2, cy - len, m, len * 2);
        }
      }
      ctx.fill();
      ctx.globalAlpha = L.opacity;
    }

    for (let s = 0; s < SH; s++) {
      const list = byShade[s];
      if (!list.length) continue;
      ctx.fillStyle = Palette.css[Math.round((0.35 + 0.65 * (s + 0.5) / SH) * 255)];
      // Symbol dots (radius ∝ √brightness → area ∝ brightness, like halftone)
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 3) {
        const cx = b.x + (list[i] + 0.5) * gw, cy = b.y + (list[i + 1] + 0.5) * gh;
        const rad = Math.max(0.5 / k, Math.sqrt(list[i + 2]) * Math.min(gw, gh) * 0.5 * p.dotScale);
        ctx.moveTo(cx + rad, cy);
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      }
      ctx.fill();
      // Noisy received symbols around each point
      if (nSamples > 0 && sigma > 0.2) {
        const sz = Math.max(1 / k, 1);
        for (let i = 0; i < list.length; i += 3) {
          const cx = b.x + (list[i] + 0.5) * gw, cy = b.y + (list[i + 1] + 0.5) * gh;
          const n = Math.round(nSamples * list[i + 2] + Math.random() * 0.5);
          for (let j = 0; j < n; j++) ctx.fillRect(cx + gauss() * sigma, cy + gauss() * sigma, sz, sz);
        }
      }
    }
    ctx.restore();
  },
});
