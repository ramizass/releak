// =====================================================================
// effects/sstv.js — render mode "SSTV scan".
//
// SSTV (Slow-Scan TeleVision) sends a still picture over radio one line
// at a time. Here a scan line travels down the layer once per loop:
//   - lines it has just passed are bright, then fade (like phosphor)
//   - each line can be pushed sideways by sync errors, more at low SNR
//   - "slant" tilts the picture, like a receiver whose clock is slightly off
// The fade wraps around the loop, so the animation is seamless.
// =====================================================================

Effects.registerMode('sstv', {
  label: 'SSTV scan',
  params: {
    direction:   { label: 'Direction', type: 'select', options: { 'Top → bottom': 'down', 'Bottom → top': 'up' }, default: 'down' },
    lines:       { label: 'Lines', type: 'range', min: 60, max: 800, step: 10, default: 320 },
    gap:         { label: 'Line gap', type: 'range', min: 0, max: 0.8, step: 0.05, default: 0.3 },
    persistence: { label: 'Persistence', type: 'range', min: 0.05, max: 1, step: 0.05, default: 0.6 },
    floor:       { label: 'Min brightness', type: 'range', min: 0, max: 1, step: 0.05, default: 0.4 },
    glow:        { label: 'Fresh glow', type: 'range', min: 0, max: 2, step: 0.05, default: 1 },
    jitter:      { label: 'Sync jitter', type: 'range', min: 0, max: 60, step: 1, default: 8 },
    slant:       { label: 'Slant', type: 'range', min: -80, max: 80, step: 1, default: 10 },
    scanLine:    { label: 'Scan line', type: 'range', min: 0, max: 1, step: 0.05, default: 0.8 },
  },

  draw(L, fx) {
    const p = L.params.sstv;
    const { ctx, k, t, snrNorm } = fx;
    const img = Layers.imageFor(L, k);
    const src = img.canvas;
    const b = Layers.bounds(L);
    const n = Math.max(1, Math.round(p.lines));
    const rowH = b.h / n;                       // row height on the canvas
    const srcH = img.height / n;                // row height in the image
    const weak = 1 - snrNorm;
    const up = p.direction === 'up';
    const scanPos = t;                          // 0–1, where the scan line is now
    const phase = Math.floor(t * 8);            // jitter pattern changes 8× per loop

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    for (let r = 0; r < n; r++) {
      const rowPos = up ? 1 - (r + 0.5) / n : (r + 0.5) / n;
      // how long ago the scan line passed this row (0 = just now, wraps at 1)
      const age = (scanPos - rowPos + 1) % 1;
      const fresh = Math.max(0, 1 - age / p.persistence);
      const bright = p.floor + (1 - p.floor) * fresh;
      if (bright <= 0.001) continue;

      // sideways shift: slant (whole picture) + sync jitter (per row), both grow at low SNR
      const rowNoise = makeRng(r * 131 + phase * 977)() - 0.5;
      const shift = p.slant * (rowPos - 0.5) * (0.3 + 0.7 * weak) + rowNoise * 2 * p.jitter * weak;

      ctx.globalAlpha = L.opacity * bright;
      const dy = b.y + r * rowH;
      const dh = Math.max(1 / k, rowH * (1 - p.gap));
      ctx.drawImage(src, 0, r * srcH, img.width, srcH, b.x + shift, dy, b.w, dh);
      // freshly received lines glow: the same row added again as light
      if (p.glow > 0 && fresh > 0.02) {
        ctx.globalCompositeOperation = glowBlend();
        ctx.globalAlpha = Math.min(1, L.opacity * fresh * p.glow);
        ctx.drawImage(src, 0, r * srcH, img.width, srcH, b.x + shift, dy, b.w, dh);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // The bright scan line itself
    if (p.scanLine > 0) {
      const y = b.y + (up ? 1 - scanPos : scanPos) * b.h;
      const c = Palette.lut[255];
      ctx.globalAlpha = p.scanLine * L.opacity;
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.fillRect(b.x, y - 0.5, b.w, Math.max(1 / k, 1));
      ctx.globalAlpha = p.scanLine * 0.25 * L.opacity;
      ctx.fillRect(b.x, y - 3, b.w, 6);
    }
    ctx.restore();
  },
});
