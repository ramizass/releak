// =====================================================================
// effects/halo.js — overlay "Halo": antenna radiation pattern.
//
// Array factor of an N-element antenna array:
//   AF(θ) = | sin(N·ψ/2) / (N · sin(ψ/2)) |,   ψ = π·cos(θ) + β
// β (beam steering) moves slowly so the halo breathes with the loop.
// Position and radius are relative to the canvas, so they work at any size.
// =====================================================================

Effects.registerOverlay('halo', {
  label: 'Halo (antenna pattern)',
  defaultEnabled: false,
  params: {
    placement: { label: 'Placement', type: 'select', options: { 'Behind layers': 'back', 'In front': 'front' }, default: 'back' },
    x:         { label: 'Position X', type: 'range', min: 0, max: 1, step: 0.005, default: 0.52 },
    y:         { label: 'Position Y', type: 'range', min: 0, max: 1, step: 0.005, default: 0.22 },
    radius:    { label: 'Radius', type: 'range', min: 0.05, max: 0.8, step: 0.005, default: 0.28 },
    intensity: { label: 'Intensity', type: 'range', min: 0, max: 1, step: 0.05, default: 0.7 },
    rings:     { label: 'Rings', type: 'range', min: 1, max: 5, step: 1, default: 3 },
  },

  arrayFactor(theta, N, beta) {
    const psi = Math.PI * Math.cos(theta) + beta;
    const den = N * Math.sin(psi / 2);
    if (Math.abs(den) < 1e-6) return 1;
    return Math.abs(Math.sin(N * psi / 2) / den);
  },

  draw(fx, p) {
    const { ctx, t, snrNorm, W } = fx;
    const cx = p.x * W, cy = p.y * fx.H, R = p.radius * W;
    const [r, g, b] = Palette.lut[217];               // the palette's "high" color
    const phase = Math.PI * 2 * t;
    const breath = 1 + 0.025 * Math.sin(phase);

    ctx.save();
    ctx.lineWidth = 0.8;
    for (let k = 0; k < p.rings; k++) {
      const N = 4 + k * 2;
      const R0 = R * (0.42 + 0.2 * k) * breath, R1 = R * 0.38;
      const beta = 0.35 * Math.sin(phase + k * 0.9);
      const alpha = p.intensity * (0.25 + 0.75 * snrNorm) * Math.max(0.15, 1 - k * 0.22);
      ctx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.001; a += 0.008) {
        const rad = R0 + R1 * Math.pow(this.arrayFactor(a, N, beta), 0.6);
        const x = cx + Math.sin(a) * rad, y = cy - Math.cos(a) * rad * 0.95;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    // Measurement ring (tick marks)
    const tr = R * 1.12;
    ctx.strokeStyle = `rgba(${r},${g},${b},${p.intensity * 0.5})`;
    ctx.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2, len = i % 10 === 0 ? 10 : 4;
      ctx.moveTo(cx + Math.sin(a) * tr, cy - Math.cos(a) * tr);
      ctx.lineTo(cx + Math.sin(a) * (tr + len), cy - Math.cos(a) * (tr + len));
    }
    ctx.stroke();
    ctx.restore();
  },
});
