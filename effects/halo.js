// =====================================================================
// effects/halo.js — halo built from an ANTENNA RADIATION PATTERN.
//
// Array factor for an N-element antenna array:
//   AF(θ) = | sin(N·ψ/2) / (N · sin(ψ/2)) |,   ψ = π·cos(θ) + β
// N = number of elements (more = more and narrower lobes)
// β = phase shift (beam steering) → moved slowly so the halo "breathes".
// =====================================================================

const Halo = {
  arrayFactor(theta, N, beta) {
    const psi = Math.PI * Math.cos(theta) + beta;
    const den = N * Math.sin(psi / 2);
    if (Math.abs(den) < 1e-6) return 1;
    return Math.abs(Math.sin(N * psi / 2) / den);
  },

  draw(g, t, snr) {
    const cfg = CONFIG.halo;
    const ctx = g.drawingContext;
    const snrNorm = constrain(snr / 30, 0, 1);
    const [r, gg, b] = hexToRgb(CONFIG.colors.high);
    const phase = TWO_PI * t;
    const breath = 1 + 0.025 * Math.sin(phase);          // very slow breathing

    ctx.save();
    ctx.lineWidth = 0.8;

    // Radiation pattern curves (several rings with different N)
    for (let k = 0; k < cfg.rings; k++) {
      const N = 4 + k * 2;
      const R0 = cfg.radius * (0.42 + 0.2 * k) * breath;
      const R1 = cfg.radius * 0.38;
      const beta = 0.35 * Math.sin(phase + k * 0.9);
      const alpha = cfg.intensity * (0.25 + 0.75 * snrNorm) * (1 - k * 0.22);
      ctx.strokeStyle = `rgba(${r},${gg},${b},${alpha})`;
      ctx.beginPath();
      for (let a = 0; a <= TWO_PI + 0.001; a += 0.008) {
        const rad = R0 + R1 * Math.pow(this.arrayFactor(a, N, beta), 0.6);
        const x = cfg.x + Math.sin(a) * rad;             // sin/cos swapped → main lobe points up
        const y = cfg.y - Math.cos(a) * rad * 0.95;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Circular measurement scale (tick marks) — an "instrument" element
    const tickR = cfg.radius * 1.12;
    ctx.strokeStyle = `rgba(${r},${gg},${b},${cfg.intensity * 0.5})`;
    ctx.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * TWO_PI;
      const len = i % 10 === 0 ? 10 : 4;
      ctx.moveTo(cfg.x + Math.sin(a) * tickR, cfg.y - Math.cos(a) * tickR);
      ctx.lineTo(cfg.x + Math.sin(a) * (tickR + len), cfg.y - Math.cos(a) * (tickR + len));
    }
    ctx.stroke();

    ctx.restore();
  },
};
